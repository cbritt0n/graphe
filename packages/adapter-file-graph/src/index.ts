/**
 * Module overview: packages\adapter-file-graph\src\index.ts implements graphe source behavior for this module.
 */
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

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - options (PersistentFileGraphStorageOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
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

    /**
   * Functionality: Executes the method `generateId` for this module.
   * Parameters:
   * - prefix (string): input used by this method.
   * Output: string.
   */
generateId(prefix?: string): string {
    return this.inMemory.generateId(prefix);
  }

    /**
   * Functionality: Executes the method `putNode` for this module.
   * Parameters:
   * - node (GraphNode<TData>): input used by this method.
   * Output: no value (void).
   */
putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void {
    this.inMemory.putNode(node);
    this.flushIfNeeded();
  }

    /**
   * Functionality: Executes the method `getNode` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * Output: GraphNode<TData> | undefined.
   */
getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined {
    return this.inMemory.getNode<TData>(id);
  }

    /**
   * Functionality: Executes the method `deleteNode` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * Output: boolean.
   */
deleteNode(id: NodeId): boolean {
    const removed = this.inMemory.deleteNode(id);
    if (removed) {
      this.flushIfNeeded();
    }

    return removed;
  }

    /**
   * Functionality: Executes the method `findNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: GraphNode<TData>[].
   */
findNodesByLabel<TData = Record<string, unknown>>(label: string): GraphNode<TData>[] {
    return this.inMemory.findNodesByLabel<TData>(label);
  }

    /**
   * Functionality: Executes the method `putEdge` for this module.
   * Parameters:
   * - edge (GraphEdge<TData>): input used by this method.
   * Output: no value (void).
   */
putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): void {
    this.inMemory.putEdge(edge);
    this.flushIfNeeded();
  }

    /**
   * Functionality: Executes the method `getEdge` for this module.
   * Parameters:
   * - id (EdgeId): input used by this method.
   * Output: GraphEdge<TData> | undefined.
   */
getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined {
    return this.inMemory.getEdge<TData>(id);
  }

    /**
   * Functionality: Executes the method `deleteEdge` for this module.
   * Parameters:
   * - id (EdgeId): input used by this method.
   * Output: boolean.
   */
deleteEdge(id: EdgeId): boolean {
    const removed = this.inMemory.deleteEdge(id);
    if (removed) {
      this.flushIfNeeded();
    }

    return removed;
  }

    /**
   * Functionality: Executes the method `findOutgoing` for this module.
   * Parameters:
   * - from (NodeId): input used by this method.
   * - type (string): input used by this method.
   * Output: GraphEdge<TData>[].
   */
findOutgoing<TData = Record<string, unknown>>(from: NodeId, type?: string): GraphEdge<TData>[] {
    return this.inMemory.findOutgoing<TData>(from, type);
  }

    /**
   * Functionality: Executes the method `findIncoming` for this module.
   * Parameters:
   * - to (NodeId): input used by this method.
   * - type (string): input used by this method.
   * Output: GraphEdge<TData>[].
   */
findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[] {
    return this.inMemory.findIncoming<TData>(to, type);
  }

    /**
   * Functionality: Executes the method `estimateNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: number | undefined.
   */
estimateNodesByLabel(label: string): number | undefined {
    return this.inMemory.estimateNodesByLabel(label);
  }

    /**
   * Functionality: Executes the method `exportSnapshot` for this module.
   * Parameters: none.
   * Output: GraphSnapshot.
   */
exportSnapshot(): GraphSnapshot {
    return this.inMemory.exportSnapshot();
  }

    /**
   * Functionality: Executes the method `importSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): input used by this method.
   * Output: no value (void).
   */
importSnapshot(snapshot: GraphSnapshot): void {
    this.inMemory.importSnapshot(snapshot);
    this.flushIfNeeded();
  }

    /**
   * Functionality: Executes the method `reload` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `flush` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
flush(): void {
    const directory = path.dirname(this.filePath);
    fs.mkdirSync(directory, { recursive: true });

    const serialized = JSON.stringify(this.inMemory.toSnapshot(), null, this.prettyPrint ? 2 : undefined);
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, serialized, "utf8");
    fs.renameSync(tempPath, this.filePath);
  }

    /**
   * Functionality: Executes the method `flushIfNeeded` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
private flushIfNeeded(): void {
    if (this.flushMode === "eager") {
      this.flush();
    }
  }
}

