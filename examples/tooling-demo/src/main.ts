/**
 * Module overview: examples\tooling-demo\src\main.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { EditorBridge, saveSceneToFile, type SceneDocument } from "@graphe/editor-bridge";
import { writeInspectorHtmlFile } from "@graphe/inspector";
import { PluginRegistry, definePlugin } from "@graphe/plugin-sdk";
import { Engine, World } from "@graphe/runtime";
import { ComponentSchemaRegistry } from "@graphe/schema-tools";

type PositionV2 = { x: number; y: number; z: number };

/**
 * Functionality: Executes the function `runDemo` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function runDemo(): Promise<void> {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: 1 / 30,
    seed: 2026
  });

  const schemas = new ComponentSchemaRegistry();
  schemas.registerVersion("position", 1, {
        /**
     * Functionality: Executes the method `validator` for this module.
     * Parameters:
     * - payload (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
validator(payload) {
      if (typeof payload.x !== "number" || typeof payload.y !== "number") {
        throw new Error("position v1 payload must include numeric x and y.");
      }
    }
  });

  schemas.registerVersion("position", 2, {
        /**
     * Functionality: Executes the method `validator` for this module.
     * Parameters:
     * - payload (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
validator(payload) {
      if (typeof payload.x !== "number" || typeof payload.y !== "number" || typeof payload.z !== "number") {
        throw new Error("position v2 payload must include numeric x, y, and z.");
      }
    }
  });

  schemas.registerMigration("position", 1, 2, (payload) => ({
    ...payload,
    z: 0
  }));

  const editorBridge = new EditorBridge(world, {
    schemaRegistry: schemas
  });

  const baseScene: SceneDocument = {
    formatVersion: 1,
    sceneName: "tooling_demo",
    metadata: {
      author: "graphe"
    },
    entities: [
      {
        id: "ent_player",
        tags: ["playable"],
        data: {
          kind: "entity",
          name: "player"
        },
        components: [
          {
            id: "cmp_player_position",
            componentType: "position",
            schemaVersion: 1,
            payload: {
              x: 0,
              y: 0
            }
          },
          {
            id: "cmp_player_velocity",
            componentType: "velocity",
            schemaVersion: 1,
            payload: {
              x: 2,
              y: 1
            }
          }
        ]
      }
    ]
  };

  editorBridge.importScene(baseScene);

  const movementPlugin = definePlugin({
    manifest: {
      id: "graphe.plugin.movement",
      name: "movement",
      version: "0.1.0"
    },
    systems: [
      {
        name: "movement_system",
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
          const randomJitter = context.random.stream("tooling_demo_jitter");

          for (const match of matches) {
            const position = match.components.position;
            const velocity = match.components.velocity;
            const jitter = randomJitter.nextRange(-0.01, 0.01);

            simWorld.updateComponent<PositionV2>(position.componentId, (current) => ({
              x: current.x + Number(velocity.payload.x) * dt + jitter,
              y: current.y + Number(velocity.payload.y) * dt - jitter,
              z: current.z
            }));
          }
        }
      }
    ]
  });

  const plugins = new PluginRegistry();
  plugins.register(movementPlugin);
  plugins.installAll(engine);

  for (let i = 0; i < 5; i += 1) {
    await engine.advance(1 / 30);
  }

  const artifactsDir = path.resolve("artifacts");
  const finalScene = editorBridge.exportScene("tooling_demo_final", {
    framesSimulated: engine.getFrameIndex()
  });
  const sceneFilePath = path.join(artifactsDir, "tooling-demo-scene.json");
  const inspectorFilePath = path.join(artifactsDir, "tooling-demo-inspector.html");

  saveSceneToFile(sceneFilePath, finalScene);
  writeInspectorHtmlFile(inspectorFilePath, world.exportSnapshot(), {
    title: "graphe tooling demo inspector"
  });

  console.log(`tooling demo scene: ${sceneFilePath}`);
  console.log(`tooling demo inspector: ${inspectorFilePath}`);
}

runDemo().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

