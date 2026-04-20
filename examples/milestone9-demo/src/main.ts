/**
 * Module overview: examples/milestone9-demo/src/main.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import { runCertificationPack } from "@graphe/certification-pack";
import { createNodePlatformAdapter, describePlatformAdapter } from "@graphe/platform-abstraction";
import {
  createDefaultReleasePolicy,
  generateUpgradeGuide,
  renderUpgradeGuideMarkdown,
  writeReleasePolicy,
  writeUpgradeGuide
} from "@graphe/release-manager";
import { createDefaultSecurityChecklist, evaluateChecklist } from "@graphe/security-audit";

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: Promise<void>.
 */
async function main(): Promise<void> {
  const workspaceRoot = path.resolve(process.cwd(), "../..");

  const platform = createNodePlatformAdapter();
  const platformSummary = describePlatformAdapter(platform);

  const certification = runCertificationPack();

  const releasePolicyPath = writeReleasePolicy(
    path.join(workspaceRoot, "release-policy.json"),
    createDefaultReleasePolicy()
  );

  const upgradeGuide = generateUpgradeGuide("0.1.0", "0.1.0", [
    {
      title: "Compatibility",
      items: ["Run compatibility and API stability checks before release tagging."]
    },
    {
      title: "Validation",
      items: ["Run typecheck, build, and milestone demos before publishing release artifacts."]
    }
  ]);

  const upgradeGuidePath = writeUpgradeGuide(
    path.join(workspaceRoot, "docs", "UPGRADE_GUIDE_0.1.0.md"),
    renderUpgradeGuideMarkdown(upgradeGuide)
  );

  const checklist = createDefaultSecurityChecklist();
  const checklistResult = evaluateChecklist(
    checklist,
    checklist.items.map((item) => ({ id: item.id, completed: true, note: "verified" }))
  );

  console.log(`platform summary length=${platformSummary.length}`);
  console.log(`certification passed=${certification.passed} checks=${certification.checks.length}`);
  console.log(`release policy path=${releasePolicyPath}`);
  console.log(`upgrade guide path=${upgradeGuidePath}`);
  console.log(
    `security checklist passed=${checklistResult.passed} completed=${checklistResult.completed}/${checklistResult.total}`
  );
  console.log("milestone9 demo complete");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
