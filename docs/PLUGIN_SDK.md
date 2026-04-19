# Plugin SDK

Package: `@graphe/plugin-sdk`

## Core concepts

- `definePlugin(...)` creates a plugin with manifest metadata and optional systems.
- `PluginRegistry` stores plugins and installs them in dependency-safe order.
- Plugin manifests include id, version, and dependency metadata.

## Primary API

- `definePlugin(definition)`
- `PluginRegistry.register(plugin)`
- `PluginRegistry.installAll(engine)`

## Template

Starter template files are available at `templates/plugin-basic`.

Use this template to bootstrap new engine features as plugins with a predictable package layout and manifest structure.
