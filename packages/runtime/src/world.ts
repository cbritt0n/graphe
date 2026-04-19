import type { GraphNode, GraphSnapshot, GraphSnapshotStore, GraphStorage } from "@graphe/core";
import { QueryPlanner } from "./query-planner";

const ENTITY_LABEL = "entity";
const COMPONENT_LABEL = "component";
const HAS_COMPONENT_EDGE = "has_component";

type EntityData = {
  kind: "entity";
  [key: string]: unknown;
};

type ComponentData<TPayload extends Record<string, unknown>> = {
  kind: "component";
  componentType: string;
  payload: TPayload;
};

export interface ComponentSnapshot<TPayload extends Record<string, unknown>> {
  componentId: string;
  entityId: string;
  componentType: string;
  payload: TPayload;
}

export interface EntityQueryResult {
  entityId: string;
  components: Record<string, ComponentSnapshot<Record<string, unknown>>>;
}

export class World {
  private readonly planner: QueryPlanner;

  constructor(private readonly graph: GraphStorage, planner?: QueryPlanner) {
    this.planner = planner ?? new QueryPlanner(graph);
  }

  getGraphStorage(): GraphStorage {
    return this.graph;
  }

  exportSnapshot(): GraphSnapshot {
    const snapshotStore = this.getSnapshotStore();
    return snapshotStore.exportSnapshot();
  }

  importSnapshot(snapshot: GraphSnapshot): void {
    const snapshotStore = this.getSnapshotStore();
    snapshotStore.importSnapshot(snapshot);
    this.planner.invalidate();
  }

  createEntity(initialData: Record<string, unknown> = {}): string {
    const entityId = this.graph.generateId("ent");
    this.graph.putNode<EntityData>({
      id: entityId,
      labels: [ENTITY_LABEL],
      data: { kind: "entity", ...initialData }
    });

    this.planner.invalidate();

    return entityId;
  }

  addComponent<TPayload extends Record<string, unknown>>(
    entityId: string,
    componentType: string,
    payload: TPayload
  ): string {
    this.assertEntityExists(entityId);

    const componentId = this.graph.generateId("cmp");
    this.graph.putNode<ComponentData<TPayload>>({
      id: componentId,
      labels: [COMPONENT_LABEL, componentType],
      data: {
        kind: "component",
        componentType,
        payload
      }
    });

    this.graph.putEdge({
      id: this.graph.generateId("edge"),
      from: entityId,
      to: componentId,
      type: HAS_COMPONENT_EDGE,
      data: {}
    });

    this.planner.invalidate();

    return componentId;
  }

  getComponent<TPayload extends Record<string, unknown>>(
    entityId: string,
    componentType: string
  ): ComponentSnapshot<TPayload> | undefined {
    const edges = this.graph.findOutgoing(entityId, HAS_COMPONENT_EDGE);

    for (const edge of edges) {
      const snapshot = this.toSnapshot<TPayload>(entityId, edge.to);
      if (snapshot && snapshot.componentType === componentType) {
        return snapshot;
      }
    }

    return undefined;
  }

  getComponents(entityId: string): ComponentSnapshot<Record<string, unknown>>[] {
    const edges = this.graph.findOutgoing(entityId, HAS_COMPONENT_EDGE);
    const components: ComponentSnapshot<Record<string, unknown>>[] = [];

    for (const edge of edges) {
      const snapshot = this.toSnapshot<Record<string, unknown>>(entityId, edge.to);
      if (snapshot) {
        components.push(snapshot);
      }
    }

    return components;
  }

  queryEntities(requiredComponents: string[]): EntityQueryResult[] {
    if (requiredComponents.length === 0) {
      return this.graph.findNodesByLabel<EntityData>(ENTITY_LABEL).map((entity) => ({
        entityId: entity.id,
        components: {}
      }));
    }

    const plan = this.planner.getPlan(requiredComponents);
    if (!plan.anchorComponent) {
      return [];
    }

    const anchorNodes = this.graph.findNodesByLabel<ComponentData<Record<string, unknown>>>(plan.anchorComponent);
    const entities = this.graph.findNodesByLabel<EntityData>(ENTITY_LABEL);
    const results: EntityQueryResult[] = [];
    const seenEntities = new Set<string>();

    if (anchorNodes.length === 0 || entities.length === 0) {
      return results;
    }

    for (const anchorNode of anchorNodes) {
      const incomingEdges = this.graph.findIncoming(anchorNode.id, HAS_COMPONENT_EDGE);
      if (incomingEdges.length === 0) {
        continue;
      }

      const entityId = incomingEdges[0].from;
      if (seenEntities.has(entityId)) {
        continue;
      }

      seenEntities.add(entityId);
      const entity = this.graph.getNode<EntityData>(entityId);
      if (!entity || !entity.labels.includes(ENTITY_LABEL)) {
        continue;
      }

      const components: Record<string, ComponentSnapshot<Record<string, unknown>>> = {};
      const anchorSnapshot = this.toSnapshot<Record<string, unknown>>(entity.id, anchorNode.id);
      if (!anchorSnapshot) {
        continue;
      }

      components[plan.anchorComponent] = anchorSnapshot;
      let missing = false;

      for (const componentType of plan.orderedComponents) {
        if (componentType === plan.anchorComponent) {
          continue;
        }

        const snapshot = this.getComponent<Record<string, unknown>>(entity.id, componentType);
        if (!snapshot) {
          missing = true;
          break;
        }

        components[componentType] = snapshot;
      }

      if (!missing) {
        results.push({
          entityId: entity.id,
          components
        });
      }
    }

    return results;
  }

  updateComponent<TPayload extends Record<string, unknown>>(
    componentId: string,
    updater: (current: TPayload) => TPayload
  ): void {
    const componentNode = this.graph.getNode<ComponentData<TPayload>>(componentId);
    if (!componentNode || componentNode.data.kind !== "component") {
      throw new Error(`Component ${componentId} not found.`);
    }

    const nextPayload = updater(componentNode.data.payload);
    this.graph.putNode<ComponentData<TPayload>>({
      ...componentNode,
      data: {
        ...componentNode.data,
        payload: nextPayload
      }
    });
  }

  private toSnapshot<TPayload extends Record<string, unknown>>(
    entityId: string,
    componentId: string
  ): ComponentSnapshot<TPayload> | undefined {
    const componentNode = this.graph.getNode<ComponentData<TPayload>>(componentId);
    if (!componentNode || componentNode.data.kind !== "component") {
      return undefined;
    }

    return {
      componentId,
      entityId,
      componentType: componentNode.data.componentType,
      payload: componentNode.data.payload
    };
  }

  private assertEntityExists(entityId: string): GraphNode<EntityData> {
    const entity = this.graph.getNode<EntityData>(entityId);
    if (!entity || !entity.labels.includes(ENTITY_LABEL)) {
      throw new Error(`Entity ${entityId} not found.`);
    }

    return entity;
  }

  private getSnapshotStore(): GraphSnapshotStore {
    const candidate = this.graph as Partial<GraphSnapshotStore>;
    if (typeof candidate.exportSnapshot !== "function" || typeof candidate.importSnapshot !== "function") {
      throw new Error("World graph storage does not support snapshots.");
    }

    return candidate as GraphSnapshotStore;
  }
}
