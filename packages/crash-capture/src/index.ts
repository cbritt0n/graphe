/**
 * Module overview: packages/crash-capture/src/index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import type { GraphSnapshot } from "@graphe/core";
import type { ReplayTape } from "@graphe/runtime";

export interface CrashCaptureOptions {
  reportDir: string;
  metadata?: Record<string, unknown>;
  replayProvider?: () => ReplayTape | undefined;
  snapshotProvider?: () => GraphSnapshot | undefined;
}

export interface CrashCaptureResult {
  reportPath: string;
  replayPath?: string;
  snapshotPath?: string;
}

export interface CrashReportDocument {
  version: 1;
  id: string;
  capturedAt: string;
  name: string;
  message: string;
  stack?: string;
  metadata?: Record<string, unknown>;
  extra?: Record<string, unknown>;
  replayPath?: string;
  snapshotPath?: string;
}

/**
 * Functionality: Executes the function `ensureDir` for this module.
 * Parameters:
 * - targetPath (string): target path whose parent directory should exist.
 * Output: no value (void).
 */
function ensureDir(targetPath: string): void {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
}

/**
 * Functionality: Executes the function `toError` for this module.
 * Parameters:
 * - value (unknown): unknown error candidate normalized for crash report.
 * Output: Error.
 */
function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }

  return new Error(typeof value === "string" ? value : JSON.stringify(value));
}

export class CrashCaptureService {
  private handlersInstalled = false;

  /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - options (CrashCaptureOptions): crash capture options for output and providers.
   * Output: a configured instance of the enclosing class.
   */
  constructor(private readonly options: CrashCaptureOptions) {}

  /**
   * Functionality: Executes the method `captureError` for this module.
   * Parameters:
   * - errorValue (unknown): thrown error payload captured into report files.
   * - extra (Record<string, unknown>): optional extra metadata.
   * Output: CrashCaptureResult.
   */
  captureError(errorValue: unknown, extra?: Record<string, unknown>): CrashCaptureResult {
    const error = toError(errorValue);
    const id = `crash_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const baseDir = path.resolve(this.options.reportDir);

    const replay = this.options.replayProvider?.();
    const snapshot = this.options.snapshotProvider?.();

    let replayPath: string | undefined;
    if (replay) {
      replayPath = path.join(baseDir, `${id}.replay.json`);
      ensureDir(replayPath);
      fs.writeFileSync(replayPath, JSON.stringify(replay, null, 2), "utf8");
    }

    let snapshotPath: string | undefined;
    if (snapshot) {
      snapshotPath = path.join(baseDir, `${id}.snapshot.json`);
      ensureDir(snapshotPath);
      fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2), "utf8");
    }

    const report: CrashReportDocument = {
      version: 1,
      id,
      capturedAt: new Date().toISOString(),
      name: error.name,
      message: error.message,
      stack: error.stack,
      metadata: this.options.metadata,
      extra,
      replayPath,
      snapshotPath
    };

    const reportPath = path.join(baseDir, `${id}.report.json`);
    ensureDir(reportPath);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");

    return {
      reportPath,
      replayPath,
      snapshotPath
    };
  }

  /**
   * Functionality: Executes the method `installProcessHandlers` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
  installProcessHandlers(): void {
    if (this.handlersInstalled) {
      return;
    }

    process.on("uncaughtException", this.onUncaughtException);
    process.on("unhandledRejection", this.onUnhandledRejection);
    this.handlersInstalled = true;
  }

  /**
   * Functionality: Executes the method `uninstallProcessHandlers` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
  uninstallProcessHandlers(): void {
    if (!this.handlersInstalled) {
      return;
    }

    process.off("uncaughtException", this.onUncaughtException);
    process.off("unhandledRejection", this.onUnhandledRejection);
    this.handlersInstalled = false;
  }

  /**
   * Functionality: Executes the method `onUncaughtException` for this module.
   * Parameters:
   * - error (Error): uncaught exception payload.
   * Output: no value (void).
   */
  private readonly onUncaughtException = (error: Error): void => {
    this.captureError(error, { source: "uncaughtException" });
  };

  /**
   * Functionality: Executes the method `onUnhandledRejection` for this module.
   * Parameters:
   * - reason (unknown): unhandled rejection payload.
   * Output: no value (void).
   */
  private readonly onUnhandledRejection = (reason: unknown): void => {
    this.captureError(reason, { source: "unhandledRejection" });
  };
}
