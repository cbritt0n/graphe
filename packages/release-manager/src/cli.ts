/**
 * Module overview: packages/release-manager/src/cli.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import {
  createDefaultReleasePolicy,
  generateUpgradeGuide,
  renderUpgradeGuideMarkdown,
  writeReleasePolicy,
  writeUpgradeGuide
} from "./index";

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: void.
 */
function main(): void {
  const workspaceRoot = path.resolve(process.cwd());
  const policyPath = writeReleasePolicy(path.join(workspaceRoot, "release-policy.json"), createDefaultReleasePolicy());

  const guide = generateUpgradeGuide("0.1.0", "0.1.0", [
    {
      title: "Compatibility",
      items: ["Use the documented package interfaces for this release.", "Run compatibility and API stability checks before publishing."]
    },
    {
      title: "Verification",
      items: ["Run typecheck, build, and milestone demos before tagging a release."]
    }
  ]);

  const guidePath = writeUpgradeGuide(
    path.join(workspaceRoot, "docs", "UPGRADE_GUIDE_0.1.0.md"),
    renderUpgradeGuideMarkdown(guide)
  );

  console.log(`release policy written=${policyPath}`);
  console.log(`upgrade guide written=${guidePath}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
