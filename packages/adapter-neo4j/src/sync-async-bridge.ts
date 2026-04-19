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

function cloneNode<TData = Record<string, unknown>>(node: GraphNode<TData>): GraphNode<TData> {
  return {
    id: node.id,
    labels: [...node.labels],
    data: JSON.parse(JSON.stringify(node.data)) as TData
  };
}

function cloneEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): GraphEdge<TData> {
  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    type: edge.type,
    data: JSON.parse(JSON.stringify(edge.data)) as TData
  };
}

function asError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }

  return new Error(String(value));
}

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

  constructor(
    private readonly backend: AsyncGraphStorage,
    options: SyncAsyncGraphBridgeOptions = {}
  ) {
    this.mirror = new InMemoryGraphStorage(options.initialSnapshot);
    this.autoFlush = options.autoFlush ?? "manual";
    this.maxPendingOperations = options.maxPendingOperations ?? 5000;
    this.failOnAsyncError = options.failOnAsyncError ?? true;
  }

  generateId(prefix?: string): string {
    this.ensureHealthy();
    return this.mirror.generateId(prefix);
  }

  putNode<TData = Record<string, unknown>>(node: GraphNode<TData>): void {
    this.ensureHealthy();

    const cloned = cloneNode(node as GraphNode<Record<string, unknown>>);
    this.mirror.putNode(cloned);
    this.enqueue({ type: "putNode", node: cloned });
  }

  getNode<TData = Record<string, unknown>>(id: NodeId): GraphNode<TData> | undefined {
    this.ensureHealthy();
    return this.mirror.getNode<TData>(id);
  }

  deleteNode(id: NodeId): boolean {
    this.ensureHealthy();

    const removed = this.mirror.deleteNode(id);
    if (removed) {
      this.enqueue({ type: "deleteNode", nodeId: id });
    }

    return removed;
  }

  findNodesByLabel<TData = Record<string, unknown>>(label: string): GraphNode<TData>[] {
    this.ensureHealthy();
    return this.mirror.findNodesByLabel<TData>(label);
  }

  putEdge<TData = Record<string, unknown>>(edge: GraphEdge<TData>): void {
    this.ensureHealthy();

    const cloned = cloneEdge(edge as GraphEdge<Record<string, unknown>>);
    this.mirror.putEdge(cloned);
    this.enqueue({ type: "putEdge", edge: cloned });
  }

  getEdge<TData = Record<string, unknown>>(id: EdgeId): GraphEdge<TData> | undefined {
    this.ensureHealthy();
    return this.mirror.getEdge<TData>(id);
  }

  deleteEdge(id: EdgeId): boolean {
    this.ensureHealthy();

    const removed = this.mirror.deleteEdge(id);
    if (removed) {
      this.enqueue({ type: "deleteEdge", edgeId: id });
    }

    return removed;
  }

  findOutgoing<TData = Record<string, unknown>>(from: NodeId, type?: string): GraphEdge<TData>[] {
    this.ensureHealthy();
    return this.mirror.findOutgoing<TData>(from, type);
  }

  findIncoming<TData = Record<string, unknown>>(to: NodeId, type?: string): GraphEdge<TData>[] {
    this.ensureHealthy();
    return this.mirror.findIncoming<TData>(to, type);
  }

  estimateNodesByLabel(label: string): number | undefined {
    this.ensureHealthy();
    return this.mirror.estimateNodesByLabel(label);
  }

  exportSnapshot(): GraphSnapshot {
    this.ensureHealthy();
    return this.mirror.exportSnapshot();
  }

  importSnapshot(snapshot: GraphSnapshot): void {
    this.ensureHealthy();

    this.mirror.importSnapshot(snapshot);
    this.enqueue({ type: "importSnapshot", snapshot: this.mirror.exportSnapshot() });
  }

  async hydrateFromBackend(): Promise<void> {
    this.ensureHealthy();

    if (!isAsyncGraphSnapshotStore(this.backend)) {
      throw new Error("Backend does not support snapshot export; hydrateFromBackend is unavailable.");
    }

    const snapshot = await this.backend.exportSnapshot();
    this.mirror.importSnapshot(snapshot);
    this.pending.length = 0;
  }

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

  async awaitIdle(): Promise<void> {
    if (this.inflightFlush) {
      await this.inflightFlush;
    }
  }

  getPendingOperationCount(): number {
    return this.pending.length;
  }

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

  private ensureHealthy(): void {
    if (this.failOnAsyncError && this.lastAsyncError) {
      throw new Error(`Bridge is unhealthy due to async backend error: ${this.lastAsyncError.message}`);
    }
  }
}
