export interface FixedTickTimelineOptions {
  fixedDeltaTime?: number;
  maxSubSteps?: number;
  maxAccumulatedTimeSeconds?: number;
}

export interface FixedTickSchedule {
  steps: number;
  droppedTimeSeconds: number;
  remainingAccumulatedTimeSeconds: number;
}

export interface TimelineState {
  frameIndex: number;
  simulatedTimeSeconds: number;
}

export class FixedTickTimeline {
  readonly fixedDeltaTime: number;

  private readonly maxSubSteps: number;
  private readonly maxAccumulatedTimeSeconds: number;
  private accumulatedTimeSeconds = 0;
  private frameIndex = 0;
  private simulatedTimeSeconds = 0;

  constructor(options: FixedTickTimelineOptions = {}) {
    const fixedDeltaTime = options.fixedDeltaTime ?? 1 / 60;
    if (!Number.isFinite(fixedDeltaTime) || fixedDeltaTime <= 0) {
      throw new Error("fixedDeltaTime must be a finite value greater than zero.");
    }

    this.fixedDeltaTime = fixedDeltaTime;
    this.maxSubSteps = options.maxSubSteps ?? 8;
    this.maxAccumulatedTimeSeconds = options.maxAccumulatedTimeSeconds ?? this.fixedDeltaTime * this.maxSubSteps;
  }

  getState(): TimelineState {
    return {
      frameIndex: this.frameIndex,
      simulatedTimeSeconds: this.simulatedTimeSeconds
    };
  }

  schedule(elapsedTimeSeconds: number): FixedTickSchedule {
    const safeElapsed = Number.isFinite(elapsedTimeSeconds) ? Math.max(0, elapsedTimeSeconds) : 0;
    this.accumulatedTimeSeconds += safeElapsed;

    let droppedTimeSeconds = 0;
    if (this.accumulatedTimeSeconds > this.maxAccumulatedTimeSeconds) {
      droppedTimeSeconds = this.accumulatedTimeSeconds - this.maxAccumulatedTimeSeconds;
      this.accumulatedTimeSeconds = this.maxAccumulatedTimeSeconds;
    }

    const theoreticalSteps = Math.floor(this.accumulatedTimeSeconds / this.fixedDeltaTime);
    const steps = Math.min(theoreticalSteps, this.maxSubSteps);
    this.accumulatedTimeSeconds -= steps * this.fixedDeltaTime;

    return {
      steps,
      droppedTimeSeconds,
      remainingAccumulatedTimeSeconds: this.accumulatedTimeSeconds
    };
  }

  commitStep(stepDeltaTimeSeconds: number): void {
    this.frameIndex += 1;
    this.simulatedTimeSeconds += stepDeltaTimeSeconds;
  }

  reset(): void {
    this.accumulatedTimeSeconds = 0;
    this.frameIndex = 0;
    this.simulatedTimeSeconds = 0;
  }
}
