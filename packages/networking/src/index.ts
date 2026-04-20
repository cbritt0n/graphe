/**
 * Module overview: packages\networking\src\index.ts implements graphe source behavior for this module.
 */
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

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - reducer (SimulationReducer<TState, TInput>): input used by this constructor.
   * - initialState (TState): input used by this constructor.
   * - tickRate (unknown): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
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

    /**
   * Functionality: Executes the method `enqueueInput` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * - input (TInput): input used by this method.
   * Output: no value (void).
   */
enqueueInput(frameIndex: number, input: TInput): void {
    const queue = this.inputQueue.get(frameIndex);
    if (queue) {
      queue.push(input);
    } else {
      this.inputQueue.set(frameIndex, [input]);
    }
  }

    /**
   * Functionality: Executes the method `advanceTo` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: AuthoritativeFrame<TState>.
   */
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

    /**
   * Functionality: Executes the method `snapshot` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: AuthoritativeFrame<TState>.
   */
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

    /**
   * Functionality: Executes the method `getLatestFrame` for this module.
   * Parameters: none.
   * Output: AuthoritativeFrame<TState>.
   */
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

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - reducer (SimulationReducer<TState, TInput>): input used by this constructor.
   * - initialState (TState): input used by this constructor.
   * - initialFrameIndex (unknown): input used by this constructor.
   * - tickRate (unknown): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(
    private readonly reducer: SimulationReducer<TState, TInput>,
    initialState: TState,
    initialFrameIndex = 0,
    private readonly tickRate = 60
  ) {
    this.baseState = initialState;
    this.baseFrameIndex = initialFrameIndex;
  }

    /**
   * Functionality: Executes the method `pushLocalInput` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * - input (TInput): input used by this method.
   * Output: PredictedFrame<TState, TInput>.
   */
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

    /**
   * Functionality: Executes the method `reconcile` for this module.
   * Parameters:
   * - authoritative (AuthoritativeFrame<TState>): input used by this method.
   * Output: no value (void).
   */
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

    /**
   * Functionality: Executes the method `getPredictedState` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: TState | undefined.
   */
getPredictedState(frameIndex: number): TState | undefined {
    if (frameIndex <= this.baseFrameIndex) {
      return frameIndex === this.baseFrameIndex ? this.baseState : undefined;
    }

    return this.predictedFrames.get(frameIndex)?.state;
  }

    /**
   * Functionality: Executes the method `latestPredictedFrame` for this module.
   * Parameters: none.
   * Output: PredictedFrame<TState, TInput> | undefined.
   */
latestPredictedFrame(): PredictedFrame<TState, TInput> | undefined {
    if (this.predictedFrames.size === 0) {
      return undefined;
    }

    const latest = Math.max(...this.predictedFrames.keys());
    return this.predictedFrames.get(latest);
  }

    /**
   * Functionality: Executes the method `resolvePreviousState` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * Output: TState.
   */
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

/**
 * Functionality: Executes the function `createNetworkSyncSystem` for this module.
 * Parameters:
 * - options ({ name?: string; phase?: "input" | "simulation" | "presentation"; authorityModel: AuthorityModel; snapshot: () => ReplicationEnvelope<TState>; publish: (envelope: ReplicationEnvelope<TState>) => void; }): input used by this function.
 * Output: EngineSystem.
 */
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
        /**
     * Functionality: Executes the method `run` for this module.
     * Parameters:
     * - _world (unknown): input used by this method.
     * - _dt (unknown): input used by this method.
     * - context (unknown): input used by this method.
     * Output: the value inferred by implementation.
     */
run(_world, _dt, context) {
      const envelope = options.snapshot();
      options.publish({
        ...envelope,
        frameIndex: context.frameIndex
      });
    }
  };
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

export interface TimedStateSample<TState> {
  timestampMs: number;
  frameIndex: number;
  state: TState;
}

export type StateInterpolator<TState> = (fromState: TState, toState: TState, alpha: number) => TState;

export class StateHistoryBuffer<TState> {
  private readonly samples: TimedStateSample<TState>[] = [];

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - maxSamples (unknown): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(private readonly maxSamples = 240) {}

