import type { GraphEdge, GraphNode, GraphSnapshot } from "@graphe/core";
import neo4j, { type Driver, type Session } from "neo4j-driver";
import type {
  AsyncGraphSnapshotStore,
  AsyncGraphStorage,
  AsyncGraphStorageStats,
  Neo4jGraphStorageOptions
} from "./types";

interface WriteOperation {
  operation: string;
  query: string;
  params: Record<string, unknown>;
}

function parseJsonRecord<TData>(jsonValue: unknown): TData {
  if (typeof jsonValue !== "string" || jsonValue.length === 0) {
    return {} as TData;
  }

  return JSON.parse(jsonValue) as TData;
}

function normalizeLabels(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry): entry is string => typeof entry === "string");
}

function neo4jIntToNumber(value: unknown): number {
  if (neo4j.isInt(value)) {
    return value.toNumber();
  }

  return Number(value ?? 0);
}

export class Neo4jGraphStorage implements AsyncGraphStorage, AsyncGraphStorageStats, AsyncGraphSnapshotStore {
  private readonly driver: Driver;
  private readonly database?: string;
  private readonly batchSize: number;
  private readonly autoFlush: boolean;
  private readonly onProfile?: Neo4jGraphStorageOptions["onProfile"];
  private readonly pendingWrites: WriteOperation[] = [];
  private sequence: number;

  constructor(options: Neo4jGraphStorageOptions) {
    this.driver = neo4j.driver(options.uri, neo4j.auth.basic(options.username, options.password));
    this.database = options.database;
    this.batchSize = options.batchSize ?? 100;
    this.autoFlush = options.autoFlush ?? true;
    this.onProfile = options.onProfile;
    this.sequence = options.seed ?? 0;
  }

  async initialize(): Promise<void> {
    await this.runWrite(
      "initialize_node_id_constraint",
      "CREATE CONSTRAINT graphe_node_id IF NOT EXISTS FOR (n:GrapheNode) REQUIRE n.id IS UNIQUE",
      {}
    );

    await this.runWrite(
      "initialize_edge_id_constraint",
      "CREATE CONSTRAINT graphe_edge_id IF NOT EXISTS FOR (e:GrapheEdge) REQUIRE e.id IS UNIQUE",
      {}
    );

    await this.runWrite(
      "initialize_node_labels_index",
      "CREATE INDEX graphe_node_labels IF NOT EXISTS FOR (n:GrapheNode) ON (n.labels)",
      {}
    );

    await this.runWrite(
      "initialize_edge_from_index",
      "CREATE INDEX graphe_edge_from IF NOT EXISTS FOR (e:GrapheEdge) ON (e.from)",
      {}
    );

    await this.runWrite(
      "initialize_edge_to_index",
      "CREATE INDEX graphe_edge_to IF NOT EXISTS FOR (e:GrapheEdge) ON (e.to)",
      {}
    );
  }

  async shutdown(): Promise<void> {
    await this.flush();
    await this.driver.close();
  }

  generateId(prefix = "id"): string {
    this.sequence += 1;
    return `${prefix}_${this.sequence}`;
  }

