import type { EngineFrameContext, EnginePlugin, EngineSystem, SystemPhase } from "./contracts";
import { DeterministicRandom } from "./deterministicRandom";
import { FixedTickTimeline, type FixedTickSchedule } from "./timeline";
import { World } from "./world";

const PHASE_ORDER: SystemPhase[] = ["input", "simulation", "presentation"];

export interface EngineOptions {
  fixedDeltaTime?: number;
  maxSubSteps?: number;
  maxAccumulatedTimeSeconds?: number;
  seed?: number | string;
}

export interface AdvanceResult extends FixedTickSchedule {
  executedFrames: number;
}

export class Engine {
  private readonly systems: EngineSystem[] = [];
  private readonly timeline: FixedTickTimeline;
  private readonly random: DeterministicRandom;
  private readonly seed: number | string;

  constructor(public readonly world: World, options: EngineOptions = {}) {
    this.timeline = new FixedTickTimeline({
      fixedDeltaTime: options.fixedDeltaTime,
      maxSubSteps: options.maxSubSteps,
      maxAccumulatedTimeSeconds: options.maxAccumulatedTimeSeconds
    });

    this.seed = options.seed ?? 1;
    this.random = new DeterministicRandom(this.seed);
  }

  getSeed(): number | string {
    return this.seed;
  }

  getFrameIndex(): number {
    return this.timeline.getState().frameIndex;
  }

  getSimulatedTimeSeconds(): number {
    return this.timeline.getState().simulatedTimeSeconds;
  }

  getFixedDeltaTime(): number {
    return this.timeline.fixedDeltaTime;
  }

  registerSystem(system: EngineSystem): void {
    if (this.systems.some((existing) => existing.name === system.name)) {
      throw new Error(`System ${system.name} is already registered.`);
    }

    this.systems.push(system);
  }

  registerPlugin(plugin: EnginePlugin): void {
    plugin.register(this);
  }

  async tick(dt: number): Promise<EngineFrameContext> {
    const context = this.createFrameContext();

    for (const phase of PHASE_ORDER) {
      const phaseSystems = this.systems.filter(
        (system) => (system.phase ?? "simulation") === phase
      );

      const ordered = this.orderSystems(phaseSystems);
      for (const system of ordered) {
        await system.run(this.world, dt, context);
      }
    }

    this.timeline.commitStep(dt);
    return context;
  }

  async advance(elapsedTimeSeconds: number): Promise<AdvanceResult> {
    const schedule = this.timeline.schedule(elapsedTimeSeconds);

    for (let step = 0; step < schedule.steps; step += 1) {
      await this.tick(this.timeline.fixedDeltaTime);
    }

    return {
      ...schedule,
      executedFrames: schedule.steps
    };
  }

  private orderSystems(systems: EngineSystem[]): EngineSystem[] {
    const byName = new Map<string, EngineSystem>();
    for (const system of systems) {
      byName.set(system.name, system);
    }

    const incomingCount = new Map<string, number>();
    const outgoing = new Map<string, string[]>();

    for (const system of systems) {
      incomingCount.set(system.name, 0);
      outgoing.set(system.name, []);
    }

    for (const system of systems) {
      for (const dependencyName of system.after ?? []) {
        if (!byName.has(dependencyName)) {
          continue;
        }

        incomingCount.set(system.name, (incomingCount.get(system.name) ?? 0) + 1);
        const links = outgoing.get(dependencyName);
        if (links) {
          links.push(system.name);
        }
      }
    }

    const queue = Array.from(incomingCount.entries())
      .filter(([, count]) => count === 0)
      .map(([name]) => name)
      .sort();

    const ordered: EngineSystem[] = [];

    while (queue.length > 0) {
      const currentName = queue.shift();
      if (!currentName) {
        break;
      }

      const currentSystem = byName.get(currentName);
      if (!currentSystem) {
        continue;
      }

      ordered.push(currentSystem);

      for (const dependentName of outgoing.get(currentName) ?? []) {
        const nextCount = (incomingCount.get(dependentName) ?? 0) - 1;
        incomingCount.set(dependentName, nextCount);
        if (nextCount === 0) {
          queue.push(dependentName);
          queue.sort();
        }
      }
    }

    if (ordered.length !== systems.length) {
      throw new Error("System dependency cycle detected in phase scheduling.");
    }

    return ordered;
  }

  private createFrameContext(): EngineFrameContext {
    const state = this.timeline.getState();
    return {
      frameIndex: state.frameIndex,
      simulatedTimeSeconds: state.simulatedTimeSeconds,
      fixedDeltaTime: this.timeline.fixedDeltaTime,
      random: {
        stream: (streamId: string) => this.random.stream(state.frameIndex, streamId),
        value: (streamId: string, sampleIndex = 0) =>
          this.random.value(state.frameIndex, streamId, sampleIndex)
      }
    };
  }
}