    /**
   * Functionality: Executes the method `push` for this module.
   * Parameters:
   * - sample (TimedStateSample<TState>): input used by this method.
   * Output: no value (void).
   */
push(sample: TimedStateSample<TState>): void {
    this.samples.push({
      ...sample,
      state: deepClone(sample.state)
    });

    this.samples.sort((left, right) => left.timestampMs - right.timestampMs);

    while (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
  }

    /**
   * Functionality: Executes the method `getSnapshotAt` for this module.
   * Parameters:
   * - targetTimestampMs (number): input used by this method.
   * - interpolate (StateInterpolator<TState>): input used by this method.
   * Output: TState | undefined.
   */
getSnapshotAt(targetTimestampMs: number, interpolate: StateInterpolator<TState>): TState | undefined {
    if (this.samples.length === 0) {
      return undefined;
    }

    let before: TimedStateSample<TState> | undefined;
    let after: TimedStateSample<TState> | undefined;

    for (const sample of this.samples) {
      if (sample.timestampMs <= targetTimestampMs) {
        before = sample;
      }

      if (sample.timestampMs >= targetTimestampMs) {
        after = sample;
        break;
      }
    }

    if (!before && after) {
      return deepClone(after.state);
    }

    if (before && !after) {
      return deepClone(before.state);
    }

    if (!before || !after) {
      return undefined;
    }

    if (before.timestampMs === after.timestampMs) {
      return deepClone(before.state);
    }

    const alpha = (targetTimestampMs - before.timestampMs) / (after.timestampMs - before.timestampMs);
    return interpolate(before.state, after.state, Math.max(0, Math.min(1, alpha)));
  }

    /**
   * Functionality: Executes the method `latest` for this module.
   * Parameters: none.
   * Output: TimedStateSample<TState> | undefined.
   */
latest(): TimedStateSample<TState> | undefined {
    if (this.samples.length === 0) {
      return undefined;
    }

    return this.samples[this.samples.length - 1];
  }
}

/**
 * Functionality: Executes the function `linearInterpolateNumericRecord` for this module.
 * Parameters:
 * - fromState (TState): input used by this function.
 * - toState (TState): input used by this function.
 * - alpha (number): input used by this function.
 * Output: TState.
 */
export function linearInterpolateNumericRecord<TState extends Record<string, number>>(
  fromState: TState,
  toState: TState,
  alpha: number
): TState {
  const output: Record<string, number> = {};
  for (const key of Object.keys(fromState)) {
    const fromValue = fromState[key];
    const toValue = toState[key] ?? fromValue;
    output[key] = fromValue + (toValue - fromValue) * alpha;
  }

  return output as TState;
}

export type StateExtrapolator<TState, TVelocity> = (
  latestState: TState,
  velocity: TVelocity,
  deltaSeconds: number
) => TState;

/**
 * Functionality: Executes the function `extrapolateFromVelocity` for this module.
 * Parameters:
 * - latestState (TState): input used by this function.
 * - velocity (TVelocity): input used by this function.
 * - deltaSeconds (number): input used by this function.
 * - extrapolate (StateExtrapolator<TState, TVelocity>): input used by this function.
 * Output: TState.
 */
export function extrapolateFromVelocity<TState, TVelocity>(
  latestState: TState,
  velocity: TVelocity,
  deltaSeconds: number,
  extrapolate: StateExtrapolator<TState, TVelocity>
): TState {
  return extrapolate(latestState, velocity, deltaSeconds);
}

export interface ClientInputEnvelope<TInput> {
  clientId: string;
  frameIndex: number;
  sentAtMs: number;
  payload: TInput;
}

export interface AuthorityGuardrailsOptions<TInput> {
  maxFutureFrames?: number;
  maxPastFrames?: number;
  maxInputsPerSecond?: number;
  maxInputMagnitude?: number;
  measureMagnitude?: (payload: TInput) => number;
}

export interface GuardrailCheckContext {
  serverFrameIndex: number;
  serverNowMs: number;
}

export interface GuardrailDecision {
  accepted: boolean;
  violations: string[];
}

export class AuthorityGuardrails<TInput> {
  private readonly maxFutureFrames: number;
  private readonly maxPastFrames: number;
  private readonly maxInputsPerSecond: number;
  private readonly maxInputMagnitude?: number;
  private readonly measureMagnitude?: (payload: TInput) => number;
  private readonly inputTimesByClient = new Map<string, number[]>();

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - options (AuthorityGuardrailsOptions<TInput>): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(options: AuthorityGuardrailsOptions<TInput> = {}) {
    this.maxFutureFrames = options.maxFutureFrames ?? 6;
    this.maxPastFrames = options.maxPastFrames ?? 32;
    this.maxInputsPerSecond = options.maxInputsPerSecond ?? 60;
    this.maxInputMagnitude = options.maxInputMagnitude;
    this.measureMagnitude = options.measureMagnitude;
  }

