/**
 * Module overview: packages\runtime\src\replay.ts implements graphe source behavior for this module.
 */
import type { GraphSnapshot } from "@graphe/core";
import type { EngineFrameContext } from "./contracts";
import { diffSnapshots, hashSnapshot } from "./snapshot-tools";
import type { World } from "./world";

export interface ReplayFrameRecord {
  frameIndex: number;
  dt: number;
  stateHash: string;
  inputHash?: string;
}

export interface ReplayTape {
  engineSeed: number | string;
  fixedDeltaTime: number;
  frames: ReplayFrameRecord[];
  metadata?: Record<string, unknown>;
}

export interface DeterminismValidationResult {
  deterministic: boolean;
  comparedFrames: number;
  firstMismatchFrame?: number;
  reason?: string;
}

export class ReplayRecorder {
  private readonly frames: ReplayFrameRecord[] = [];
  private lastSnapshot?: GraphSnapshot;

    /**
   * Functionality: Executes the method `captureFrame` for this module.
   * Parameters:
   * - world (World): input used by this method.
   * - context (EngineFrameContext): input used by this method.
   * - dt (number): input used by this method.
   * - inputHash (string): input used by this method.
   * Output: ReplayFrameRecord.
   */
captureFrame(
    world: World,
    context: EngineFrameContext,
    dt: number,
    inputHash?: string
  ): ReplayFrameRecord {
    const snapshot = world.exportSnapshot();
    const stateHash = hashSnapshot(snapshot);

    const record: ReplayFrameRecord = {
      frameIndex: context.frameIndex,
      dt,
      stateHash,
      inputHash
    };

    this.frames.push(record);
    this.lastSnapshot = snapshot;
    return record;
  }

    /**
   * Functionality: Executes the method `exportTape` for this module.
   * Parameters:
   * - options ({ engineSeed: number | string; fixedDeltaTime: number; metadata?: Record<string, unknown>; }): input used by this method.
   * Output: ReplayTape.
   */
exportTape(options: {
    engineSeed: number | string;
    fixedDeltaTime: number;
    metadata?: Record<string, unknown>;
  }): ReplayTape {
    return {
      engineSeed: options.engineSeed,
      fixedDeltaTime: options.fixedDeltaTime,
      metadata: options.metadata,
      frames: [...this.frames]
    };
  }

    /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
clear(): void {
    this.frames.length = 0;
    this.lastSnapshot = undefined;
  }

    /**
   * Functionality: Executes the method `getLastSnapshotDiff` for this module.
   * Parameters:
   * - world (World): input used by this method.
   * Output: ReturnType<typeof diffSnapshots> | undefined.
   */
getLastSnapshotDiff(world: World): ReturnType<typeof diffSnapshots> | undefined {
    if (!this.lastSnapshot) {
      return undefined;
    }

    const current = world.exportSnapshot();
    return diffSnapshots(this.lastSnapshot, current);
  }
}

/**
 * Functionality: Executes the function `validateReplayDeterminism` for this module.
 * Parameters:
 * - expected (ReplayTape): input used by this function.
 * - actual (ReplayTape): input used by this function.
 * Output: DeterminismValidationResult.
 */
export function validateReplayDeterminism(expected: ReplayTape, actual: ReplayTape): DeterminismValidationResult {
  if (expected.frames.length !== actual.frames.length) {
    return {
      deterministic: false,
      comparedFrames: Math.min(expected.frames.length, actual.frames.length),
      reason: `Frame count mismatch: expected ${expected.frames.length}, got ${actual.frames.length}`
    };
  }

  for (let i = 0; i < expected.frames.length; i += 1) {
    const left = expected.frames[i];
    const right = actual.frames[i];

    if (left.frameIndex !== right.frameIndex) {
      return {
        deterministic: false,
        comparedFrames: i,
        firstMismatchFrame: i,
        reason: `Frame index mismatch at replay index ${i}`
      };
    }

    if (left.dt !== right.dt) {
      return {
        deterministic: false,
        comparedFrames: i,
        firstMismatchFrame: left.frameIndex,
        reason: `Frame dt mismatch at frame ${left.frameIndex}`
      };
    }

    if (left.stateHash !== right.stateHash) {
      return {
        deterministic: false,
        comparedFrames: i,
        firstMismatchFrame: left.frameIndex,
        reason: `State hash mismatch at frame ${left.frameIndex}`
      };
    }
  }

  return {
    deterministic: true,
    comparedFrames: expected.frames.length
  };
}

