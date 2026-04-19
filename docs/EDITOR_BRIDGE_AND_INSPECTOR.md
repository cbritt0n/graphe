# Editor Bridge and Inspector

## Editor Bridge

Package: `@graphe/editor-bridge`

### What it does

- Exports runtime world snapshots into scene documents.
- Imports scene documents into runtime world state.
- Applies scene patch operations for incremental authoring workflows.
- Integrates with schema migration via `ComponentSchemaRegistry`.

### Key API

- `EditorBridge.exportScene(...)`
- `EditorBridge.importScene(...)`
- `EditorBridge.applyPatch(...)`
- `saveSceneToFile(...)`
- `loadSceneFromFile(...)`

## Inspector

Package: `@graphe/inspector`

### What it does

- Renders graph snapshots as standalone HTML files.
- Provides node and edge overview plus click-to-inspect node payload details.

### Key API

- `renderInspectorHtml(...)`
- `writeInspectorHtmlFile(...)`
- CLI renderer: `npm --workspace @graphe/inspector run render -- --snapshot <path> --out <path>`

## Demo workflow

Run `npm run dev:tooling` to generate:

- a scene artifact JSON
- an inspector HTML artifact

Output files are written to `examples/tooling-demo/artifacts`.
