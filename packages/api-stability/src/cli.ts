/**
 * Module overview: packages\api-stability\src\cli.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import { assertApiStabilityPolicy, loadApiStabilityPolicy } from "./index";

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
  const policyPath = path.resolve(readFlag("--policy") ?? "./api-stability-policy.json");
  const policy = loadApiStabilityPolicy(policyPath);
  const report = assertApiStabilityPolicy(policy);
  console.log(`api stability policy valid; tracked packages=${policy.packages.length}; valid=${report.valid}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

