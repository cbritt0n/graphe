import type { EngineSystem, World } from "@graphe/runtime";

export interface RenderFrameContext {
  frameIndex: number;
  simulatedTimeSeconds: number;
  dt: number;
}

export interface RenderNode {
  entityId: string;
  transform?: Record<string, unknown>;
  sprite?: Record<string, unknown>;
  mesh?: Record<string, unknown>;
  material?: Record<string, unknown>;
}

export interface RenderBackend {
  name: string;
  initialize?(): void | Promise<void>;
  beginFrame?(context: RenderFrameContext): void | Promise<void>;
  draw(node: RenderNode, context: RenderFrameContext): void | Promise<void>;
  endFrame?(context: RenderFrameContext): void | Promise<void>;
  shutdown?(): void | Promise<void>;
}

export class RenderHookRegistry {
  private readonly backends = new Map<string, RenderBackend>();

  register(backend: RenderBackend): void {
    if (this.backends.has(backend.name)) {
      throw new Error(`Render backend ${backend.name} is already registered.`);
    }

    this.backends.set(backend.name, backend);
  }

  get(name: string): RenderBackend {
    const backend = this.backends.get(name);
    if (!backend) {
      throw new Error(`Render backend ${name} is not registered.`);
    }

    return backend;
  }

  list(): RenderBackend[] {
    return Array.from(this.backends.values()).sort((left, right) => left.name.localeCompare(right.name));
  }
}

export function collectRenderNodes(world: World): RenderNode[] {
  const spriteEntities = world.queryEntities(["transform", "sprite"]);
  const meshEntities = world.queryEntities(["transform", "mesh", "material"]);

  const nodes = new Map<string, RenderNode>();

  for (const entity of spriteEntities) {
    nodes.set(entity.entityId, {
      entityId: entity.entityId,
      transform: entity.components.transform.payload,
      sprite: entity.components.sprite.payload
    });
  }

  for (const entity of meshEntities) {
    const existing = nodes.get(entity.entityId);
    const meshNode: RenderNode = {
      entityId: entity.entityId,
      transform: entity.components.transform.payload,
      mesh: entity.components.mesh.payload,
      material: entity.components.material.payload
    };

    nodes.set(entity.entityId, {
      ...existing,
      ...meshNode
    });
  }

  return Array.from(nodes.values());
}

export function createRenderingSystem(options: {
  backend: RenderBackend;
  name?: string;
}): EngineSystem {
  return {
    name: options.name ?? `render_${options.backend.name}`,
    phase: "presentation",
    async run(world, dt, context) {
      const frameContext: RenderFrameContext = {
        frameIndex: context.frameIndex,
        simulatedTimeSeconds: context.simulatedTimeSeconds,
        dt
      };

      if (options.backend.beginFrame) {
        await options.backend.beginFrame(frameContext);
      }

      const nodes = collectRenderNodes(world);
      for (const node of nodes) {
        await options.backend.draw(node, frameContext);
      }

      if (options.backend.endFrame) {
        await options.backend.endFrame(frameContext);
      }
    }
  };
}

export class ConsoleRenderBackend implements RenderBackend {
  readonly name = "console";

  async draw(node: RenderNode, context: RenderFrameContext): Promise<void> {
    const kind = node.mesh ? "mesh" : node.sprite ? "sprite" : "unknown";
    console.log(`render frame=${context.frameIndex} entity=${node.entityId} kind=${kind}`);
  }
}
