import * as fs from "node:fs";
import * as path from "node:path";
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import {
  EditorBridge,
  loadSceneFromFile,
  saveSceneToFile,
  type SceneDocument,
  type ScenePatch
} from "@graphe/editor-bridge";
import { writeInspectorHtmlFile } from "@graphe/inspector";
import { World } from "@graphe/runtime";

type Command = "scene:new" | "scene:patch" | "scene:inspect";

function readFlag(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }

  return process.argv[index + 1];
}

function requireFlag(flag: string): string {
  const value = readFlag(flag);
  if (!value) {
    throw new Error(`Missing required flag ${flag}`);
  }

  return value;
}

function buildBridge(): EditorBridge {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  return new EditorBridge(world);
}

function createNewScene(): void {
  const outPath = requireFlag("--out");
  const sceneName = readFlag("--name") ?? "new_scene";

  const scene: SceneDocument = {
    formatVersion: 1,
    sceneName,
    entities: []
  };

  saveSceneToFile(path.resolve(outPath), scene);
  console.log(`scene created: ${path.resolve(outPath)}`);
}

function patchScene(): void {
  const scenePath = requireFlag("--scene");
  const patchPath = requireFlag("--patch");
  const outPath = readFlag("--out") ?? scenePath;

  const scene = loadSceneFromFile(path.resolve(scenePath));
  const patch = JSON.parse(fs.readFileSync(path.resolve(patchPath), "utf8")) as ScenePatch;

  const bridge = buildBridge();
  bridge.importScene(scene);
  bridge.applyPatch(patch);

  const updatedScene = bridge.exportScene(scene.sceneName, scene.metadata);
  saveSceneToFile(path.resolve(outPath), updatedScene);
  console.log(`scene patched: ${path.resolve(outPath)}`);
}

function inspectScene(): void {
  const scenePath = requireFlag("--scene");
  const outPath = requireFlag("--out");
  const title = readFlag("--title") ?? "graphe scene inspector";

  const scene = loadSceneFromFile(path.resolve(scenePath));
  const bridge = buildBridge();
  bridge.importScene(scene);

  writeInspectorHtmlFile(path.resolve(outPath), bridge.exportSnapshotForEditor(), {
    title
  });

  console.log(`scene inspector written: ${path.resolve(outPath)}`);
}

function printUsage(): void {
  console.log("graphe authoring commands");
  console.log("  scene:new --out <scene.json> [--name <scene_name>]");
  console.log("  scene:patch --scene <scene.json> --patch <patch.json> [--out <scene.json>]");
  console.log("  scene:inspect --scene <scene.json> --out <inspector.html> [--title <title>]");
}

function main(): void {
  const command = process.argv[2] as Command | undefined;

  switch (command) {
    case "scene:new":
      createNewScene();
      return;
    case "scene:patch":
      patchScene();
      return;
    case "scene:inspect":
      inspectScene();
      return;
    default:
      printUsage();
  }
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
