# Plugin Template

This template bootstraps a basic graphe plugin using `@graphe/plugin-sdk`.

## Placeholders

- `__PLUGIN_ID__`: unique plugin id (example: `graphe.plugin.combat`)
- `__PLUGIN_NAME__`: display name
- `__PLUGIN_VERSION__`: semver string

## Steps

1. Copy this folder to your target package path.
2. Replace placeholders in `package.json` and `src/index.ts`.
3. Add the new package to your workspace references if needed.
4. Register your plugin via `PluginRegistry`.
