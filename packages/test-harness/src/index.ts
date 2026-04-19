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

export function createTestWorld(options: TestWorldOptions = {}): TestWorldContext {
  const graph = new InMemoryGraphStorage();
  const world = new World(graph);
  const engine = new Engine(world, {
    fixedDeltaTime: options.fixedDeltaTime ?? 1 / 60,
    seed: options.seed ?? 1
  });

  return { world, engine };
}

export function assertSnapshotEquals(actual: GraphSnapshot, expected: GraphSnapshot): void {
  const actualHash = hashSnapshot(actual);
  const expectedHash = hashSnapshot(expected);
  if (actualHash !== expectedHash) {
    throw new Error(`Snapshot mismatch: expected=${expectedHash} actual=${actualHash}`);
  }
}

export async function runSimulationTicks(engine: Engine, secondsPerTick: number, ticks: number): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await engine.advance(secondsPerTick);
  }
}

export function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}