  async putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): Promise<void> {
    this.enqueueWrite({
      operation: "put_node",
      query:
        "MERGE (n:GrapheNode {id: $id}) SET n.labels = $labels, n.dataJson = $dataJson, n.updatedAt = datetime()",
      params: {
        id: node.id,
        labels: node.labels,
        dataJson: JSON.stringify(node.data)
      }
    });

    await this.flushIfNeeded();
  }

  async getNode<TData = Record<string, unknown>>(id: string): Promise<GraphNode<TData> | undefined> {
    const rows = await this.runRead("get_node", "MATCH (n:GrapheNode {id: $id}) RETURN n", { id });
    if (rows.length === 0) {
      return undefined;
    }

    const node = rows[0].get("n");
    const properties = node.properties as Record<string, unknown>;

    return {
      id: String(properties.id),
      labels: normalizeLabels(properties.labels),
      data: parseJsonRecord<TData>(properties.dataJson)
    };
  }

  async deleteNode(id: string): Promise<boolean> {
    const edgeDeleteResult = await this.runWrite(
      "delete_node_edges",
      "MATCH (e:GrapheEdge) WHERE e.from = $id OR e.to = $id DELETE e",
      { id }
    );
    const nodeDeleteResult = await this.runWrite(
      "delete_node",
      "MATCH (n:GrapheNode {id: $id}) WITH n LIMIT 1 DELETE n RETURN 1 AS deleted",
      { id }
    );

    return nodeDeleteResult.records.length > 0 || edgeDeleteResult.records.length > 0;
  }

  async findNodesByLabel<TData = Record<string, unknown>>(label: string): Promise<GraphNode<TData>[]> {
    const rows = await this.runRead(
      "find_nodes_by_label",
      "MATCH (n:GrapheNode) WHERE $label IN n.labels RETURN n",
      { label }
    );

    return rows.map((row) => {
      const node = row.get("n");
      const properties = node.properties as Record<string, unknown>;
      return {
        id: String(properties.id),
        labels: normalizeLabels(properties.labels),
        data: parseJsonRecord<TData>(properties.dataJson)
      };
    });
  }

  async putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): Promise<void> {
    this.enqueueWrite({
      operation: "put_edge",
      query:
        "MATCH (s:GrapheNode {id: $from}), (t:GrapheNode {id: $to}) MERGE (e:GrapheEdge {id: $id}) SET e.from = $from, e.to = $to, e.type = $type, e.dataJson = $dataJson, e.updatedAt = datetime()",
      params: {
        id: edge.id,
        from: edge.from,
        to: edge.to,
        type: edge.type,
        dataJson: JSON.stringify(edge.data)
      }
    });

    await this.flushIfNeeded();
  }

  async getEdge<TData = Record<string, unknown>>(id: string): Promise<GraphEdge<TData> | undefined> {
    const rows = await this.runRead("get_edge", "MATCH (e:GrapheEdge {id: $id}) RETURN e", { id });
    if (rows.length === 0) {
      return undefined;
    }

    const edge = rows[0].get("e");
    const properties = edge.properties as Record<string, unknown>;

    return {
      id: String(properties.id),
      from: String(properties.from),
      to: String(properties.to),
      type: String(properties.type),
      data: parseJsonRecord<TData>(properties.dataJson)
    };
  }

  async deleteEdge(id: string): Promise<boolean> {
    const result = await this.runWrite(
      "delete_edge",
      "MATCH (e:GrapheEdge {id: $id}) WITH e LIMIT 1 DELETE e RETURN 1 AS deleted",
      { id }
    );

    return result.records.length > 0;
  }

  async findOutgoing<TData = Record<string, unknown>>(from: string, type?: string): Promise<GraphEdge<TData>[]> {
    const rows = await this.runRead(
      "find_outgoing",
      "MATCH (e:GrapheEdge {from: $from}) WHERE ($type IS NULL OR e.type = $type) RETURN e",
      { from, type: type ?? null }
    );

    return rows.map((row) => {
      const edge = row.get("e");
      const properties = edge.properties as Record<string, unknown>;
      return {
        id: String(properties.id),
        from: String(properties.from),
        to: String(properties.to),
        type: String(properties.type),
        data: parseJsonRecord<TData>(properties.dataJson)
      };
    });
  }

  async findIncoming<TData = Record<string, unknown>>(to: string, type?: string): Promise<GraphEdge<TData>[]> {
    const rows = await this.runRead(
      "find_incoming",
      "MATCH (e:GrapheEdge {to: $to}) WHERE ($type IS NULL OR e.type = $type) RETURN e",
      { to, type: type ?? null }
    );

    return rows.map((row) => {
      const edge = row.get("e");
      const properties = edge.properties as Record<string, unknown>;
      return {
        id: String(properties.id),
        from: String(properties.from),
        to: String(properties.to),
        type: String(properties.type),
        data: parseJsonRecord<TData>(properties.dataJson)
      };
    });
  }

  async estimateNodesByLabel(label: string): Promise<number> {
    const rows = await this.runRead(
      "estimate_nodes_by_label",
      "MATCH (n:GrapheNode) WHERE $label IN n.labels RETURN count(n) AS count",
      { label }
    );

    if (rows.length === 0) {
      return 0;
    }

    return neo4jIntToNumber(rows[0].get("count"));
  }

  async exportSnapshot(): Promise<GraphSnapshot> {
    await this.flush();

    const nodeRows = await this.runRead(
      "export_snapshot_nodes",
      "MATCH (n:GrapheNode) RETURN n.id AS id, n.labels AS labels, n.dataJson AS dataJson ORDER BY id",
      {}
    );

    const edgeRows = await this.runRead(
      "export_snapshot_edges",
      "MATCH (e:GrapheEdge) RETURN e.id AS id, e.from AS from, e.to AS to, e.type AS type, e.dataJson AS dataJson ORDER BY id",
      {}
    );

    return {
      sequence: this.sequence,
      nodes: nodeRows.map((row) => ({
        id: String(row.get("id")),
        labels: normalizeLabels(row.get("labels")),
        data: parseJsonRecord<Record<string, unknown>>(row.get("dataJson"))
      })),
      edges: edgeRows.map((row) => ({
        id: String(row.get("id")),
        from: String(row.get("from")),
        to: String(row.get("to")),
        type: String(row.get("type")),
        data: parseJsonRecord<Record<string, unknown>>(row.get("dataJson"))
      }))
    };
  }

  async importSnapshot(snapshot: GraphSnapshot): Promise<void> {
    await this.flush();

    await this.runWrite("import_snapshot_clear_edges", "MATCH (e:GrapheEdge) DELETE e", {});
    await this.runWrite("import_snapshot_clear_nodes", "MATCH (n:GrapheNode) DELETE n", {});

    const operations: WriteOperation[] = [];
    for (const node of snapshot.nodes) {
      operations.push({
        operation: "import_snapshot_put_node",
        query:
          "MERGE (n:GrapheNode {id: $id}) SET n.labels = $labels, n.dataJson = $dataJson, n.updatedAt = datetime()",
        params: {
          id: node.id,
          labels: node.labels,
          dataJson: JSON.stringify(node.data)
        }
      });
    }

    for (const edge of snapshot.edges) {
      operations.push({
        operation: "import_snapshot_put_edge",
        query:
          "MATCH (s:GrapheNode {id: $from}), (t:GrapheNode {id: $to}) MERGE (e:GrapheEdge {id: $id}) SET e.from = $from, e.to = $to, e.type = $type, e.dataJson = $dataJson, e.updatedAt = datetime()",
        params: {
          id: edge.id,
          from: edge.from,
          to: edge.to,
          type: edge.type,
          dataJson: JSON.stringify(edge.data)
        }
      });
    }

    for (let index = 0; index < operations.length; index += this.batchSize) {
      const batch = operations.slice(index, index + this.batchSize);
      await this.executeWriteBatch(batch);
    }

    this.sequence = snapshot.sequence;
  }

  async flush(): Promise<void> {
    if (this.pendingWrites.length === 0) {
      return;
    }

    while (this.pendingWrites.length > 0) {
      const batch = this.pendingWrites.splice(0, this.batchSize);
      await this.executeWriteBatch(batch);
    }
  }

  private enqueueWrite(write: WriteOperation): void {
    this.pendingWrites.push(write);
  }

  private async flushIfNeeded(): Promise<void> {
    if (this.autoFlush || this.pendingWrites.length >= this.batchSize) {
      await this.flush();
    }
  }

  private createSession(): Session {
    return this.driver.session({ database: this.database });
  }

  private async executeWriteBatch(batch: WriteOperation[]): Promise<void> {
    const session = this.createSession();
    try {
      await session.executeWrite(async (transaction) => {
        for (const write of batch) {
          await this.runTransactionQuery(transaction, write.operation, write.query, write.params);
        }
      });
    } finally {
      await session.close();
    }
  }

  private async runWrite(operation: string, query: string, params: Record<string, unknown>) {
    const session = this.createSession();
    const startedAt = Date.now();

    try {
      const result = await session.executeWrite((tx) => tx.run(query, params));
      this.emitProfile(operation, query, startedAt, result.records.length);
      return result;
    } finally {
      await session.close();
    }
  }

  private async runRead(operation: string, query: string, params: Record<string, unknown>) {
    const session = this.createSession();
    const startedAt = Date.now();

    try {
      const result = await session.executeRead((tx) => tx.run(query, params));
      this.emitProfile(operation, query, startedAt, result.records.length);
      return result.records;
    } finally {
      await session.close();
    }
  }

  private async runTransactionQuery(
    transaction: { run: (query: string, parameters?: Record<string, unknown>) => Promise<{ records: unknown[] }> },
    operation: string,
    query: string,
    params: Record<string, unknown>
  ): Promise<void> {
    const startedAt = Date.now();
    const result = await transaction.run(query, params);
    this.emitProfile(operation, query, startedAt, result.records.length);
  }

  private emitProfile(operation: string, query: string, startedAtMs: number, rowCount: number): void {
    if (!this.onProfile) {
      return;
    }

    this.onProfile({
      operation,
      query,
      durationMs: Date.now() - startedAtMs,
      rowCount,
      timestamp: new Date(startedAtMs).toISOString()
    });
  }
}
