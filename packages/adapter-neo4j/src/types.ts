/**
 * Module overview: packages\adapter-neo4j\src\types.ts implements graphe source behavior for this module.
 */
import type { GraphEdge, GraphNode, GraphSnapshot } from "@graphe/core";

export interface AsyncGraphStorage {
  generateId(prefix?: string): string;

  putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): Promise<void>;
  getNode<TData = Record<string, unknown>>(id: string): Promise<GraphNode<TData> | undefined>;
  deleteNode(id: string): Promise<boolean>;
  findNodesByLabel<TData = Record<string, unknown>>(label: string): Promise<GraphNode<TData>[]>;

  putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): Promise<void>;
  getEdge<TData = Record<string, unknown>>(id: string): Promise<GraphEdge<TData> | undefined>;
  deleteEdge(id: string): Promise<boolean>;
  findOutgoing<TData = Record<string, unknown>>(from: string, type?: string): Promise<GraphEdge<TData>[]>;
  findIncoming<TData = Record<string, unknown>>(to: string, type?: string): Promise<GraphEdge<TData>[]>;
}

export interface AsyncGraphStorageStats {
  estimateNodesByLabel(label: string): Promise<number | undefined>;
}

export interface AsyncGraphSnapshotStore {
  exportSnapshot(): Promise<GraphSnapshot>;
  importSnapshot(snapshot: GraphSnapshot): Promise<void>;
}

export interface Neo4jProfileEvent {
  operation: string;
  query: string;
  durationMs: number;
  rowCount: number;
  timestamp: string;
}

export interface Neo4jGraphStorageOptions {
  uri: string;
  username: string;
  password: string;
  database?: string;
  batchSize?: number;
  autoFlush?: boolean;
  seed?: number;
  onProfile?: (event: Neo4jProfileEvent) => void;
}

