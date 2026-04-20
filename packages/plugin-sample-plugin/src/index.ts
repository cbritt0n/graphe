/**
 * Module overview: packages\plugin-sample-plugin\src\index.ts implements graphe source behavior for this module.
 */
import { definePlugin } from "@graphe/plugin-sdk";

export const plugin = definePlugin({
  manifest: {
    id: "game.plugin.sample-plugin",
    name: "sample-plugin",
    version: "0.1.0"
  },
  systems: [
    {
      name: "sample-plugin_system",
      phase: "simulation",
            /**
       * Functionality: Executes the method `run` for this module.
       * Parameters: none.
       * Output: the value inferred by implementation.
       */
run() {
        // add system logic
      }
    }
  ]
});

