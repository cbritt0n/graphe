/**
 * Module overview: examples\hello-world\src\main.ts implements graphe source behavior for this module.
 */
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { Engine, type EngineSystem, World } from "@graphe/runtime";

type Position = { x: number; y: number };
type Velocity = { x: number; y: number };

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: 0.5,
    seed: 1337
  });

  const playerId = world.createEntity({ name: "player" });
  world.addComponent<Position>(playerId, "position", { x: 0, y: 0 });
  world.addComponent<Velocity>(playerId, "velocity", { x: 4, y: 1 });

  const movementSystem: EngineSystem = {
    name: "movement",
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
      const jitter = context.random.stream("hello_jitter");

      for (const match of matches) {
        const position = match.components.position;
        const velocity = match.components.velocity;
        const noise = jitter.nextRange(-0.1, 0.1);

        simWorld.updateComponent<Position>(position.componentId, (current) => ({
          ...current,
          x: current.x + Number(velocity.payload.x) * dt + noise,
          y: current.y + Number(velocity.payload.y) * dt - noise
        }));
      }
    }
  };

  const printSystem: EngineSystem = {
    name: "print_state",
    phase: "presentation",
    after: ["movement"],
        /**
     * Functionality: Executes the method `run` for this module.
     * Parameters:
     * - simWorld (unknown): input used by this method.
     * - _dt (unknown): input used by this method.
     * - context (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
run(simWorld, _dt, context) {
      const position = simWorld.getComponent<Position>(playerId, "position");
      if (!position) {
        throw new Error("Player has no position component.");
      }

      console.log(
        `frame=${context.frameIndex} t=${context.simulatedTimeSeconds.toFixed(2)} -> x=${position.payload.x.toFixed(2)}, y=${position.payload.y.toFixed(2)}`
      );
    }
  };

  engine.registerSystem(movementSystem);
  engine.registerSystem(printSystem);

  for (let i = 0; i < 5; i += 1) {
    await engine.advance(0.5);
  }
}

main().catch((error) => {
  console.error(error);
});

