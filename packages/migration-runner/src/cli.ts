import * as path from "node:path";
import { loadMigrationPlan, loadSnapshot, runSnapshotMigration, saveSnapshot } from "./index";

function readFlag(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }

  return process.argv[index + 1];
}

function requireFlag(flag: string): string {
  const value = readFlag(flag);
  if (!value) {
    throw new Error(`Missing required flag ${flag}`);
  }

  return value;
}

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
