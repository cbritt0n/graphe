/**
 * Module overview: packages/platform-abstraction/src/index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";

export interface PlatformDescriptor {
  runtime: "node";
  platform: NodeJS.Platform;
  arch: string;
  nodeVersion: string;
  cwd: string;
  eol: string;
  pathSeparator: string;
}

export interface PlatformFileSystem {
  readText(filePath: string): string;
  writeText(filePath: string, content: string): void;
  exists(filePath: string): boolean;
  list(dirPath: string): string[];
  join(...segments: string[]): string;
}

export interface PlatformInput {
  getEnv(key: string): string | undefined;
  getArgv(): string[];
}

export interface PlatformWindow {
  mode: "headless";
  width: number;
  height: number;
  title: string;
}

export interface PlatformNetwork {
  hostname(): string;
  canConnect(host: string, port: number, timeoutMs?: number): Promise<boolean>;
}

export interface PlatformAdapter {
  descriptor: PlatformDescriptor;
  fileSystem: PlatformFileSystem;
  input: PlatformInput;
  window: PlatformWindow;
  network: PlatformNetwork;
}

/**
 * Functionality: Executes the function `createNodePlatformAdapter` for this module.
 * Parameters:
 * - options ({ windowWidth?: number; windowHeight?: number; windowTitle?: string; }): optional overrides for platform window defaults.
 * Output: PlatformAdapter.
 */
export function createNodePlatformAdapter(options: {
  windowWidth?: number;
  windowHeight?: number;
  windowTitle?: string;
} = {}): PlatformAdapter {
  const descriptor: PlatformDescriptor = {
    runtime: "node",
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    cwd: process.cwd(),
    eol: os.EOL,
    pathSeparator: path.sep
  };

  const fileSystem: PlatformFileSystem = {
    readText(filePath: string): string {
      return fs.readFileSync(filePath, "utf8");
    },

    writeText(filePath: string, content: string): void {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, content, "utf8");
    },

    exists(filePath: string): boolean {
      return fs.existsSync(filePath);
    },

    list(dirPath: string): string[] {
      if (!fs.existsSync(dirPath)) {
        return [];
      }

      return fs.readdirSync(dirPath).sort((left, right) => left.localeCompare(right));
    },

    join(...segments: string[]): string {
      return path.join(...segments);
    }
  };

  const input: PlatformInput = {
    getEnv(key: string): string | undefined {
      return process.env[key];
    },

    getArgv(): string[] {
      return [...process.argv];
    }
  };

  const window: PlatformWindow = {
    mode: "headless",
    width: options.windowWidth ?? 1280,
    height: options.windowHeight ?? 720,
    title: options.windowTitle ?? "graphe"
  };

  const network: PlatformNetwork = {
    hostname(): string {
      return os.hostname();
    },

    canConnect(host: string, port: number, timeoutMs = 200): Promise<boolean> {
      return new Promise<boolean>((resolve) => {
        const socket = net.createConnection({ host, port });

        const done = (value: boolean): void => {
          socket.removeAllListeners();
          socket.destroy();
          resolve(value);
        };

        socket.once("connect", () => done(true));
        socket.once("error", () => done(false));
        socket.setTimeout(timeoutMs, () => done(false));
      });
    }
  };

  return {
    descriptor,
    fileSystem,
    input,
    window,
    network
  };
}

/**
 * Functionality: Executes the function `describePlatformAdapter` for this module.
 * Parameters:
 * - adapter (PlatformAdapter): platform adapter instance to serialize.
 * Output: string.
 */
export function describePlatformAdapter(adapter: PlatformAdapter): string {
  return JSON.stringify(
    {
      descriptor: adapter.descriptor,
      window: adapter.window,
      hostname: adapter.network.hostname()
    },
    null,
    2
  );
}
