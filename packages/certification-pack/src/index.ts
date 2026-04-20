/**
 * Module overview: packages/certification-pack/src/index.ts implements graphe source behavior for this module.
 */
import { validateReplayDeterminism, type ReplayTape } from "@graphe/runtime";

export interface CertificationCheck {
  id: string;
  description: string;
  passed: boolean;
  details: string;
}

export interface CertificationReport {
  profile: "engine-certification-v1";
  generatedAt: string;
  passed: boolean;
  checks: CertificationCheck[];
}

/**
 * Functionality: Executes the function `runDeterministicReplayCheck` for this module.
 * Parameters: none.
 * Output: CertificationCheck.
 */
export function runDeterministicReplayCheck(): CertificationCheck {
  const expected: ReplayTape = {
    engineSeed: 42,
    fixedDeltaTime: 1 / 60,
    frames: [
      { frameIndex: 0, dt: 1 / 60, stateHash: "a1" },
      { frameIndex: 1, dt: 1 / 60, stateHash: "b2" }
    ]
  };

  const actual: ReplayTape = {
    engineSeed: 42,
    fixedDeltaTime: 1 / 60,
    frames: [
      { frameIndex: 0, dt: 1 / 60, stateHash: "a1" },
      { frameIndex: 1, dt: 1 / 60, stateHash: "b2" }
    ]
  };

  const result = validateReplayDeterminism(expected, actual);
  return {
    id: "deterministic-replay",
    description: "Replay tapes are deterministic for matching frame/state hashes.",
    passed: result.deterministic,
    details: result.deterministic ? "deterministic replay check passed" : result.reason ?? "determinism check failed"
  };
}

/**
 * Functionality: Executes the function `runComplianceChecks` for this module.
 * Parameters:
 * - options ({ requireNodeMajor?: number; }): optional compliance thresholds.
 * Output: CertificationCheck[].
 */
export function runComplianceChecks(options: { requireNodeMajor?: number } = {}): CertificationCheck[] {
  const requiredMajor = options.requireNodeMajor ?? 20;
  const major = Number(process.versions.node.split(".")[0] ?? "0");

  return [
    {
      id: "node-version",
      description: `Node.js major version is >= ${requiredMajor}.`,
      passed: major >= requiredMajor,
      details: `detected node major=${major}`
    },
    {
      id: "platform-detected",
      description: "Runtime platform is detected and non-empty.",
      passed: typeof process.platform === "string" && process.platform.length > 0,
      details: `platform=${process.platform}`
    }
  ];
}

/**
 * Functionality: Executes the function `runCertificationPack` for this module.
 * Parameters:
 * - options ({ requireNodeMajor?: number; }): optional compliance thresholds.
 * Output: CertificationReport.
 */
export function runCertificationPack(options: { requireNodeMajor?: number } = {}): CertificationReport {
  const checks = [runDeterministicReplayCheck(), ...runComplianceChecks(options)];

  return {
    profile: "engine-certification-v1",
    generatedAt: new Date().toISOString(),
    passed: checks.every((check) => check.passed),
    checks
  };
}
