/**
 * Module overview: benchmarks\scale\src\stress.ts implements graphe source behavior for this module.
 */
import { runScaleScenario } from "./scenario";

/**
 * Functionality: Executes the function `readNumberFlag` for this module.
 * Parameters:
 * - flag (string): input used by this function.
 * - fallback (number): input used by this function.
 * Output: number.
 */
function readNumberFlag(flag: string, fallback: number): number {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return fallback;
  }

  const parsed = Number(process.argv[index + 1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  const entities = readNumberFlag("--entities", 10000);
  const ticks = readNumberFlag("--ticks", 3);

  const result = await runScaleScenario({ entities, ticks, dt: 0.016 });

  if (result.movementMatches !== entities) {
    throw new Error(
      `Stress validation failed: expected ${entities} movement matches, got ${result.movementMatches}`
    );
  }

  if (!Number.isFinite(result.avgTickMs) || result.avgTickMs <= 0) {
    throw new Error(`Stress validation failed: invalid avgTickMs=${result.avgTickMs}`);
  }

  console.log(
    `stress scenario passed: entities=${result.entities}, ticks=${result.ticks}, avgTickMs=${result.avgTickMs.toFixed(2)}`
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