    /**
   * Functionality: Executes the method `validateInput` for this module.
   * Parameters:
   * - envelope (ClientInputEnvelope<TInput>): input used by this method.
   * - context (GuardrailCheckContext): input used by this method.
   * Output: GuardrailDecision.
   */
validateInput(envelope: ClientInputEnvelope<TInput>, context: GuardrailCheckContext): GuardrailDecision {
    const violations: string[] = [];

    if (envelope.frameIndex > context.serverFrameIndex + this.maxFutureFrames) {
      violations.push("input_frame_too_far_in_future");
    }

    if (envelope.frameIndex < context.serverFrameIndex - this.maxPastFrames) {
      violations.push("input_frame_too_far_in_past");
    }

    const times = this.inputTimesByClient.get(envelope.clientId) ?? [];
    const recentTimes = times.filter((timestampMs) => context.serverNowMs - timestampMs <= 1000);
    recentTimes.push(context.serverNowMs);
    this.inputTimesByClient.set(envelope.clientId, recentTimes);

    if (recentTimes.length > this.maxInputsPerSecond) {
      violations.push("input_rate_limit_exceeded");
    }

    if (this.maxInputMagnitude !== undefined && this.measureMagnitude) {
      const magnitude = this.measureMagnitude(envelope.payload);
      if (magnitude > this.maxInputMagnitude) {
        violations.push("input_magnitude_exceeded");
      }
    }

    return {
      accepted: violations.length === 0,
      violations
    };
  }
}

export interface AntiCheatContext<TState, TInput> {
  clientId: string;
  frameIndex: number;
  input: TInput;
  previousState: TState;
  nextState: TState;
}

export type AntiCheatRule<TState, TInput> = (context: AntiCheatContext<TState, TInput>) => string | undefined;

export interface AntiCheatResult {
  valid: boolean;
  violations: string[];
}

export class AntiCheatVerifier<TState, TInput> {
    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - rules (AntiCheatRule<TState, TInput>[]): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(private readonly rules: AntiCheatRule<TState, TInput>[]) {}

    /**
   * Functionality: Executes the method `evaluate` for this module.
   * Parameters:
   * - context (AntiCheatContext<TState, TInput>): input used by this method.
   * Output: AntiCheatResult.
   */
evaluate(context: AntiCheatContext<TState, TInput>): AntiCheatResult {
    const violations = this.rules
      .map((rule) => rule(context))
      .filter((value): value is string => typeof value === "string" && value.length > 0);

    return {
      valid: violations.length === 0,
      violations
    };
  }
}

/**
 * Functionality: Executes the function `createMaxCoordinateDeltaRule` for this module.
 * Parameters:
 * - options ({ name: string; maxDelta: number; getPosition: (state: unknown) => { x: number; y: number }; }): input used by this function.
 * Output: AntiCheatRule<unknown, TInput>.
 */
export function createMaxCoordinateDeltaRule<TInput>(options: {
  name: string;
  maxDelta: number;
  getPosition: (state: unknown) => { x: number; y: number };
}): AntiCheatRule<unknown, TInput> {
  return (context) => {
    const previous = options.getPosition(context.previousState);
    const next = options.getPosition(context.nextState);
    const delta = Math.hypot(next.x - previous.x, next.y - previous.y);
    if (delta > options.maxDelta) {
      return `${options.name}:delta=${delta.toFixed(3)}>${options.maxDelta.toFixed(3)}`;
    }

    return undefined;
  };
}

export interface NetworkSample {
  timestampMs: number;
  rttMs: number;
  jitterMs: number;
  packetBytes: number;
  packetsSent: number;
  packetsDropped: number;
  frameDriftMs: number;
}

export interface NetworkProfileSummary {
  samples: number;
  avgRttMs: number;
  p95RttMs: number;
  maxRttMs: number;
  avgJitterMs: number;
  totalPacketBytes: number;
  packetLossRate: number;
  avgFrameDriftMs: number;
}

/**
 * Functionality: Executes the function `percentile` for this module.
 * Parameters:
 * - values (number[]): input used by this function.
 * - percentileValue (number): input used by this function.
 * Output: number.
 */
function percentile(values: number[], percentileValue: number): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((percentileValue / 100) * sorted.length) - 1));
  return sorted[index];
}

/**
 * Functionality: Executes the function `average` for this module.
 * Parameters:
 * - values (number[]): input used by this function.
 * Output: number.
 */
