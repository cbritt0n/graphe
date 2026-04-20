# graphe

Graph-first game engine workspace focused on extensibility, determinism, and high-performance data orchestration.

## Why this architecture

- Graph as source of truth: entities, components, resources, and relationships are all first-class nodes and edges.
- Strict runtime contracts: engine systems and plugins rely on stable interfaces so internals can evolve independently.
- Adapter boundary: game code depends on abstractions, not a specific database implementation.
- Deterministic scheduling: system order is explicit, phase-driven, and dependency-aware.

## Current packages

- `@graphe/core`: graph contracts and base types.
- `@graphe/runtime`: world helpers, system runtime, and plugin registration.
- `@graphe/adapter-memory-graph`: in-memory graph implementation for rapid iteration and tests.
- `@graphe/adapter-file-graph`: persistent file-backed graph adapter for local durable state.
- `@graphe/adapter-neo4j`: async Neo4j adapter scaffold with lifecycle, batching, profiling, and sync bridge support.
- `@graphe/plugin-sdk`: plugin manifest helpers, dependency-aware registry, and plugin definition utilities.
- `@graphe/schema-tools`: component schema versioning and migration utilities.
- `@graphe/inspector`: HTML graph inspector renderer for runtime snapshots.
- `@graphe/editor-bridge`: scene authoring bridge for import/export and patch workflows.
- `@graphe/authoring-commands`: VS Code/task-friendly authoring command layer on top of editor bridge.
- `@graphe/networking`: authority/prediction models and network sync system helpers.
- `@graphe/rollback-netcode`: rollback-driven netcode simulation and deterministic replay validation helpers.
- `@graphe/asset-pipeline`: asset catalog import, dependency metadata, and graph snapshot linking.
- `@graphe/telemetry`: runtime telemetry collection for frame timing, query stats, and memory snapshots.
- `@graphe/timeline-profiler`: timeline trace capture and export utilities for frame-level analysis.
- `@graphe/remote-inspector`: live remote snapshot/telemetry/trace inspection service.
- `@graphe/editor-extension`: graph-state visualization and command contribution helpers for editor integration.
- `@graphe/crash-capture`: crash report and replay/snapshot capture integration.
- `@graphe/platform-abstraction`: platform surfaces for filesystem, input, window, and network behavior.
- `@graphe/certification-pack`: deterministic certification checks and compliance reporting pack.
- `@graphe/release-manager`: release channel policy and upgrade guide generation utilities.
- `@graphe/security-audit`: security checklist and dependency audit automation tooling.
- `@graphe/fps-engine`: first-person shooter gameplay systems, combat events, and map graph helpers.
- `@graphe/pc-runtime`: desktop runtime compatibility checks, input buffering, and PC frame loop utilities.
- `@graphe/rendering-hooks`: modular rendering backend hooks and rendering system builders.
- `@graphe/compatibility`: package-level compatibility policy checker and CLI.
- `@graphe/scaffold`: project scaffolding CLI for game/plugin/content-pack bootstrap.
- `@graphe/api-stability`: API stability tier policy evaluator and CLI gate.
- `@graphe/migration-runner`: snapshot/schema migration runner with plan-based transforms.
- `@graphe/test-harness`: reusable unit/simulation/snapshot helper utilities.
- `@graphe/benchmark-scale`: benchmark and stress harness for 10k and 100k scenarios.
- `@graphe/example-hello`: tiny simulation showing movement and presentation systems.
- `@graphe/example-tooling-demo`: Milestone 3 authoring and tooling demo workflow.
- `@graphe/example-milestone4-demo`: Milestone 4 networking/asset/rendering demo workflow.
- `@graphe/example-milestone6-demo`: Milestone 6 networking reliability and recovery demo workflow.
- `@graphe/example-milestone7-demo`: Milestone 7 asset build/cache/validation/bundle demo workflow.
- `@graphe/example-milestone8-demo`: Milestone 8 telemetry/profiler/remote-inspector/editor/crash demo workflow.
- `@graphe/example-milestone9-demo`: Milestone 9 platform/certification/release/security hardening demo workflow.
- `@graphe/example-fps-pc-demo`: PC-focused FPS gameplay demo with graph-backed world data.

## Quick start

1. Install Node.js LTS if needed.
2. Install dependencies.
3. Run the example simulation.

```bash
winget install OpenJS.NodeJS.LTS
npm install
npm run dev:hello
```

Expected output is a stream of player positions over simulation ticks.

## Monorepo scripts

```bash
npm run typecheck
npm run build
npm run bench:10k
npm run bench:100k
npm run stress:10k
npm run stress:100k
npm run determinism:10k
npm run bench:gate
npm run test:neo4j
npm run dev:tooling
npm run dev:milestone4
npm run dev:milestone6
npm run dev:milestone7
npm run dev:milestone8
npm run dev:milestone9
npm run dev:fps
npm run platform:report
npm run cert:check
npm run release:plan
npm run security:audit
npm run authoring:new
npm run authoring:patch
npm run authoring:inspect
npm run compat:check
npm run scaffold:game
npm run scaffold -- --kind plugin --name sample-plugin --out .
npm run scaffold -- --kind content-pack --name sample-content --out .
npm run api:stability
npm run migrate:sample
npm run harness:smoke
npm run assets:check
npm run assets:build
```

