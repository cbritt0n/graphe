# Neo4j Adapter Scaffold

Package: `@graphe/adapter-neo4j`

## What it provides

- Async graph storage API (`AsyncGraphStorage`) matching core graph operations.
- Async snapshot API (`exportSnapshot` / `importSnapshot`) for rollback and replay compatibility.
- Connection lifecycle methods:
  - `initialize()` for constraints and indexes.
  - `shutdown()` for flush + driver close.
- Batched writes with configurable `batchSize` and `autoFlush`.
- Query profiling hook (`onProfile`) for operational telemetry.
- Sync facade bridge (`SyncAsyncGraphBridge`) to run sync runtime logic while flushing changes asynchronously.

## Data model used in scaffold

- Graph nodes are stored as Neo4j nodes with label `GrapheNode`.
- Graph edges are stored as Neo4j nodes with label `GrapheEdge` and `from` / `to` ids.
- Payloads are JSON-encoded into string properties (`dataJson`).

## Why async for Neo4j

Neo4j driver operations are asynchronous and network-bound. The current runtime storage interface is synchronous, so this scaffold intentionally uses async methods to preserve correctness and avoid hidden blocking behavior.

## Runtime bridge strategy

- `SyncAsyncGraphBridge` keeps a sync in-memory mirror for reads/writes.
- Mutations are queued as operations and flushed to Neo4j through async commits.
- `hydrateFromBackend` and snapshot import/export keep runtime and durable state aligned.
- Bridge can be configured to flush manually or after each write.

## Integration testing

- CI workflow (`.github/workflows/perf-gates.yml`) now includes a Neo4j service container.
- Integration script (`npm run test:neo4j`) validates:
  - node/edge writes and reads,
  - snapshot export/import,
  - bridge hydration and flush behavior.

## Next steps to productionize

1. Add backpressure-aware flush scheduling for high write throughput scenes.
2. Add transactional checkpoint semantics for multi-frame rollback safety.
3. Add migration scripts for schema evolution and index/constraint versioning.
4. Add perf telemetry dashboards for adapter query and commit latencies.
