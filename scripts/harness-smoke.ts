/// <reference types="node" />

import { createTestWorld, runSimulationTicks, assert } from "../packages/test-harness/src/index";

async function main(): Promise<void> {
  const { world, engine } = createTestWorld({
    fixedDeltaTime: 1 / 30,
    seed: 77
  });

  const entityId = world.createEntity({ name: "harness_smoke" });
  world.addComponent(entityId, "transform", { x: 0, y: 0, z: 0 });

  await runSimulationTicks(engine, 1 / 30, 3);

  const transform = world.getComponent<Record<string, unknown>>(entityId, "transform");
  assert(!!transform, "Expected transform component to exist in harness smoke test.");

  console.log("harness smoke passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
