/**
 * Module overview: packages\runtime\src\timeline.ts implements graphe source behavior for this module.
 */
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

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - options (FixedTickTimelineOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(options: FixedTickTimelineOptions = {}) {
    const fixedDeltaTime = options.fixedDeltaTime ?? 1 / 60;
    if (!Number.isFinite(fixedDeltaTime) || fixedDeltaTime <= 0) {
      throw new Error("fixedDeltaTime must be a finite value greater than zero.");
    }

    this.fixedDeltaTime = fixedDeltaTime;
    this.maxSubSteps = options.maxSubSteps ?? 8;
    this.maxAccumulatedTimeSeconds = options.maxAccumulatedTimeSeconds ?? this.fixedDeltaTime * this.maxSubSteps;
  }

    /**
   * Functionality: Executes the method `getState` for this module.
   * Parameters: none.
   * Output: TimelineState.
   */
getState(): TimelineState {
    return {
      frameIndex: this.frameIndex,
      simulatedTimeSeconds: this.simulatedTimeSeconds
    };
  }

    /**
   * Functionality: Executes the method `schedule` for this module.
   * Parameters:
   * - elapsedTimeSeconds (number): input used by this method.
   * Output: FixedTickSchedule.
   */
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

    /**
   * Functionality: Executes the method `commitStep` for this module.
   * Parameters:
   * - stepDeltaTimeSeconds (number): input used by this method.
   * Output: no value (void).
   */
commitStep(stepDeltaTimeSeconds: number): void {
    this.frameIndex += 1;
    this.simulatedTimeSeconds += stepDeltaTimeSeconds;
  }

    /**
   * Functionality: Executes the method `reset` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
reset(): void {
    this.accumulatedTimeSeconds = 0;
    this.frameIndex = 0;
    this.simulatedTimeSeconds = 0;
  }
}

