/**
 * Module overview: packages\inspector\src\cli.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import type { GraphSnapshot } from "@graphe/core";
import { writeInspectorHtmlFile } from "./index";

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
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
function main(): void {
  const snapshotPath = readFlag("--snapshot");
  const outputPath = readFlag("--out") ?? path.resolve("artifacts", "inspector.html");

  if (!snapshotPath) {
    throw new Error("Missing --snapshot path.");
  }

  const raw = fs.readFileSync(snapshotPath, "utf8");
  const snapshot = JSON.parse(raw) as GraphSnapshot;

  writeInspectorHtmlFile(outputPath, snapshot, {
    title: "graphe inspector"
  });

  console.log(`inspector written: ${outputPath}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

