/**
 * Module overview: packages/fps-engine/src/index.ts implements graphe source behavior for this module.
 */
import type { GraphEdge, GraphStorage } from "@graphe/core";
import type { Engine, EngineSystem, World } from "@graphe/runtime";

export const FPS_COMPONENTS = {
  character: "fps_character",
  transform: "fps_transform",
  velocity: "fps_velocity",
  input: "fps_input",
  weapon: "fps_weapon",
  health: "fps_health",
  spawn: "fps_spawn",
  team: "fps_team",
  mapNode: "fps_map_node"
} as const;

export type FpsComponentName = (typeof FPS_COMPONENTS)[keyof typeof FPS_COMPONENTS];

export interface FpsTransform extends Record<string, unknown> {
  x: number;
  y: number;
  z: number;
  yawDegrees: number;
  pitchDegrees: number;
}

export interface FpsVelocity extends Record<string, unknown> {
  x: number;
  y: number;
  z: number;
}

export interface FpsCharacter extends Record<string, unknown> {
  walkSpeed: number;
  sprintSpeed: number;
  jumpSpeed: number;
  gravity: number;
  grounded: boolean;
}

export interface FpsHealth extends Record<string, unknown> {
  current: number;
  max: number;
  alive: boolean;
  deathFrame?: number;
}

export interface FpsWeapon extends Record<string, unknown> {
  weaponId: string;
  damage: number;
  rangeMeters: number;
  fireIntervalMs: number;
  spreadDegrees: number;
  lastShotAtMs: number;
  shotsFired: number;
}

export interface FpsSpawnPoint extends Record<string, unknown> {
  x: number;
  y: number;
  z: number;
  yawDegrees: number;
  pitchDegrees: number;
}

export interface FpsTeam extends Record<string, unknown> {
  teamId: string;
}

export interface FpsInputCommand extends Record<string, unknown> {
  moveForward: number;
  moveRight: number;
  lookYawDelta: number;
  lookPitchDelta: number;
  sprint: boolean;
  jump: boolean;
  fire: boolean;
}

export interface FpsPlayerDefinition {
  id?: string;
  name: string;
  teamId?: string;
  spawn: FpsSpawnPoint;
  health?: number;
  walkSpeed?: number;
  sprintSpeed?: number;
  jumpSpeed?: number;
  gravity?: number;
  weapon?: {
    weaponId?: string;
    damage?: number;
    rangeMeters?: number;
    fireIntervalMs?: number;
    spreadDegrees?: number;
  };
}

export interface FpsMapNode extends Record<string, unknown> {
  nodeId: string;
  title: string;
  tags: string[];
}

export interface FpsMapLink extends Record<string, unknown> {
  kind: "line_of_sight" | "cover_route" | "spawn_route";
  cost: number;
}

export interface FpsCombatEvent {
  type: "shot-fired" | "hit" | "elimination";
  frameIndex: number;
  shooterEntityId: string;
  targetEntityId?: string;
  weaponId: string;
  damage?: number;
}

export interface FpsCombatSummary {
  shots: number;
  hits: number;
  eliminations: number;
}

/**
 * Functionality: Executes the function `createIdleInput` for this module.
 * Parameters: none.
 * Output: FpsInputCommand.
 */
export function createIdleInput(): FpsInputCommand {
  return {
    moveForward: 0,
    moveRight: 0,
    lookYawDelta: 0,
    lookPitchDelta: 0,
    sprint: false,
    jump: false,
    fire: false
  };
}

/**
 * Functionality: Executes the function `clamp` for this module.
 * Parameters:
 * - value (number): value to clamp.
 * - min (number): lower bound.
 * - max (number): upper bound.
 * Output: number.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Functionality: Executes the function `degreesToRadians` for this module.
 * Parameters:
 * - degrees (number): degree value to convert.
 * Output: number.
 */
