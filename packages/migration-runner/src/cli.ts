/**
 * Module overview: packages\migration-runner\src\cli.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import { loadMigrationPlan, loadSnapshot, runSnapshotMigration, saveSnapshot } from "./index";

/**
 * Functionality: Executes the function `readFlag` for this module.
 * Parameters:
 * - flag (string): input used by this function.
 * Output: string | undefined.
 */
function readFlag(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }

  return process.argv[index + 1];
}

/**
 * Functionality: Executes the function `requireFlag` for this module.
 * Parameters:
 * - flag (string): input used by this function.
 * Output: string.
 */
function requireFlag(flag: string): string {
  const value = readFlag(flag);
  if (!value) {
    throw new Error(`Missing required flag ${flag}`);
  }

  return value;
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
function main(): void {
  const snapshotPath = path.resolve(requireFlag("--snapshot"));
  const planPath = path.resolve(requireFlag("--plan"));
  const outputPath = path.resolve(readFlag("--out") ?? snapshotPath);

  const snapshot = loadSnapshot(snapshotPath);
  const plan = loadMigrationPlan(planPath);
  const result = runSnapshotMigration(snapshot, plan);
  saveSnapshot(outputPath, result.snapshot);

  console.log(`migration complete: migratedNodes=${result.migratedNodes} output=${outputPath}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

