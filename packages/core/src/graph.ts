/**
 * Module overview: packages\core\src\graph.ts implements graphe source behavior for this module.
 */
export type NodeId = string;
export type EdgeId = string;

export interface GraphNode<TData = Record<string, unknown>> {
  id: NodeId;
  labels: string[];
  data: TData;
}

export interface GraphEdge<TData = Record<string, unknown>> {
  id: EdgeId;
  from: NodeId;
  to: NodeId;
  type: string;
  data: TData;
}

export interface GraphSnapshot {
  sequence: number;
  nodes: GraphNode<Record<string, unknown>>[];
  edges: GraphEdge<Record<string, unknown>>[];
}

export interface GraphStorageStats {
  estimateNodesByLabel(label: string): number | undefined;
}

export interface GraphSnapshotStore {
  exportSnapshot(): GraphSnapshot;
  importSnapshot(snapshot: GraphSnapshot): void;
}

export interface GraphStorage {
  generateId(prefix?: string): string;

  putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void;
  getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined;
  deleteNode(id: NodeId): boolean;
  findNodesByLabel<TData = Record<string, unknown>>(label: string): GraphNode<TData>[];

  putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): void;
  getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined;
  deleteEdge(id: EdgeId): boolean;
  findOutgoing<TData = Record<string, unknown>>(from: NodeId, type?: string): GraphEdge<TData>[];
  findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[];
}

