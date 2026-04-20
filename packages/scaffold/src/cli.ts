/**
 * Module overview: packages\scaffold\src\cli.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";

type ScaffoldKind = "game" | "plugin" | "content-pack";

/**
 * Functionality: Executes the function `readFlag` for this module.
 * Parameters:
 * - flag (string): input used by this function.
 * Output: string | undefined.
 */
function readFlag(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }

  return process.argv[index + 1];
}

/**
 * Functionality: Executes the function `requireFlag` for this module.
 * Parameters:
 * - flag (string): input used by this function.
 * Output: string.
 */
function requireFlag(flag: string): string {
  const value = readFlag(flag);
  if (!value) {
    throw new Error(`Missing required flag ${flag}`);
  }

  return value;
}

/**
 * Functionality: Executes the function `writeFile` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * - content (string): input used by this function.
 * Output: no value (void).
 */
function writeFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

/**
 * Functionality: Executes the function `sanitizeName` for this module.
 * Parameters:
 * - input (string): input used by this function.
 * Output: string.
 */
function sanitizeName(input: string): string {
  return input.trim().replace(/[^a-zA-Z0-9_-]/g, "-").toLowerCase();
}

/**
 * Functionality: Executes the function `renderGamePackageJson` for this module.
 * Parameters:
 * - name (string): input used by this function.
 * Output: string.
 */
function renderGamePackageJson(name: string): string {
  return JSON.stringify(
    {
      name: `@game/${name}`,
      version: "0.1.0",
      private: true,
      scripts: {
        build: "tsc -b tsconfig.json",
        dev: "tsx src/main.ts"
      },
      dependencies: {
        "@graphe/adapter-memory-graph": "0.1.0",
        "@graphe/runtime": "0.1.0"
      }
    },
    null,
    2
  );
}

/**
 * Functionality: Executes the function `renderGameMain` for this module.
 * Parameters:
 * - name (string): input used by this function.
 * Output: string.
 */
function renderGameMain(name: string): string {
  return `import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { Engine, World } from "@graphe/runtime";

async function main(): Promise<void> {
  const world = new World(new InMemoryGraphStorage());
  const engine = new Engine(world, { fixedDeltaTime: 1 / 60, seed: 5 });

  console.log("${name} game scaffold ready");
  await engine.advance(1 / 60);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
`;
}

/**
 * Functionality: Executes the function `renderPluginPackageJson` for this module.
 * Parameters:
 * - name (string): input used by this function.
 * Output: string.
 */
function renderPluginPackageJson(name: string): string {
  return JSON.stringify(
    {
      name: `@game/plugin-${name}`,
      version: "0.1.0",
      scripts: {
        build: "tsc -b tsconfig.json"
      },
      dependencies: {
        "@graphe/plugin-sdk": "0.1.0",
        "@graphe/runtime": "0.1.0"
      }
    },
    null,
    2
  );
}

/**
 * Functionality: Executes the function `renderPluginMain` for this module.
 * Parameters:
 * - name (string): input used by this function.
 * Output: string.
 */
function renderPluginMain(name: string): string {
  return `import { definePlugin } from "@graphe/plugin-sdk";

export const plugin = definePlugin({
  manifest: {
    id: "game.plugin.${name}",
    name: "${name}",
    version: "0.1.0"
  },
  systems: [
    {
      name: "${name}_system",
      phase: "simulation",
      run() {
        // add system logic
      }
    }
  ]
});
`;
}

/**
 * Functionality: Executes the function `renderContentPackPackageJson` for this module.
 * Parameters:
 * - name (string): input used by this function.
 * Output: string.
 */
function renderContentPackPackageJson(name: string): string {
  return JSON.stringify(
    {
      name: `@game/content-${name}`,
      version: "0.1.0",
      private: true,
      scripts: {
        build: "echo content-pack"
      }
    },
    null,
    2
  );
}

/**
 * Functionality: Executes the function `scaffoldGame` for this module.
 * Parameters:
 * - targetRoot (string): input used by this function.
 * - name (string): input used by this function.
 * Output: no value (void).
 */
function scaffoldGame(targetRoot: string, name: string): void {
  writeFile(path.join(targetRoot, "package.json"), `${renderGamePackageJson(name)}\n`);
  writeFile(
    path.join(targetRoot, "tsconfig.json"),
    JSON.stringify(
      {
        extends: "../../tsconfig.base.json",
        compilerOptions: {
          rootDir: "src",
          outDir: "dist"
        },
        include: ["src/**/*"]
      },
      null,
      2
    ) + "\n"
  );
  writeFile(path.join(targetRoot, "src", "main.ts"), renderGameMain(name));
}

/**
 * Functionality: Executes the function `scaffoldPlugin` for this module.
 * Parameters:
 * - targetRoot (string): input used by this function.
 * - name (string): input used by this function.
 * Output: no value (void).
 */
function scaffoldPlugin(targetRoot: string, name: string): void {
  writeFile(path.join(targetRoot, "package.json"), `${renderPluginPackageJson(name)}\n`);
  writeFile(
    path.join(targetRoot, "tsconfig.json"),
    JSON.stringify(
      {
        extends: "../../tsconfig.base.json",
        compilerOptions: {
          rootDir: "src",
          outDir: "dist"
        },
        include: ["src/**/*"]
      },
      null,
      2
    ) + "\n"
  );
  writeFile(path.join(targetRoot, "src", "index.ts"), renderPluginMain(name));
}

/**
 * Functionality: Executes the function `scaffoldContentPack` for this module.
 * Parameters:
 * - targetRoot (string): input used by this function.
 * - name (string): input used by this function.
 * Output: no value (void).
 */
function scaffoldContentPack(targetRoot: string, name: string): void {
  writeFile(path.join(targetRoot, "package.json"), `${renderContentPackPackageJson(name)}\n`);
  writeFile(
    path.join(targetRoot, "manifest.json"),
    JSON.stringify(
      {
        name,
        version: "0.1.0",
        assets: []
      },
      null,
      2
    ) + "\n"
  );
}

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: no value (void).
 */
function main(): void {
  const kind = (readFlag("--kind") ?? "game") as ScaffoldKind;
  const rawName = requireFlag("--name");
  const outputRoot = path.resolve(readFlag("--out") ?? ".");
  const name = sanitizeName(rawName);

  let targetRoot: string;
  if (kind === "game") {
    targetRoot = path.join(outputRoot, "examples", name);
    scaffoldGame(targetRoot, name);
  } else if (kind === "plugin") {
    targetRoot = path.join(outputRoot, "packages", `plugin-${name}`);
    scaffoldPlugin(targetRoot, name);
  } else if (kind === "content-pack") {
    targetRoot = path.join(outputRoot, "content", name);
    scaffoldContentPack(targetRoot, name);
  } else {
    throw new Error(`Unsupported kind: ${kind}`);
  }

  console.log(`scaffold created: ${targetRoot}`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

