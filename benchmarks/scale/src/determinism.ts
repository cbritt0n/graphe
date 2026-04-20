/**
 * Module overview: benchmarks\scale\src\determinism.ts implements graphe source behavior for this module.
 */
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import {
  Engine,
  ReplayRecorder,
  RollbackManager,
  World,
  validateReplayDeterminism,
  type EngineSystem
} from "@graphe/runtime";

type Position = { x: number; y: number };
type Velocity = { x: number; y: number };

/**
 * Functionality: Executes the function `readNumberFlag` for this module.
 * Parameters:
 * - flag (string): input used by this function.
 * - fallback (number): input used by this function.
 * Output: number.
 */
function readNumberFlag(flag: string, fallback: number): number {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return fallback;
  }

  const parsed = Number(process.argv[index + 1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Functionality: Executes the function `runReplay` for this module.
 * Parameters:
 * - entities (number): input used by this function.
 * - ticks (number): input used by this function.
 * Output: the value inferred by implementation.
 */
async function runReplay(entities: number, ticks: number) {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: 1 / 30,
    seed: 1337
  });

  for (let i = 0; i < entities; i += 1) {
    const entityId = world.createEntity({ index: i });
    world.addComponent<Position>(entityId, "position", { x: i * 0.1, y: i * 0.2 });
    world.addComponent<Velocity>(entityId, "velocity", { x: (i % 11) + 1, y: (i % 5) + 1 });
  }

  const movementSystem: EngineSystem = {
    name: "det_movement",
    phase: "simulation",
        /**
     * Functionality: Executes the method `run` for this module.
     * Parameters:
     * - simWorld (unknown): input used by this method.
     * - dt (unknown): input used by this method.
     * - context (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
run(simWorld, dt, context) {
      const matches = simWorld.queryEntities(["position", "velocity"]);
      const jitter = context.random.stream("movement_jitter");

      for (const match of matches) {
        const position = match.components.position;
        const velocity = match.components.velocity;
        const noise = jitter.nextRange(-0.01, 0.01);

        simWorld.updateComponent<Position>(position.componentId, (current) => ({
          x: current.x + Number(velocity.payload.x) * dt + noise,
          y: current.y + Number(velocity.payload.y) * dt - noise
        }));
      }
    }
  };

  engine.registerSystem(movementSystem);

  const recorder = new ReplayRecorder();
  const rollback = new RollbackManager(world, { maxCheckpoints: Math.max(10, ticks) });

  for (let frame = 0; frame < ticks; frame += 1) {
    const context = await engine.tick(1 / 30);
    recorder.captureFrame(world, context, 1 / 30);
    rollback.capture(context.frameIndex);
  }

  const rollbackTarget = Math.floor(ticks / 2);
  const rolledBack = rollback.rollbackTo(rollbackTarget);
  if (!rolledBack) {
    throw new Error(`Rollback failed for frame ${rollbackTarget}`);
  }

  return {
    tape: recorder.exportTape({
      engineSeed: engine.getSeed(),
      fixedDeltaTime: engine.getFixedDeltaTime(),
      metadata: {
        entities,
        ticks
      }
    }),
    rollbackFrames: rollback.listFrames()
  };
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  const entities = readNumberFlag("--entities", 5000);
  const ticks = readNumberFlag("--ticks", 30);

  const first = await runReplay(entities, ticks);
  const second = await runReplay(entities, ticks);
  const result = validateReplayDeterminism(first.tape, second.tape);

  if (!result.deterministic) {
    throw new Error(`Determinism check failed: ${result.reason ?? "unknown"}`);
  }

  console.log(
    `determinism passed: frames=${result.comparedFrames}, rollbackCheckpoints=${first.rollbackFrames.length}`
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

