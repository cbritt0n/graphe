/**
 * Module overview: packages\adapter-memory-graph\src\index.ts implements graphe source behavior for this module.
 */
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

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - initialSnapshot (GraphSnapshot): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(initialSnapshot?: GraphSnapshot) {
    if (initialSnapshot) {
      this.loadSnapshot(initialSnapshot);
    }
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
putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void {
    const previous = this.nodes.get(node.id);
    if (previous) {
      this.removeNodeFromLabelIndex(previous.id, previous.labels);
    }

    const cloned = this.cloneNode(node as GraphNode<Record<string, unknown>>);
    this.nodes.set(node.id, cloned);
    this.addNodeToLabelIndex(cloned.id, cloned.labels);
  }

    /**
   * Functionality: Executes the method `getNode` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * Output: GraphNode<TData> | undefined.
   */
getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined {
    const node = this.nodes.get(id);
    if (!node) {
      return undefined;
    }

    return this.cloneNode(node) as GraphNode<TData>;
  }

    /**
   * Functionality: Executes the method `deleteNode` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * Output: boolean.
   */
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

    /**
   * Functionality: Executes the method `findNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: GraphNode<TData>[].
   */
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

    /**
   * Functionality: Executes the method `putEdge` for this module.
   * Parameters:
   * - edge (GraphEdge<TData>): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `getEdge` for this module.
   * Parameters:
   * - id (EdgeId): input used by this method.
   * Output: GraphEdge<TData> | undefined.
   */
getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined {
    const edge = this.edges.get(id);
    if (!edge) {
      return undefined;
    }

    return this.cloneEdge(edge) as GraphEdge<TData>;
  }

    /**
   * Functionality: Executes the method `deleteEdge` for this module.
   * Parameters:
   * - id (EdgeId): input used by this method.
   * Output: boolean.
   */
deleteEdge(id: EdgeId): boolean {
    const edge = this.edges.get(id);
    if (!edge) {
      return false;
    }

    this.removeEdgeFromIndex(edge);
    return this.edges.delete(id);
  }

    /**
   * Functionality: Executes the method `findOutgoing` for this module.
   * Parameters:
   * - from (NodeId): input used by this method.
   * - type (string): input used by this method.
   * Output: GraphEdge<TData>[].
   */
findOutgoing<TData = Record<string, unknown>>(from: NodeId, type?: string): GraphEdge<TData>[] {
    const edgeIds = this.outgoingIndex.get(from);
    if (!edgeIds || edgeIds.size === 0) {
      return [];
    }

    return this.collectEdges(edgeIds, type);
  }

    /**
   * Functionality: Executes the method `findIncoming` for this module.
   * Parameters:
   * - to (NodeId): input used by this method.
   * - type (string): input used by this method.
   * Output: GraphEdge<TData>[].
   */
findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[] {
    const edgeIds = this.incomingIndex.get(to);
    if (!edgeIds || edgeIds.size === 0) {
      return [];
    }

    return this.collectEdges(edgeIds, type);
  }

    /**
   * Functionality: Executes the method `estimateNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: number | undefined.
   */
estimateNodesByLabel(label: string): number | undefined {
    return this.labelIndex.get(label)?.size ?? 0;
  }

    /**
   * Functionality: Executes the method `toSnapshot` for this module.
   * Parameters: none.
   * Output: GraphSnapshot.
   */
toSnapshot(): GraphSnapshot {
    return {
      sequence: this.sequence,
      nodes: Array.from(this.nodes.values()).map((node) => this.cloneNode(node)),
      edges: Array.from(this.edges.values()).map((edge) => this.cloneEdge(edge))
    };
  }

    /**
   * Functionality: Executes the method `exportSnapshot` for this module.
   * Parameters: none.
   * Output: GraphSnapshot.
   */
exportSnapshot(): GraphSnapshot {
    return this.toSnapshot();
  }

    /**
   * Functionality: Executes the method `loadSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `importSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): input used by this method.
   * Output: no value (void).
   */
importSnapshot(snapshot: GraphSnapshot): void {
    this.loadSnapshot(snapshot);
  }

    /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
clear(): void {
    this.nodes.clear();
    this.edges.clear();
    this.labelIndex.clear();
    this.outgoingIndex.clear();
    this.incomingIndex.clear();
    this.sequence = 0;
  }

    /**
   * Functionality: Executes the method `collectEdges` for this module.
   * Parameters:
   * - edgeIds (Set<EdgeId>): input used by this method.
   * - type (string): input used by this method.
   * Output: GraphEdge<TData>[].
   */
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

    /**
   * Functionality: Executes the method `addNodeToLabelIndex` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * - labels (string[]): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `removeNodeFromLabelIndex` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * - labels (string[]): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `addEdgeToIndex` for this module.
   * Parameters:
   * - edge (GraphEdge<Record<string, unknown>>): input used by this method.
   * Output: no value (void).
   */
private addEdgeToIndex(edge: GraphEdge<Record<string, unknown>>): void {
    this.addEdgeIdToMap(this.outgoingIndex, edge.from, edge.id);
    this.addEdgeIdToMap(this.incomingIndex, edge.to, edge.id);
  }

    /**
   * Functionality: Executes the method `removeEdgeFromIndex` for this module.
   * Parameters:
   * - edge (GraphEdge<Record<string, unknown>>): input used by this method.
   * Output: no value (void).
   */
private removeEdgeFromIndex(edge: GraphEdge<Record<string, unknown>>): void {
    this.removeEdgeIdFromMap(this.outgoingIndex, edge.from, edge.id);
    this.removeEdgeIdFromMap(this.incomingIndex, edge.to, edge.id);
  }

    /**
   * Functionality: Executes the method `addEdgeIdToMap` for this module.
   * Parameters:
   * - index (Map<NodeId, Set<EdgeId>>): input used by this method.
   * - nodeId (NodeId): input used by this method.
   * - edgeId (EdgeId): input used by this method.
   * Output: no value (void).
   */
private addEdgeIdToMap(index: Map<NodeId, Set<EdgeId>>, nodeId: NodeId, edgeId: EdgeId): void {
    const ids = index.get(nodeId);
    if (ids) {
      ids.add(edgeId);
    } else {
      index.set(nodeId, new Set([edgeId]));
    }
  }

    /**
   * Functionality: Executes the method `removeEdgeIdFromMap` for this module.
   * Parameters:
   * - index (Map<NodeId, Set<EdgeId>>): input used by this method.
   * - nodeId (NodeId): input used by this method.
   * - edgeId (EdgeId): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `cloneNode` for this module.
   * Parameters:
   * - node (GraphNode<TData>): input used by this method.
   * Output: GraphNode<TData>.
   */
private cloneNode<TData = Record<string, unknown>>(node: GraphNode<TData>): GraphNode<TData> {
    return {
      id: node.id,
      labels: [...node.labels],
      data: this.cloneRecord(node.data)
    };
  }

    /**
   * Functionality: Executes the method `cloneEdge` for this module.
   * Parameters:
   * - edge (GraphEdge<TData>): input used by this method.
   * Output: GraphEdge<TData>.
   */
private cloneEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): GraphEdge<TData> {
    return {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      type: edge.type,
      data: this.cloneRecord(edge.data)
    };
  }

    /**
   * Functionality: Executes the method `cloneRecord` for this module.
   * Parameters:
   * - value (TData): input used by this method.
   * Output: TData.
   */
private cloneRecord<TData>(value: TData): TData {
    return JSON.parse(JSON.stringify(value)) as TData;
  }
}

