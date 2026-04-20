/**
 * Module overview: packages/timeline-profiler/src/index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { performance } from "node:perf_hooks";

export interface TraceEvent {
  name: string;
  cat: string;
  ph: "B" | "E" | "X" | "i";
  ts: number;
  dur?: number;
  args?: Record<string, unknown>;
}

export interface TimelineTraceDocument {
  traceEvents: TraceEvent[];
  displayTimeUnit: "ms";
}

export interface TimelineSummary {
  totalEvents: number;
  completedSections: number;
  avgSectionDurationMs: number;
  maxSectionDurationMs: number;
}

interface ActiveSection {
  id: string;
  name: string;
  category: string;
  startedAtMs: number;
  args?: Record<string, unknown>;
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

export class TimelineProfiler {
  private readonly events: TraceEvent[] = [];
  private readonly activeSections = new Map<string, ActiveSection>();

  /**
   * Functionality: Executes the method `beginSection` for this module.
   * Parameters:
   * - name (string): section name used in profiling trace.
   * - category (string): section category used in trace filtering.
   * - args (Record<string, unknown>): optional trace metadata.
   * Output: string.
   */
  beginSection(name: string, category = "runtime", args?: Record<string, unknown>): string {
    const sectionId = `${name}_${Math.random().toString(36).slice(2, 10)}`;
    const startedAtMs = performance.now();

    this.activeSections.set(sectionId, {
      id: sectionId,
      name,
      category,
      startedAtMs,
      args
    });

    this.events.push({
      name,
      cat: category,
      ph: "B",
      ts: startedAtMs,
      args
    });

    return sectionId;
  }

  /**
   * Functionality: Executes the method `endSection` for this module.
   * Parameters:
   * - sectionId (string): section id returned by beginSection.
   * Output: number.
   */
  endSection(sectionId: string): number {
    const active = this.activeSections.get(sectionId);
    if (!active) {
      throw new Error(`Unknown section id ${sectionId}`);
    }

    const endedAtMs = performance.now();
    const durationMs = Math.max(0, endedAtMs - active.startedAtMs);

    this.events.push({
      name: active.name,
      cat: active.category,
      ph: "E",
      ts: endedAtMs,
      args: active.args
    });

    this.events.push({
      name: active.name,
      cat: active.category,
      ph: "X",
      ts: active.startedAtMs,
      dur: durationMs,
      args: active.args
    });

    this.activeSections.delete(sectionId);
    return durationMs;
  }

  /**
   * Functionality: Executes the method `markInstant` for this module.
   * Parameters:
   * - name (string): event name for instant mark.
   * - category (string): event category.
   * - args (Record<string, unknown>): optional event metadata.
   * Output: no value (void).
   */
  markInstant(name: string, category = "runtime", args?: Record<string, unknown>): void {
    this.events.push({
      name,
      cat: category,
      ph: "i",
      ts: performance.now(),
      args
    });
  }

  /**
   * Functionality: Executes the method `profileAsyncSection` for this module.
   * Parameters:
   * - name (string): section name.
   * - callback (() => Promise<T>): async callback wrapped by profiler section.
   * - category (string): category for trace entries.
   * - args (Record<string, unknown>): optional section metadata.
   * Output: Promise<T>.
   */
  async profileAsyncSection<T>(
    name: string,
    callback: () => Promise<T>,
    category = "runtime",
    args?: Record<string, unknown>
  ): Promise<T> {
    const sectionId = this.beginSection(name, category, args);
    try {
      return await callback();
    } finally {
      this.endSection(sectionId);
    }
  }

  /**
   * Functionality: Executes the method `toTraceDocument` for this module.
   * Parameters: none.
   * Output: TimelineTraceDocument.
   */
  toTraceDocument(): TimelineTraceDocument {
    return {
      traceEvents: this.events.map((event) => ({ ...event })),
      displayTimeUnit: "ms"
    };
  }

  /**
   * Functionality: Executes the method `writeTrace` for this module.
   * Parameters:
   * - filePath (string): output file path for trace export.
   * Output: string.
   */
  writeTrace(filePath: string): string {
    const resolved = path.resolve(filePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, JSON.stringify(this.toTraceDocument(), null, 2), "utf8");
    return resolved;
  }

  /**
   * Functionality: Executes the method `summarize` for this module.
   * Parameters: none.
   * Output: TimelineSummary.
   */
  summarize(): TimelineSummary {
    const completed = this.events.filter((event) => event.ph === "X");
    const durations = completed.map((event) => event.dur ?? 0);

    return {
      totalEvents: this.events.length,
      completedSections: completed.length,
      avgSectionDurationMs: average(durations),
      maxSectionDurationMs: durations.length === 0 ? 0 : Math.max(...durations)
    };
  }

  /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
  clear(): void {
    this.events.length = 0;
    this.activeSections.clear();
  }
}
