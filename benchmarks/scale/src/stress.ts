import { runScaleScenario } from "./scenario";

function readNumberFlag(flag: string, fallback: number): number {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return fallback;
  }

  const parsed = Number(process.argv[index + 1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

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
