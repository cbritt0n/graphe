import * as fs from "node:fs";
import * as path from "node:path";

type ScaffoldKind = "game" | "plugin" | "content-pack";

function readFlag(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) {
    return undefined;
  }

  return process.argv[index + 1];
}

function requireFlag(flag: string): string {
  const value = readFlag(flag);
  if (!value) {
    throw new Error(`Missing required flag ${flag}`);
  }

  return value;
}

function writeFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function sanitizeName(input: string): string {
  return input.trim().replace(/[^a-zA-Z0-9_-]/g, "-").toLowerCase();
}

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
