/**
 * Module overview: examples/fps-pc-demo/src/main.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { Neo4jGraphStorage, SyncAsyncGraphBridge } from "@graphe/adapter-neo4j";
import {
  FPS_COMPONENTS,
  FpsEventLog,
  connectMapNodes,
  createMapNode,
  createFpsPlayer,
  installFpsSystems,
  listMapConnections,
  type FpsHealth,
  type FpsInputCommand,
  type FpsTeam,
  type FpsTransform
} from "@graphe/fps-engine";
import {
  PcInputBuffer,
  assertPcCompatibility,
  createPcInputPumpSystem,
  resolvePcUserPaths,
  runPcFrameLoop
} from "@graphe/pc-runtime";
import { Engine, World } from "@graphe/runtime";

/**
 * Functionality: Executes the function `createGraphStorage` for this module.
 * Parameters: none.
 * Output: Promise<{ storage: InMemoryGraphStorage | SyncAsyncGraphBridge; mode: string; shutdown: () => Promise<void> }>.
 */
async function createGraphStorage(): Promise<{
  storage: InMemoryGraphStorage | SyncAsyncGraphBridge;
  mode: string;
  shutdown: () => Promise<void>;
}> {
  const neo4jUri = process.env.NEO4J_URI;
  const neo4jUser = process.env.NEO4J_USER;
  const neo4jPassword = process.env.NEO4J_PASSWORD;

  if (neo4jUri && neo4jUser && neo4jPassword) {
    const backend = new Neo4jGraphStorage({
      uri: neo4jUri,
      username: neo4jUser,
      password: neo4jPassword,
      database: process.env.NEO4J_DATABASE ?? "neo4j",
      autoFlush: true,
      batchSize: 128,
      seed: 1
    });

    await backend.initialize();
    const bridge = new SyncAsyncGraphBridge(backend, {
      autoFlush: "every-write",
      maxPendingOperations: 2048,
      failOnAsyncError: true
    });

    return {
      storage: bridge,
      mode: "neo4j",
      shutdown: async () => {
        await bridge.awaitIdle();
        await backend.shutdown();
      }
    };
  }

  return {
    storage: new InMemoryGraphStorage(),
    mode: "in-memory",
    shutdown: async () => {
      return;
    }
  };
}

/**
 * Functionality: Executes the function `buildFrameInput` for this module.
 * Parameters:
 * - frameIndex (number): frame index used to vary deterministic behavior.
 * Output: { alpha: FpsInputCommand; bravo: FpsInputCommand; }.
 */