## Milestone 1 progress

- Done: Added durable adapter package using file-backed persistence.
- Done: Added runtime query planner with plan caching and label-selectivity ordering.
- Done: Added benchmark and stress command paths for 10k and 100k scenarios.
- Done: Added benchmark baselines and CI gate command.

Latest run results are recorded in `docs/MILESTONE1_RESULTS.md`.

## Milestone 2 progress

- Done: Added fixed-tick timeline orchestration (`Engine.advance` + `FixedTickTimeline`).
- Done: Added deterministic random streams keyed by frame and stream id.
- Done: Added replay capture and deterministic validation tooling.
- Done: Added rollback checkpoints and snapshot diff tools.

Latest run results are recorded in `docs/MILESTONE2_RESULTS.md`.

## Milestone 3 progress

- Done: Added plugin SDK package and plugin template starter.
- Done: Added schema evolution tooling package for component version migrations.
- Done: Added visual graph inspector package with HTML export.
- Done: Added editor bridge package for scene import/export and patch authoring.

Latest run results are recorded in `docs/MILESTONE3_RESULTS.md`.

## Milestone 4 progress

- Done: Added networking package with authority and prediction models.
- Done: Added asset pipeline package with graph-linked asset metadata.
- Done: Added modular rendering backend hook package.
- Done: Added package-level compatibility guarantees and CI gate.

Latest run results are recorded in `docs/MILESTONE4_RESULTS.md`.

## Milestone 5 progress

- Done: Added project scaffolding CLI for games, plugins, and content packs.
- Done: Added API stability tier policy package and CLI checks.
- Done: Added migration runner for snapshot/schema upgrades.
- Done: Added standard 2D, 3D, and multiplayer starter templates.
- Done: Added test harness package for simulation and snapshot assertions.

Latest run results are recorded in `docs/MILESTONE5_RESULTS.md`.

## Milestone 6 progress

- Done: Added rollback netcode package with deterministic replay validation integration.
- Done: Added lag-compensation helpers for interpolation, extrapolation, and state rewind.
- Done: Added authority guardrails and anti-cheat verifier hooks.
- Done: Added network profiling metrics and summary tooling.
- Done: Added server session orchestration and recovery APIs.

Latest run results are recorded in `docs/MILESTONE6_RESULTS.md`.

## Milestone 7 progress

- Done: Added deterministic content-addressed asset build cache.
- Done: Added importer/transcoder model with texture, mesh, and audio importers.
- Done: Added dependency-aware incremental builds and hot-reload channels.
- Done: Added rule-based asset validation and CI gate commands.
- Done: Added packageable versioned content bundle manifests.

Latest run results are recorded in `docs/MILESTONE7_RESULTS.md`.

## Milestone 8 progress

- Done: Added runtime telemetry package with frame/query/memory collection.
- Done: Added timeline profiler and trace export package.
- Done: Added remote inspector service for live snapshot and trace streaming.
- Done: Added editor-extension command/view-model tooling for graph state visualization.
- Done: Added crash report pipeline with replay and snapshot capture attachments.

Latest run results are recorded in `docs/MILESTONE8_RESULTS.md`.

## Milestone 9 progress

- Done: Added platform abstraction package for filesystem/input/window/network compatibility surfaces.
- Done: Added deterministic certification test pack and compliance checks package.
- Done: Added release channel policy and upgrade guide generation tooling.
- Done: Added security review checklist and dependency audit automation package.
- Done: Added long-term compatibility contract documentation and release hardening demo.

Latest run results are recorded in `docs/MILESTONE9_RESULTS.md`.

## FPS PC foundation

- Done: Added FPS gameplay engine package with player movement, look, hitscan combat, respawn, and map graph helpers.
- Done: Added PC runtime package for desktop compatibility checks, input pump, and fixed frame loop execution.
- Done: Added graph-database-capable FPS demo that runs in-memory by default and supports Neo4j via environment variables.

Usage guidance is documented in `docs/FPS_PC_ENGINE.md`.

## Recommendation status

- Done: Added Neo4j adapter scaffold package (`@graphe/adapter-neo4j`) with async API.
- Done: Added sync-to-async bridge layer (`SyncAsyncGraphBridge`) for runtime-safe adapter usage.
- Done: Added containerized Neo4j integration tests in CI (`.github/workflows/perf-gates.yml`).
- Done: Added VS Code-focused authoring command layer (`@graphe/authoring-commands`) and workspace tasks.

Recommendation evidence is recorded in `docs/ADAPTER_NEO4J.md` and `docs/MILESTONE4_RESULTS.md`.

## Additional recommendations completed

- Added a tooling demo command that generates scene and inspector artifacts (`npm run dev:tooling`).
- Added reusable plugin template files under `templates/plugin-basic`.
- Added a Milestone 4 production-feature demo (`npm run dev:milestone4`).
- Added compatibility policy and CLI gate (`compatibility-policy.json`, `npm run compat:check`).

## Production roadmap status

- Milestones 0 through 9 are implemented.
- Shipping and validation evidence is documented in `docs/ROADMAP.md` and `docs/MILESTONE9_RESULTS.md`.

See docs for a larger architecture and roadmap.
