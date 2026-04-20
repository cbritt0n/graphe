/**
 * Module overview: packages\plugin-sdk\src\index.ts implements graphe source behavior for this module.
 */
import type { Engine, EnginePlugin, EngineSystem } from "@graphe/runtime";

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  dependencies?: string[];
}

export interface PluginSetupContext {
  engine: Engine;
  registerSystem(system: EngineSystem): void;
  registerPlugin(plugin: GraphePlugin): void;
}

export interface PluginDefinition {
  manifest: PluginManifest;
  systems?: EngineSystem[];
  setup?(context: PluginSetupContext): void;
}

export interface GraphePlugin extends EnginePlugin {
  manifest: PluginManifest;
}

/**
 * Functionality: Executes the function `definePlugin` for this module.
 * Parameters:
 * - definition (PluginDefinition): input used by this function.
 * Output: GraphePlugin.
 */
export function definePlugin(definition: PluginDefinition): GraphePlugin {
  return {
    name: definition.manifest.id,
    manifest: definition.manifest,
        /**
     * Functionality: Executes the method `register` for this module.
     * Parameters:
     * - engine (Engine): input used by this method.
     * Output: no value (void).
     */
register(engine: Engine): void {
      for (const system of definition.systems ?? []) {
        engine.registerSystem(system);
      }

      if (definition.setup) {
        definition.setup({
          engine,
          registerSystem: (system) => engine.registerSystem(system),
          registerPlugin: (plugin) => engine.registerPlugin(plugin)
        });
      }
    }
  };
}

export class PluginRegistry {
  private readonly plugins = new Map<string, GraphePlugin>();

    /**
   * Functionality: Executes the method `register` for this module.
   * Parameters:
   * - plugin (GraphePlugin): input used by this method.
   * Output: no value (void).
   */
register(plugin: GraphePlugin): void {
    const id = plugin.manifest.id;
    if (this.plugins.has(id)) {
      throw new Error(`Plugin ${id} is already registered.`);
    }

    this.plugins.set(id, plugin);
  }

    /**
   * Functionality: Executes the method `list` for this module.
   * Parameters: none.
   * Output: GraphePlugin[].
   */
list(): GraphePlugin[] {
    return Array.from(this.plugins.values()).sort((left, right) =>
      left.manifest.id.localeCompare(right.manifest.id)
    );
  }

    /**
   * Functionality: Executes the method `installAll` for this module.
   * Parameters:
   * - engine (Engine): input used by this method.
   * Output: no value (void).
   */
installAll(engine: Engine): void {
    const ordered = this.resolveDependencyOrder();
    for (const plugin of ordered) {
      engine.registerPlugin(plugin);
    }
  }

    /**
   * Functionality: Executes the method `resolveDependencyOrder` for this module.
   * Parameters: none.
   * Output: GraphePlugin[].
   */
private resolveDependencyOrder(): GraphePlugin[] {
    const incoming = new Map<string, number>();
    const adjacency = new Map<string, string[]>();

    for (const plugin of this.plugins.values()) {
      incoming.set(plugin.manifest.id, 0);
      adjacency.set(plugin.manifest.id, []);
    }

    for (const plugin of this.plugins.values()) {
      for (const dependencyId of plugin.manifest.dependencies ?? []) {
        if (!this.plugins.has(dependencyId)) {
          throw new Error(`Plugin ${plugin.manifest.id} depends on missing plugin ${dependencyId}.`);
        }

        incoming.set(plugin.manifest.id, (incoming.get(plugin.manifest.id) ?? 0) + 1);
        const dependents = adjacency.get(dependencyId);
        if (dependents) {
          dependents.push(plugin.manifest.id);
        }
      }
    }

    const queue = Array.from(incoming.entries())
      .filter(([, count]) => count === 0)
      .map(([id]) => id)
      .sort((left, right) => left.localeCompare(right));

    const ordered: GraphePlugin[] = [];
    while (queue.length > 0) {
      const currentId = queue.shift();
      if (!currentId) {
        break;
      }

      const current = this.plugins.get(currentId);
      if (current) {
        ordered.push(current);
      }

      for (const dependentId of adjacency.get(currentId) ?? []) {
        const nextCount = (incoming.get(dependentId) ?? 0) - 1;
        incoming.set(dependentId, nextCount);
        if (nextCount === 0) {
          queue.push(dependentId);
          queue.sort((left, right) => left.localeCompare(right));
        }
      }
    }

    if (ordered.length !== this.plugins.size) {
      throw new Error("Plugin dependency cycle detected.");
    }

    return ordered;
  }
}