function buildFrameInput(frameIndex: number): { alpha: FpsInputCommand; bravo: FpsInputCommand } {
  const alphaFire = frameIndex % 6 === 0;
  const bravoFire = frameIndex % 11 === 0;

  return {
    alpha: {
      moveForward: 1,
      moveRight: frameIndex % 30 < 15 ? 0.2 : -0.2,
      lookYawDelta: 0.9,
      lookPitchDelta: 0,
      sprint: frameIndex % 20 < 10,
      jump: frameIndex % 90 === 0,
      fire: alphaFire
    },
    bravo: {
      moveForward: 0.8,
      moveRight: frameIndex % 40 < 20 ? -0.4 : 0.4,
      lookYawDelta: -0.5,
      lookPitchDelta: 0,
      sprint: false,
      jump: false,
      fire: bravoFire
    }
  };
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: Promise<void>.
 */
async function main(): Promise<void> {
  const compatibility = assertPcCompatibility();
  const userPaths = resolvePcUserPaths("graphe-fps");

  fs.mkdirSync(path.resolve(userPaths.logDir), { recursive: true });

  const graph = await createGraphStorage();
  const world = new World(graph.storage);
  const engine = new Engine(world, {
    fixedDeltaTime: 1 / 60,
    seed: 9090
  });

  const events = new FpsEventLog();
  const inputBuffer = new PcInputBuffer();

  const alphaId = createFpsPlayer(world, {
    name: "alpha",
    teamId: "blue",
    spawn: { x: 0, y: 0, z: 0, yawDegrees: 0, pitchDegrees: 0 },
    weapon: {
      weaponId: "assault_rifle",
      damage: 24,
      fireIntervalMs: 90,
      spreadDegrees: 2,
      rangeMeters: 85
    }
  });

  const bravoId = createFpsPlayer(world, {
    name: "bravo",
    teamId: "red",
    spawn: { x: 18, y: 0, z: 4, yawDegrees: 180, pitchDegrees: 0 },
    weapon: {
      weaponId: "burst_rifle",
      damage: 28,
      fireIntervalMs: 140,
      spreadDegrees: 3,
      rangeMeters: 70
    }
  });

  const roomA = createMapNode(world, {
    nodeId: "arena_spawn_blue",
    title: "Blue Spawn",
    tags: ["spawn", "team_blue"]
  });
  const roomB = createMapNode(world, {
    nodeId: "arena_mid_lane",
    title: "Mid Lane",
    tags: ["combat", "lane"]
  });
  const roomC = createMapNode(world, {
    nodeId: "arena_spawn_red",
    title: "Red Spawn",
    tags: ["spawn", "team_red"]
  });

  connectMapNodes(world, roomA, roomB, { kind: "spawn_route", cost: 1 });
  connectMapNodes(world, roomB, roomC, { kind: "line_of_sight", cost: 1 });
  connectMapNodes(world, roomC, roomB, { kind: "cover_route", cost: 1.25 });

  engine.registerSystem(createPcInputPumpSystem({
    buffer: inputBuffer,
    clearAfterRead: true,
    componentName: FPS_COMPONENTS.input
  }));

  installFpsSystems(engine, {
    events,
    respawnFrames: 75,
    lookSensitivity: 1
  });

  const frameStats = await runPcFrameLoop(engine, {
    frames: 300,
    dtSeconds: 1 / 60,
    beforeFrame(frameIndex) {
      const frameInput = buildFrameInput(frameIndex);
      inputBuffer.set(alphaId, frameInput.alpha);
      inputBuffer.set(bravoId, frameInput.bravo);
    }
  });

  const alphaTransform = world.getComponent<FpsTransform>(alphaId, FPS_COMPONENTS.transform)?.payload;
  const bravoTransform = world.getComponent<FpsTransform>(bravoId, FPS_COMPONENTS.transform)?.payload;
  const alphaHealth = world.getComponent<FpsHealth>(alphaId, FPS_COMPONENTS.health)?.payload;
  const bravoHealth = world.getComponent<FpsHealth>(bravoId, FPS_COMPONENTS.health)?.payload;
  const alphaTeam = world.getComponent<FpsTeam>(alphaId, FPS_COMPONENTS.team)?.payload.teamId;
  const bravoTeam = world.getComponent<FpsTeam>(bravoId, FPS_COMPONENTS.team)?.payload.teamId;

  const mapConnections = listMapConnections(world.getGraphStorage(), roomB);
  const combatSummary = events.summarize();

  const artifactDir = path.resolve(process.cwd(), "../../artifacts/fps-pc-demo");
  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, "latest_snapshot.json"), JSON.stringify(world.exportSnapshot(), null, 2), "utf8");

  console.log(`pc compatible=${compatibility.compatible} platform=${compatibility.platform} arch=${compatibility.arch}`);
  console.log(`graph mode=${graph.mode}`);
  console.log(`user config dir=${userPaths.configDir}`);
  console.log(`fps sim frames=${frameStats.frames} avgFps=${frameStats.averageFps.toFixed(2)}`);
  console.log(`combat shots=${combatSummary.shots} hits=${combatSummary.hits} eliminations=${combatSummary.eliminations}`);
  console.log(`teams alpha=${alphaTeam ?? "none"} bravo=${bravoTeam ?? "none"}`);
  console.log(`alpha health=${alphaHealth?.current ?? "n/a"} pos=${JSON.stringify(alphaTransform)}`);
  console.log(`bravo health=${bravoHealth?.current ?? "n/a"} pos=${JSON.stringify(bravoTransform)}`);
  console.log(`map links from mid lane=${mapConnections.length}`);
  console.log(`snapshot artifact=${path.join(artifactDir, "latest_snapshot.json")}`);
  console.log("fps pc demo complete");

  await graph.shutdown();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
