/**
 * Module overview: packages/pc-runtime/src/index.ts implements graphe source behavior for this module.
 */
import * as os from "node:os";
import * as path from "node:path";
import { FPS_COMPONENTS, createIdleInput, type FpsInputCommand } from "@graphe/fps-engine";
import { createNodePlatformAdapter } from "@graphe/platform-abstraction";
import type { Engine, EngineSystem, World } from "@graphe/runtime";

export interface PcRuntimeProfile {
  width: number;
  height: number;
  targetFps: number;
  vsync: boolean;
  mouseSensitivity: number;
  invertY: boolean;
}

export interface PcEnvironmentReport {
  platform: NodeJS.Platform;
  arch: string;
  nodeVersion: string;
  compatible: boolean;
  reason?: string;
}

export interface PcUserPaths {
  configDir: string;
  saveDir: string;
  logDir: string;
}

/**
 * Functionality: Executes the function `createDefaultPcRuntimeProfile` for this module.
 * Parameters: none.
 * Output: PcRuntimeProfile.
 */
export function createDefaultPcRuntimeProfile(): PcRuntimeProfile {
  return {
    width: 1920,
    height: 1080,
    targetFps: 144,
    vsync: false,
    mouseSensitivity: 0.12,
    invertY: false
  };
}

/**
 * Functionality: Executes the function `getPcEnvironmentReport` for this module.
 * Parameters: none.
 * Output: PcEnvironmentReport.
 */
export function getPcEnvironmentReport(): PcEnvironmentReport {
  const adapter = createNodePlatformAdapter();
  const major = Number(adapter.descriptor.nodeVersion.replace(/^v/, "").split(".")[0] ?? "0");
  const supportedPlatform = ["win32", "linux", "darwin"].includes(adapter.descriptor.platform);

  if (!supportedPlatform) {
    return {
      platform: adapter.descriptor.platform,
      arch: adapter.descriptor.arch,
      nodeVersion: adapter.descriptor.nodeVersion,
      compatible: false,
      reason: `Unsupported desktop platform: ${adapter.descriptor.platform}`
    };
  }

  if (major < 20) {
    return {
      platform: adapter.descriptor.platform,
      arch: adapter.descriptor.arch,
      nodeVersion: adapter.descriptor.nodeVersion,
      compatible: false,
      reason: `Node.js >= 20 is required. Detected ${adapter.descriptor.nodeVersion}`
    };
  }

  return {
    platform: adapter.descriptor.platform,
    arch: adapter.descriptor.arch,
    nodeVersion: adapter.descriptor.nodeVersion,
    compatible: true
  };
}

/**
 * Functionality: Executes the function `assertPcCompatibility` for this module.
 * Parameters: none.
 * Output: PcEnvironmentReport.
 */
export function assertPcCompatibility(): PcEnvironmentReport {
  const report = getPcEnvironmentReport();
  if (!report.compatible) {
    throw new Error(report.reason ?? "Unsupported environment for PC runtime.");
  }

  return report;
}

/**
 * Functionality: Executes the function `resolvePcUserPaths` for this module.
 * Parameters:
 * - gameId (string): game identifier used for app data paths.
 * Output: PcUserPaths.
 */
export function resolvePcUserPaths(gameId: string): PcUserPaths {
  const sanitized = gameId.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const home = os.homedir();

  if (process.platform === "win32") {
    const appData = process.env.APPDATA ?? path.join(home, "AppData", "Roaming");
    return {
      configDir: path.join(appData, sanitized, "config"),
      saveDir: path.join(appData, sanitized, "save"),
      logDir: path.join(appData, sanitized, "logs")
    };
  }

  if (process.platform === "darwin") {
    const base = path.join(home, "Library", "Application Support", sanitized);
    return {
      configDir: path.join(base, "config"),
      saveDir: path.join(base, "save"),
      logDir: path.join(base, "logs")
    };
  }

  const xdgConfig = process.env.XDG_CONFIG_HOME ?? path.join(home, ".config");
  const xdgData = process.env.XDG_DATA_HOME ?? path.join(home, ".local", "share");
  const xdgState = process.env.XDG_STATE_HOME ?? path.join(home, ".local", "state");
  return {
    configDir: path.join(xdgConfig, sanitized),
    saveDir: path.join(xdgData, sanitized, "save"),
    logDir: path.join(xdgState, sanitized, "logs")
  };
}

