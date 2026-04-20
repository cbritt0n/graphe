# Roadmap

## Milestone 0: Foundation (now)

- Monorepo with clear package boundaries.
- Graph contracts and in-memory adapter.
- Runtime scheduler and graph-based world API.
- Minimal executable example.

## Milestone 1: Data + Query Scale

- [x] Add persistent graph adapter package.
- [x] Add index-aware query planner.
- [x] Add benchmark harness for entities, components, and traversal costs.
- [x] Add stress tests for 10k and 100k entity scenarios.

Status: implemented using `@graphe/adapter-file-graph`, runtime query planning, and `@graphe/benchmark-scale` scripts.
Evidence: see `docs/MILESTONE1_RESULTS.md` for executed commands and baseline numbers.

## Milestone 2: Deterministic Gameplay

- [x] Add frame timeline and fixed-tick orchestration.
- [x] Add deterministic random API keyed by frame and stream id.
- [x] Add replay capture and deterministic validation tools.
- [x] Add rollback checkpoints and diff snapshots.

Status: implemented in `@graphe/runtime` (`timeline`, `deterministicRandom`, `replay`, `rollback`, `snapshot-tools`).
Evidence: see `docs/MILESTONE2_RESULTS.md` for command runs and output.

## Recommendation follow-through

- [x] Scaffold Neo4j adapter package with connection lifecycle and batch writes.
- [x] Add sync-to-async storage bridge for runtime compatibility.
- [x] Add CI benchmark and determinism gates.
- [x] Add Neo4j container integration tests in CI.
- [x] Add VS Code-focused authoring command layer on top of editor bridge.

Status: implemented in `@graphe/adapter-neo4j` (`Neo4jGraphStorage`, `SyncAsyncGraphBridge`), `@graphe/authoring-commands`, and `.github/workflows/perf-gates.yml`.

## Milestone 3: Tooling and Authoring

- [x] Add plugin SDK docs and templates.
- [x] Add schema evolution tools for component versioning.
- [x] Add visual graph inspector for runtime state.
- [x] Add editor bridge for data and scene authoring.

Status: implemented in `@graphe/plugin-sdk`, `@graphe/schema-tools`, `@graphe/inspector`, `@graphe/editor-bridge`, and `templates/plugin-basic`.
Evidence: see `docs/MILESTONE3_RESULTS.md` for command runs and generated artifacts.

## Additional recommendations

- [x] Add end-to-end tooling demo flow for authoring output artifacts.
- [x] Add script-level entrypoints for Neo4j integration and tooling workflows.

Status: implemented as `npm run dev:tooling` and `npm run test:neo4j`.

## Milestone 4: Production Features

- [x] Add networking package with authority and prediction models.
- [x] Add asset pipeline package and graph-linked content metadata.
- [x] Add modular rendering backend hooks.
- [x] Add package-level compatibility guarantees.

Status: implemented in `@graphe/networking`, `@graphe/asset-pipeline`, `@graphe/rendering-hooks`, and `@graphe/compatibility`.
Evidence: see `docs/MILESTONE4_RESULTS.md` for command runs and outputs.

## Milestone 5: Developer Experience and Shipping Baseline

- [x] Add project scaffolding CLI for new games, plugins, and content packs.
- [x] Add package API stability tiers (experimental, stable, LTS).
- [x] Add automated migration runner for schema and scene upgrades.
- [x] Add standard project templates for 2D, 3D, and multiplayer games.
- [x] Add test harness package (unit, simulation, and snapshot test helpers).

Status: implemented in `@graphe/scaffold`, `@graphe/api-stability`, `@graphe/migration-runner`, `@graphe/test-harness`, and templates at `templates/game-2d`, `templates/game-3d`, and `templates/multiplayer`.
Evidence: see `docs/MILESTONE5_RESULTS.md` for command runs and outputs.

## Milestone 6: Multiplayer and Live Runtime Reliability

- [x] Add rollback netcode package integrating deterministic replay checks.
- [x] Add lag compensation helpers and state interpolation/extrapolation layers.
- [x] Add client authority guardrails and anti-cheat verification hooks.
- [x] Add network profiling tools (packet budget, RTT, jitter, frame drift).
- [x] Add server session orchestration and recovery APIs.

Status: implemented in `@graphe/rollback-netcode`, `@graphe/networking` reliability APIs, and `@graphe/example-milestone6-demo`.
Evidence: see `docs/MILESTONE6_RESULTS.md` for command runs and outputs.

## Milestone 7: Content Pipeline and Build System

- [x] Add deterministic asset build cache with content-addressed outputs.
- [x] Add importers/transcoders for common pipelines (textures, meshes, audio).
- [x] Add dependency-aware incremental builds and hot-reload channels.
- [x] Add asset validation rules and CI checks.
- [x] Add packageable content bundles with versioned manifests.

Status: implemented in `@graphe/asset-pipeline` (build cache/importers/incremental/hot-reload/validation/bundling) and `@graphe/example-milestone7-demo`.
Evidence: see `docs/MILESTONE7_RESULTS.md` for command runs and outputs.

## Milestone 8: Observability, Toolchain, and Editor Ecosystem

- [x] Add runtime telemetry package (frame timings, memory, ECS query stats).
- [x] Add timeline profiler and trace export for deep frame debugging.
- [x] Add remote inspector service for live builds.
- [x] Add editor extension for graph/state visualization and command palette actions.
- [x] Add crash report and replay capture integration.

Status: implemented in `@graphe/telemetry`, `@graphe/timeline-profiler`, `@graphe/remote-inspector`, `@graphe/editor-extension`, `@graphe/crash-capture`, and `@graphe/example-milestone8-demo`.
Evidence: see `docs/MILESTONE8_RESULTS.md` for command runs and outputs.

## Milestone 9: Platform and Release Hardening

- [x] Add platform abstraction package for filesystem/input/window/network differences.
- [x] Add deterministic certification test packs and compliance checks.
- [x] Add release channels (nightly, beta, stable, LTS) and upgrade guides.
- [x] Add security review checklist and dependency audit automation.
- [x] Add long-term compatibility contract documentation.

Status: implemented in `@graphe/platform-abstraction`, `@graphe/certification-pack`, `@graphe/release-manager`, `@graphe/security-audit`, and `@graphe/example-milestone9-demo`.
Evidence: see `docs/MILESTONE9_RESULTS.md` for command runs and outputs.

## PC FPS engine status

- [x] Add FPS gameplay engine package with movement, look, hitscan combat, and respawn systems.
- [x] Add desktop runtime package with compatibility checks and deterministic frame input pumping.
- [x] Add graph map-node and map-link helpers for shooter level topology.
- [x] Add PC FPS demo with in-memory and Neo4j-backed graph storage modes.

Status: implemented in `@graphe/fps-engine`, `@graphe/pc-runtime`, and `@graphe/example-fps-pc-demo`.
Evidence: see `docs/FPS_PC_ENGINE.md` and run `npm run dev:fps`.
