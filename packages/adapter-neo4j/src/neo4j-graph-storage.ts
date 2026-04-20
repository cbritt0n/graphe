/**
 * Module overview: packages\adapter-neo4j\src\neo4j-graph-storage.ts implements graphe source behavior for this module.
 */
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

/**
 * Functionality: Executes the function `parseJsonRecord` for this module.
 * Parameters:
 * - jsonValue (unknown): input used by this function.
 * Output: TData.
 */
function parseJsonRecord<TData>(jsonValue: unknown): TData {
  if (typeof jsonValue !== "string" || jsonValue.length === 0) {
    return {} as TData;
  }

  return JSON.parse(jsonValue) as TData;
}

/**
 * Functionality: Executes the function `normalizeLabels` for this module.
 * Parameters:
 * - value (unknown): input used by this function.
 * Output: string[].
 */
function normalizeLabels(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry): entry is string => typeof entry === "string");
}

/**
 * Functionality: Executes the function `neo4jIntToNumber` for this module.
 * Parameters:
 * - value (unknown): input used by this function.
 * Output: number.
 */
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

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - options (Neo4jGraphStorageOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(options: Neo4jGraphStorageOptions) {
    this.driver = neo4j.driver(options.uri, neo4j.auth.basic(options.username, options.password));
    this.database = options.database;
    this.batchSize = options.batchSize ?? 100;
    this.autoFlush = options.autoFlush ?? true;
    this.onProfile = options.onProfile;
    this.sequence = options.seed ?? 0;
  }

    /**
   * Functionality: Executes the method `initialize` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `shutdown` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
async shutdown(): Promise<void> {
    await this.flush();
    await this.driver.close();
  }

    /**
   * Functionality: Executes the method `generateId` for this module.
   * Parameters:
   * - prefix (unknown): input used by this method.
   * Output: string.
   */
generateId(prefix = "id"): string {
    this.sequence += 1;
    return `${prefix}_${this.sequence}`;
  }

    /**
   * Functionality: Executes the method `putNode` for this module.
   * Parameters:
   * - node (GraphNode<TData>): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `getNode` for this module.
   * Parameters:
   * - id (string): input used by this method.
   * Output: Promise<GraphNode<TData> | undefined>.
   */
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

    /**
   * Functionality: Executes the method `deleteNode` for this module.
   * Parameters:
   * - id (string): input used by this method.
   * Output: Promise<boolean>.
   */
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

    /**
   * Functionality: Executes the method `findNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: Promise<GraphNode<TData>[]>.
   */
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

    /**
   * Functionality: Executes the method `putEdge` for this module.
   * Parameters:
   * - edge (GraphEdge<TData>): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `getEdge` for this module.
   * Parameters:
   * - id (string): input used by this method.
   * Output: Promise<GraphEdge<TData> | undefined>.
   */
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

    /**
   * Functionality: Executes the method `deleteEdge` for this module.
   * Parameters:
   * - id (string): input used by this method.
   * Output: Promise<boolean>.
   */
async deleteEdge(id: string): Promise<boolean> {
    const result = await this.runWrite(
      "delete_edge",
      "MATCH (e:GrapheEdge {id: $id}) WITH e LIMIT 1 DELETE e RETURN 1 AS deleted",
      { id }
    );

    return result.records.length > 0;
  }

    /**
   * Functionality: Executes the method `findOutgoing` for this module.
   * Parameters:
   * - from (string): input used by this method.
   * - type (string): input used by this method.
   * Output: Promise<GraphEdge<TData>[]>.
   */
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

    /**
   * Functionality: Executes the method `findIncoming` for this module.
   * Parameters:
   * - to (string): input used by this method.
   * - type (string): input used by this method.
   * Output: Promise<GraphEdge<TData>[]>.
   */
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

    /**
   * Functionality: Executes the method `estimateNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: Promise<number>.
   */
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

    /**
   * Functionality: Executes the method `exportSnapshot` for this module.
   * Parameters: none.
   * Output: Promise<GraphSnapshot>.
   */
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

    /**
   * Functionality: Executes the method `importSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `flush` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
async flush(): Promise<void> {
    if (this.pendingWrites.length === 0) {
      return;
    }

    while (this.pendingWrites.length > 0) {
      const batch = this.pendingWrites.splice(0, this.batchSize);
      await this.executeWriteBatch(batch);
    }
  }

    /**
   * Functionality: Executes the method `enqueueWrite` for this module.
   * Parameters:
   * - write (WriteOperation): input used by this method.
   * Output: no value (void).
   */
private enqueueWrite(write: WriteOperation): void {
    this.pendingWrites.push(write);
  }

    /**
   * Functionality: Executes the method `flushIfNeeded` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
private async flushIfNeeded(): Promise<void> {
    if (this.autoFlush || this.pendingWrites.length >= this.batchSize) {
      await this.flush();
    }
  }

    /**
   * Functionality: Executes the method `createSession` for this module.
   * Parameters: none.
   * Output: Session.
   */
private createSession(): Session {
    return this.driver.session({ database: this.database });
  }

    /**
   * Functionality: Executes the method `executeWriteBatch` for this module.
   * Parameters:
   * - batch (WriteOperation[]): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `runWrite` for this module.
   * Parameters:
   * - operation (string): input used by this method.
   * - query (string): input used by this method.
   * - params (Record<string, unknown>): input used by this method.
   * Output: the value inferred by implementation.
   */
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

    /**
   * Functionality: Executes the method `runRead` for this module.
   * Parameters:
   * - operation (string): input used by this method.
   * - query (string): input used by this method.
   * - params (Record<string, unknown>): input used by this method.
   * Output: the value inferred by implementation.
   */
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

    /**
   * Functionality: Executes the method `runTransactionQuery` for this module.
   * Parameters:
   * - transaction ({ run: (query: string, parameters?: Record<string, unknown>) => Promise<{ records: unknown[] }> }): input used by this method.
   * - operation (string): input used by this method.
   * - query (string): input used by this method.
   * - params (Record<string, unknown>): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `emitProfile` for this module.
   * Parameters:
   * - operation (string): input used by this method.
   * - query (string): input used by this method.
   * - startedAtMs (number): input used by this method.
   * - rowCount (number): input used by this method.
   * Output: no value (void).
   */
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

