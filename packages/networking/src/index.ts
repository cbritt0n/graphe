import type { EngineSystem } from "@graphe/runtime";

export type AuthorityModel = "server-authoritative" | "host-authoritative" | "lockstep-peer";

export interface NetworkFrameContext {
  frameIndex: number;
  tickRate: number;
}

export interface AuthoritativeFrame<TState> {
  frameIndex: number;
  state: TState;
}

export type SimulationReducer<TState, TInput> = (
  currentState: TState,
  input: TInput,
  context: NetworkFrameContext
) => TState;

export class AuthoritativeServer<TState, TInput> {
  private readonly inputQueue = new Map<number, TInput[]>();
  private readonly frames = new Map<number, AuthoritativeFrame<TState>>();

  constructor(
    private readonly reducer: SimulationReducer<TState, TInput>,
    initialState: TState,
    private readonly tickRate = 60
  ) {
    this.frames.set(0, {
      frameIndex: 0,
      state: initialState
    });
  }

  enqueueInput(frameIndex: number, input: TInput): void {
    const queue = this.inputQueue.get(frameIndex);
    if (queue) {
      queue.push(input);
    } else {
      this.inputQueue.set(frameIndex, [input]);
    }
  }

  advanceTo(frameIndex: number): AuthoritativeFrame<TState> {
    if (frameIndex < 0) {
      throw new Error("frameIndex must be >= 0");
    }

    let latestFrame = this.getLatestFrame();
    if (frameIndex <= latestFrame.frameIndex) {
      const existing = this.frames.get(frameIndex);
      if (!existing) {
        throw new Error(`Frame ${frameIndex} is not cached.`);
      }

      return existing;
    }

    for (let i = latestFrame.frameIndex + 1; i <= frameIndex; i += 1) {
      let state = latestFrame.state;
      const inputs = this.inputQueue.get(i) ?? [];

      for (const input of inputs) {
        state = this.reducer(state, input, {
          frameIndex: i,
          tickRate: this.tickRate
        });
      }

      latestFrame = {
        frameIndex: i,
        state
      };

      this.frames.set(i, latestFrame);
      this.inputQueue.delete(i);
    }

    return latestFrame;
  }

  snapshot(frameIndex: number): AuthoritativeFrame<TState> {
    const frame = this.frames.get(frameIndex);
    if (!frame) {
      throw new Error(`No authoritative snapshot available for frame ${frameIndex}.`);
    }

    return {
      frameIndex: frame.frameIndex,
      state: JSON.parse(JSON.stringify(frame.state)) as TState
    };
  }

  getLatestFrame(): AuthoritativeFrame<TState> {
    const latestIndex = Math.max(...this.frames.keys());
    const latest = this.frames.get(latestIndex);
    if (!latest) {
      throw new Error("No frames available.");
    }

    return latest;
  }
}

export interface PredictedFrame<TState, TInput> {
  frameIndex: number;
  input: TInput;
  state: TState;
}

export class ClientPredictor<TState, TInput> {
  private readonly predictedFrames = new Map<number, PredictedFrame<TState, TInput>>();
  private baseState: TState;
  private baseFrameIndex: number;

  constructor(
    private readonly reducer: SimulationReducer<TState, TInput>,
    initialState: TState,
    initialFrameIndex = 0,
    private readonly tickRate = 60
  ) {
    this.baseState = initialState;
    this.baseFrameIndex = initialFrameIndex;
  }

  pushLocalInput(frameIndex: number, input: TInput): PredictedFrame<TState, TInput> {
    const previousState = this.resolvePreviousState(frameIndex);
    const predictedState = this.reducer(previousState, input, {
      frameIndex,
      tickRate: this.tickRate
    });

    const predicted: PredictedFrame<TState, TInput> = {
      frameIndex,
      input,
      state: predictedState
    };

    this.predictedFrames.set(frameIndex, predicted);
    return predicted;
  }

  reconcile(authoritative: AuthoritativeFrame<TState>): void {
    this.baseFrameIndex = authoritative.frameIndex;
    this.baseState = authoritative.state;

    const replayInputs = Array.from(this.predictedFrames.values())
      .filter((frame) => frame.frameIndex > authoritative.frameIndex)
      .sort((left, right) => left.frameIndex - right.frameIndex)
      .map((frame) => ({ frameIndex: frame.frameIndex, input: frame.input }));

    this.predictedFrames.clear();

    let currentState = authoritative.state;
    for (const replay of replayInputs) {
      currentState = this.reducer(currentState, replay.input, {
        frameIndex: replay.frameIndex,
        tickRate: this.tickRate
      });

      this.predictedFrames.set(replay.frameIndex, {
        frameIndex: replay.frameIndex,
        input: replay.input,
        state: currentState
      });
    }
  }

  getPredictedState(frameIndex: number): TState | undefined {
    if (frameIndex <= this.baseFrameIndex) {
      return frameIndex === this.baseFrameIndex ? this.baseState : undefined;
    }

    return this.predictedFrames.get(frameIndex)?.state;
  }

  latestPredictedFrame(): PredictedFrame<TState, TInput> | undefined {
    if (this.predictedFrames.size === 0) {
      return undefined;
    }

    const latest = Math.max(...this.predictedFrames.keys());
    return this.predictedFrames.get(latest);
  }

  private resolvePreviousState(frameIndex: number): TState {
    const previousFrameIndex = frameIndex - 1;
    if (previousFrameIndex <= this.baseFrameIndex) {
      return this.baseState;
    }

    const previous = this.predictedFrames.get(previousFrameIndex);
    if (!previous) {
      throw new Error(`Missing predicted frame ${previousFrameIndex} before frame ${frameIndex}.`);
    }

    return previous.state;
  }
}

export interface ReplicationEnvelope<TState> {
  authorityModel: AuthorityModel;
  frameIndex: number;
  state: TState;
}

export function createNetworkSyncSystem<TState>(options: {
  name?: string;
  phase?: "input" | "simulation" | "presentation";
  authorityModel: AuthorityModel;
  snapshot: () => ReplicationEnvelope<TState>;
  publish: (envelope: ReplicationEnvelope<TState>) => void;
}): EngineSystem {
  return {
    name: options.name ?? "network_sync",
    phase: options.phase ?? "presentation",
    run(_world, _dt, context) {
      const envelope = options.snapshot();
      options.publish({
        ...envelope,
        frameIndex: context.frameIndex
      });
    }
  };
}
