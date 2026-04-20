/**
 * Module overview: packages\rollback-netcode\src\index.ts implements graphe source behavior for this module.
 */
import type { NetworkFrameContext, SimulationReducer } from "@graphe/networking";
import { validateReplayDeterminism, type DeterminismValidationResult, type ReplayTape } from "@graphe/runtime";

export interface RollbackNetcodeOptions {
  tickRate?: number;
  maxFrames?: number;
  engineSeed?: number | string;
  fixedDeltaTime?: number;
}

export interface RollbackFrame<TState> {
  frameIndex: number;
  state: TState;
  stateHash: string;
  appliedInputs: number;
}

/**
 * Functionality: Executes the function `deepClone` for this module.
 * Parameters:
 * - value (T): input used by this function.
 * Output: T.
 */
function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Functionality: Executes the function `stableStringify` for this module.
 * Parameters:
 * - value (unknown): input used by this function.
 * Output: string.
 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  const objectValue = value as Record<string, unknown>;
  const keys = Object.keys(objectValue).sort((left, right) => left.localeCompare(right));
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(objectValue[key])}`).join(",")}}`;
}

/**
 * Functionality: Executes the function `hashFNV1aHex` for this module.
 * Parameters:
 * - input (string): input used by this function.
 * Output: string.
 */
function hashFNV1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Functionality: Executes the function `hashState` for this module.
 * Parameters:
 * - state (TState): input used by this function.
 * Output: string.
 */
function hashState<TState>(state: TState): string {
  return hashFNV1aHex(stableStringify(state));
}

export class RollbackNetcodeSession<TState, TInput> {
  private readonly tickRate: number;
  private readonly maxFrames: number;
  private readonly fixedDeltaTime: number;
  private readonly engineSeed: number | string;

