/**
 * Module overview: packages/release-manager/src/index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";

export type ReleaseChannel = "nightly" | "beta" | "stable" | "lts";

export interface ReleaseChannelPolicy {
  channel: ReleaseChannel;
  branch: string;
  artifactTag: string;
}

export interface ReleasePolicy {
  version: 1;
  channels: ReleaseChannelPolicy[];
}

export interface UpgradeGuideSection {
  title: string;
  items: string[];
}

export interface UpgradeGuide {
  fromVersion: string;
  toVersion: string;
  generatedAt: string;
  sections: UpgradeGuideSection[];
}

/**
 * Functionality: Executes the function `createDefaultReleasePolicy` for this module.
 * Parameters: none.
 * Output: ReleasePolicy.
 */
export function createDefaultReleasePolicy(): ReleasePolicy {
  return {
    version: 1,
    channels: [
      { channel: "nightly", branch: "main", artifactTag: "nightly" },
      { channel: "beta", branch: "release/beta", artifactTag: "beta" },
      { channel: "stable", branch: "release/stable", artifactTag: "stable" },
      { channel: "lts", branch: "release/lts", artifactTag: "lts" }
    ]
  };
}

/**
 * Functionality: Executes the function `loadReleasePolicy` for this module.
 * Parameters:
 * - filePath (string): release policy file path.
 * Output: ReleasePolicy.
 */
export function loadReleasePolicy(filePath: string): ReleasePolicy {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as ReleasePolicy;
}

/**
 * Functionality: Executes the function `writeReleasePolicy` for this module.
 * Parameters:
 * - filePath (string): output path for release policy file.
 * - policy (ReleasePolicy): release policy payload.
 * Output: string.
 */
export function writeReleasePolicy(filePath: string, policy: ReleasePolicy): string {
  const resolved = path.resolve(filePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, JSON.stringify(policy, null, 2), "utf8");
  return resolved;
}

/**
 * Functionality: Executes the function `generateUpgradeGuide` for this module.
 * Parameters:
 * - fromVersion (string): source version.
 * - toVersion (string): target version.
 * - sections (UpgradeGuideSection[]): guide sections.
 * Output: UpgradeGuide.
 */
export function generateUpgradeGuide(
  fromVersion: string,
  toVersion: string,
  sections: UpgradeGuideSection[]
): UpgradeGuide {
  return {
    fromVersion,
    toVersion,
    generatedAt: new Date().toISOString(),
    sections
  };
}

/**
 * Functionality: Executes the function `renderUpgradeGuideMarkdown` for this module.
 * Parameters:
 * - guide (UpgradeGuide): upgrade guide payload.
 * Output: string.
 */
export function renderUpgradeGuideMarkdown(guide: UpgradeGuide): string {
  const lines: string[] = [];
  lines.push(`# Upgrade Guide ${guide.fromVersion} -> ${guide.toVersion}`);
  lines.push("");
  lines.push(`Generated: ${guide.generatedAt}`);
  lines.push("");

  for (const section of guide.sections) {
    lines.push(`## ${section.title}`);
    lines.push("");
    for (const item of section.items) {
      lines.push(`- ${item}`);
    }
    lines.push("");
  }

  return `${lines.join("\n").trim()}\n`;
}

/**
 * Functionality: Executes the function `writeUpgradeGuide` for this module.
 * Parameters:
 * - filePath (string): target markdown path.
 * - markdown (string): markdown body content.
 * Output: string.
 */
export function writeUpgradeGuide(filePath: string, markdown: string): string {
  const resolved = path.resolve(filePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, markdown, "utf8");
  return resolved;
}
