/**
 * Module overview: benchmarks\scale\src\gate.ts implements graphe source behavior for this module.
 */
import { runScaleScenario } from "./scenario";

interface PerfThreshold {
  entities: number;
  ticks: number;
  maxAvgTickMs: number;
  minEntitiesPerSecond: number;
}

const THRESHOLDS: PerfThreshold[] = [
  {
    entities: 10000,
    ticks: 10,
    maxAvgTickMs: 170,
    minEntitiesPerSecond: 58000
  },
  {
    entities: 100000,
    ticks: 3,
    maxAvgTickMs: 1800,
    minEntitiesPerSecond: 52000
  }
];

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
async function main(): Promise<void> {
  let failures = 0;

  for (const threshold of THRESHOLDS) {
    const result = await runScaleScenario({
      entities: threshold.entities,
      ticks: threshold.ticks,
      dt: 0.016
    });

    const avgOk = result.avgTickMs <= threshold.maxAvgTickMs;
    const throughputOk = result.entitiesPerSecond >= threshold.minEntitiesPerSecond;

    console.log(
      `gate entities=${threshold.entities} avgTickMs=${result.avgTickMs.toFixed(2)} throughput=${result.entitiesPerSecond.toFixed(2)}`
    );

    if (!avgOk) {
      failures += 1;
      console.error(
        `FAIL avgTickMs entities=${threshold.entities}: ${result.avgTickMs.toFixed(2)} > ${threshold.maxAvgTickMs.toFixed(2)}`
      );
    }

    if (!throughputOk) {
      failures += 1;
      console.error(
        `FAIL throughput entities=${threshold.entities}: ${result.entitiesPerSecond.toFixed(2)} < ${threshold.minEntitiesPerSecond.toFixed(2)}`
      );
    }
  }

  if (failures > 0) {
    throw new Error(`Performance gate failed with ${failures} threshold violations.`);
  }

  console.log("performance gate passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

