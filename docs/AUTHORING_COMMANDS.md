# Authoring Commands

Package: `@graphe/authoring-commands`

## Goal

Provide a VS Code/task-friendly command surface for scene authoring workflows on top of `@graphe/editor-bridge` and `@graphe/inspector`.

## Commands

- `scene:new --out <scene.json> [--name <scene_name>]`
- `scene:patch --scene <scene.json> --patch <patch.json> [--out <scene.json>]`
- `scene:inspect --scene <scene.json> --out <inspector.html> [--title <title>]`

## Root script wrappers

- `npm run authoring:new`
- `npm run authoring:patch`
- `npm run authoring:inspect`

## VS Code tasks

Task entries are available in `.vscode/tasks.json`:

- `graphe: authoring new scene`
- `graphe: authoring patch scene`
- `graphe: authoring inspect scene`

## Artifacts

Default sample artifacts are generated in `artifacts/`.
