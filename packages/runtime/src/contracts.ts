/**
 * Module overview: packages\runtime\src\contracts.ts implements graphe source behavior for this module.
 */
import type { Engine } from "./engine";
import type { DeterministicRandomStream } from "./deterministicRandom";
import type { World } from "./world";

export type SystemPhase = "input" | "simulation" | "presentation";

export interface EngineFrameRandomApi {
  stream(streamId: string): DeterministicRandomStream;
  value(streamId: string, sampleIndex?: number): number;
}

export interface EngineFrameContext {
  frameIndex: number;
  simulatedTimeSeconds: number;
  fixedDeltaTime: number;
  random: EngineFrameRandomApi;
}

export interface EngineSystem {
  name: string;
  phase?: SystemPhase;
  after?: string[];
  run(world: World, dt: number, context: EngineFrameContext): void | Promise<void>;
}

export interface EnginePlugin {
  name: string;
  register(engine: Engine): void;
}

