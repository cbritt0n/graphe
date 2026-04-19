import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { Engine, World } from "@graphe/runtime";

async function main(): Promise<void> {
  const world = new World(new InMemoryGraphStorage());
  const engine = new Engine(world, { fixedDeltaTime: 1 / 60, seed: 5 });

  console.log("sample-game game scaffold ready");
  await engine.advance(1 / 60);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
