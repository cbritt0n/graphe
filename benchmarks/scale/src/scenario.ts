/**
 * Module overview: benchmarks\scale\src\scenario.ts implements graphe source behavior for this module.
 */
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { Engine, type EngineSystem, World } from "@graphe/runtime";
import { performance } from "node:perf_hooks";

type Position = { x: number; y: number };
type Velocity = { x: number; y: number };
type Health = { value: number };

export interface ScaleScenarioOptions {
  entities: number;
  ticks: number;
  dt: number;
}

export interface ScaleScenarioResult {
  entities: number;
  ticks: number;
  dt: number;
  setupMs: number;
  tickMs: number;
  avgTickMs: number;
  entitiesPerSecond: number;
  movementMatches: number;
}

/**
 * Functionality: Executes the function `runScaleScenario` for this module.
 * Parameters:
 * - input (Partial<ScaleScenarioOptions>): input used by this function.
 * Output: Promise<ScaleScenarioResult>.
 */
export async function runScaleScenario(input: Partial<ScaleScenarioOptions> = {}): Promise<ScaleScenarioResult> {
  const options: ScaleScenarioOptions = {
    entities: input.entities ?? 10000,
    ticks: input.ticks ?? 5,
    dt: input.dt ?? 0.016
  };

  const setupStart = performance.now();
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: options.dt,
    seed: 4242
  });

  for (let i = 0; i < options.entities; i += 1) {
    const entityId = world.createEntity({ index: i, kind: i % 2 === 0 ? "npc" : "agent" });
    world.addComponent<Position>(entityId, "position", { x: i * 0.1, y: i * 0.2 });
    world.addComponent<Velocity>(entityId, "velocity", { x: (i % 10) + 1, y: (i % 7) + 1 });
    world.addComponent<Health>(entityId, "health", { value: 100 });
  }

  const setupMs = performance.now() - setupStart;

  const movementSystem: EngineSystem = {
    name: "bench_movement",
    phase: "simulation",
        /**
     * Functionality: Executes the method `run` for this module.
     * Parameters:
     * - simWorld (unknown): input used by this method.
     * - dt (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
run(simWorld, dt) {
      const matches = simWorld.queryEntities(["position", "velocity"]);
      for (const match of matches) {
        const position = match.components.position;
        const velocity = match.components.velocity;

        simWorld.updateComponent<Position>(position.componentId, (current) => ({
          x: current.x + Number(velocity.payload.x) * dt,
          y: current.y + Number(velocity.payload.y) * dt
        }));
      }
    }
  };

  const healthSystem: EngineSystem = {
    name: "bench_health",
    phase: "simulation",
    after: ["bench_movement"],
        /**
     * Functionality: Executes the method `run` for this module.
     * Parameters:
     * - simWorld (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
run(simWorld) {
      const matches = simWorld.queryEntities(["health"]);
      for (const match of matches) {
        const health = match.components.health;
        simWorld.updateComponent<Health>(health.componentId, (current) => ({
          value: Math.max(0, current.value - 1)
        }));
      }
    }
  };

  engine.registerSystem(movementSystem);
  engine.registerSystem(healthSystem);

  const tickStart = performance.now();
  for (let tick = 0; tick < options.ticks; tick += 1) {
    await engine.advance(options.dt);
  }

  const tickMs = performance.now() - tickStart;
  const movementMatches = world.queryEntities(["position", "velocity"]).length;

  return {
    entities: options.entities,
    ticks: options.ticks,
    dt: options.dt,
    setupMs,
    tickMs,
    avgTickMs: tickMs / options.ticks,
    entitiesPerSecond: (options.entities * options.ticks) / (tickMs / 1000),
    movementMatches
  };
}

