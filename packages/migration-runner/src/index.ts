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

export function loadSnapshot(filePath: string): GraphSnapshot {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as GraphSnapshot;
}

export function saveSnapshot(filePath: string, snapshot: GraphSnapshot): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), "utf8");
}

export function loadMigrationPlan(filePath: string): MigrationPlan {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as MigrationPlan;
}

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