export class PcInputBuffer {
  private readonly commands = new Map<string, FpsInputCommand>();

  /**
   * Functionality: Executes the method `set` for this module.
   * Parameters:
   * - entityId (string): entity id receiving input command.
   * - command (Partial<FpsInputCommand>): command payload for current frame.
   * Output: no value (void).
   */
  set(entityId: string, command: Partial<FpsInputCommand>): void {
    const current = this.commands.get(entityId) ?? createIdleInput();
    this.commands.set(entityId, {
      ...current,
      ...command
    });
  }

  /**
   * Functionality: Executes the method `read` for this module.
   * Parameters:
   * - entityId (string): entity id for command read.
   * Output: FpsInputCommand | undefined.
   */
  read(entityId: string): FpsInputCommand | undefined {
    const command = this.commands.get(entityId);
    return command ? { ...command } : undefined;
  }

  /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters:
   * - entityId (string): optional entity id to clear.
   * Output: no value (void).
   */
  clear(entityId?: string): void {
    if (entityId) {
      this.commands.delete(entityId);
      return;
    }

    this.commands.clear();
  }
}

/**
 * Functionality: Executes the function `createPcInputPumpSystem` for this module.
 * Parameters:
 * - options ({ buffer: PcInputBuffer; clearAfterRead?: boolean; componentName?: string; }): input system options.
 * Output: EngineSystem.
 */
export function createPcInputPumpSystem(options: {
  buffer: PcInputBuffer;
  clearAfterRead?: boolean;
  componentName?: string;
}): EngineSystem {
  const componentName = options.componentName ?? FPS_COMPONENTS.input;

  return {
    name: "pc_input_pump",
    phase: "input",
    run(world) {
      const entries = world.queryEntities([componentName]);
      for (const entry of entries) {
        const inputComponent = entry.components[componentName];
        if (!inputComponent) {
          continue;
        }

        const command = options.buffer.read(entry.entityId) ?? createIdleInput();
        world.updateComponent<FpsInputCommand>(inputComponent.componentId, () => ({
          ...command
        }));

        if (options.clearAfterRead !== false) {
          options.buffer.clear(entry.entityId);
        }
      }
    }
  };
}

/**
 * Functionality: Executes the function `runPcFrameLoop` for this module.
 * Parameters:
 * - engine (Engine): engine instance.
 * - options ({ frames: number; dtSeconds?: number; beforeFrame?: (frameIndex: number, world: World) => void | Promise<void>; }): frame loop options.
 * Output: Promise<{ frames: number; simulatedSeconds: number; averageFps: number }>.
 */
export async function runPcFrameLoop(
  engine: Engine,
  options: {
    frames: number;
    dtSeconds?: number;
    beforeFrame?: (frameIndex: number, world: World) => void | Promise<void>;
  }
): Promise<{ frames: number; simulatedSeconds: number; averageFps: number }> {
  const frames = Math.max(0, options.frames);
  const dtSeconds = options.dtSeconds ?? 1 / 60;

  for (let frameIndex = 0; frameIndex < frames; frameIndex += 1) {
    if (options.beforeFrame) {
      await options.beforeFrame(frameIndex, engine.world);
    }

    await engine.tick(dtSeconds);
  }

  const simulatedSeconds = dtSeconds * frames;
  const averageFps = simulatedSeconds > 0 ? frames / simulatedSeconds : 0;
  return {
    frames,
    simulatedSeconds,
    averageFps
  };
}
