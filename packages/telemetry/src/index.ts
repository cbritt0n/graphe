/**
 * Module overview: packages/telemetry/src/index.ts implements graphe source behavior for this module.
 */
import { performance } from "node:perf_hooks";
import type { EngineSystem } from "@graphe/runtime";
import type { World } from "@graphe/runtime";

export interface FrameTelemetrySample {
  frameIndex: number;
  dtMs: number;
  systemTimesMs: Record<string, number>;
  queryCount: number;
  nodeCount: number;
  edgeCount: number;
  memoryBytes?: number;
  capturedAt: string;
}

export interface RuntimeTelemetrySummary {
  samples: number;
  avgFrameMs: number;
  p95FrameMs: number;
  maxFrameMs: number;
  avgQueriesPerFrame: number;
  latestNodeCount: number;
  latestEdgeCount: number;
  latestMemoryBytes?: number;
}

export interface RuntimeTelemetryTrace {
  version: 1;
  generatedAt: string;
  frames: FrameTelemetrySample[];
}

interface ActiveFrame {
  sample: FrameTelemetrySample;
  startedAtMs: number;
}

/**
 * Functionality: Executes the function `average` for this module.
 * Parameters:
 * - values (number[]): numeric values to average.
 * Output: number.
 */
function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Functionality: Executes the function `p95` for this module.
 * Parameters:
 * - values (number[]): numeric values to sample p95 from.
 * Output: number.
 */
function p95(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[index];
}

/**
 * Functionality: Executes the function `cloneSample` for this module.
 * Parameters:
 * - sample (FrameTelemetrySample): telemetry sample cloned for read-only consumers.
 * Output: FrameTelemetrySample.
 */
function cloneSample(sample: FrameTelemetrySample): FrameTelemetrySample {
  return {
    ...sample,
    systemTimesMs: { ...sample.systemTimesMs }
  };
}

export class RuntimeTelemetryCollector {
  private readonly frames: FrameTelemetrySample[] = [];
  private current?: ActiveFrame;

  /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - maxFrames (number): maximum frame samples retained.
   * Output: a configured instance of the enclosing class.
   */
  constructor(private readonly maxFrames = 600) {}

  /**
   * Functionality: Executes the method `beginFrame` for this module.
   * Parameters:
   * - frameIndex (number): frame identifier for telemetry sample.
   * - dtMs (number): simulated frame delta in milliseconds.
   * Output: no value (void).
   */
  beginFrame(frameIndex: number, dtMs: number): void {
    this.current = {
      startedAtMs: performance.now(),
      sample: {
        frameIndex,
        dtMs,
        systemTimesMs: {},
        queryCount: 0,
        nodeCount: 0,
        edgeCount: 0,
        capturedAt: new Date().toISOString()
      }
    };
  }

  /**
   * Functionality: Executes the method `recordSystemTime` for this module.
   * Parameters:
   * - systemName (string): system name associated with the measured duration.
   * - durationMs (number): measured execution duration in milliseconds.
   * Output: no value (void).
   */
  recordSystemTime(systemName: string, durationMs: number): void {
    if (!this.current) {
      return;
    }

    this.current.sample.systemTimesMs[systemName] = (this.current.sample.systemTimesMs[systemName] ?? 0) + durationMs;
  }

  /**
   * Functionality: Executes the method `recordQuery` for this module.
   * Parameters:
   * - count (number): query count increment.
   * Output: no value (void).
   */
  recordQuery(count = 1): void {
    if (!this.current) {
      return;
    }

    this.current.sample.queryCount += count;
  }

  /**
   * Functionality: Executes the method `captureWorldStats` for this module.
   * Parameters:
   * - world (World): world source used for node and edge statistics.
   * Output: no value (void).
   */
  captureWorldStats(world: World): void {
    if (!this.current) {
      return;
    }

    const snapshot = world.exportSnapshot();
    this.current.sample.nodeCount = snapshot.nodes.length;
    this.current.sample.edgeCount = snapshot.edges.length;

    if (typeof process !== "undefined" && typeof process.memoryUsage === "function") {
      this.current.sample.memoryBytes = process.memoryUsage().heapUsed;
    }
  }

