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
  const ticks = readNumberFlag("--ticks", 5);
  const dt = readNumberFlag("--dt", 0.016);

  const result = await runScaleScenario({ entities, ticks, dt });

  console.log("graphe scale benchmark");
  console.log(`entities=${result.entities} ticks=${result.ticks} dt=${result.dt}`);
  console.log(`setupMs=${result.setupMs.toFixed(2)}`);
  console.log(`tickMs=${result.tickMs.toFixed(2)}`);
  console.log(`avgTickMs=${result.avgTickMs.toFixed(2)}`);
  console.log(`entitiesPerSecond=${result.entitiesPerSecond.toFixed(2)}`);
  console.log(`movementMatches=${result.movementMatches}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
