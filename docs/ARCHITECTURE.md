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

## Milestone 5 implementation status

- Project scaffolding CLI: `@graphe/scaffold` bootstraps game, plugin, and content-pack projects.
- API stability policy: `@graphe/api-stability` validates experimental/stable/LTS package tier assignments.
- Migration runner: `@graphe/migration-runner` executes schema and scene snapshot migrations from plan files.
- Test harness: `@graphe/test-harness` provides reusable world/simulation/snapshot test helpers.
- Starter templates: `templates/game-2d`, `templates/game-3d`, and `templates/multiplayer` standardize baseline project setup.

## Milestone 6 implementation status

- Rollback netcode package: `@graphe/rollback-netcode` provides deterministic rollback simulation and replay validation checks.
- Lag compensation: `@graphe/networking` includes history buffers, interpolation helpers, and velocity-based extrapolation helpers.
- Authority guardrails: `@graphe/networking` includes frame window checks, rate limiting, and payload magnitude guardrails.
- Anti-cheat hooks: `@graphe/networking` includes composable anti-cheat rule evaluators.
- Runtime profiling: `@graphe/networking` includes network sample capture and summary metrics (RTT/jitter/loss/frame drift).
- Session recovery: `@graphe/networking` includes orchestrator APIs for client lifecycle, checkpoints, and restore flows.

## Milestone 7 implementation status

- Deterministic build cache: `@graphe/asset-pipeline` includes content-addressed object caching keyed by build profile + source + dependency state.
- Import/transcode interfaces: `@graphe/asset-pipeline` includes importer contracts with built-in texture/mesh/audio transcoders.
- Incremental build + hot-reload: `@graphe/asset-pipeline` tracks build-state entries and emits hot-reload events for updated assets.
- Validation layer: `@graphe/asset-pipeline` provides rule-based asset validation and CI-ready check command.
- Bundle packaging: `@graphe/asset-pipeline` emits versioned content bundle manifests and packaged asset payload directories.

## Milestone 8 implementation status

- Runtime telemetry: `@graphe/telemetry` captures frame timings, memory samples, system timings, and query counts.
- Timeline profiling: `@graphe/timeline-profiler` captures section traces and exports timeline documents.
- Remote inspector: `@graphe/remote-inspector` serves live snapshot/telemetry/trace payloads and SSE event streams.
- Editor extension surface: `@graphe/editor-extension` provides graph state view models and command contribution manifests.
- Crash and replay capture: `@graphe/crash-capture` writes structured crash reports with optional replay/snapshot attachments.

## Milestone 9 implementation status

- Platform abstraction: `@graphe/platform-abstraction` defines filesystem/input/window/network platform surfaces and Node runtime adapter utilities.
- Certification and compliance: `@graphe/certification-pack` executes deterministic replay checks plus runtime compliance checks.
- Release policy and upgrade guides: `@graphe/release-manager` writes release-channel policy documents and release-upgrade guides.
- Security automation: `@graphe/security-audit` provides a release checklist model plus dependency audit summary automation.
- Release hardening demo: `@graphe/example-milestone9-demo` validates end-to-end platform/certification/release/security workflows.

## Adapter strategy update

- Current runtime storage boundary (`GraphStorage`) is synchronous.
- `@graphe/adapter-neo4j` is intentionally asynchronous and production-oriented.
- `SyncAsyncGraphBridge` now provides a sync facade backed by async durability flush.
- Neo4j CI integration tests validate bridge + storage behaviors against a containerized database.

## Abstraction layers

- Layer 0: GraphStorage contract and adapter implementations.
- Layer 1: World API and graph-ECS helpers.
- Layer 2: Scheduler, phases, and dependency solver.
- Layer 3: Plugin and tooling ecosystem.
- Layer 4: Game-specific modules built entirely as plugins.

## Release hardening references

- Long-term compatibility contract is documented in `docs/LONG_TERM_COMPATIBILITY_CONTRACT.md`.
- Milestone execution evidence is documented in `docs/MILESTONE9_RESULTS.md`.
