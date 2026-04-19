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
      run() {
        // add system logic
      }
    }
  ]
});
