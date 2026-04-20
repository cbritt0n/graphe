/**
 * Module overview: packages\editor-bridge\src\index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import type { GraphSnapshot } from "@graphe/core";
import type { World } from "@graphe/runtime";
import { ComponentSchemaRegistry } from "@graphe/schema-tools";

const ENTITY_LABEL = "entity";
const HAS_COMPONENT_EDGE = "has_component";

export interface SceneComponentDocument {
  id: string;
  componentType: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
}

export interface SceneEntityDocument {
  id: string;
  tags: string[];
  data: Record<string, unknown>;
  components: SceneComponentDocument[];
}

export interface SceneDocument {
  formatVersion: 1;
  sceneName: string;
  metadata?: Record<string, unknown>;
  entities: SceneEntityDocument[];
}

export type ScenePatchOperation =
  | { op: "upsertEntity"; entity: SceneEntityDocument }
  | { op: "removeEntity"; entityId: string };

export interface ScenePatch {
  operations: ScenePatchOperation[];
}

/**
 * Functionality: Executes the function `cloneScene` for this module.
 * Parameters:
 * - scene (SceneDocument): input used by this function.
 * Output: SceneDocument.
 */
function cloneScene(scene: SceneDocument): SceneDocument {
  return JSON.parse(JSON.stringify(scene)) as SceneDocument;
}

/**
 * Functionality: Executes the function `cloneSnapshot` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): input used by this function.
 * Output: GraphSnapshot.
 */
function cloneSnapshot(snapshot: GraphSnapshot): GraphSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as GraphSnapshot;
}

/**
 * Functionality: Executes the function `toSceneDocument` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): input used by this function.
 * - sceneName (string): input used by this function.
 * - metadata (Record<string, unknown>): input used by this function.
 * Output: SceneDocument.
 */
function toSceneDocument(snapshot: GraphSnapshot, sceneName: string, metadata?: Record<string, unknown>): SceneDocument {
  const componentById = new Map(
    snapshot.nodes
      .filter((node) => (node.data as Record<string, unknown>).kind === "component")
      .map((node) => [node.id, node])
  );

  const entities = snapshot.nodes
    .filter((node) => node.labels.includes(ENTITY_LABEL))
    .map((entityNode) => {
      const components: SceneComponentDocument[] = [];

      for (const edge of snapshot.edges) {
        if (edge.type !== HAS_COMPONENT_EDGE || edge.from !== entityNode.id) {
          continue;
        }

        const componentNode = componentById.get(edge.to);
        if (!componentNode) {
          continue;
        }

        const componentData = componentNode.data as Record<string, unknown>;
        components.push({
          id: componentNode.id,
          componentType: String(componentData.componentType ?? "unknown"),
          schemaVersion: Number(componentData.schemaVersion ?? 1),
          payload: (componentData.payload ?? {}) as Record<string, unknown>
        });
      }

      const tags = entityNode.labels.filter((label) => label !== ENTITY_LABEL);

      return {
        id: entityNode.id,
        tags,
        data: entityNode.data as Record<string, unknown>,
        components: components.sort((left, right) => left.componentType.localeCompare(right.componentType))
      };
    })
    .sort((left, right) => left.id.localeCompare(right.id));

  return {
    formatVersion: 1,
    sceneName,
    metadata,
    entities
  };
}

/**
 * Functionality: Executes the function `toSnapshot` for this module.
 * Parameters:
 * - scene (SceneDocument): input used by this function.
 * Output: GraphSnapshot.
 */
function toSnapshot(scene: SceneDocument): GraphSnapshot {
  const nodes: GraphSnapshot["nodes"] = [];
  const edges: GraphSnapshot["edges"] = [];
  let sequence = 0;

  for (const entity of scene.entities) {
    nodes.push({
      id: entity.id,
      labels: [ENTITY_LABEL, ...entity.tags],
      data: entity.data
    });

    for (const component of entity.components) {
      nodes.push({
        id: component.id,
        labels: ["component", component.componentType],
        data: {
          kind: "component",
          componentType: component.componentType,
          schemaVersion: component.schemaVersion,
          payload: component.payload
        }
      });

      edges.push({
        id: `edge_${entity.id}_${component.id}`,
        from: entity.id,
        to: component.id,
        type: HAS_COMPONENT_EDGE,
        data: {}
      });

      sequence += 1;
    }

    sequence += 1;
  }

  return {
    sequence,
    nodes,
    edges
  };
}

export interface EditorBridgeOptions {
  schemaRegistry?: ComponentSchemaRegistry;
}

export class EditorBridge {
    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - world (World): input used by this constructor.
   * - options (EditorBridgeOptions): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(
    private readonly world: World,
    private readonly options: EditorBridgeOptions = {}
  ) {}

    /**
   * Functionality: Executes the method `exportScene` for this module.
   * Parameters:
   * - sceneName (unknown): input used by this method.
   * - metadata (Record<string, unknown>): input used by this method.
   * Output: SceneDocument.
   */
exportScene(sceneName = "scene", metadata?: Record<string, unknown>): SceneDocument {
    const snapshot = this.world.exportSnapshot();
    return toSceneDocument(snapshot, sceneName, metadata);
  }

    /**
   * Functionality: Executes the method `importScene` for this module.
   * Parameters:
   * - scene (SceneDocument): input used by this method.
   * Output: no value (void).
   */
importScene(scene: SceneDocument): void {
    const snapshot = toSnapshot(scene);
    const migratedSnapshot = this.options.schemaRegistry
      ? this.options.schemaRegistry.migrateSnapshot(snapshot)
      : snapshot;

    this.world.importSnapshot(migratedSnapshot);
  }

    /**
   * Functionality: Executes the method `applyPatch` for this module.
   * Parameters:
   * - patch (ScenePatch): input used by this method.
   * Output: no value (void).
   */
applyPatch(patch: ScenePatch): void {
    const current = this.exportScene("patched_scene");
    const working = cloneScene(current);

    for (const operation of patch.operations) {
      if (operation.op === "upsertEntity") {
        const index = working.entities.findIndex((entity) => entity.id === operation.entity.id);
        if (index >= 0) {
          working.entities[index] = operation.entity;
        } else {
          working.entities.push(operation.entity);
        }
      }

      if (operation.op === "removeEntity") {
        const index = working.entities.findIndex((entity) => entity.id === operation.entityId);
        if (index >= 0) {
          working.entities.splice(index, 1);
        }
      }
    }

    working.entities.sort((left, right) => left.id.localeCompare(right.id));
    this.importScene(working);
  }

    /**
   * Functionality: Executes the method `exportSnapshotForEditor` for this module.
   * Parameters: none.
   * Output: GraphSnapshot.
   */
exportSnapshotForEditor(): GraphSnapshot {
    return cloneSnapshot(this.world.exportSnapshot());
  }
}

/**
 * Functionality: Executes the function `saveSceneToFile` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * - scene (SceneDocument): input used by this function.
 * Output: no value (void).
 */
export function saveSceneToFile(filePath: string, scene: SceneDocument): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(scene, null, 2), "utf8");
}

/**
 * Functionality: Executes the function `loadSceneFromFile` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * Output: SceneDocument.
 */
export function loadSceneFromFile(filePath: string): SceneDocument {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as SceneDocument;
}