function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export class NetworkProfiler {
  private readonly samples: NetworkSample[] = [];

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - maxSamples (unknown): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(private readonly maxSamples = 600) {}

    /**
   * Functionality: Executes the method `push` for this module.
   * Parameters:
   * - sample (NetworkSample): input used by this method.
   * Output: no value (void).
   */
push(sample: NetworkSample): void {
    this.samples.push(sample);
    while (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
  }

    /**
   * Functionality: Executes the method `summarize` for this module.
   * Parameters:
   * - windowMs (number): input used by this method.
   * Output: NetworkProfileSummary.
   */
summarize(windowMs?: number): NetworkProfileSummary {
    const selected =
      windowMs === undefined || this.samples.length === 0
        ? [...this.samples]
        : this.samples.filter((sample) => this.samples[this.samples.length - 1].timestampMs - sample.timestampMs <= windowMs);

    const rtts = selected.map((sample) => sample.rttMs);
    const jitters = selected.map((sample) => sample.jitterMs);
    const drifts = selected.map((sample) => sample.frameDriftMs);

    const totalSent = selected.reduce((sum, sample) => sum + sample.packetsSent, 0);
    const totalDropped = selected.reduce((sum, sample) => sum + sample.packetsDropped, 0);

    return {
      samples: selected.length,
      avgRttMs: average(rtts),
      p95RttMs: percentile(rtts, 95),
      maxRttMs: rtts.length === 0 ? 0 : Math.max(...rtts),
      avgJitterMs: average(jitters),
      totalPacketBytes: selected.reduce((sum, sample) => sum + sample.packetBytes, 0),
      packetLossRate: totalSent + totalDropped === 0 ? 0 : totalDropped / (totalSent + totalDropped),
      avgFrameDriftMs: average(drifts)
    };
  }
}

export interface SessionClient {
  clientId: string;
  joinedAtMs: number;
  lastSeenAtMs: number;
  connected: boolean;
}

export interface SessionInput<TInput> {
  clientId: string;
  frameIndex: number;
  input: TInput;
}

export interface SessionRecoveryPoint<TState> {
  sessionId: string;
  frameIndex: number;
  state: TState;
  connectedClients: string[];
  capturedAtMs: number;
  label?: string;
}

export interface SessionAdvanceResult<TState> {
  frameIndex: number;
  state: TState;
  appliedInputs: number;
}

export class ServerSessionOrchestrator<TState, TInput> {
  private readonly clients = new Map<string, SessionClient>();
  private readonly inputsByFrame = new Map<number, SessionInput<TInput>[]>();
  private readonly recoveryPoints: SessionRecoveryPoint<TState>[] = [];
  private frameIndex = 0;
  private state: TState;

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - reducer (SimulationReducer<TState, TInput>): input used by this constructor.
   * - initialState (TState): input used by this constructor.
   * - tickRate (unknown): input used by this constructor.
   * - maxRecoveryPoints (unknown): input used by this constructor.
   * - now (() => number): input used by this constructor.
   * - sessionId (unknown): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(
    private readonly reducer: SimulationReducer<TState, TInput>,
    initialState: TState,
    private readonly tickRate = 60,
    private readonly maxRecoveryPoints = 16,
    private readonly now: () => number = () => Date.now(),
    readonly sessionId = `session_${Math.random().toString(36).slice(2, 10)}`
  ) {
    this.state = deepClone(initialState);
  }

    /**
   * Functionality: Executes the method `connectClient` for this module.
   * Parameters:
   * - clientId (string): input used by this method.
   * Output: SessionClient.
   */
connectClient(clientId: string): SessionClient {
    const timestamp = this.now();
    const client: SessionClient = {
      clientId,
      joinedAtMs: timestamp,
      lastSeenAtMs: timestamp,
      connected: true
    };

    this.clients.set(clientId, client);
    return client;
  }

    /**
   * Functionality: Executes the method `disconnectClient` for this module.
   * Parameters:
   * - clientId (string): input used by this method.
   * Output: boolean.
   */
disconnectClient(clientId: string): boolean {
    const client = this.clients.get(clientId);
    if (!client) {
      return false;
    }

    client.connected = false;
    client.lastSeenAtMs = this.now();
    return true;
  }

    /**
   * Functionality: Executes the method `heartbeat` for this module.
   * Parameters:
   * - clientId (string): input used by this method.
   * Output: boolean.
   */
heartbeat(clientId: string): boolean {
    const client = this.clients.get(clientId);
    if (!client || !client.connected) {
      return false;
    }

    client.lastSeenAtMs = this.now();
    return true;
  }

    /**
   * Functionality: Executes the method `listClients` for this module.
   * Parameters: none.
   * Output: SessionClient[].
   */
listClients(): SessionClient[] {
    return Array.from(this.clients.values()).map((client) => ({ ...client }));
  }

    /**
   * Functionality: Executes the method `enqueueInput` for this module.
   * Parameters:
   * - clientId (string): input used by this method.
   * - frameIndex (number): input used by this method.
   * - input (TInput): input used by this method.
   * Output: no value (void).
   */
enqueueInput(clientId: string, frameIndex: number, input: TInput): void {
    const client = this.clients.get(clientId);
    if (!client || !client.connected) {
      throw new Error(`Client ${clientId} is not connected.`);
    }

    client.lastSeenAtMs = this.now();

    const queue = this.inputsByFrame.get(frameIndex);
    const envelope: SessionInput<TInput> = { clientId, frameIndex, input };
    if (queue) {
      queue.push(envelope);
    } else {
      this.inputsByFrame.set(frameIndex, [envelope]);
    }
  }

    /**
   * Functionality: Executes the method `advanceTo` for this module.
   * Parameters:
   * - targetFrameIndex (number): input used by this method.
   * Output: SessionAdvanceResult<TState>.
   */
advanceTo(targetFrameIndex: number): SessionAdvanceResult<TState> {
    if (targetFrameIndex < this.frameIndex) {
      throw new Error("Cannot move session frame backwards during advance.");
    }

    let appliedInputs = 0;
    for (let frame = this.frameIndex + 1; frame <= targetFrameIndex; frame += 1) {
      const queued = this.inputsByFrame.get(frame) ?? [];
      for (const item of queued) {
        this.state = this.reducer(deepClone(this.state), item.input, {
          frameIndex: frame,
          tickRate: this.tickRate
        });
        appliedInputs += 1;
      }

      this.inputsByFrame.delete(frame);
      this.frameIndex = frame;
    }

    return {
      frameIndex: this.frameIndex,
      state: deepClone(this.state),
      appliedInputs
    };
  }

    /**
   * Functionality: Executes the method `captureRecoveryPoint` for this module.
   * Parameters:
   * - label (string): input used by this method.
   * Output: SessionRecoveryPoint<TState>.
   */
captureRecoveryPoint(label?: string): SessionRecoveryPoint<TState> {
    const point: SessionRecoveryPoint<TState> = {
      sessionId: this.sessionId,
      frameIndex: this.frameIndex,
      state: deepClone(this.state),
      connectedClients: this.listClients()
        .filter((client) => client.connected)
        .map((client) => client.clientId),
      capturedAtMs: this.now(),
      label
    };

    this.recoveryPoints.push(point);
    while (this.recoveryPoints.length > this.maxRecoveryPoints) {
      this.recoveryPoints.shift();
    }

    return point;
  }

    /**
   * Functionality: Executes the method `listRecoveryPoints` for this module.
   * Parameters: none.
   * Output: SessionRecoveryPoint<TState>[].
   */
listRecoveryPoints(): SessionRecoveryPoint<TState>[] {
    return this.recoveryPoints.map((point) => ({
      ...point,
      state: deepClone(point.state),
      connectedClients: [...point.connectedClients]
    }));
  }

    /**
   * Functionality: Executes the method `restore` for this module.
   * Parameters:
   * - point (SessionRecoveryPoint<TState>): input used by this method.
   * Output: no value (void).
   */
restore(point: SessionRecoveryPoint<TState>): void {
    if (point.sessionId !== this.sessionId) {
      throw new Error(`Recovery point session mismatch. expected=${this.sessionId} got=${point.sessionId}`);
    }

    this.frameIndex = point.frameIndex;
    this.state = deepClone(point.state);

    for (const client of this.clients.values()) {
      client.connected = point.connectedClients.includes(client.clientId);
      client.lastSeenAtMs = this.now();
    }

    for (const frame of this.inputsByFrame.keys()) {
      if (frame <= point.frameIndex) {
        this.inputsByFrame.delete(frame);
      }
    }
  }

    /**
   * Functionality: Executes the method `getSessionState` for this module.
   * Parameters: none.
   * Output: SessionAdvanceResult<TState>.
   */
getSessionState(): SessionAdvanceResult<TState> {
    return {
      frameIndex: this.frameIndex,
      state: deepClone(this.state),
      appliedInputs: 0
    };
  }
}

