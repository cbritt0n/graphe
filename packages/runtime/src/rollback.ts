/**
 * Module overview: packages\runtime\src\rollback.ts implements graphe source behavior for this module.
 */
import type { GraphSnapshot } from "@graphe/core";
import { diffSnapshots, hashSnapshot, type GraphSnapshotDiff } from "./snapshot-tools";
import type { World } from "./world";

export interface RollbackCheckpoint {
  frameIndex: number;
  snapshot: GraphSnapshot;
  stateHash: string;
}

export interface RollbackManagerOptions {
  maxCheckpoints?: number;
}

export class RollbackManager {
  private readonly checkpoints: RollbackCheckpoint[] = [];
  private readonly maxCheckpoints: number;

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - world (World): input used by this constructor.
   * - options (RollbackManagerOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(private readonly world: World, options: RollbackManagerOptions = {}) {
    this.maxCheckpoints = options.maxCheckpoints ?? 120;
  }

    /**
   * Functionality: Executes the method `capture` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: RollbackCheckpoint.
   */
capture(frameIndex: number): RollbackCheckpoint {
    const snapshot = this.world.exportSnapshot();
    const checkpoint: RollbackCheckpoint = {
      frameIndex,
      snapshot,
      stateHash: hashSnapshot(snapshot)
    };

    this.checkpoints.push(checkpoint);
    this.trim();
    return checkpoint;
  }

    /**
   * Functionality: Executes the method `listFrames` for this module.
   * Parameters: none.
   * Output: number[].
   */
listFrames(): number[] {
    return this.checkpoints.map((checkpoint) => checkpoint.frameIndex);
  }

    /**
   * Functionality: Executes the method `rollbackTo` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: boolean.
   */
rollbackTo(frameIndex: number): boolean {
    const checkpoint = this.checkpoints.find((entry) => entry.frameIndex === frameIndex);
    if (!checkpoint) {
      return false;
    }

    this.world.importSnapshot(checkpoint.snapshot);
    return true;
  }

    /**
   * Functionality: Executes the method `diffBetween` for this module.
   * Parameters:
   * - fromFrameIndex (number): input used by this method.
   * - toFrameIndex (number): input used by this method.
   * Output: GraphSnapshotDiff.
   */
diffBetween(fromFrameIndex: number, toFrameIndex: number): GraphSnapshotDiff {
    const from = this.checkpoints.find((entry) => entry.frameIndex === fromFrameIndex);
    if (!from) {
      throw new Error(`Checkpoint for frame ${fromFrameIndex} not found.`);
    }

    const to = this.checkpoints.find((entry) => entry.frameIndex === toFrameIndex);
    if (!to) {
      throw new Error(`Checkpoint for frame ${toFrameIndex} not found.`);
    }

    return diffSnapshots(from.snapshot, to.snapshot);
  }

    /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
clear(): void {
    this.checkpoints.length = 0;
  }

    /**
   * Functionality: Executes the method `trim` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
private trim(): void {
    while (this.checkpoints.length > this.maxCheckpoints) {
      this.checkpoints.shift();
    }
  }
}

