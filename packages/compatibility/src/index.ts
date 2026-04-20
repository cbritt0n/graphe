/**
 * Module overview: packages\compatibility\src\index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
}

export interface PackageCompatibilityRule {
  packageName: string;
  minVersion: string;
  maxMajor: number;
  notes?: string;
}

export interface CompatibilityPolicy {
  policyVersion: 1;
  engineVersion: string;
  rules: PackageCompatibilityRule[];
}

export interface CompatibilityIssue {
  packageName: string;
  installedVersion?: string;
  requiredMinVersion: string;
  requiredMaxMajor: number;
  reason: string;
}

export interface CompatibilityReport {
  compatible: boolean;
  issues: CompatibilityIssue[];
}

/**
 * Functionality: Executes the function `parseSemVer` for this module.
 * Parameters:
 * - version (string): input used by this function.
 * Output: SemVer.
 */
function parseSemVer(version: string): SemVer {
  const core = version.replace(/^v/, "").split("-")[0];
  const parts = core.split(".");
  if (parts.length < 3) {
    throw new Error(`Invalid semver: ${version}`);
  }

  const [major, minor, patch] = parts;
  const parsed: SemVer = {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch)
  };

  if (!Number.isInteger(parsed.major) || !Number.isInteger(parsed.minor) || !Number.isInteger(parsed.patch)) {
    throw new Error(`Invalid semver components: ${version}`);
  }

  return parsed;
}

/**
 * Functionality: Executes the function `compareSemVer` for this module.
 * Parameters:
 * - left (SemVer): input used by this function.
 * - right (SemVer): input used by this function.
 * Output: number.
 */
function compareSemVer(left: SemVer, right: SemVer): number {
  if (left.major !== right.major) {
    return left.major - right.major;
  }

  if (left.minor !== right.minor) {
    return left.minor - right.minor;
  }

  return left.patch - right.patch;
}

/**
 * Functionality: Executes the function `evaluateCompatibility` for this module.
 * Parameters:
 * - installedVersions (Record<string, string>): input used by this function.
 * - policy (CompatibilityPolicy): input used by this function.
 * Output: CompatibilityReport.
 */
export function evaluateCompatibility(
  installedVersions: Record<string, string>,
  policy: CompatibilityPolicy
): CompatibilityReport {
  const issues: CompatibilityIssue[] = [];

  for (const rule of policy.rules) {
    const installed = installedVersions[rule.packageName];
    if (!installed) {
      issues.push({
        packageName: rule.packageName,
        installedVersion: undefined,
        requiredMinVersion: rule.minVersion,
        requiredMaxMajor: rule.maxMajor,
        reason: "Package is missing from workspace/package graph."
      });

      continue;
    }

    const installedSemVer = parseSemVer(installed);
    const minSemVer = parseSemVer(rule.minVersion);

    if (compareSemVer(installedSemVer, minSemVer) < 0) {
      issues.push({
        packageName: rule.packageName,
        installedVersion: installed,
        requiredMinVersion: rule.minVersion,
        requiredMaxMajor: rule.maxMajor,
        reason: `Installed version ${installed} is below minimum ${rule.minVersion}.`
      });
    }

    if (installedSemVer.major > rule.maxMajor) {
      issues.push({
        packageName: rule.packageName,
        installedVersion: installed,
        requiredMinVersion: rule.minVersion,
        requiredMaxMajor: rule.maxMajor,
        reason: `Installed major ${installedSemVer.major} exceeds allowed max major ${rule.maxMajor}.`
      });
    }
  }

  return {
    compatible: issues.length === 0,
    issues
  };
}

/**
 * Functionality: Executes the function `collectWorkspacePackageJsonPaths` for this module.
 * Parameters:
 * - workspaceRoot (string): input used by this function.
 * Output: string[].
 */
function collectWorkspacePackageJsonPaths(workspaceRoot: string): string[] {
  const results: string[] = [];

  const rootPackagePath = path.join(workspaceRoot, "package.json");
  if (!fs.existsSync(rootPackagePath)) {
    throw new Error(`Missing workspace package.json at ${rootPackagePath}`);
  }

  results.push(rootPackagePath);

  const packagesDir = path.join(workspaceRoot, "packages");
  if (!fs.existsSync(packagesDir)) {
    return results;
  }

  const entries = fs.readdirSync(packagesDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const pkgPath = path.join(packagesDir, entry.name, "package.json");
    if (fs.existsSync(pkgPath)) {
      results.push(pkgPath);
    }
  }

  return results;
}

/**
 * Functionality: Executes the function `loadWorkspacePackageVersions` for this module.
 * Parameters:
 * - workspaceRoot (string): input used by this function.
 * Output: Record<string, string>.
 */
export function loadWorkspacePackageVersions(workspaceRoot: string): Record<string, string> {
  const packageVersions: Record<string, string> = {};

  for (const packageJsonPath of collectWorkspacePackageJsonPaths(workspaceRoot)) {
    const raw = fs.readFileSync(packageJsonPath, "utf8");
    const parsed = JSON.parse(raw) as { name?: string; version?: string };
    if (!parsed.name || !parsed.version) {
      continue;
    }

    packageVersions[parsed.name] = parsed.version;
  }

  return packageVersions;
}

/**
 * Functionality: Executes the function `loadCompatibilityPolicy` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * Output: CompatibilityPolicy.
 */
export function loadCompatibilityPolicy(filePath: string): CompatibilityPolicy {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as CompatibilityPolicy;
}

/**
 * Functionality: Executes the function `assertCompatibility` for this module.
 * Parameters:
 * - installedVersions (Record<string, string>): input used by this function.
 * - policy (CompatibilityPolicy): input used by this function.
 * Output: CompatibilityReport.
 */
export function assertCompatibility(
  installedVersions: Record<string, string>,
  policy: CompatibilityPolicy
): CompatibilityReport {
  const report = evaluateCompatibility(installedVersions, policy);
  if (!report.compatible) {
    const reasons = report.issues.map((issue) => `${issue.packageName}: ${issue.reason}`).join("; ");
    throw new Error(`Compatibility check failed: ${reasons}`);
  }

  return report;
}

