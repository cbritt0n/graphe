/**
 * Module overview: examples\milestone4-demo\src\main.ts implements graphe source behavior for this module.
 */
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { AssetCatalog } from "@graphe/asset-pipeline";
import { AuthoritativeServer, ClientPredictor, type SimulationReducer } from "@graphe/networking";
import { ConsoleRenderBackend, createRenderingSystem } from "@graphe/rendering-hooks";
import { Engine, World } from "@graphe/runtime";

type Transform = { x: number; y: number; z?: number };
type Sprite = { texture: string };

type InputCommand = { dx: number; dy: number };
type NetworkState = { x: number; y: number };

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: 1 / 30,
    seed: 4040
  });

  const entityId = world.createEntity({ name: "rendered_actor" });
  world.addComponent<Transform>(entityId, "transform", { x: 0, y: 0, z: 0 });
  world.addComponent<Sprite>(entityId, "sprite", { texture: "asset_tex_player" });

  const backend = new ConsoleRenderBackend();
  engine.registerSystem(createRenderingSystem({ backend }));

  const   /**
   * Functionality: Executes the function `reducer` for this module.
   * Parameters: none.
   * Output: SimulationReducer<NetworkState, InputCommand>.
   */
reducer: SimulationReducer<NetworkState, InputCommand> = (state, input) => ({
    x: state.x + input.dx,
    y: state.y + input.dy
  });

  const server = new AuthoritativeServer(reducer, { x: 0, y: 0 }, 30);
  const predictor = new ClientPredictor(reducer, { x: 0, y: 0 }, 0, 30);

  const inputs: InputCommand[] = [
    { dx: 1, dy: 0 },
    { dx: 1, dy: 1 },
    { dx: 0, dy: 1 }
  ];

  for (let frame = 1; frame <= inputs.length; frame += 1) {
    const input = inputs[frame - 1];
    predictor.pushLocalInput(frame, input);
    server.enqueueInput(frame, input);
  }

  const authoritative = server.advanceTo(3);
  predictor.reconcile(authoritative);

  const predicted = predictor.latestPredictedFrame();
  console.log(`network authoritative frame=${authoritative.frameIndex} state=${JSON.stringify(authoritative.state)}`);
  console.log(
    `network predicted frame=${predicted?.frameIndex ?? "n/a"} state=${JSON.stringify(predicted?.state ?? null)}`
  );

  const catalog = new AssetCatalog();
  catalog.addAsset({
    id: "asset_tex_player",
    kind: "texture",
    sourcePath: "virtual://textures/player.png",
    contentHash: "sha256:demo",
    sizeBytes: 1024,
    tags: ["texture", "player"],
    metadata: {
      compression: "bc7"
    }
  });

  catalog.addAsset({
    id: "asset_mat_player",
    kind: "material",
    sourcePath: "virtual://materials/player.mat",
    contentHash: "sha256:demo-mat",
    sizeBytes: 256,
    tags: ["material"],
    metadata: {
      shader: "default"
    }
  });

  catalog.addDependency("asset_mat_player", "asset_tex_player", "uses_texture");

  const assetSnapshot = catalog.toGraphSnapshot();
  console.log(`asset graph nodes=${assetSnapshot.nodes.length} edges=${assetSnapshot.edges.length}`);

  for (let i = 0; i < 2; i += 1) {
    await engine.advance(1 / 30);
  }

  console.log("milestone4 demo complete");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

