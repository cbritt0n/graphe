/**
 * Module overview: packages/certification-pack/src/cli.ts implements graphe source behavior for this module.
 */
import { runCertificationPack } from "./index";

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: void.
 */
function main(): void {
  const report = runCertificationPack();
  const passedCount = report.checks.filter((check) => check.passed).length;
  console.log(`certification profile=${report.profile} passed=${report.passed} checks=${passedCount}/${report.checks.length}`);

  for (const check of report.checks) {
    console.log(`cert-check id=${check.id} passed=${check.passed} details=${check.details}`);
  }

  if (!report.passed) {
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
