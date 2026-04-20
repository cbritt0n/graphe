/**
 * Module overview: examples\milestone6-demo\src\main.ts implements graphe source behavior for this module.
 */
import {
  AntiCheatVerifier,
  AuthorityGuardrails,
  NetworkProfiler,
  ServerSessionOrchestrator,
  StateHistoryBuffer,
  createMaxCoordinateDeltaRule,
  extrapolateFromVelocity,
  linearInterpolateNumericRecord,
  type SimulationReducer
} from "@graphe/networking";
import { RollbackNetcodeSession } from "@graphe/rollback-netcode";

type Input = { dx: number; dy: number };
type State = { x: number; y: number };

const /**
 * Functionality: Executes the function `reducer` for this module.
 * Parameters: none.
 * Output: SimulationReducer<State, Input>.
 */
reducer: SimulationReducer<State, Input> = (state, input) => ({
  x: state.x + input.dx,
  y: state.y + input.dy
});

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  const rollback = new RollbackNetcodeSession(reducer, { x: 0, y: 0 }, { tickRate: 30, engineSeed: 6060 });
  rollback.queueInput(1, { dx: 1, dy: 0 });
  rollback.queueInput(2, { dx: 1, dy: 1 });
  rollback.advanceTo(2);

  const lateFrame = rollback.applyLateInput(2, { dx: 0, dy: 1 });
  const determinism = rollback.validateDeterminism();
  console.log(
    `rollback latestFrame=${lateFrame.frameIndex} state=${JSON.stringify(lateFrame.state)} deterministic=${determinism.deterministic}`
  );

  const history = new StateHistoryBuffer<State>();
  history.push({ timestampMs: 1000, frameIndex: 1, state: { x: 0, y: 0 } });
  history.push({ timestampMs: 1033, frameIndex: 2, state: { x: 1, y: 0 } });
  history.push({ timestampMs: 1066, frameIndex: 3, state: { x: 2, y: 1 } });

  const rewind = history.getSnapshotAt(1050, linearInterpolateNumericRecord);
  const extrapolated = extrapolateFromVelocity({ x: 2, y: 1 }, { vx: 3, vy: 0 }, 0.05, (latest, velocity, dt) => ({
    x: latest.x + velocity.vx * dt,
    y: latest.y + velocity.vy * dt
  }));
  console.log(`lagcomp rewind=${JSON.stringify(rewind)} extrapolated=${JSON.stringify(extrapolated)}`);

  const guardrails = new AuthorityGuardrails<Input>({
    maxFutureFrames: 3,
    maxPastFrames: 10,
    maxInputsPerSecond: 120,
    maxInputMagnitude: 3,
    measureMagnitude: (payload) => Math.hypot(payload.dx, payload.dy)
  });

  const guardrailDecision = guardrails.validateInput(
    {
      clientId: "c1",
      frameIndex: 5,
      sentAtMs: 1200,
      payload: { dx: 1, dy: 1 }
    },
    {
      serverFrameIndex: 4,
      serverNowMs: 1200
    }
  );

  const antiCheat = new AntiCheatVerifier<State, Input>([
    createMaxCoordinateDeltaRule<Input>({
      name: "max_move",
      maxDelta: 2,
      getPosition: (value) => value as State
    })
  ]);

  const previousState: State = { x: 0, y: 0 };
  const nextState = reducer(previousState, { dx: 1, dy: 1 }, { frameIndex: 5, tickRate: 30 });
  const antiCheatResult = antiCheat.evaluate({
    clientId: "c1",
    frameIndex: 5,
    input: { dx: 1, dy: 1 },
    previousState,
    nextState
  });

  console.log(
    `guardrails accepted=${guardrailDecision.accepted} violations=${guardrailDecision.violations.length} anticheat=${antiCheatResult.valid}`
  );

  const profiler = new NetworkProfiler();
  profiler.push({
    timestampMs: 1300,
    rttMs: 42,
    jitterMs: 4,
    packetBytes: 900,
    packetsSent: 30,
    packetsDropped: 1,
    frameDriftMs: 1
  });
  profiler.push({
    timestampMs: 1333,
    rttMs: 46,
    jitterMs: 5,
    packetBytes: 940,
    packetsSent: 30,
    packetsDropped: 0,
    frameDriftMs: 2
  });
  const profile = profiler.summarize();
  console.log(
    `profile samples=${profile.samples} avgRttMs=${profile.avgRttMs.toFixed(2)} packetLossRate=${profile.packetLossRate.toFixed(4)}`
  );

  const session = new ServerSessionOrchestrator<State, Input>(reducer, { x: 0, y: 0 }, 30, 4, () => 2000, "session_demo");
  session.connectClient("c1");
  session.enqueueInput("c1", 1, { dx: 1, dy: 0 });
  session.enqueueInput("c1", 2, { dx: 0, dy: 1 });
  const advanced = session.advanceTo(2);
  const recovery = session.captureRecoveryPoint("checkpoint_a");

  session.enqueueInput("c1", 3, { dx: 5, dy: 5 });
  session.advanceTo(3);
  session.restore(recovery);

  const restored = session.getSessionState();
  console.log(
    `session frame=${advanced.frameIndex} restoredFrame=${restored.frameIndex} restoredState=${JSON.stringify(restored.state)}`
  );

  console.log("milestone6 demo complete");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