  /**
   * Functionality: Executes the method `endFrame` for this module.
   * Parameters: none.
   * Output: FrameTelemetrySample | undefined.
   */
  endFrame(): FrameTelemetrySample | undefined {
    if (!this.current) {
      return undefined;
    }

    const sample = this.current.sample;
    const elapsed = performance.now() - this.current.startedAtMs;
    sample.systemTimesMs.__frameElapsed = elapsed;

    this.frames.push(cloneSample(sample));
    while (this.frames.length > this.maxFrames) {
      this.frames.shift();
    }

    this.current = undefined;
    return cloneSample(sample);
  }

  /**
   * Functionality: Executes the method `listFrames` for this module.
   * Parameters:
   * - maxCount (number): optional max samples returned from tail of telemetry history.
   * Output: FrameTelemetrySample[].
   */
  listFrames(maxCount?: number): FrameTelemetrySample[] {
    const selected =
      maxCount === undefined ? this.frames : this.frames.slice(Math.max(0, this.frames.length - Math.max(0, maxCount)));

    return selected.map((sample) => cloneSample(sample));
  }

  /**
   * Functionality: Executes the method `summarize` for this module.
   * Parameters:
   * - maxCount (number): optional max samples included in summary.
   * Output: RuntimeTelemetrySummary.
   */
  summarize(maxCount?: number): RuntimeTelemetrySummary {
    const samples = this.listFrames(maxCount);
    const frameMs = samples.map((sample) => sample.dtMs);
    const queryCounts = samples.map((sample) => sample.queryCount);
    const latest = samples[samples.length - 1];

    return {
      samples: samples.length,
      avgFrameMs: average(frameMs),
      p95FrameMs: p95(frameMs),
      maxFrameMs: frameMs.length === 0 ? 0 : Math.max(...frameMs),
      avgQueriesPerFrame: average(queryCounts),
      latestNodeCount: latest?.nodeCount ?? 0,
      latestEdgeCount: latest?.edgeCount ?? 0,
      latestMemoryBytes: latest?.memoryBytes
    };
  }

  /**
   * Functionality: Executes the method `exportTrace` for this module.
   * Parameters:
   * - maxCount (number): optional max samples included in exported trace.
   * Output: RuntimeTelemetryTrace.
   */
  exportTrace(maxCount?: number): RuntimeTelemetryTrace {
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      frames: this.listFrames(maxCount)
    };
  }

  /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
  clear(): void {
    this.frames.length = 0;
    this.current = undefined;
  }
}

/**
 * Functionality: Executes the function `instrumentSystem` for this module.
 * Parameters:
 * - system (EngineSystem): runtime system wrapped by telemetry timing instrumentation.
 * - collector (RuntimeTelemetryCollector): collector receiving timing entries.
 * Output: EngineSystem.
 */
export function instrumentSystem(system: EngineSystem, collector: RuntimeTelemetryCollector): EngineSystem {
  return {
    ...system,
    async run(world, dt, context) {
      const startedAt = performance.now();
      await system.run(world, dt, context);
      const elapsed = performance.now() - startedAt;
      collector.recordSystemTime(system.name, elapsed);
    }
  };
}

/**
 * Functionality: Executes the function `createTelemetrySystem` for this module.
 * Parameters:
 * - options ({ collector: RuntimeTelemetryCollector; name?: string; phase?: "input" | "simulation" | "presentation"; }): options for telemetry snapshot system registration.
 * Output: EngineSystem.
 */
export function createTelemetrySystem(options: {
  collector: RuntimeTelemetryCollector;
  name?: string;
  phase?: "input" | "simulation" | "presentation";
}): EngineSystem {
  return {
    name: options.name ?? "telemetry_capture",
    phase: options.phase ?? "presentation",
    run(world, dt, context) {
      options.collector.beginFrame(context.frameIndex, dt * 1000);
      options.collector.captureWorldStats(world);
      options.collector.endFrame();
    }
  };
}