function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Functionality: Executes the function `normalize2d` for this module.
 * Parameters:
 * - x (number): x component.
 * - z (number): z component.
 * Output: { x: number; z: number }.
 */
function normalize2d(x: number, z: number): { x: number; z: number } {
  const length = Math.hypot(x, z);
  if (length <= 1e-6) {
    return { x: 0, z: 0 };
  }

  return {
    x: x / length,
    z: z / length
  };
}

export class FpsEventLog {
  private readonly events: FpsCombatEvent[] = [];

  /**
   * Functionality: Executes the method `push` for this module.
   * Parameters:
   * - event (FpsCombatEvent): combat event entry.
   * Output: no value (void).
   */
  push(event: FpsCombatEvent): void {
    this.events.push({ ...event });
  }

  /**
   * Functionality: Executes the method `list` for this module.
   * Parameters:
   * - maxCount (number): optional trailing event count.
   * Output: FpsCombatEvent[].
   */
  list(maxCount?: number): FpsCombatEvent[] {
    if (maxCount === undefined || maxCount >= this.events.length) {
      return this.events.map((event) => ({ ...event }));
    }

    return this.events.slice(this.events.length - maxCount).map((event) => ({ ...event }));
  }

  /**
   * Functionality: Executes the method `summarize` for this module.
   * Parameters: none.
   * Output: FpsCombatSummary.
   */
  summarize(): FpsCombatSummary {
    return {
      shots: this.events.filter((event) => event.type === "shot-fired").length,
      hits: this.events.filter((event) => event.type === "hit").length,
      eliminations: this.events.filter((event) => event.type === "elimination").length
    };
  }

