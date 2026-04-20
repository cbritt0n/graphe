/**
 * Module overview: packages\api-stability\src\index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";

export type ApiStabilityTier = "experimental" | "stable" | "lts";

export interface ApiPackageTier {
  packageName: string;
  tier: ApiStabilityTier;
  notes?: string;
}

export interface ApiStabilityPolicy {
  version: 1;
  packages: ApiPackageTier[];
}

export interface ApiStabilityReport {
  valid: boolean;
  warnings: string[];
}

/**
 * Functionality: Executes the function `loadApiStabilityPolicy` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * Output: ApiStabilityPolicy.
 */
export function loadApiStabilityPolicy(filePath: string): ApiStabilityPolicy {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as ApiStabilityPolicy;
}

/**
 * Functionality: Executes the function `evaluateApiStabilityPolicy` for this module.
 * Parameters:
 * - policy (ApiStabilityPolicy): input used by this function.
 * Output: ApiStabilityReport.
 */
export function evaluateApiStabilityPolicy(policy: ApiStabilityPolicy): ApiStabilityReport {
  const warnings: string[] = [];

  if (!Array.isArray(policy.packages) || policy.packages.length === 0) {
    warnings.push("No packages defined in API stability policy.");
  }

  const seen = new Set<string>();
  for (const pkg of policy.packages) {
    if (seen.has(pkg.packageName)) {
      warnings.push(`Duplicate policy entry for ${pkg.packageName}.`);
    }

    seen.add(pkg.packageName);

    if (!["experimental", "stable", "lts"].includes(pkg.tier)) {
      warnings.push(`Invalid tier ${pkg.tier} for ${pkg.packageName}.`);
    }
  }

  return {
    valid: warnings.length === 0,
    warnings
  };
}

/**
 * Functionality: Executes the function `assertApiStabilityPolicy` for this module.
 * Parameters:
 * - policy (ApiStabilityPolicy): input used by this function.
 * Output: ApiStabilityReport.
 */
export function assertApiStabilityPolicy(policy: ApiStabilityPolicy): ApiStabilityReport {
  const report = evaluateApiStabilityPolicy(policy);
  if (!report.valid) {
    throw new Error(`API stability policy invalid: ${report.warnings.join("; ")}`);
  }

  return report;
}

