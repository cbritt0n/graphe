/**
 * Module overview: packages\adapter-neo4j\src\sync-async-bridge.ts implements graphe source behavior for this module.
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
import type { AsyncGraphSnapshotStore, AsyncGraphStorage } from "./types";

type BridgeOperation =
  | { type: "putNode"; node: GraphNode<Record<string, unknown>> }
  | { type: "deleteNode"; nodeId: string }
  | { type: "putEdge"; edge: GraphEdge<Record<string, unknown>> }
  | { type: "deleteEdge"; edgeId: string }
  | { type: "importSnapshot"; snapshot: GraphSnapshot };

export interface SyncAsyncGraphBridgeOptions {
  autoFlush?: "manual" | "every-write";
  maxPendingOperations?: number;
  failOnAsyncError?: boolean;
  initialSnapshot?: GraphSnapshot;
}

/**
 * Functionality: Executes the function `cloneNode` for this module.
 * Parameters:
 * - node (GraphNode<TData>): input used by this function.
 * Output: GraphNode<TData>.
 */
function cloneNode<TData = Record<string, unknown>>(node: GraphNode<TData>): GraphNode<TData> {
  return {
    id: node.id,
    labels: [...node.labels],
    data: JSON.parse(JSON.stringify(node.data)) as TData
  };
}

/**
 * Functionality: Executes the function `cloneEdge` for this module.
 * Parameters:
 * - edge (GraphEdge<TData>): input used by this function.
 * Output: GraphEdge<TData>.
 */
function cloneEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): GraphEdge<TData> {
  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    type: edge.type,
    data: JSON.parse(JSON.stringify(edge.data)) as TData
  };
}

/**
 * Functionality: Executes the function `asError` for this module.
 * Parameters:
 * - value (unknown): input used by this function.
 * Output: Error.
 */
function asError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }

  return new Error(String(value));
}

/**
 * Functionality: Executes the function `isAsyncGraphSnapshotStore` for this module.
 * Parameters:
 * - storage (AsyncGraphStorage): input used by this function.
 * Output: storage is AsyncGraphStorage & AsyncGraphSnapshotStore.
 */
function isAsyncGraphSnapshotStore(storage: AsyncGraphStorage): storage is AsyncGraphStorage & AsyncGraphSnapshotStore {
  const candidate = storage as Partial<AsyncGraphSnapshotStore>;
  return typeof candidate.exportSnapshot === "function" && typeof candidate.importSnapshot === "function";
}

export class SyncAsyncGraphBridge implements GraphStorage, GraphStorageStats, GraphSnapshotStore {
  private readonly mirror: InMemoryGraphStorage;
  private readonly autoFlush: "manual" | "every-write";
  private readonly maxPendingOperations: number;
  private readonly failOnAsyncError: boolean;

