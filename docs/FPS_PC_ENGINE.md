# PC FPS Engine Guide

Date: 2026-04-20

## Scope

This guide describes how to build a first-person shooter on graphe using graph-backed world data and desktop runtime integration.

## Delivered packages

- `@graphe/fps-engine`
- `@graphe/pc-runtime`
- `@graphe/example-fps-pc-demo`

## FPS systems included

`@graphe/fps-engine` provides:

- FPS player bootstrap with canonical components (`fps_transform`, `fps_velocity`, `fps_input`, `fps_weapon`, `fps_health`, `fps_spawn`, `fps_team`).
- Input/look system for yaw/pitch updates.
- Movement system with sprint, jump, gravity, and grounded state transitions.
- Hitscan combat system with fire-rate control, range checks, target filtering, and damage application.
- Respawn system with frame-based respawn delay.
- Event log and summary for shots, hits, and eliminations.
- Map graph helpers for FPS lane/spawn topology (`fps_map_node`, `fps_map_link`).

## PC runtime features

`@graphe/pc-runtime` provides:

- Desktop compatibility checks for Windows, Linux, and macOS.
- Runtime profile defaults for FPS-focused desktop execution.
- OS-specific user data path resolution.
- Buffered frame input model (`PcInputBuffer`) for deterministic command application.
- Frame loop execution helper (`runPcFrameLoop`).

## Graph database integration

The FPS demo supports both storage modes:

- In-memory mode (default): no database required.
- Neo4j mode: enabled when `NEO4J_URI`, `NEO4J_USER`, and `NEO4J_PASSWORD` are provided.

Neo4j mode uses:

- `Neo4jGraphStorage` for durable graph persistence.
- `SyncAsyncGraphBridge` for runtime-compatible synchronous world APIs.

## Run commands

```bash
npm run dev:fps
```

Optional Neo4j run:

```bash
$env:NEO4J_URI="bolt://127.0.0.1:7687"
$env:NEO4J_USER="neo4j"
$env:NEO4J_PASSWORD="password"
npm run dev:fps
```

## Output artifacts

The FPS demo writes runtime snapshot output to:

- `artifacts/fps-pc-demo/latest_snapshot.json`

## Recommended starting point for a real shooter

1. Fork `examples/fps-pc-demo` as your game package.
2. Replace scripted frame input with your live input source.
3. Expand map graph nodes/edges for full level connectivity and tactical routing.
4. Integrate rendering and animation backends with your content pipeline.
5. Keep policy gates (`compat:check`, `api:stability`, and `build`) in your release process.
