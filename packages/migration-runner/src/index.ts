/**
 * Module overview: packages\migration-runner\src\index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import type { GraphSnapshot } from "@graphe/core";
import { ComponentSchemaRegistry } from "@graphe/schema-tools";

export interface MigrationStep {
  componentType: string;
  fromVersion: number;
  toVersion: number;
  setDefaults?: Record<string, unknown>;
}

export interface MigrationPlan {
  version: 1;
  steps: MigrationStep[];
}

export interface SceneMigrationResult {
  snapshot: GraphSnapshot;
  migratedNodes: number;
}

/**
 * Functionality: Executes the function `loadSnapshot` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * Output: GraphSnapshot.
 */
export function loadSnapshot(filePath: string): GraphSnapshot {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as GraphSnapshot;
}

/**
 * Functionality: Executes the function `saveSnapshot` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * - snapshot (GraphSnapshot): input used by this function.
 * Output: no value (void).
 */
export function saveSnapshot(filePath: string, snapshot: GraphSnapshot): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), "utf8");
}

/**
 * Functionality: Executes the function `loadMigrationPlan` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * Output: MigrationPlan.
 */
export function loadMigrationPlan(filePath: string): MigrationPlan {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as MigrationPlan;
}

/**
 * Functionality: Executes the function `applyPlanToRegistry` for this module.
 * Parameters:
 * - plan (MigrationPlan): input used by this function.
 * Output: ComponentSchemaRegistry.
 */
function applyPlanToRegistry(plan: MigrationPlan): ComponentSchemaRegistry {
  const registry = new ComponentSchemaRegistry();

  const grouped = new Map<string, MigrationStep[]>();
  for (const step of plan.steps) {
    const items = grouped.get(step.componentType);
    if (items) {
      items.push(step);
    } else {
      grouped.set(step.componentType, [step]);
    }
  }

  for (const [componentType, steps] of grouped.entries()) {
    const versions = new Set<number>();
    for (const step of steps) {
      versions.add(step.fromVersion);
      versions.add(step.toVersion);
    }

    for (const version of versions) {
      registry.registerVersion(componentType, version);
    }

    for (const step of steps.sort((left, right) => left.fromVersion - right.fromVersion)) {
      registry.registerMigration(componentType, step.fromVersion, step.toVersion, (payload) => ({
        ...payload,
        ...(step.setDefaults ?? {})
      }));
    }
  }

  return registry;
}

/**
 * Functionality: Executes the function `runSnapshotMigration` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): input used by this function.
 * - plan (MigrationPlan): input used by this function.
 * Output: SceneMigrationResult.
 */
export function runSnapshotMigration(snapshot: GraphSnapshot, plan: MigrationPlan): SceneMigrationResult {
  const registry = applyPlanToRegistry(plan);
  const migrated = registry.migrateSnapshot(snapshot);

  let migratedNodes = 0;
  for (const node of migrated.nodes) {
    const data = node.data as Record<string, unknown>;
    if (data.kind === "component") {
      migratedNodes += 1;
    }
  }

  return {
    snapshot: migrated,
    migratedNodes
  };
}

