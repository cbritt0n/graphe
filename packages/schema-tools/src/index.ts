/**
 * Module overview: packages\schema-tools\src\index.ts implements graphe source behavior for this module.
 */
import type { GraphSnapshot } from "@graphe/core";

export interface VersionedPayloadEnvelope<TPayload extends Record<string, unknown>> {
  componentType: string;
  schemaVersion: number;
  payload: TPayload;
}

export interface MigrationContext {
  componentType: string;
  fromVersion: number;
  toVersion: number;
}

export type SchemaMigration = (
  payload: Record<string, unknown>,
  context: MigrationContext
) => Record<string, unknown>;

export type SchemaValidator = (payload: Record<string, unknown>) => void;

interface SchemaVersionConfig {
  validator?: SchemaValidator;
}

interface ComponentSchemaEntry {
  versions: Map<number, SchemaVersionConfig>;
  migrations: Map<string, SchemaMigration>;
}

/**
 * Functionality: Executes the function `migrationKey` for this module.
 * Parameters:
 * - fromVersion (number): input used by this function.
 * - toVersion (number): input used by this function.
 * Output: string.
 */
function migrationKey(fromVersion: number, toVersion: number): string {
  return `${fromVersion}->${toVersion}`;
}

/**
 * Functionality: Executes the function `cloneSnapshot` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): input used by this function.
 * Output: GraphSnapshot.
 */
function cloneSnapshot(snapshot: GraphSnapshot): GraphSnapshot {
  return {
    sequence: snapshot.sequence,
    nodes: snapshot.nodes.map((node) => ({
      id: node.id,
      labels: [...node.labels],
      data: JSON.parse(JSON.stringify(node.data)) as Record<string, unknown>
    })),
    edges: snapshot.edges.map((edge) => ({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      type: edge.type,
      data: JSON.parse(JSON.stringify(edge.data)) as Record<string, unknown>
    }))
  };
}

export class ComponentSchemaRegistry {
  private readonly components = new Map<string, ComponentSchemaEntry>();

    /**
   * Functionality: Executes the method `registerVersion` for this module.
   * Parameters:
   * - componentType (string): input used by this method.
   * - version (number): input used by this method.
   * - config (SchemaVersionConfig): input used by this method.
   * Output: no value (void).
   */
registerVersion(componentType: string, version: number, config: SchemaVersionConfig = {}): void {
    const entry = this.getOrCreateEntry(componentType);
    entry.versions.set(version, config);
  }

    /**
   * Functionality: Executes the method `registerMigration` for this module.
   * Parameters:
   * - componentType (string): input used by this method.
   * - fromVersion (number): input used by this method.
   * - toVersion (number): input used by this method.
   * - migrate (SchemaMigration): input used by this method.
   * Output: no value (void).
   */
registerMigration(
    componentType: string,
    fromVersion: number,
    toVersion: number,
    migrate: SchemaMigration
  ): void {
    const entry = this.getOrCreateEntry(componentType);
    entry.migrations.set(migrationKey(fromVersion, toVersion), migrate);
  }

    /**
   * Functionality: Executes the method `latestVersion` for this module.
   * Parameters:
   * - componentType (string): input used by this method.
   * Output: number.
   */
latestVersion(componentType: string): number {
    const entry = this.components.get(componentType);
    if (!entry || entry.versions.size === 0) {
      throw new Error(`No schema versions registered for component ${componentType}.`);
    }

    return Math.max(...entry.versions.keys());
  }

    /**
   * Functionality: Executes the method `migrateEnvelope` for this module.
   * Parameters:
   * - envelope (VersionedPayloadEnvelope<TPayload>): input used by this method.
   * - targetVersion (number): input used by this method.
   * Output: VersionedPayloadEnvelope<Record<string, unknown>>.
   */
migrateEnvelope<TPayload extends Record<string, unknown>>(
    envelope: VersionedPayloadEnvelope<TPayload>,
    targetVersion?: number
  ): VersionedPayloadEnvelope<Record<string, unknown>> {
    const entry = this.components.get(envelope.componentType);
    if (!entry) {
      throw new Error(`No schema entry registered for component ${envelope.componentType}.`);
    }

    const resolvedTarget = targetVersion ?? this.latestVersion(envelope.componentType);
    if (envelope.schemaVersion === resolvedTarget) {
      this.validate(envelope.componentType, resolvedTarget, envelope.payload);
      return {
        componentType: envelope.componentType,
        schemaVersion: resolvedTarget,
        payload: JSON.parse(JSON.stringify(envelope.payload)) as Record<string, unknown>
      };
    }

    if (envelope.schemaVersion > resolvedTarget) {
      throw new Error(
        `Cannot migrate ${envelope.componentType} backward from v${envelope.schemaVersion} to v${resolvedTarget}.`
      );
    }

    let version = envelope.schemaVersion;
    let payload: Record<string, unknown> = JSON.parse(JSON.stringify(envelope.payload)) as Record<string, unknown>;

    while (version < resolvedTarget) {
      const nextVersion = version + 1;
      const migration = entry.migrations.get(migrationKey(version, nextVersion));
      if (!migration) {
        throw new Error(
          `Missing migration for component ${envelope.componentType} from v${version} to v${nextVersion}.`
        );
      }

      payload = migration(payload, {
        componentType: envelope.componentType,
        fromVersion: version,
        toVersion: nextVersion
      });

      this.validate(envelope.componentType, nextVersion, payload);
      version = nextVersion;
    }

    return {
      componentType: envelope.componentType,
      schemaVersion: resolvedTarget,
      payload
    };
  }

    /**
   * Functionality: Executes the method `migrateSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): input used by this method.
   * Output: GraphSnapshot.
   */
migrateSnapshot(snapshot: GraphSnapshot): GraphSnapshot {
    const migrated = cloneSnapshot(snapshot);

    for (const node of migrated.nodes) {
      const nodeData = node.data as Record<string, unknown>;
      if (nodeData.kind !== "component") {
        continue;
      }

      const componentType = String(nodeData.componentType ?? "");
      if (!this.components.has(componentType)) {
        continue;
      }

      const schemaVersion = Number(nodeData.schemaVersion ?? 1);
      const payload = (nodeData.payload ?? {}) as Record<string, unknown>;

      const envelope = this.migrateEnvelope({
        componentType,
        schemaVersion,
        payload
      });

      node.data = {
        ...nodeData,
        schemaVersion: envelope.schemaVersion,
        payload: envelope.payload
      };
    }

    return migrated;
  }

    /**
   * Functionality: Executes the method `validate` for this module.
   * Parameters:
   * - componentType (string): input used by this method.
   * - version (number): input used by this method.
   * - payload (Record<string, unknown>): input used by this method.
   * Output: no value (void).
   */
private validate(componentType: string, version: number, payload: Record<string, unknown>): void {
    const entry = this.components.get(componentType);
    const validator = entry?.versions.get(version)?.validator;
    if (validator) {
      validator(payload);
    }
  }

    /**
   * Functionality: Executes the method `getOrCreateEntry` for this module.
   * Parameters:
   * - componentType (string): input used by this method.
   * Output: ComponentSchemaEntry.
   */
private getOrCreateEntry(componentType: string): ComponentSchemaEntry {
    let entry = this.components.get(componentType);
    if (!entry) {
      entry = {
        versions: new Map<number, SchemaVersionConfig>(),
        migrations: new Map<string, SchemaMigration>()
      };

      this.components.set(componentType, entry);
    }

    return entry;
  }
}

