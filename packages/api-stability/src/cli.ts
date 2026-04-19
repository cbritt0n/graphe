import * as path from "node:path";
import { assertApiStabilityPolicy, loadApiStabilityPolicy } from "./index";

function readFlag(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }

  return process.argv[index + 1];
}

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