  private readonly inputsByFrame = new Map<number, TInput[]>();
  private readonly frames = new Map<number, RollbackFrame<TState>>();
  private latestFrameIndex = 0;

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - reducer (SimulationReducer<TState, TInput>): input used by this constructor.
   * - initialState (TState): input used by this constructor.
   * - options (RollbackNetcodeOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(
    private readonly reducer: SimulationReducer<TState, TInput>,
    initialState: TState,
    options: RollbackNetcodeOptions = {}
  ) {
    this.tickRate = options.tickRate ?? 60;
    this.maxFrames = options.maxFrames ?? 512;
    this.fixedDeltaTime = options.fixedDeltaTime ?? 1 / this.tickRate;
    this.engineSeed = options.engineSeed ?? 1;

    this.frames.set(0, {
      frameIndex: 0,
      state: deepClone(initialState),
      stateHash: hashState(initialState),
      appliedInputs: 0
    });
  }

    /**
   * Functionality: Executes the method `queueInput` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * - input (TInput): input used by this method.
   * Output: no value (void).
   */
queueInput(frameIndex: number, input: TInput): void {
    if (frameIndex <= 0) {
      throw new Error("frameIndex must be > 0 for rollback netcode input.");
    }

    const existing = this.inputsByFrame.get(frameIndex);
    if (existing) {
      existing.push(input);
    } else {
      this.inputsByFrame.set(frameIndex, [input]);
    }
  }

    /**
   * Functionality: Executes the method `advanceTo` for this module.
   * Parameters:
   * - targetFrameIndex (number): input used by this method.
   * Output: RollbackFrame<TState>.
   */
advanceTo(targetFrameIndex: number): RollbackFrame<TState> {
    if (targetFrameIndex < 0) {
      throw new Error("targetFrameIndex must be >= 0");
    }

    if (targetFrameIndex <= this.latestFrameIndex) {
      const existing = this.frames.get(targetFrameIndex);
      if (!existing) {
        throw new Error(`Frame ${targetFrameIndex} is not available.`);
      }

      return existing;
    }

    this.resimulateRange(this.latestFrameIndex + 1, targetFrameIndex);
    this.latestFrameIndex = targetFrameIndex;
    this.trimFrames();

    const latest = this.frames.get(targetFrameIndex);
    if (!latest) {
      throw new Error(`Failed to build frame ${targetFrameIndex}`);
    }

    return latest;
  }

    /**
   * Functionality: Executes the method `applyLateInput` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * - input (TInput): input used by this method.
   * Output: RollbackFrame<TState>.
   */
applyLateInput(frameIndex: number, input: TInput): RollbackFrame<TState> {
    this.queueInput(frameIndex, input);

    if (frameIndex <= this.latestFrameIndex) {
      this.resimulateRange(frameIndex, this.latestFrameIndex);
    }

    const latest = this.frames.get(this.latestFrameIndex);
    if (!latest) {
      throw new Error("Latest frame missing after late input replay.");
    }

    return latest;
  }

    /**
   * Functionality: Executes the method `snapshot` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: RollbackFrame<TState>.
   */
snapshot(frameIndex: number): RollbackFrame<TState> {
    const frame = this.frames.get(frameIndex);
    if (!frame) {
      throw new Error(`Frame ${frameIndex} not found.`);
    }

    return {
      frameIndex: frame.frameIndex,
      state: deepClone(frame.state),
      stateHash: frame.stateHash,
      appliedInputs: frame.appliedInputs
    };
  }

    /**
   * Functionality: Executes the method `getLatestFrame` for this module.
   * Parameters: none.
   * Output: RollbackFrame<TState>.
   */
getLatestFrame(): RollbackFrame<TState> {
    const latest = this.frames.get(this.latestFrameIndex);
    if (!latest) {
      throw new Error("No latest frame available.");
    }

    return latest;
  }

    /**
   * Functionality: Executes the method `listCachedFrames` for this module.
   * Parameters: none.
   * Output: number[].
   */
listCachedFrames(): number[] {
    return Array.from(this.frames.keys()).sort((left, right) => left - right);
  }

    /**
   * Functionality: Executes the method `validateDeterminism` for this module.
   * Parameters: none.
   * Output: DeterminismValidationResult.
   */
validateDeterminism(): DeterminismValidationResult {
    const expected = this.buildReplayTape();
    const actual = this.buildReplayTape();
    return validateReplayDeterminism(expected, actual);
  }

    /**
   * Functionality: Executes the method `resimulateRange` for this module.
   * Parameters:
   * - fromFrameIndex (number): input used by this method.
   * - toFrameIndex (number): input used by this method.
   * Output: no value (void).
   */
private resimulateRange(fromFrameIndex: number, toFrameIndex: number): void {
    if (fromFrameIndex > toFrameIndex) {
      return;
    }

    const baseFrame = this.frames.get(fromFrameIndex - 1);
    if (!baseFrame) {
      throw new Error(`Cannot resimulate from frame ${fromFrameIndex}. Missing base frame ${fromFrameIndex - 1}.`);
    }

    let state = deepClone(baseFrame.state);
    for (let frameIndex = fromFrameIndex; frameIndex <= toFrameIndex; frameIndex += 1) {
      const inputs = this.inputsByFrame.get(frameIndex) ?? [];

      for (const input of inputs) {
        const context: NetworkFrameContext = {
          frameIndex,
          tickRate: this.tickRate
        };

        state = this.reducer(deepClone(state), input, context);
      }

      this.frames.set(frameIndex, {
        frameIndex,
        state: deepClone(state),
        stateHash: hashState(state),
        appliedInputs: inputs.length
      });
    }
  }

    /**
   * Functionality: Executes the method `trimFrames` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
private trimFrames(): void {
    const minFrameToKeep = Math.max(0, this.latestFrameIndex - this.maxFrames);
    for (const frameIndex of this.frames.keys()) {
      if (frameIndex < minFrameToKeep) {
        this.frames.delete(frameIndex);
      }
    }
  }

    /**
   * Functionality: Executes the method `buildReplayTape` for this module.
   * Parameters: none.
   * Output: ReplayTape.
   */
private buildReplayTape(): ReplayTape {
    const frames = this.listCachedFrames()
      .filter((frameIndex) => frameIndex > 0)
      .map((frameIndex) => {
        const frame = this.frames.get(frameIndex);
        if (!frame) {
          throw new Error(`Replay frame ${frameIndex} missing.`);
        }

        return {
          frameIndex,
          dt: this.fixedDeltaTime,
          stateHash: frame.stateHash
        };
      });

    return {
      engineSeed: this.engineSeed,
      fixedDeltaTime: this.fixedDeltaTime,
      frames
    };
  }
}