  /**
   * Functionality: Executes the method `clear` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
  clear(): void {
    this.events.length = 0;
  }
}

/**
 * Functionality: Executes the function `createFpsPlayer` for this module.
 * Parameters:
 * - world (World): world receiving FPS player entity and components.
 * - definition (FpsPlayerDefinition): player definition payload.
 * Output: string.
 */
export function createFpsPlayer(world: World, definition: FpsPlayerDefinition): string {
  const entityId = world.createEntity({
    kind: "fps_player",
    name: definition.name,
    externalId: definition.id ?? definition.name
  });

  // The world API expects entity first; explicit calls keep component storage readable for tooling.
  world.addComponent<FpsCharacter>(entityId, FPS_COMPONENTS.character, {
    walkSpeed: definition.walkSpeed ?? 5,
    sprintSpeed: definition.sprintSpeed ?? 8,
    jumpSpeed: definition.jumpSpeed ?? 5,
    gravity: definition.gravity ?? 18,
    grounded: true
  });

  world.addComponent<FpsTransform>(entityId, FPS_COMPONENTS.transform, {
    x: definition.spawn.x,
    y: definition.spawn.y,
    z: definition.spawn.z,
    yawDegrees: definition.spawn.yawDegrees,
    pitchDegrees: definition.spawn.pitchDegrees
  });

  world.addComponent<FpsVelocity>(entityId, FPS_COMPONENTS.velocity, {
    x: 0,
    y: 0,
    z: 0
  });

  world.addComponent<FpsInputCommand>(entityId, FPS_COMPONENTS.input, createIdleInput());

  const maxHealth = definition.health ?? 100;
  world.addComponent<FpsHealth>(entityId, FPS_COMPONENTS.health, {
    current: maxHealth,
    max: maxHealth,
    alive: true
  });

  world.addComponent<FpsWeapon>(entityId, FPS_COMPONENTS.weapon, {
    weaponId: definition.weapon?.weaponId ?? "rifle",
    damage: definition.weapon?.damage ?? 25,
    rangeMeters: definition.weapon?.rangeMeters ?? 80,
    fireIntervalMs: definition.weapon?.fireIntervalMs ?? 100,
    spreadDegrees: definition.weapon?.spreadDegrees ?? 2,
    lastShotAtMs: -1e9,
    shotsFired: 0
  });

  world.addComponent<FpsSpawnPoint>(entityId, FPS_COMPONENTS.spawn, {
    x: definition.spawn.x,
    y: definition.spawn.y,
    z: definition.spawn.z,
    yawDegrees: definition.spawn.yawDegrees,
    pitchDegrees: definition.spawn.pitchDegrees
  });

  if (definition.teamId) {
    world.addComponent<FpsTeam>(entityId, FPS_COMPONENTS.team, {
      teamId: definition.teamId
    });
  }

  return entityId;
}

/**
 * Functionality: Executes the function `createFpsLookSystem` for this module.
 * Parameters:
 * - options ({ pitchMin?: number; pitchMax?: number; sensitivity?: number; }): look system options.
 * Output: EngineSystem.
 */
export function createFpsLookSystem(options: { pitchMin?: number; pitchMax?: number; sensitivity?: number } = {}): EngineSystem {
  const pitchMin = options.pitchMin ?? -89;
  const pitchMax = options.pitchMax ?? 89;
  const sensitivity = options.sensitivity ?? 1;

  return {
    name: "fps_look",
    phase: "input",
    run(world) {
      const entities = world.queryEntities([FPS_COMPONENTS.transform, FPS_COMPONENTS.input]);
      for (const entity of entities) {
        const transform = entity.components[FPS_COMPONENTS.transform];
        const input = entity.components[FPS_COMPONENTS.input];

        if (!transform || !input) {
          continue;
        }

        const payload = transform.payload as unknown as FpsTransform;
        const command = input.payload as unknown as FpsInputCommand;

        world.updateComponent<FpsTransform>(transform.componentId, (current) => ({
          ...current,
          yawDegrees: (Number(payload.yawDegrees) + Number(command.lookYawDelta) * sensitivity + 360) % 360,
          pitchDegrees: clamp(Number(payload.pitchDegrees) + Number(command.lookPitchDelta) * sensitivity, pitchMin, pitchMax)
        }));
      }
    }
  };
}

/**
 * Functionality: Executes the function `createFpsMovementSystem` for this module.
 * Parameters: none.
 * Output: EngineSystem.
 */
export function createFpsMovementSystem(): EngineSystem {
  return {
    name: "fps_movement",
    phase: "simulation",
    after: ["fps_look"],
    run(world, dt) {
      const entities = world.queryEntities([
        FPS_COMPONENTS.character,
        FPS_COMPONENTS.transform,
        FPS_COMPONENTS.velocity,
        FPS_COMPONENTS.input,
        FPS_COMPONENTS.health
      ]);

      for (const entity of entities) {
        const characterComponent = entity.components[FPS_COMPONENTS.character];
        const transformComponent = entity.components[FPS_COMPONENTS.transform];
        const velocityComponent = entity.components[FPS_COMPONENTS.velocity];
        const inputComponent = entity.components[FPS_COMPONENTS.input];
        const healthComponent = entity.components[FPS_COMPONENTS.health];

        if (!characterComponent || !transformComponent || !velocityComponent || !inputComponent || !healthComponent) {
          continue;
        }

        const health = healthComponent.payload as unknown as FpsHealth;
        if (!health.alive) {
          world.updateComponent<FpsVelocity>(velocityComponent.componentId, (current) => ({ ...current, x: 0, z: 0 }));
          continue;
        }

        const character = characterComponent.payload as unknown as FpsCharacter;
        const transform = transformComponent.payload as unknown as FpsTransform;
        const velocity = velocityComponent.payload as unknown as FpsVelocity;
        const input = inputComponent.payload as unknown as FpsInputCommand;

        const yawRad = degreesToRadians(transform.yawDegrees);
        const forward = { x: Math.cos(yawRad), z: Math.sin(yawRad) };
        const right = { x: -Math.sin(yawRad), z: Math.cos(yawRad) };

        const desired = normalize2d(
          forward.x * input.moveForward + right.x * input.moveRight,
          forward.z * input.moveForward + right.z * input.moveRight
        );

        const speed = input.sprint ? character.sprintSpeed : character.walkSpeed;
        let nextVelocityY = velocity.y;
        let grounded = character.grounded;

        if (input.jump && character.grounded) {
          nextVelocityY = character.jumpSpeed;
          grounded = false;
        } else if (!character.grounded) {
          nextVelocityY = velocity.y - character.gravity * dt;
        }

        let nextX = transform.x + desired.x * speed * dt;
        let nextZ = transform.z + desired.z * speed * dt;
        let nextY = transform.y + nextVelocityY * dt;

        if (nextY <= 0) {
          nextY = 0;
          nextVelocityY = 0;
          grounded = true;
        }

        world.updateComponent<FpsVelocity>(velocityComponent.componentId, (current) => ({
          ...current,
          x: desired.x * speed,
          y: nextVelocityY,
          z: desired.z * speed
        }));

        world.updateComponent<FpsTransform>(transformComponent.componentId, (current) => ({
          ...current,
          x: nextX,
          y: nextY,
          z: nextZ
        }));

        if (grounded !== character.grounded) {
          world.updateComponent<FpsCharacter>(characterComponent.componentId, (current) => ({
            ...current,
            grounded
          }));
        }
      }
    }
  };
}

/**
 * Functionality: Executes the function `createHitscanCombatSystem` for this module.
 * Parameters:
 * - options ({ events?: FpsEventLog; minimumAimDot?: number; }): combat system options.
 * Output: EngineSystem.
 */
export function createHitscanCombatSystem(options: { events?: FpsEventLog; minimumAimDot?: number } = {}): EngineSystem {
  const minimumAimDot = options.minimumAimDot ?? 0.97;

  return {
    name: "fps_hitscan",
    phase: "simulation",
    after: ["fps_movement"],
    run(world, _dt, context) {
      const shooters = world.queryEntities([
        FPS_COMPONENTS.transform,
        FPS_COMPONENTS.input,
        FPS_COMPONENTS.weapon,
        FPS_COMPONENTS.health
      ]);

      const targets = world.queryEntities([FPS_COMPONENTS.transform, FPS_COMPONENTS.health]);

      for (const shooter of shooters) {
        const transformComponent = shooter.components[FPS_COMPONENTS.transform];
        const inputComponent = shooter.components[FPS_COMPONENTS.input];
        const weaponComponent = shooter.components[FPS_COMPONENTS.weapon];
        const healthComponent = shooter.components[FPS_COMPONENTS.health];

        if (!transformComponent || !inputComponent || !weaponComponent || !healthComponent) {
          continue;
        }

        const shooterHealth = healthComponent.payload as unknown as FpsHealth;
        if (!shooterHealth.alive) {
          continue;
        }

        const input = inputComponent.payload as unknown as FpsInputCommand;
        if (!input.fire) {
          continue;
        }

        const weapon = weaponComponent.payload as unknown as FpsWeapon;
        const nowMs = context.simulatedTimeSeconds * 1000;
        if (nowMs - weapon.lastShotAtMs < weapon.fireIntervalMs) {
          continue;
        }

        const shooterTransform = transformComponent.payload as unknown as FpsTransform;
        const yaw = degreesToRadians(shooterTransform.yawDegrees);
        const pitch = degreesToRadians(shooterTransform.pitchDegrees);
        const forward = {
          x: Math.cos(pitch) * Math.cos(yaw),
          y: Math.sin(pitch),
          z: Math.cos(pitch) * Math.sin(yaw)
        };

        const shooterTeam = world.getComponent<FpsTeam>(shooter.entityId, FPS_COMPONENTS.team)?.payload.teamId;
        let bestTarget: { entityId: string; componentId: string; distance: number; dot: number } | undefined;

        for (const target of targets) {
          if (target.entityId === shooter.entityId) {
            continue;
          }

          const targetTransformComponent = target.components[FPS_COMPONENTS.transform];
          const targetHealthComponent = target.components[FPS_COMPONENTS.health];
          if (!targetTransformComponent || !targetHealthComponent) {
            continue;
          }

          const targetHealth = targetHealthComponent.payload as unknown as FpsHealth;
          if (!targetHealth.alive) {
            continue;
          }

          const targetTeam = world.getComponent<FpsTeam>(target.entityId, FPS_COMPONENTS.team)?.payload.teamId;
          if (shooterTeam && targetTeam && shooterTeam === targetTeam) {
            continue;
          }

          const targetTransform = targetTransformComponent.payload as unknown as FpsTransform;
          const dx = targetTransform.x - shooterTransform.x;
          const dy = targetTransform.y - shooterTransform.y;
          const dz = targetTransform.z - shooterTransform.z;
          const distance = Math.hypot(dx, dy, dz);

          if (distance > weapon.rangeMeters || distance < 1e-6) {
            continue;
          }

          const dot = (dx / distance) * forward.x + (dy / distance) * forward.y + (dz / distance) * forward.z;
          const requiredDot = Math.max(minimumAimDot, Math.cos(degreesToRadians(weapon.spreadDegrees)));
          if (dot < requiredDot) {
            continue;
          }

          if (!bestTarget || dot > bestTarget.dot || (dot === bestTarget.dot && distance < bestTarget.distance)) {
            bestTarget = {
              entityId: target.entityId,
              componentId: targetHealthComponent.componentId,
              distance,
              dot
            };
          }
        }

        world.updateComponent<FpsWeapon>(weaponComponent.componentId, (current) => ({
          ...current,
          lastShotAtMs: nowMs,
          shotsFired: current.shotsFired + 1
        }));

        options.events?.push({
          type: "shot-fired",
          frameIndex: context.frameIndex,
          shooterEntityId: shooter.entityId,
          weaponId: weapon.weaponId
        });

        if (bestTarget) {
          world.updateComponent<FpsHealth>(bestTarget.componentId, (current) => {
            const next = Math.max(0, current.current - weapon.damage);
            const alive = next > 0;
            return {
              ...current,
              current: next,
              alive,
              deathFrame: alive ? current.deathFrame : context.frameIndex
            };
          });

          options.events?.push({
            type: "hit",
            frameIndex: context.frameIndex,
            shooterEntityId: shooter.entityId,
            targetEntityId: bestTarget.entityId,
            weaponId: weapon.weaponId,
            damage: weapon.damage
          });

          const hitHealth = world.getComponent<FpsHealth>(bestTarget.entityId, FPS_COMPONENTS.health)?.payload;
          if (hitHealth && !hitHealth.alive) {
            options.events?.push({
              type: "elimination",
              frameIndex: context.frameIndex,
              shooterEntityId: shooter.entityId,
              targetEntityId: bestTarget.entityId,
              weaponId: weapon.weaponId,
              damage: weapon.damage
            });
          }
        }
      }
    }
  };
}

/**
 * Functionality: Executes the function `createRespawnSystem` for this module.
 * Parameters:
 * - options ({ respawnFrames?: number; }): respawn timing options.
 * Output: EngineSystem.
 */
export function createRespawnSystem(options: { respawnFrames?: number } = {}): EngineSystem {
  const respawnFrames = options.respawnFrames ?? 120;

  return {
    name: "fps_respawn",
    phase: "simulation",
    after: ["fps_hitscan"],
    run(world, _dt, context) {
      const entities = world.queryEntities([FPS_COMPONENTS.health, FPS_COMPONENTS.transform, FPS_COMPONENTS.spawn]);

      for (const entity of entities) {
        const healthComponent = entity.components[FPS_COMPONENTS.health];
        const transformComponent = entity.components[FPS_COMPONENTS.transform];
        const spawnComponent = entity.components[FPS_COMPONENTS.spawn];

        if (!healthComponent || !transformComponent || !spawnComponent) {
          continue;
        }

        const health = healthComponent.payload as unknown as FpsHealth;
        if (health.alive) {
          continue;
        }

        const deathFrame = health.deathFrame ?? context.frameIndex;
        if (context.frameIndex - deathFrame < respawnFrames) {
          continue;
        }

        const spawn = spawnComponent.payload as unknown as FpsSpawnPoint;

        world.updateComponent<FpsHealth>(healthComponent.componentId, (current) => ({
          ...current,
          current: current.max,
          alive: true,
          deathFrame: undefined
        }));

        world.updateComponent<FpsTransform>(transformComponent.componentId, (current) => ({
          ...current,
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          yawDegrees: spawn.yawDegrees,
          pitchDegrees: spawn.pitchDegrees
        }));

        const velocity = world.getComponent<FpsVelocity>(entity.entityId, FPS_COMPONENTS.velocity);
        if (velocity) {
          world.updateComponent<FpsVelocity>(velocity.componentId, () => ({
            x: 0,
            y: 0,
            z: 0
          }));
        }
      }
    }
  };
}

/**
 * Functionality: Executes the function `createMapNode` for this module.
 * Parameters:
 * - world (World): world receiving map node entity.
 * - node (FpsMapNode): map node payload.
 * Output: string.
 */
export function createMapNode(world: World, node: FpsMapNode): string {
  const entityId = world.createEntity({ kind: "fps_map_node", nodeId: node.nodeId, title: node.title });
  world.addComponent<FpsMapNode>(entityId, FPS_COMPONENTS.mapNode, {
    nodeId: node.nodeId,
    title: node.title,
    tags: [...node.tags]
  });

  return entityId;
}

/**
 * Functionality: Executes the function `connectMapNodes` for this module.
 * Parameters:
 * - world (World): world graph receiving map link edge.
 * - sourceEntityId (string): source map node entity id.
 * - targetEntityId (string): target map node entity id.
 * - link (FpsMapLink): edge metadata payload.
 * Output: string.
 */
export function connectMapNodes(world: World, sourceEntityId: string, targetEntityId: string, link: FpsMapLink): string {
  const graph = world.getGraphStorage();
  const edgeId = graph.generateId("fps_edge");

  graph.putEdge<FpsMapLink>({
    id: edgeId,
    from: sourceEntityId,
    to: targetEntityId,
    type: "fps_map_link",
    data: {
      kind: link.kind,
      cost: link.cost
    }
  });

  return edgeId;
}

/**
 * Functionality: Executes the function `listMapConnections` for this module.
 * Parameters:
 * - graph (GraphStorage): graph storage used to query outgoing map edges.
 * - sourceEntityId (string): source map entity id.
 * Output: GraphEdge<FpsMapLink>[].
 */
export function listMapConnections(graph: GraphStorage, sourceEntityId: string): GraphEdge<FpsMapLink>[] {
  return graph.findOutgoing<FpsMapLink>(sourceEntityId, "fps_map_link");
}

/**
 * Functionality: Executes the function `installFpsSystems` for this module.
 * Parameters:
 * - engine (Engine): engine receiving FPS system registration.
 * - options ({ events?: FpsEventLog; respawnFrames?: number; lookSensitivity?: number; }): FPS system options.
 * Output: no value (void).
 */
export function installFpsSystems(
  engine: Engine,
  options: { events?: FpsEventLog; respawnFrames?: number; lookSensitivity?: number } = {}
): void {
  engine.registerSystem(createFpsLookSystem({ sensitivity: options.lookSensitivity ?? 1 }));
  engine.registerSystem(createFpsMovementSystem());
  engine.registerSystem(createHitscanCombatSystem({ events: options.events }));
  engine.registerSystem(createRespawnSystem({ respawnFrames: options.respawnFrames ?? 120 }));
}
