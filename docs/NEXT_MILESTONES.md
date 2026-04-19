# Next Milestones (Production Readiness)

These milestones are designed to move graphe from advanced prototype to production-ready for indie and AA teams.

## Milestone 5: Developer Experience and Shipping Baseline

Focus: Make teams productive quickly and reduce integration risk.

- Add project scaffolding CLI for new games, plugins, and content packs.
- Add package API stability tiers (experimental, stable, LTS).
- Add automated migration runner for schema and scene upgrades.
- Add standard project templates for 2D, 3D, and multiplayer games.
- Add test harness package (unit, simulation, and snapshot test helpers).

Production outcomes:

- Faster onboarding for new team members.
- Lower breakage risk during upgrades.
- Repeatable project setup across teams.

## Milestone 6: Multiplayer and Live Runtime Reliability

Focus: Make networking robust enough for shipping gameplay.

- Add rollback netcode package integrating deterministic replay checks.
- Add lag compensation helpers and state interpolation/extrapolation layers.
- Add client authority guardrails and anti-cheat verification hooks.
- Add network profiling tools (packet budget, RTT, jitter, frame drift).
- Add server session orchestration and recovery APIs.

Production outcomes:

- Reliable online gameplay under real-world network conditions.
- Clear observability for multiplayer regressions.
- Better trust boundary for competitive or co-op titles.

## Milestone 7: Content Pipeline and Build System

Focus: Make asset/content workflows reliable for growing projects.

- Add deterministic asset build cache with content-addressed outputs.
- Add importers/transcoders for common pipelines (textures, meshes, audio).
- Add dependency-aware incremental builds and hot-reload channels.
- Add asset validation rules and CI checks.
- Add packageable content bundles with versioned manifests.

Production outcomes:

- Dramatically reduced asset iteration times.
- Fewer runtime asset incompatibility issues.
- Better release pipeline reliability.

## Milestone 8: Observability, Toolchain, and Editor Ecosystem

Focus: Give teams studio-grade debugging and tooling.

- Add runtime telemetry package (frame timings, memory, ECS query stats).
- Add timeline profiler and trace export for deep frame debugging.
- Add remote inspector service for live builds.
- Add editor extension for graph/state visualization and command palette actions.
- Add crash report and replay capture integration.

Production outcomes:

- Faster debugging and performance tuning loops.
- Better insight into live build behavior.
- Strong tooling value for small and mid-size studios.

## Milestone 9: Platform and Release Hardening

Focus: Prepare for multi-platform production and long-term support.

- Add platform abstraction package for filesystem/input/window/network differences.
- Add deterministic certification test packs and compliance checks.
- Add release channels (nightly, beta, stable, LTS) and upgrade guides.
- Add security review checklist and dependency audit automation.
- Add long-term compatibility contract documentation.

Production outcomes:

- Smoother platform certification and deployment.
- Predictable release strategy for external teams.
- Higher confidence for commercial adoption.

## Indie-first execution order

If resourcing is tight, prioritize:

1. Milestone 5
2. Milestone 7
3. Milestone 8
4. Milestone 6
5. Milestone 9

## AA-focused execution order

For larger teams with multiplayer ambitions, prioritize:

1. Milestone 6
2. Milestone 8
3. Milestone 7
4. Milestone 9
5. Milestone 5
