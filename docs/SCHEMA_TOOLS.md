# Schema Tools

Package: `@graphe/schema-tools`

## Core concepts

- `ComponentSchemaRegistry` tracks schema versions and migration steps per component type.
- `registerVersion(...)` defines known versions and optional validators.
- `registerMigration(...)` defines version-to-version upgrade functions.
- `migrateSnapshot(...)` applies registered migrations across component nodes in a graph snapshot.

## Typical workflow

1. Register schema versions for a component type.
2. Register sequential migrations between versions.
3. Run `migrateSnapshot(...)` during import, load, or authoring bridge operations.

This supports forward migration of authored content and runtime-compatible data shape upgrades.
