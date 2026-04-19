import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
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
import * as fs from "node:fs";
import * as path from "node:path";

export type FlushMode = "manual" | "eager";

export interface PersistentFileGraphStorageOptions {
  filePath: string;
  flushMode?: FlushMode;
  prettyPrint?: boolean;
  createIfMissing?: boolean;
}

export class PersistentFileGraphStorage implements GraphStorage, GraphStorageStats, GraphSnapshotStore {
  private readonly inMemory: InMemoryGraphStorage;
  private readonly flushMode: FlushMode;
  private readonly prettyPrint: boolean;
  private readonly filePath: string;

  constructor(options: PersistentFileGraphStorageOptions) {
    this.filePath = options.filePath;
    this.flushMode = options.flushMode ?? "eager";
    this.prettyPrint = options.prettyPrint ?? false;
    this.inMemory = new InMemoryGraphStorage();

    this.reload();

    if (options.createIfMissing !== false && !fs.existsSync(this.filePath)) {
      this.flush();
    }
  }

  generateId(prefix?: string): string {
    return this.inMemory.generateId(prefix);
  }

  putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void {
    this.inMemory.putNode(node);
    this.flushIfNeeded();
  }

  getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined {
    return this.inMemory.getNode<TData>(id);
  }

  deleteNode(id: NodeId): boolean {
    const removed = this.inMemory.deleteNode(id);
    if (removed) {
      this.flushIfNeeded();
    }

    return removed;
  }

  findNodesByLabel<TData = Record<string, unknown>>(label: string): GraphNode<TData>[] {
    return this.inMemory.findNodesByLabel<TData>(label);
  }

  putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): void {
    this.inMemory.putEdge(edge);
    this.flushIfNeeded();
  }

  getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined {
    return this.inMemory.getEdge<TData>(id);
  }

  deleteEdge(id: EdgeId): boolean {
    const removed = this.inMemory.deleteEdge(id);
    if (removed) {
      this.flushIfNeeded();
    }

    return removed;
  }

  findOutgoing<TData = Record<string, unknown>>(from: NodeId, type?: string): GraphEdge<TData>[] {
    return this.inMemory.findOutgoing<TData>(from, type);
  }

  findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[] {
    return this.inMemory.findIncoming<TData>(to, type);
  }

  estimateNodesByLabel(label: string): number | undefined {
    return this.inMemory.estimateNodesByLabel(label);
  }

  exportSnapshot(): GraphSnapshot {
    return this.inMemory.exportSnapshot();
  }

  importSnapshot(snapshot: GraphSnapshot): void {
    this.inMemory.importSnapshot(snapshot);
    this.flushIfNeeded();
  }

  reload(): void {
    if (!fs.existsSync(this.filePath)) {
      this.inMemory.clear();
      return;
    }

    const raw = fs.readFileSync(this.filePath, "utf8").trim();
    if (raw.length === 0) {
      this.inMemory.clear();
      return;
    }

    const parsed = JSON.parse(raw) as ReturnType<InMemoryGraphStorage["toSnapshot"]>;
    this.inMemory.loadSnapshot(parsed);
  }

  flush(): void {
    const directory = path.dirname(this.filePath);
    fs.mkdirSync(directory, { recursive: true });

    const serialized = JSON.stringify(this.inMemory.toSnapshot(), null, this.prettyPrint ? 2 : undefined);
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, serialized, "utf8");
    fs.renameSync(tempPath, this.filePath);
  }

  private flushIfNeeded(): void {
    if (this.flushMode === "eager") {
      this.flush();
    }
  }
}