  private readonly pending: BridgeOperation[] = [];
  private inflightFlush: Promise<void> | undefined;
  private lastAsyncError: Error | undefined;

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - backend (AsyncGraphStorage): input used by this constructor.
   * - options (SyncAsyncGraphBridgeOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(
    private readonly backend: AsyncGraphStorage,
    options: SyncAsyncGraphBridgeOptions = {}
  ) {
    this.mirror = new InMemoryGraphStorage(options.initialSnapshot);
    this.autoFlush = options.autoFlush ?? "manual";
    this.maxPendingOperations = options.maxPendingOperations ?? 5000;
    this.failOnAsyncError = options.failOnAsyncError ?? true;
  }

    /**
   * Functionality: Executes the method `generateId` for this module.
   * Parameters:
   * - prefix (string): input used by this method.
   * Output: string.
   */
generateId(prefix?: string): string {
    this.ensureHealthy();
    return this.mirror.generateId(prefix);
  }

    /**
   * Functionality: Executes the method `putNode` for this module.
   * Parameters:
   * - node (GraphNode<TData>): input used by this method.
   * Output: no value (void).
   */
putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void {
    this.ensureHealthy();

    const cloned = cloneNode(node as GraphNode<Record<string, unknown>>);
    this.mirror.putNode(cloned);
    this.enqueue({ type: "putNode", node: cloned });
  }

    /**
   * Functionality: Executes the method `getNode` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * Output: GraphNode<TData> | undefined.
   */
getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined {
    this.ensureHealthy();
    return this.mirror.getNode<TData>(id);
  }

    /**
   * Functionality: Executes the method `deleteNode` for this module.
   * Parameters:
   * - id (NodeId): input used by this method.
   * Output: boolean.
   */
deleteNode(id: NodeId): boolean {
    this.ensureHealthy();

    const removed = this.mirror.deleteNode(id);
    if (removed) {
      this.enqueue({ type: "deleteNode", nodeId: id });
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
    this.ensureHealthy();
    return this.mirror.findNodesByLabel<TData>(label);
  }

    /**
   * Functionality: Executes the method `putEdge` for this module.
   * Parameters:
   * - edge (GraphEdge<TData>): input used by this method.
   * Output: no value (void).
   */
putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): void {
    this.ensureHealthy();

    const cloned = cloneEdge(edge as GraphEdge<Record<string, unknown>>);
    this.mirror.putEdge(cloned);
    this.enqueue({ type: "putEdge", edge: cloned });
  }

    /**
   * Functionality: Executes the method `getEdge` for this module.
   * Parameters:
   * - id (EdgeId): input used by this method.
   * Output: GraphEdge<TData> | undefined.
   */
getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined {
    this.ensureHealthy();
    return this.mirror.getEdge<TData>(id);
  }

    /**
   * Functionality: Executes the method `deleteEdge` for this module.
   * Parameters:
   * - id (EdgeId): input used by this method.
   * Output: boolean.
   */
deleteEdge(id: EdgeId): boolean {
    this.ensureHealthy();

    const removed = this.mirror.deleteEdge(id);
    if (removed) {
      this.enqueue({ type: "deleteEdge", edgeId: id });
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
    this.ensureHealthy();
    return this.mirror.findOutgoing<TData>(from, type);
  }

    /**
   * Functionality: Executes the method `findIncoming` for this module.
   * Parameters:
   * - to (NodeId): input used by this method.
   * - type (string): input used by this method.
   * Output: GraphEdge<TData>[].
   */
findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[] {
    this.ensureHealthy();
    return this.mirror.findIncoming<TData>(to, type);
  }

    /**
   * Functionality: Executes the method `estimateNodesByLabel` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: number | undefined.
   */
estimateNodesByLabel(label: string): number | undefined {
    this.ensureHealthy();
    return this.mirror.estimateNodesByLabel(label);
  }

    /**
   * Functionality: Executes the method `exportSnapshot` for this module.
   * Parameters: none.
   * Output: GraphSnapshot.
   */
exportSnapshot(): GraphSnapshot {
    this.ensureHealthy();
    return this.mirror.exportSnapshot();
  }

    /**
   * Functionality: Executes the method `importSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): input used by this method.
   * Output: no value (void).
   */
importSnapshot(snapshot: GraphSnapshot): void {
    this.ensureHealthy();

    this.mirror.importSnapshot(snapshot);
    this.enqueue({ type: "importSnapshot", snapshot: this.mirror.exportSnapshot() });
  }

    /**
   * Functionality: Executes the method `hydrateFromBackend` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
async hydrateFromBackend(): Promise<void> {
    this.ensureHealthy();

    if (!isAsyncGraphSnapshotStore(this.backend)) {
      throw new Error("Backend does not support snapshot export; hydrateFromBackend is unavailable.");
    }

    const snapshot = await this.backend.exportSnapshot();
    this.mirror.importSnapshot(snapshot);
    this.pending.length = 0;
  }

    /**
   * Functionality: Executes the method `flush` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
async flush(): Promise<void> {
    this.ensureHealthy();

    if (this.inflightFlush) {
      return this.inflightFlush;
    }

    if (this.pending.length === 0) {
      return;
    }

    const batch = this.pending.splice(0, this.pending.length);
    this.inflightFlush = this.applyBatch(batch)
      .catch((error) => {
        const normalized = asError(error);
        this.lastAsyncError = normalized;
        if (this.failOnAsyncError) {
          throw normalized;
        }
      })
      .finally(() => {
        this.inflightFlush = undefined;
      });

    return this.inflightFlush;
  }

    /**
   * Functionality: Executes the method `awaitIdle` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
async awaitIdle(): Promise<void> {
    if (this.inflightFlush) {
      await this.inflightFlush;
    }
  }

    /**
   * Functionality: Executes the method `getPendingOperationCount` for this module.
   * Parameters: none.
   * Output: number.
   */
getPendingOperationCount(): number {
    return this.pending.length;
  }

    /**
   * Functionality: Executes the method `enqueue` for this module.
   * Parameters:
   * - operation (BridgeOperation): input used by this method.
   * Output: no value (void).
   */
private enqueue(operation: BridgeOperation): void {
    this.pending.push(operation);

    if (this.pending.length > this.maxPendingOperations) {
      throw new Error(
        `SyncAsyncGraphBridge pending operation limit exceeded: ${this.pending.length} > ${this.maxPendingOperations}`
      );
    }

    if (this.autoFlush === "every-write") {
      void this.flush();
    }
  }

    /**
   * Functionality: Executes the method `applyBatch` for this module.
   * Parameters:
   * - batch (BridgeOperation[]): input used by this method.
   * Output: no value (void).
   */
private async applyBatch(batch: BridgeOperation[]): Promise<void> {
    for (const operation of batch) {
      switch (operation.type) {
        case "putNode":
          await this.backend.putNode(operation.node);
          break;
        case "deleteNode":
          await this.backend.deleteNode(operation.nodeId);
          break;
        case "putEdge":
          await this.backend.putEdge(operation.edge);
          break;
        case "deleteEdge":
          await this.backend.deleteEdge(operation.edgeId);
          break;
        case "importSnapshot":
          if (!isAsyncGraphSnapshotStore(this.backend)) {
            throw new Error("Backend does not support snapshot import required by bridge importSnapshot.");
          }

          await this.backend.importSnapshot(operation.snapshot);
          break;
        default:
          throw new Error("Unhandled bridge operation.");
      }
    }
  }

    /**
   * Functionality: Executes the method `ensureHealthy` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
private ensureHealthy(): void {
    if (this.failOnAsyncError && this.lastAsyncError) {
      throw new Error(`Bridge is unhealthy due to async backend error: ${this.lastAsyncError.message}`);
    }
  }
}

