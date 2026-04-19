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

- Add rollback netcode package integrating deterministic replay checks.
- Add lag compensation helpers and state interpolation/extrapolation layers.
- Add client authority guardrails and anti-cheat verification hooks.
- Add network profiling tools (packet budget, RTT, jitter, frame drift).
- Add server session orchestration and recovery APIs.

## Milestone 7: Content Pipeline and Build System

- Add deterministic asset build cache with content-addressed outputs.
- Add importers/transcoders for common pipelines (textures, meshes, audio).
- Add dependency-aware incremental builds and hot-reload channels.
- Add asset validation rules and CI checks.
- Add packageable content bundles with versioned manifests.

## Milestone 8: Observability, Toolchain, and Editor Ecosystem

- Add runtime telemetry package (frame timings, memory, ECS query stats).
- Add timeline profiler and trace export for deep frame debugging.
- Add remote inspector service for live builds.
- Add editor extension for graph/state visualization and command palette actions.
- Add crash report and replay capture integration.

## Milestone 9: Platform and Release Hardening

- Add platform abstraction package for filesystem/input/window/network differences.
- Add deterministic certification test packs and compliance checks.
- Add release channels (nightly, beta, stable, LTS) and upgrade guides.
- Add security review checklist and dependency audit automation.
- Add long-term compatibility contract documentation.

Detailed milestone rationale and execution sequencing are documented in `docs/NEXT_MILESTONES.md`.
