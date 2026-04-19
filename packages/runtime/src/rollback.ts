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

  constructor(private readonly world: World, options: RollbackManagerOptions = {}) {
    this.maxCheckpoints = options.maxCheckpoints ?? 120;
  }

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

  listFrames(): number[] {
    return this.checkpoints.map((checkpoint) => checkpoint.frameIndex);
  }

  rollbackTo(frameIndex: number): boolean {
    const checkpoint = this.checkpoints.find((entry) => entry.frameIndex === frameIndex);
    if (!checkpoint) {
      return false;
    }

    this.world.importSnapshot(checkpoint.snapshot);
    return true;
  }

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

  clear(): void {
    this.checkpoints.length = 0;
  }

  private trim(): void {
    while (this.checkpoints.length > this.maxCheckpoints) {
      this.checkpoints.shift();
    }
  }
}
