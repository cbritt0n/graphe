/**
 * Module overview: examples/milestone7-demo/src/main.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import { AssetHotReloadChannel, buildAssetPipeline } from "@graphe/asset-pipeline";

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: Promise<void>.
 */
async function main(): Promise<void> {
  const hotEvents: string[] = [];
  const channel = new AssetHotReloadChannel();

  channel.subscribe((event) => {
    hotEvents.push(`${event.assetId}:${event.reason}`);
  });

  const workspaceRoot = path.resolve(process.cwd(), "../..");
  const rootDir = path.resolve(workspaceRoot, "artifacts/milestone7-assets/source");
  const outputDir = path.resolve(workspaceRoot, "artifacts/milestone7-assets/demo-build");
  const cacheDir = path.resolve(workspaceRoot, "artifacts/milestone7-assets/demo-cache");
  const bundleDir = path.resolve(workspaceRoot, "artifacts/milestone7-assets/demo-bundle");
  const depsPath = path.resolve(workspaceRoot, "artifacts/milestone7-assets/dependencies.json");

  const firstBuild = buildAssetPipeline({
    rootDir,
    outputDir,
    cacheDir,
    dependencyManifestPath: depsPath,
    hotReloadChannel: channel,
    bundle: {
      enabled: true,
      bundleDir,
      bundleVersion: "0.1.0"
    }
  });

  const secondBuild = buildAssetPipeline({
    rootDir,
    outputDir,
    cacheDir,
    dependencyManifestPath: depsPath,
    bundle: {
      enabled: true,
      bundleDir,
      bundleVersion: "0.1.1"
    }
  });

  console.log(
    `asset pipeline first valid=${firstBuild.validation.valid} built=${firstBuild.builtAssets.length} reused=${firstBuild.reusedAssets.length}`
  );
  console.log(
    `asset pipeline second valid=${secondBuild.validation.valid} built=${secondBuild.builtAssets.length} reused=${secondBuild.reusedAssets.length}`
  );
  console.log(`hot reload events=${hotEvents.length}`);
  console.log(`bundle manifest first=${firstBuild.bundleManifestPath ?? "n/a"}`);
  console.log(`bundle manifest second=${secondBuild.bundleManifestPath ?? "n/a"}`);
  console.log("milestone7 demo complete");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
