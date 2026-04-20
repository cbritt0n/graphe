/**
 * Module overview: packages/asset-pipeline/src/cli.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import * as fs from "node:fs";
import {
  buildAssetPipeline,
  createDefaultValidationRules,
  importAssetsFromDirectory,
  validateAssetCatalog
} from "./index";

/**
 * Functionality: Executes the function `readFlag` for this module.
 * Parameters:
 * - flag (string): flag name to resolve from argv.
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
 * Functionality: Executes the function `readCommand` for this module.
 * Parameters: none.
 * Output: string.
 */
function readCommand(): string {
  const command = process.argv[2];
  if (!command || command.startsWith("--")) {
    return "check";
  }

  return command;
}

/**
 * Functionality: Executes the function `runCheck` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
function runCheck(): void {
  const rootDir = path.resolve(readFlag("--root") ?? "./artifacts/milestone7-assets/source");
  const dependencyManifestPath = readFlag("--deps") ? path.resolve(readFlag("--deps") as string) : undefined;

  const catalog = importAssetsFromDirectory({
    rootDir,
    idPrefix: readFlag("--id-prefix") ?? "asset"
  });

  if (dependencyManifestPath && fs.existsSync(dependencyManifestPath)) {
    const dependencyManifest = JSON.parse(fs.readFileSync(dependencyManifestPath, "utf8")) as {
      dependencies: Array<{ fromAssetId: string; toAssetId: string; reason: string }>;
    };

    for (const dependency of dependencyManifest.dependencies ?? []) {
      catalog.addDependency(dependency.fromAssetId, dependency.toAssetId, dependency.reason);
    }
  }

  const report = validateAssetCatalog(catalog, createDefaultValidationRules());
  console.log(
    `asset check valid=${report.valid} errors=${report.errors.length} warnings=${report.warnings.length} assets=${catalog.listAssets().length}`
  );

  if (!report.valid) {
    for (const issue of report.errors) {
      console.log(`error code=${issue.code} asset=${issue.assetId ?? "n/a"} message=${issue.message}`);
    }
    process.exitCode = 1;
  }
}

/**
 * Functionality: Executes the function `runBuild` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
function runBuild(): void {
  const rootDir = path.resolve(readFlag("--root") ?? "./artifacts/milestone7-assets/source");
  const outputDir = path.resolve(readFlag("--out") ?? "./artifacts/milestone7-assets/build");
  const cacheDir = path.resolve(readFlag("--cache") ?? "./artifacts/milestone7-assets/cache");
  const bundleDir = path.resolve(readFlag("--bundle-dir") ?? "./artifacts/milestone7-assets/bundle");
  const bundleVersion = readFlag("--bundle-version") ?? "0.1.0";
  const dependencyManifestPath = readFlag("--deps") ? path.resolve(readFlag("--deps") as string) : undefined;

  const result = buildAssetPipeline({
    rootDir,
    outputDir,
    cacheDir,
    dependencyManifestPath,
    bundle: {
      enabled: true,
      bundleDir,
      bundleVersion
    }
  });

  console.log(
    `asset build valid=${result.validation.valid} built=${result.builtAssets.length} reused=${result.reusedAssets.length} assets=${result.manifest.assets.length}`
  );
  console.log(`asset bundle manifest=${result.bundleManifestPath ?? "n/a"}`);

  if (!result.validation.valid) {
    for (const issue of result.validation.errors) {
      console.log(`error code=${issue.code} asset=${issue.assetId ?? "n/a"} message=${issue.message}`);
    }
    process.exitCode = 1;
  }
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
function main(): void {
  const command = readCommand();
  if (command === "check") {
    runCheck();
    return;
  }

  if (command === "build") {
    runBuild();
    return;
  }

  throw new Error(`Unsupported command: ${command}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
