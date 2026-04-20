/**
 * Module overview: packages\test-harness\src\index.ts implements graphe source behavior for this module.
 */
import type { GraphSnapshot } from "@graphe/core";
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { Engine, World } from "@graphe/runtime";
import { hashSnapshot } from "@graphe/runtime";

export interface TestWorldOptions {
  fixedDeltaTime?: number;
  seed?: number | string;
}

export interface TestWorldContext {
  world: World;
  engine: Engine;
}

/**
 * Functionality: Executes the function `createTestWorld` for this module.
 * Parameters:
 * - options (TestWorldOptions): input used by this function.
 * Output: TestWorldContext.
 */
export function createTestWorld(options: TestWorldOptions = {}): TestWorldContext {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: options.fixedDeltaTime ?? 1 / 60,
    seed: options.seed ?? 1
  });

  return { world, engine };
}

/**
 * Functionality: Executes the function `assertSnapshotEquals` for this module.
 * Parameters:
 * - actual (GraphSnapshot): input used by this function.
 * - expected (GraphSnapshot): input used by this function.
 * Output: no value (void).
 */
export function assertSnapshotEquals(actual: GraphSnapshot, expected: GraphSnapshot): void {
  const actualHash = hashSnapshot(actual);
  const expectedHash = hashSnapshot(expected);
  if (actualHash !== expectedHash) {
    throw new Error(`Snapshot mismatch: expected=${expectedHash} actual=${actualHash}`);
  }
}

/**
 * Functionality: Executes the function `runSimulationTicks` for this module.
 * Parameters:
 * - engine (Engine): input used by this function.
 * - secondsPerTick (number): input used by this function.
 * - ticks (number): input used by this function.
 * Output: no value (void).
 */
export async function runSimulationTicks(engine: Engine, secondsPerTick: number, ticks: number): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await engine.advance(secondsPerTick);
  }
}

/**
 * Functionality: Executes the function `assert` for this module.
 * Parameters:
 * - condition (unknown): input used by this function.
 * - message (string): input used by this function.
 * Output: no value (void).
 */
export function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

