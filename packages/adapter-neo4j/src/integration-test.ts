/**
 * Module overview: packages\adapter-neo4j\src\integration-test.ts implements graphe source behavior for this module.
 */
import { strict as assert } from "node:assert";
import { setTimeout as delay } from "node:timers/promises";
import type { GraphSnapshot } from "@graphe/core";
import { Neo4jGraphStorage } from "./neo4j-graph-storage";
import { SyncAsyncGraphBridge } from "./sync-async-bridge";

/**
 * Functionality: Executes the function `waitForInitialize` for this module.
 * Parameters:
 * - storage (Neo4jGraphStorage): input used by this function.
 * - attempts (unknown): input used by this function.
 * - delayMs (unknown): input used by this function.
 * Output: no value (void).
 */
async function waitForInitialize(
  storage: Neo4jGraphStorage,
  attempts = 20,
  delayMs = 2000
): Promise<void> {
  let lastError: unknown;

  for (let i = 0; i < attempts; i += 1) {
    try {
      await storage.initialize();
      return;
    } catch (error) {
      lastError = error;
      await delay(delayMs);
    }
  }

  throw new Error(`Neo4j failed to initialize after ${attempts} attempts: ${String(lastError)}`);
}

/**
 * Functionality: Executes the function `createEmptySnapshot` for this module.
 * Parameters:
 * - sequence (unknown): input used by this function.
 * Output: GraphSnapshot.
 */
function createEmptySnapshot(sequence = 0): GraphSnapshot {
  return {
    sequence,
    nodes: [],
    edges: []
  };
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  const uri = process.env.NEO4J_URI ?? "bolt://127.0.0.1:7687";
  const username = process.env.NEO4J_USER ?? "neo4j";
  const password = process.env.NEO4J_PASSWORD ?? "password";
  const database = process.env.NEO4J_DATABASE ?? "neo4j";
  const initAttempts = Number(process.env.NEO4J_INIT_ATTEMPTS ?? 20);
  const initDelayMs = Number(process.env.NEO4J_INIT_DELAY_MS ?? 2000);

  const storage = new Neo4jGraphStorage({
    uri,
    username,
    password,
    database,
    autoFlush: false,
    batchSize: 100,
    seed: 100
  });

  await waitForInitialize(storage, initAttempts, initDelayMs);
  await storage.importSnapshot(createEmptySnapshot());

  const entityId = storage.generateId("ent");
  const componentId = storage.generateId("cmp");
  const edgeId = storage.generateId("edge");

  await storage.putNode({
    id: entityId,
    labels: ["entity"],
    data: { kind: "entity", name: "integration_player" }
  });

  await storage.putNode({
    id: componentId,
    labels: ["component", "position"],
    data: { kind: "component", componentType: "position", payload: { x: 1, y: 2 } }
  });

  await storage.putEdge({
    id: edgeId,
    from: entityId,
    to: componentId,
    type: "has_component",
    data: {}
  });

  await storage.flush();

  const loadedEntity = await storage.getNode(entityId);
  assert.ok(loadedEntity, "Expected entity node to load");
  assert.equal(loadedEntity?.id, entityId);

  const outgoing = await storage.findOutgoing(entityId, "has_component");
  assert.equal(outgoing.length, 1, "Expected one outgoing has_component edge");

  const positionNodes = await storage.findNodesByLabel("position");
  assert.equal(positionNodes.length, 1, "Expected one position component node");

  const exported = await storage.exportSnapshot();
  assert.equal(exported.nodes.length, 2);
  assert.equal(exported.edges.length, 1);

  const bridge = new SyncAsyncGraphBridge(storage, {
    autoFlush: "manual",
    failOnAsyncError: true
  });

  await bridge.hydrateFromBackend();

  const velocityId = bridge.generateId("cmp");
  const velocityEdgeId = bridge.generateId("edge");

  bridge.putNode({
    id: velocityId,
    labels: ["component", "velocity"],
    data: { kind: "component", componentType: "velocity", payload: { x: 3, y: 4 } }
  });

  bridge.putEdge({
    id: velocityEdgeId,
    from: entityId,
    to: velocityId,
    type: "has_component",
    data: {}
  });

  await bridge.flush();

  const velocityNodes = await storage.findNodesByLabel("velocity");
  assert.equal(velocityNodes.length, 1, "Expected one velocity node after bridge flush");

  bridge.importSnapshot(exported);
  await bridge.flush();

  const afterRollback = await storage.exportSnapshot();
  assert.equal(afterRollback.nodes.length, 2, "Expected snapshot restore to remove velocity node");
  assert.equal(afterRollback.edges.length, 1, "Expected snapshot restore to remove velocity edge");

  await storage.shutdown();
  console.log("neo4j integration passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

