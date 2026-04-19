import type {
  EdgeId,
  GraphEdge,
  GraphNode,
  GraphSnapshot,
  GraphSnapshotStore,
  GraphStorage,
  GraphStorageStats,
  NodeId
} from "@graphe/core";

export class InMemoryGraphStorage implements GraphStorage, GraphStorageStats, GraphSnapshotStore {
  private readonly nodes = new Map<NodeId, GraphNode<Record<string, unknown>>>();
  private readonly edges = new Map<EdgeId, GraphEdge<Record<string, unknown>>>();
  private readonly labelIndex = new Map<string, Set<NodeId>>();
  private readonly outgoingIndex = new Map<NodeId, Set<EdgeId>>();
  private readonly incomingIndex = new Map<NodeId, Set<EdgeId>>();
  private sequence = 0;

  constructor(initialSnapshot?: GraphSnapshot) {
    if (initialSnapshot) {
      this.loadSnapshot(initialSnapshot);
    }
  }

  generateId(prefix = "id"): string {
    this.sequence += 1;
    return `${prefix}_${this.sequence}`;
  }

  putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void {
    const previous = this.nodes.get(node.id);
    if (previous) {
      this.removeNodeFromLabelIndex(previous.id, previous.labels);
    }

    const cloned = this.cloneNode(node as GraphNode<Record<string, unknown>>);
    this.nodes.set(node.id, cloned);
    this.addNodeToLabelIndex(cloned.id, cloned.labels);
  }

  getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined {
    const node = this.nodes.get(id);
    if (!node) {
      return undefined;
    }

    return this.cloneNode(node) as GraphNode<TData>;
  }

  deleteNode(id: NodeId): boolean {
    const existingNode = this.nodes.get(id);
    if (!existingNode) {
      return false;
    }

    this.removeNodeFromLabelIndex(existingNode.id, existingNode.labels);

    const connectedEdgeIds = new Set<EdgeId>();
    for (const edgeId of this.outgoingIndex.get(id) ?? []) {
      connectedEdgeIds.add(edgeId);
    }

    for (const edgeId of this.incomingIndex.get(id) ?? []) {
      connectedEdgeIds.add(edgeId);
    }

    for (const edgeId of connectedEdgeIds) {
      this.deleteEdge(edgeId);
    }

    const deleted = this.nodes.delete(id);
    this.outgoingIndex.delete(id);
    this.incomingIndex.delete(id);

    return true;
  }

  findNodesByLabel<TData = Record<string, unknown>>(label: string): GraphNode<TData>[] {
    const ids = this.labelIndex.get(label);
    if (!ids || ids.size === 0) {
      return [];
    }

    const matches: GraphNode<TData>[] = [];
    for (const id of ids) {
      const node = this.nodes.get(id);
      if (node) {
        matches.push(this.cloneNode(node) as GraphNode<TData>);
      }
    }

    return matches;
  }

  putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): void {
    if (!this.nodes.has(edge.from)) {
      throw new Error(`Cannot create edge ${edge.id}: source node ${edge.from} does not exist.`);
    }

    if (!this.nodes.has(edge.to)) {
      throw new Error(`Cannot create edge ${edge.id}: target node ${edge.to} does not exist.`);
    }

    const existing = this.edges.get(edge.id);
    if (existing) {
      this.removeEdgeFromIndex(existing);
    }

    const cloned = this.cloneEdge(edge as GraphEdge<Record<string, unknown>>);
    this.edges.set(edge.id, cloned);
    this.addEdgeToIndex(cloned);
  }

  getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined {
    const edge = this.edges.get(id);
    if (!edge) {
      return undefined;
    }

    return this.cloneEdge(edge) as GraphEdge<TData>;
  }

  deleteEdge(id: EdgeId): boolean {
    const edge = this.edges.get(id);
    if (!edge) {
      return false;
    }

    this.removeEdgeFromIndex(edge);
    return this.edges.delete(id);
  }

  findOutgoing<TData = Record<string, unknown>>(from: NodeId, type?: string): GraphEdge<TData>[] {
    const edgeIds = this.outgoingIndex.get(from);
    if (!edgeIds || edgeIds.size === 0) {
      return [];
    }

    return this.collectEdges(edgeIds, type);
  }

  findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[] {
    const edgeIds = this.incomingIndex.get(to);
    if (!edgeIds || edgeIds.size === 0) {
      return [];
    }

    return this.collectEdges(edgeIds, type);
  }

  estimateNodesByLabel(label: string): number | undefined {
    return this.labelIndex.get(label)?.size ?? 0;
  }

  toSnapshot(): GraphSnapshot {
    return {
      sequence: this.sequence,
      nodes: Array.from(this.nodes.values()).map((node) => this.cloneNode(node)),
      edges: Array.from(this.edges.values()).map((edge) => this.cloneEdge(edge))
    };
  }

  exportSnapshot(): GraphSnapshot {
    return this.toSnapshot();
  }

  loadSnapshot(snapshot: GraphSnapshot): void {
    this.clear();
    this.sequence = snapshot.sequence;

    for (const node of snapshot.nodes) {
      this.putNode(node);
    }

    for (const edge of snapshot.edges) {
      this.putEdge(edge);
    }
  }

  importSnapshot(snapshot: GraphSnapshot): void {
    this.loadSnapshot(snapshot);
  }

  clear(): void {
    this.nodes.clear();
    this.edges.clear();
    this.labelIndex.clear();
    this.outgoingIndex.clear();
    this.incomingIndex.clear();
    this.sequence = 0;
  }

  private collectEdges<TData = Record<string, unknown>>(edgeIds: Set<EdgeId>, type?: string): GraphEdge<TData>[] {
    const matches: GraphEdge<Record<string, unknown>>[] = [];

    for (const edgeId of edgeIds) {
      const edge = this.edges.get(edgeId);
      if (edge && (!type || edge.type === type)) {
        matches.push(this.cloneEdge(edge));
      }
    }

    return matches as GraphEdge<TData>[];
  }

  private addNodeToLabelIndex(id: NodeId, labels: string[]): void {
    for (const label of labels) {
      const ids = this.labelIndex.get(label);
      if (ids) {
        ids.add(id);
      } else {
        this.labelIndex.set(label, new Set([id]));
      }
    }
  }

  private removeNodeFromLabelIndex(id: NodeId, labels: string[]): void {
    for (const label of labels) {
      const ids = this.labelIndex.get(label);
      if (!ids) {
        continue;
      }

      ids.delete(id);
      if (ids.size === 0) {
        this.labelIndex.delete(label);
      }
    }
  }

  private addEdgeToIndex(edge: GraphEdge<Record<string, unknown>>): void {
    this.addEdgeIdToMap(this.outgoingIndex, edge.from, edge.id);
    this.addEdgeIdToMap(this.incomingIndex, edge.to, edge.id);
  }

  private removeEdgeFromIndex(edge: GraphEdge<Record<string, unknown>>): void {
    this.removeEdgeIdFromMap(this.outgoingIndex, edge.from, edge.id);
    this.removeEdgeIdFromMap(this.incomingIndex, edge.to, edge.id);
  }

  private addEdgeIdToMap(index: Map<NodeId, Set<EdgeId>>, nodeId: NodeId, edgeId: EdgeId): void {
    const ids = index.get(nodeId);
    if (ids) {
      ids.add(edgeId);
    } else {
      index.set(nodeId, new Set([edgeId]));
    }
  }

  private removeEdgeIdFromMap(index: Map<NodeId, Set<EdgeId>>, nodeId: NodeId, edgeId: EdgeId): void {
    const ids = index.get(nodeId);
    if (!ids) {
      return;
    }

    ids.delete(edgeId);
    if (ids.size === 0) {
      index.delete(nodeId);
    }
  }

  private cloneNode<TData = Record<string, unknown>>(node: GraphNode<TData>): GraphNode<TData> {
    return {
      id: node.id,
      labels: [...node.labels],
      data: this.cloneRecord(node.data)
    };
  }

  private cloneEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): GraphEdge<TData> {
    return {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      type: edge.type,
      data: this.cloneRecord(edge.data)
    };
  }

  private cloneRecord<TData>(value: TData): TData {
    return JSON.parse(JSON.stringify(value)) as TData;
  }
}
