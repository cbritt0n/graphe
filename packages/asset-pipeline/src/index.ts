import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { GraphSnapshot } from "@graphe/core";

export type AssetKind = "texture" | "mesh" | "material" | "audio" | "script" | "shader" | "other";

export interface AssetRecord {
  id: string;
  kind: AssetKind;
  sourcePath: string;
  contentHash: string;
  sizeBytes: number;
  tags: string[];
  metadata: Record<string, unknown>;
}

export interface AssetDependency {
  fromAssetId: string;
  toAssetId: string;
  reason: string;
}

export interface AssetManifest {
  version: 1;
  generatedAt: string;
  assets: AssetRecord[];
  dependencies: AssetDependency[];
}

function inferAssetKind(filePath: string): AssetKind {
  const ext = path.extname(filePath).toLowerCase();

  if ([".png", ".jpg", ".jpeg", ".webp", ".tga", ".dds"].includes(ext)) {
    return "texture";
  }

  if ([".fbx", ".gltf", ".glb", ".obj"].includes(ext)) {
    return "mesh";
  }

  if ([".mat", ".material", ".mtl"].includes(ext)) {
    return "material";
  }

  if ([".wav", ".ogg", ".mp3", ".flac"].includes(ext)) {
    return "audio";
  }

  if ([".ts", ".js", ".lua"].includes(ext)) {
    return "script";
  }

  if ([".vert", ".frag", ".wgsl", ".hlsl", ".glsl"].includes(ext)) {
    return "shader";
  }

  return "other";
}

function computeHash(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_.-]/g, "_");
}

export class AssetCatalog {
  private readonly assets = new Map<string, AssetRecord>();
  private readonly dependencies: AssetDependency[] = [];

  addAsset(record: AssetRecord): void {
    this.assets.set(record.id, record);
  }

  addDependency(fromAssetId: string, toAssetId: string, reason: string): void {
    this.dependencies.push({
      fromAssetId,
      toAssetId,
      reason
    });
  }

  getManifest(): AssetManifest {
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      assets: Array.from(this.assets.values()).sort((left, right) => left.id.localeCompare(right.id)),
      dependencies: [...this.dependencies].sort((left, right) => {
        const fromCompare = left.fromAssetId.localeCompare(right.fromAssetId);
        if (fromCompare !== 0) {
          return fromCompare;
        }

        return left.toAssetId.localeCompare(right.toAssetId);
      })
    };
  }

  toGraphSnapshot(sequence = 1): GraphSnapshot {
    const manifest = this.getManifest();

    const nodes = manifest.assets.map((asset) => ({
      id: asset.id,
      labels: ["asset", asset.kind],
      data: {
        kind: "asset",
        assetKind: asset.kind,
        sourcePath: asset.sourcePath,
        contentHash: asset.contentHash,
        sizeBytes: asset.sizeBytes,
        tags: asset.tags,
        metadata: asset.metadata
      }
    }));

    const edges = manifest.dependencies.map((dependency, index) => ({
      id: `edge_asset_dep_${index + 1}`,
      from: dependency.fromAssetId,
      to: dependency.toAssetId,
      type: "asset_dependency",
      data: {
        reason: dependency.reason
      }
    }));

    return {
      sequence,
      nodes,
      edges
    };
  }
}

export interface ImportDirectoryOptions {
  rootDir: string;
  includeExtensions?: string[];
  ignoreDotFiles?: boolean;
  idPrefix?: string;
}

function shouldInclude(filePath: string, options: ImportDirectoryOptions): boolean {
  if (options.ignoreDotFiles !== false && path.basename(filePath).startsWith(".")) {
    return false;
  }

  if (!options.includeExtensions || options.includeExtensions.length === 0) {
    return true;
  }

  const ext = path.extname(filePath).toLowerCase();
  return options.includeExtensions.map((entry) => entry.toLowerCase()).includes(ext);
}

function walkFiles(rootDir: string): string[] {
  const files: string[] = [];

  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      continue;
    }

    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

export function importAssetsFromDirectory(options: ImportDirectoryOptions): AssetCatalog {
  const catalog = new AssetCatalog();
  const root = path.resolve(options.rootDir);
  const idPrefix = options.idPrefix ?? "asset";

  for (const fullPath of walkFiles(root)) {
    if (!shouldInclude(fullPath, options)) {
      continue;
    }

    const relative = path.relative(root, fullPath).replace(/\\/g, "/");
    const buffer = fs.readFileSync(fullPath);
    const stat = fs.statSync(fullPath);
    const kind = inferAssetKind(fullPath);

    catalog.addAsset({
      id: `${idPrefix}_${sanitizeId(relative)}`,
      kind,
      sourcePath: fullPath,
      contentHash: computeHash(buffer),
      sizeBytes: stat.size,
      tags: [kind],
      metadata: {
        relativePath: relative,
        extension: path.extname(fullPath).toLowerCase(),
        importedAt: new Date(stat.mtimeMs).toISOString()
      }
    });
  }

  return catalog;
}

export function writeManifest(filePath: string, manifest: AssetManifest): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2), "utf8");
}
