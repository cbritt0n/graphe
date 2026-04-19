# Architecture Notes

## Engine model

The engine treats every gameplay element as graph data:

- Entity nodes: identity and high-level tags.
- Component nodes: typed payloads linked to entities by edges.
- System descriptors: runtime executable logic that queries graph state.
- Resource nodes: global state such as input snapshots, map state, or network clocks.

## Runtime flow

1. Build world state through graph operations.
2. Resolve system order by phase and dependency edges.
3. Execute systems against world query APIs.
4. Persist state mutations through the graph adapter.

## Design constraints

- Deterministic by default for reproducible simulation.
- Extensible through plugin registration and clear package boundaries.
- Storage-agnostic graph interface with zero gameplay coupling.
- Data-driven querying with room for query plan optimization.

## What to optimize first

- Fast component query indices by label and edge type.
- Batch mutation API to reduce storage round-trips.
- Temporal graph snapshots for replay and debugging.
- Parallel system execution for non-conflicting write sets.

## Milestone 1 implementation status

- Persistent adapter: `@graphe/adapter-file-graph` persists graph snapshots and supports eager or manual flush mode.
- Query planning: runtime includes a query planner that caches plans and orders component filters by label selectivity.
- Indexed in-memory adapter: `@graphe/adapter-memory-graph` now maintains label and edge indices for traversal efficiency.
- Scale harness: `@graphe/benchmark-scale` provides reproducible 10k and 100k benchmark and stress scenarios.

## Milestone 2 implementation status

- Timeline and fixed-step orchestration: `Engine.advance(...)` executes deterministic fixed updates from elapsed wall time.
- Deterministic randomness: `EngineFrameContext.random` exposes stream-based frame-stable random values.
- Replay tooling: `ReplayRecorder` captures per-frame state hashes and exports replay tapes.
- Determinism checks: `validateReplayDeterminism(...)` compares replay tapes for frame-level hash mismatches.
- Rollback and diff: `RollbackManager` captures checkpoints, restores snapshots, and computes snapshot diffs.

## Milestone 3 implementation status

- Plugin SDK: `@graphe/plugin-sdk` defines plugin manifests, dependency-aware installation order, and template-friendly helpers.
- Schema evolution: `@graphe/schema-tools` registers component versions and migrations, and migrates graph snapshots.
- Visual inspector: `@graphe/inspector` renders graph snapshots to standalone HTML reports.
- Editor bridge: `@graphe/editor-bridge` exports/imports scene documents and applies scene patches.

## Milestone 4 implementation status

- Networking: `@graphe/networking` provides authority models, server simulation reducers, prediction buffers, and network sync system builders.
- Asset pipeline: `@graphe/asset-pipeline` imports asset metadata, computes content hashes, tracks dependencies, and emits graph-linked snapshots.
- Rendering hooks: `@graphe/rendering-hooks` provides backend interfaces and modular render system integration points.
- Compatibility guarantees: `@graphe/compatibility` enforces package compatibility policies via CLI/CI checks.
- Authoring command layer: `@graphe/authoring-commands` wraps editor-bridge/inspector workflows into task-friendly scene commands.

## Adapter strategy update

- Current runtime storage boundary (`GraphStorage`) is synchronous.
- `@graphe/adapter-neo4j` is intentionally asynchronous and production-oriented.
- `SyncAsyncGraphBridge` now provides a sync facade backed by async durability flush.
- Neo4j CI integration tests validate bridge + storage behaviors against a containerized database.

## Planned abstraction layers

- Layer 0: GraphStorage contract and adapter implementations.
- Layer 1: World API and graph-ECS helpers.
- Layer 2: Scheduler, phases, and dependency solver.
- Layer 3: Plugin and tooling ecosystem.
- Layer 4: Game-specific modules built entirely as plugins.

## Next architecture focus

- Introduce an async runtime execution lane to remove bridge impedance for networked storage adapters.
- Add observability pipelines (frame metrics, network telemetry, asset pipeline tracing).
- Add release/stability boundaries (LTS APIs, deprecation windows, migration tooling).
