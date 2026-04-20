/**
 * Module overview: packages\compatibility\src\cli.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import {
  assertCompatibility,
  loadCompatibilityPolicy,
  loadWorkspacePackageVersions,
  type CompatibilityPolicy
} from "./index";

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
  const workspaceRoot = path.resolve(readFlag("--workspace") ?? process.cwd());
  const policyPath = path.resolve(readFlag("--policy") ?? path.join(workspaceRoot, "compatibility-policy.json"));

  const policy = loadCompatibilityPolicy(policyPath) as CompatibilityPolicy;
  const versions = loadWorkspacePackageVersions(workspaceRoot);

  const report = assertCompatibility(versions, policy);
  console.log(`compatibility passed for engine ${policy.engineVersion}; checked ${policy.rules.length} rules`);

  if (!report.compatible) {
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

