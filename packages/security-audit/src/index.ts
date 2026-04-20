/**
 * Module overview: packages/security-audit/src/index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { execSync } from "node:child_process";

export interface SecurityChecklistItem {
  id: string;
  prompt: string;
  required: boolean;
}

export interface SecurityChecklist {
  version: 1;
  generatedAt: string;
  items: SecurityChecklistItem[];
}

export interface SecurityChecklistResponse {
  id: string;
  completed: boolean;
  note?: string;
}

export interface SecurityAuditSummary {
  checklistPassed: boolean;
  checklistCompleted: number;
  checklistTotal: number;
  npmAuditSuccess: boolean;
  npmAuditHighOrCritical: number;
}

/**
 * Functionality: Executes the function `createDefaultSecurityChecklist` for this module.
 * Parameters: none.
 * Output: SecurityChecklist.
 */
export function createDefaultSecurityChecklist(): SecurityChecklist {
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    items: [
      {
        id: "deps-reviewed",
        prompt: "Review third-party dependency set and remove unused packages.",
        required: true
      },
      {
        id: "secrets-scan",
        prompt: "Confirm no hardcoded credentials in repository files.",
        required: true
      },
      {
        id: "license-scan",
        prompt: "Confirm dependency licenses are acceptable for release.",
        required: true
      },
      {
        id: "threat-review",
        prompt: "Review trust boundaries for network and storage surfaces.",
        required: true
      }
    ]
  };
}

/**
 * Functionality: Executes the function `writeChecklist` for this module.
 * Parameters:
 * - filePath (string): output path for checklist JSON.
 * - checklist (SecurityChecklist): checklist payload.
 * Output: string.
 */
export function writeChecklist(filePath: string, checklist: SecurityChecklist): string {
  const resolved = path.resolve(filePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, JSON.stringify(checklist, null, 2), "utf8");
  return resolved;
}

/**
 * Functionality: Executes the function `evaluateChecklist` for this module.
 * Parameters:
 * - checklist (SecurityChecklist): checklist definition.
 * - responses (SecurityChecklistResponse[]): checklist completion responses.
 * Output: { passed: boolean; completed: number; total: number; }.
 */
export function evaluateChecklist(
  checklist: SecurityChecklist,
  responses: SecurityChecklistResponse[]
): { passed: boolean; completed: number; total: number } {
  const responseMap = new Map(responses.map((response) => [response.id, response]));

  let completed = 0;
  for (const item of checklist.items) {
    const response = responseMap.get(item.id);
    if (response?.completed) {
      completed += 1;
    }
  }

  const requiredUnmet = checklist.items.some((item) => item.required && !responseMap.get(item.id)?.completed);
  return {
    passed: !requiredUnmet,
    completed,
    total: checklist.items.length
  };
}

/**
 * Functionality: Executes the function `runNpmAuditSummary` for this module.
 * Parameters:
 * - workspaceDir (string): workspace path used for npm audit command.
 * Output: { success: boolean; highOrCritical: number; raw: unknown; }.
 */
export function runNpmAuditSummary(workspaceDir: string): {
  success: boolean;
  highOrCritical: number;
  raw: unknown;
} {
  const parseAuditPayload = (payload: string): { highOrCritical: number; raw: unknown } => {
    const parsed = JSON.parse(payload) as {
      metadata?: { vulnerabilities?: { high?: number; critical?: number } };
    };

    const high = parsed.metadata?.vulnerabilities?.high ?? 0;
    const critical = parsed.metadata?.vulnerabilities?.critical ?? 0;
    return {
      highOrCritical: high + critical,
      raw: parsed
    };
  };

  try {
    const stdout = execSync("npm audit --json", {
      cwd: workspaceDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    });
    const parsed = parseAuditPayload(stdout);

    return {
      success: true,
      highOrCritical: parsed.highOrCritical,
      raw: parsed.raw
    };
  } catch (error) {
    const possibleStdout =
      typeof error === "object" && error !== null && "stdout" in error && typeof (error as { stdout?: unknown }).stdout === "string"
        ? ((error as { stdout: string }).stdout ?? "")
        : "";

    if (possibleStdout.trim().length > 0) {
      const parsed = parseAuditPayload(possibleStdout);
      return {
        success: true,
        highOrCritical: parsed.highOrCritical,
        raw: parsed.raw
      };
    }

    const output = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      highOrCritical: 0,
      raw: output
    };
  }
}

/**
 * Functionality: Executes the function `runSecurityAudit` for this module.
 * Parameters:
 * - workspaceDir (string): workspace path for audit execution.
 * - responses (SecurityChecklistResponse[]): checklist responses.
 * Output: SecurityAuditSummary.
 */
export function runSecurityAudit(workspaceDir: string, responses: SecurityChecklistResponse[]): SecurityAuditSummary {
  const checklist = createDefaultSecurityChecklist();
  const checklistResult = evaluateChecklist(checklist, responses);
  const npmAudit = runNpmAuditSummary(workspaceDir);

  return {
    checklistPassed: checklistResult.passed,
    checklistCompleted: checklistResult.completed,
    checklistTotal: checklistResult.total,
    npmAuditSuccess: npmAudit.success,
    npmAuditHighOrCritical: npmAudit.highOrCritical
  };
}
