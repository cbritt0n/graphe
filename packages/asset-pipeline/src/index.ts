/**
 * Module overview: packages/asset-pipeline/src/index.ts implements graphe source behavior for this module.
 */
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

export interface ImportDirectoryOptions {
  rootDir: string;
  includeExtensions?: string[];
  ignoreDotFiles?: boolean;
  idPrefix?: string;
}

export interface AssetImportContext {
  asset: AssetRecord;
  sourceBytes: Buffer;
  dependencyHashes: string[];
  targetProfile: string;
}

export interface AssetImportResult {
  outputExtension: string;
  outputBytes: Buffer;
  metadata?: Record<string, unknown>;
}

export interface AssetImporter {
  name: string;
  kind: AssetKind;
  version: string;
  canImport: (asset: AssetRecord) => boolean;
  importAsset: (context: AssetImportContext) => AssetImportResult;
}

export interface BuiltAssetOutput {
  assetId: string;
  kind: AssetKind;
  outputRelativePath: string;
  outputAbsolutePath: string;
  outputHash: string;
  sizeBytes: number;
  reused: boolean;
}

export type AssetBuildReason = "built" | "rebuilt" | "dependency-update" | "reused-from-cache";

export interface AssetHotReloadEvent {
  assetId: string;
  kind: AssetKind;
  outputPath: string;
  reason: AssetBuildReason;
}

export type AssetHotReloadSubscriber = (event: AssetHotReloadEvent) => void;

export interface AssetValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  assetId?: string;
}

export interface AssetValidationReport {
  valid: boolean;
  errors: AssetValidationIssue[];
  warnings: AssetValidationIssue[];
}

export interface AssetValidationRule {
  name: string;
  validate: (context: AssetValidationRuleContext) => AssetValidationIssue[];
}

export interface AssetValidationRuleContext {
  catalog: AssetCatalog;
}

export interface AssetPipelineStateAssetEntry {
  sourceHash: string;
  dependencyHash: string;
  buildKey: string;
  outputHash: string;
  outputRelativePath: string;
  sizeBytes: number;
  lastBuiltAt: string;
}

export interface AssetPipelineState {
  version: 2;
  assets: Record<string, AssetPipelineStateAssetEntry>;
  buildKeyIndex: Record<string, string>;
}

export interface ContentBundleManifestAsset {
  assetId: string;
  kind: AssetKind;
  outputPath: string;
  outputHash: string;
  sizeBytes: number;
}

export interface ContentBundleManifest {
  schemaVersion: 1;
  bundleVersion: string;
  generatedAt: string;
  profile: string;
  sourceManifestHash: string;
  assets: ContentBundleManifestAsset[];
  dependencies: AssetDependency[];
}

export interface CreateContentBundleOptions {
  bundleDir: string;
  bundleVersion: string;
  profile: string;
  catalog: AssetCatalog;
  builtAssets: BuiltAssetOutput[];
}

export interface AssetBuildPipelineOptions {
  rootDir: string;
  outputDir: string;
  cacheDir: string;
  includeExtensions?: string[];
  idPrefix?: string;
  targetProfile?: string;
  stateFilePath?: string;
  dependencyManifestPath?: string;
  importers?: AssetImporter[];
  validationRules?: AssetValidationRule[];
  hotReloadChannel?: AssetHotReloadChannel;
  bundle?: {
    enabled: boolean;
    bundleDir: string;
    bundleVersion: string;
  };
}

export interface AssetBuildPipelineResult {
  manifest: AssetManifest;
  validation: AssetValidationReport;
  builtAssets: BuiltAssetOutput[];
  reusedAssets: BuiltAssetOutput[];
  bundleManifestPath?: string;
}

interface DependencyManifestFile {
  version: 1;
  dependencies: AssetDependency[];
}

const PIPELINE_VERSION = "milestone7-v1";

const EXTENSIONS_BY_KIND: Record<AssetKind, string[]> = {
  texture: [".png", ".jpg", ".jpeg", ".webp", ".tga", ".dds"],
  mesh: [".fbx", ".gltf", ".glb", ".obj"],
  material: [".mat", ".material", ".mtl"],
  audio: [".wav", ".ogg", ".mp3", ".flac"],
  script: [".ts", ".js", ".lua"],
  shader: [".vert", ".frag", ".wgsl", ".hlsl", ".glsl"],
  other: []
};

/**
 * Functionality: Executes the function `stableStringify` for this module.
 * Parameters:
 * - value (unknown): value converted into canonical JSON text.
 * Output: string.
 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  const objectValue = value as Record<string, unknown>;
  const keys = Object.keys(objectValue).sort((left, right) => left.localeCompare(right));
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(objectValue[key])}`).join(",")}}`;
}

/**
 * Functionality: Executes the function `computeHash` for this module.
 * Parameters:
 * - buffer (Buffer): binary payload to hash.
 * Output: string.
 */
function computeHash(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Functionality: Executes the function `computeStringHash` for this module.
 * Parameters:
 * - input (string): text payload to hash.
 * Output: string.
 */
function computeStringHash(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Functionality: Executes the function `deepClone` for this module.
 * Parameters:
 * - value (T): value to clone.
 * Output: T.
 */
function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Functionality: Executes the function `inferAssetKind` for this module.
 * Parameters:
 * - filePath (string): source path inspected for extension mapping.
 * Output: AssetKind.
 */
function inferAssetKind(filePath: string): AssetKind {
  const ext = path.extname(filePath).toLowerCase();

  if (EXTENSIONS_BY_KIND.texture.includes(ext)) {
    return "texture";
  }

  if (EXTENSIONS_BY_KIND.mesh.includes(ext)) {
    return "mesh";
  }

  if (EXTENSIONS_BY_KIND.material.includes(ext)) {
    return "material";
  }

  if (EXTENSIONS_BY_KIND.audio.includes(ext)) {
    return "audio";
  }

  if (EXTENSIONS_BY_KIND.script.includes(ext)) {
    return "script";
  }

  if (EXTENSIONS_BY_KIND.shader.includes(ext)) {
    return "shader";
  }

  return "other";
}

/**
 * Functionality: Executes the function `sanitizeId` for this module.
 * Parameters:
 * - input (string): identifier source text.
 * Output: string.
 */
function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_.-]/g, "_");
}

/**
 * Functionality: Executes the function `walkFiles` for this module.
 * Parameters:
 * - rootDir (string): root path traversed recursively.
 * Output: string[].
 */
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

/**
 * Functionality: Executes the function `shouldInclude` for this module.
 * Parameters:
 * - filePath (string): file path candidate.
 * - options (ImportDirectoryOptions): import filtering options.
 * Output: boolean.
 */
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

/**
 * Functionality: Executes the function `ensureParentDir` for this module.
 * Parameters:
 * - filePath (string): file path whose parent directory should exist.
 * Output: no value (void).
 */
function ensureParentDir(filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

/**
 * Functionality: Executes the function `deterministicTranscodePayload` for this module.
 * Parameters:
 * - descriptor (Record<string, unknown>): deterministic transcode descriptor.
 * - sourceBytes (Buffer): source bytes used in deterministic output composition.
 * Output: Buffer.
 */
function deterministicTranscodePayload(descriptor: Record<string, unknown>, sourceBytes: Buffer): Buffer {
  const digest = computeStringHash(`${stableStringify(descriptor)}:${computeHash(sourceBytes)}`);
  return Buffer.from(`graphe_transcode:${stableStringify(descriptor)}:${digest}\n`, "utf8");
}

export class AssetCatalog {
  private readonly assets = new Map<string, AssetRecord>();
  private readonly dependencies: AssetDependency[] = [];

  /**
   * Functionality: Executes the method `addAsset` for this module.
   * Parameters:
   * - record (AssetRecord): asset metadata inserted into catalog.
   * Output: no value (void).
   */
  addAsset(record: AssetRecord): void {
    this.assets.set(record.id, deepClone(record));
  }

  /**
   * Functionality: Executes the method `addDependency` for this module.
   * Parameters:
   * - fromAssetId (string): dependency source asset id.
   * - toAssetId (string): dependency target asset id.
   * - reason (string): relationship reason text.
   * Output: no value (void).
   */
  addDependency(fromAssetId: string, toAssetId: string, reason: string): void {
    this.dependencies.push({
      fromAssetId,
      toAssetId,
      reason
    });
  }

  /**
   * Functionality: Executes the method `getAsset` for this module.
   * Parameters:
   * - assetId (string): asset id lookup key.
   * Output: AssetRecord | undefined.
   */
  getAsset(assetId: string): AssetRecord | undefined {
    const asset = this.assets.get(assetId);
    return asset ? deepClone(asset) : undefined;
  }

  /**
   * Functionality: Executes the method `listAssets` for this module.
   * Parameters: none.
   * Output: AssetRecord[].
   */
  listAssets(): AssetRecord[] {
    return Array.from(this.assets.values())
      .map((asset) => deepClone(asset))
      .sort((left, right) => left.id.localeCompare(right.id));
  }

  /**
   * Functionality: Executes the method `listDependencies` for this module.
   * Parameters: none.
   * Output: AssetDependency[].
   */
  listDependencies(): AssetDependency[] {
    return this.dependencies
      .map((dependency) => deepClone(dependency))
      .sort((left, right) => {
        const fromCompare = left.fromAssetId.localeCompare(right.fromAssetId);
        if (fromCompare !== 0) {
          return fromCompare;
        }

        return left.toAssetId.localeCompare(right.toAssetId);
      });
  }

  /**
   * Functionality: Executes the method `listDependenciesForAsset` for this module.
   * Parameters:
   * - assetId (string): dependency source asset id.
   * Output: AssetDependency[].
   */
  listDependenciesForAsset(assetId: string): AssetDependency[] {
    return this.listDependencies().filter((dependency) => dependency.fromAssetId === assetId);
  }

  /**
   * Functionality: Executes the method `getManifest` for this module.
   * Parameters: none.
   * Output: AssetManifest.
   */
  getManifest(): AssetManifest {
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      assets: this.listAssets(),
      dependencies: this.listDependencies()
    };
  }

  /**
   * Functionality: Executes the method `toGraphSnapshot` for this module.
   * Parameters:
   * - sequence (number): graph snapshot sequence id.
   * Output: GraphSnapshot.
   */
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

/**
 * Functionality: Executes the function `importAssetsFromDirectory` for this module.
 * Parameters:
 * - options (ImportDirectoryOptions): source import options.
 * Output: AssetCatalog.
 */
export function importAssetsFromDirectory(options: ImportDirectoryOptions): AssetCatalog {
  const catalog = new AssetCatalog();
  const root = path.resolve(options.rootDir);
  const idPrefix = options.idPrefix ?? "asset";

  for (const fullPath of walkFiles(root)) {
    if (!shouldInclude(fullPath, options)) {
      continue;
    }

    const relative = path.relative(root, fullPath).replace(/\\/g, "/");
    const sourceBytes = fs.readFileSync(fullPath);
    const stat = fs.statSync(fullPath);
    const kind = inferAssetKind(fullPath);

    catalog.addAsset({
      id: `${idPrefix}_${sanitizeId(relative)}`,
      kind,
      sourcePath: fullPath,
      contentHash: computeHash(sourceBytes),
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

/**
 * Functionality: Executes the function `writeManifest` for this module.
 * Parameters:
 * - filePath (string): target manifest file path.
 * - manifest (AssetManifest): manifest payload serialized to disk.
 * Output: no value (void).
 */
export function writeManifest(filePath: string, manifest: AssetManifest): void {
  ensureParentDir(filePath);
  fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2), "utf8");
}

export class TextureImporter implements AssetImporter {
  readonly name = "texture-importer";
  readonly kind: AssetKind = "texture";
  readonly version = "1";

  /**
   * Functionality: Executes the method `canImport` for this module.
   * Parameters:
   * - asset (AssetRecord): asset candidate for texture import.
   * Output: boolean.
   */
  canImport(asset: AssetRecord): boolean {
    return asset.kind === "texture";
  }

  /**
   * Functionality: Executes the method `importAsset` for this module.
   * Parameters:
   * - context (AssetImportContext): import context for deterministic transcode output.
   * Output: AssetImportResult.
   */
  importAsset(context: AssetImportContext): AssetImportResult {
    return {
      outputExtension: "ktx2",
      outputBytes: deterministicTranscodePayload(
        {
          importer: this.name,
          version: this.version,
          profile: context.targetProfile,
          dependencyHashes: context.dependencyHashes
        },
        context.sourceBytes
      ),
      metadata: {
        transcoder: "deterministic-texture-transcoder"
      }
    };
  }
}

export class MeshImporter implements AssetImporter {
  readonly name = "mesh-importer";
  readonly kind: AssetKind = "mesh";
  readonly version = "1";

  /**
   * Functionality: Executes the method `canImport` for this module.
   * Parameters:
   * - asset (AssetRecord): asset candidate for mesh import.
   * Output: boolean.
   */
  canImport(asset: AssetRecord): boolean {
    return asset.kind === "mesh";
  }

  /**
   * Functionality: Executes the method `importAsset` for this module.
   * Parameters:
   * - context (AssetImportContext): import context for deterministic transcode output.
   * Output: AssetImportResult.
   */
  importAsset(context: AssetImportContext): AssetImportResult {
    return {
      outputExtension: "meshbin",
      outputBytes: deterministicTranscodePayload(
        {
          importer: this.name,
          version: this.version,
          profile: context.targetProfile,
          dependencyHashes: context.dependencyHashes
        },
        context.sourceBytes
      ),
      metadata: {
        transcoder: "deterministic-mesh-transcoder"
      }
    };
  }
}

export class AudioImporter implements AssetImporter {
  readonly name = "audio-importer";
  readonly kind: AssetKind = "audio";
  readonly version = "1";

  /**
   * Functionality: Executes the method `canImport` for this module.
   * Parameters:
   * - asset (AssetRecord): asset candidate for audio import.
   * Output: boolean.
   */
  canImport(asset: AssetRecord): boolean {
    return asset.kind === "audio";
  }

  /**
   * Functionality: Executes the method `importAsset` for this module.
   * Parameters:
   * - context (AssetImportContext): import context for deterministic transcode output.
   * Output: AssetImportResult.
   */
  importAsset(context: AssetImportContext): AssetImportResult {
    return {
      outputExtension: "opus",
      outputBytes: deterministicTranscodePayload(
        {
          importer: this.name,
          version: this.version,
          profile: context.targetProfile,
          dependencyHashes: context.dependencyHashes
        },
        context.sourceBytes
      ),
      metadata: {
        transcoder: "deterministic-audio-transcoder"
      }
    };
  }
}

export class GenericPassthroughImporter implements AssetImporter {
  readonly name = "generic-importer";
  readonly kind: AssetKind = "other";
  readonly version = "1";

  /**
   * Functionality: Executes the method `canImport` for this module.
   * Parameters:
   * - _asset (AssetRecord): asset candidate for generic import.
   * Output: boolean.
   */
  canImport(_asset: AssetRecord): boolean {
    return true;
  }

  /**
   * Functionality: Executes the method `importAsset` for this module.
   * Parameters:
   * - context (AssetImportContext): import context for passthrough output.
   * Output: AssetImportResult.
   */
  importAsset(context: AssetImportContext): AssetImportResult {
    const ext = path.extname(context.asset.sourcePath).replace(/^\./, "").toLowerCase();
    return {
      outputExtension: ext.length > 0 ? ext : "bin",
      outputBytes: context.sourceBytes,
      metadata: {
        transcoder: "passthrough"
      }
    };
  }
}

/**
 * Functionality: Executes the function `createDefaultImporters` for this module.
 * Parameters: none.
 * Output: AssetImporter[].
 */
export function createDefaultImporters(): AssetImporter[] {
  return [new TextureImporter(), new MeshImporter(), new AudioImporter(), new GenericPassthroughImporter()];
}

export class ContentAddressedBuildCache {
  /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - rootDir (string): root directory for cache objects.
   * Output: a configured instance of the enclosing class.
   */
  constructor(private readonly rootDir: string) {}

  /**
   * Functionality: Executes the method `hasObject` for this module.
   * Parameters:
   * - objectHash (string): content hash key.
   * Output: boolean.
   */
  hasObject(objectHash: string): boolean {
    return fs.existsSync(this.getObjectPath(objectHash));
  }

  /**
   * Functionality: Executes the method `readObject` for this module.
   * Parameters:
   * - objectHash (string): content hash key.
   * Output: Buffer.
   */
  readObject(objectHash: string): Buffer {
    return fs.readFileSync(this.getObjectPath(objectHash));
  }

  /**
   * Functionality: Executes the method `writeObject` for this module.
   * Parameters:
   * - objectHash (string): content hash key.
   * - payload (Buffer): cache payload bytes.
   * Output: no value (void).
   */
  writeObject(objectHash: string, payload: Buffer): void {
    const objectPath = this.getObjectPath(objectHash);
    ensureParentDir(objectPath);

    if (!fs.existsSync(objectPath)) {
      fs.writeFileSync(objectPath, payload);
    }
  }

  /**
   * Functionality: Executes the method `getObjectPath` for this module.
   * Parameters:
   * - objectHash (string): content hash key.
   * Output: string.
   */
  getObjectPath(objectHash: string): string {
    const prefix = objectHash.slice(0, 2);
    const rest = objectHash.slice(2);
    return path.resolve(this.rootDir, "objects", prefix, `${rest}.bin`);
  }
}

export class AssetHotReloadChannel {
  private readonly subscribers = new Set<AssetHotReloadSubscriber>();

  /**
   * Functionality: Executes the method `subscribe` for this module.
   * Parameters:
   * - subscriber (AssetHotReloadSubscriber): callback receiving hot-reload events.
   * Output: () => void.
   */
  subscribe(subscriber: AssetHotReloadSubscriber): () => void {
    this.subscribers.add(subscriber);
    return () => {
      this.subscribers.delete(subscriber);
    };
  }

  /**
   * Functionality: Executes the method `publish` for this module.
   * Parameters:
   * - event (AssetHotReloadEvent): hot-reload event payload.
   * Output: no value (void).
   */
  publish(event: AssetHotReloadEvent): void {
    for (const subscriber of this.subscribers) {
      subscriber(deepClone(event));
    }
  }
}

/**
 * Functionality: Executes the function `createDependencyExistsRule` for this module.
 * Parameters: none.
 * Output: AssetValidationRule.
 */
export function createDependencyExistsRule(): AssetValidationRule {
  return {
    name: "dependency-exists",
    validate(context) {
      const assetIds = new Set(context.catalog.listAssets().map((asset) => asset.id));
      const issues: AssetValidationIssue[] = [];

      for (const dependency of context.catalog.listDependencies()) {
        if (!assetIds.has(dependency.fromAssetId)) {
          issues.push({
            severity: "error",
            code: "missing_dependency_source",
            message: `Dependency source asset is missing: ${dependency.fromAssetId}`,
            assetId: dependency.fromAssetId
          });
        }

        if (!assetIds.has(dependency.toAssetId)) {
          issues.push({
            severity: "error",
            code: "missing_dependency_target",
            message: `Dependency target asset is missing: ${dependency.toAssetId}`,
            assetId: dependency.fromAssetId
          });
        }
      }

      return issues;
    }
  };
}

/**
 * Functionality: Executes the function `createMaxAssetSizeRule` for this module.
 * Parameters:
 * - maxBytes (number): maximum allowed source asset size.
 * Output: AssetValidationRule.
 */
export function createMaxAssetSizeRule(maxBytes: number): AssetValidationRule {
  return {
    name: "max-asset-size",
    validate(context) {
      return context.catalog
        .listAssets()
        .filter((asset) => asset.sizeBytes > maxBytes)
        .map((asset) => ({
          severity: "error" as const,
          code: "asset_too_large",
          message: `Asset ${asset.id} exceeds max size ${maxBytes} bytes (${asset.sizeBytes}).`,
          assetId: asset.id
        }));
    }
  };
}

/**
 * Functionality: Executes the function `createExtensionByKindRule` for this module.
 * Parameters: none.
 * Output: AssetValidationRule.
 */
export function createExtensionByKindRule(): AssetValidationRule {
  return {
    name: "extension-by-kind",
    validate(context) {
      const issues: AssetValidationIssue[] = [];

      for (const asset of context.catalog.listAssets()) {
        const ext = path.extname(asset.sourcePath).toLowerCase();
        const expected = EXTENSIONS_BY_KIND[asset.kind];

        if (asset.kind !== "other" && expected.length > 0 && !expected.includes(ext)) {
          issues.push({
            severity: "warning",
            code: "extension_kind_mismatch",
            message: `Asset ${asset.id} has extension ${ext} which is unusual for kind ${asset.kind}.`,
            assetId: asset.id
          });
        }
      }

      return issues;
    }
  };
}

/**
 * Functionality: Executes the function `createDefaultValidationRules` for this module.
 * Parameters: none.
 * Output: AssetValidationRule[].
 */
export function createDefaultValidationRules(): AssetValidationRule[] {
  return [createDependencyExistsRule(), createMaxAssetSizeRule(32 * 1024 * 1024), createExtensionByKindRule()];
}

/**
 * Functionality: Executes the function `validateAssetCatalog` for this module.
 * Parameters:
 * - catalog (AssetCatalog): catalog validated by rule set.
 * - rules (AssetValidationRule[]): optional custom validation rules.
 * Output: AssetValidationReport.
 */
export function validateAssetCatalog(catalog: AssetCatalog, rules?: AssetValidationRule[]): AssetValidationReport {
  const activeRules = rules ?? createDefaultValidationRules();
  const issues = activeRules.flatMap((rule) => rule.validate({ catalog }));

  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Functionality: Executes the function `loadDependencyManifest` for this module.
 * Parameters:
 * - filePath (string): dependency manifest file path.
 * Output: DependencyManifestFile.
 */
function loadDependencyManifest(filePath: string): DependencyManifestFile {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as DependencyManifestFile;
}

/**
 * Functionality: Executes the function `loadPipelineState` for this module.
 * Parameters:
 * - stateFilePath (string): pipeline state file path.
 * Output: AssetPipelineState.
 */
function loadPipelineState(stateFilePath: string): AssetPipelineState {
  if (!fs.existsSync(stateFilePath)) {
    return {
      version: 2,
      assets: {},
      buildKeyIndex: {}
    };
  }

  return JSON.parse(fs.readFileSync(stateFilePath, "utf8")) as AssetPipelineState;
}

/**
 * Functionality: Executes the function `savePipelineState` for this module.
 * Parameters:
 * - stateFilePath (string): pipeline state file path.
 * - state (AssetPipelineState): state payload to persist.
 * Output: no value (void).
 */
function savePipelineState(stateFilePath: string, state: AssetPipelineState): void {
  ensureParentDir(stateFilePath);
  fs.writeFileSync(stateFilePath, JSON.stringify(state, null, 2), "utf8");
}

/**
 * Functionality: Executes the function `resolveImporter` for this module.
 * Parameters:
 * - importers (AssetImporter[]): available importer chain.
 * - asset (AssetRecord): asset to resolve importer for.
 * Output: AssetImporter.
 */
function resolveImporter(importers: AssetImporter[], asset: AssetRecord): AssetImporter {
  const importer = importers.find((entry) => entry.canImport(asset));
  if (!importer) {
    throw new Error(`No importer available for asset ${asset.id} kind=${asset.kind}`);
  }

  return importer;
}

/**
 * Functionality: Executes the function `computeDependencyHash` for this module.
 * Parameters:
 * - catalog (AssetCatalog): catalog used for dependency lookups.
 * - assetId (string): source asset id for dependency hashing.
 * Output: string.
 */
function computeDependencyHash(catalog: AssetCatalog, assetId: string): string {
  const payload = catalog
    .listDependenciesForAsset(assetId)
    .map((dependency) => {
      const target = catalog.getAsset(dependency.toAssetId);
      return {
        toAssetId: dependency.toAssetId,
        reason: dependency.reason,
        targetHash: target?.contentHash ?? "missing"
      };
    })
    .sort((left, right) => left.toAssetId.localeCompare(right.toAssetId));

  return computeStringHash(stableStringify(payload));
}

/**
 * Functionality: Executes the function `copyBufferToPath` for this module.
 * Parameters:
 * - filePath (string): target file path.
 * - payload (Buffer): bytes persisted to file.
 * Output: no value (void).
 */
function copyBufferToPath(filePath: string, payload: Buffer): void {
  ensureParentDir(filePath);
  fs.writeFileSync(filePath, payload);
}

/**
 * Functionality: Executes the function `copyFileToPath` for this module.
 * Parameters:
 * - sourcePath (string): source file path.
 * - targetPath (string): target file path.
 * Output: no value (void).
 */
function copyFileToPath(sourcePath: string, targetPath: string): void {
  ensureParentDir(targetPath);
  fs.copyFileSync(sourcePath, targetPath);
}

/**
 * Functionality: Executes the function `createContentBundle` for this module.
 * Parameters:
 * - options (CreateContentBundleOptions): content bundle generation options.
 * Output: { manifest: ContentBundleManifest; manifestPath: string }.
 */
export function createContentBundle(options: CreateContentBundleOptions): {
  manifest: ContentBundleManifest;
  manifestPath: string;
} {
  const bundleDir = path.resolve(options.bundleDir);
  const payloadDir = path.join(bundleDir, "assets");

  for (const builtAsset of options.builtAssets) {
    const bundleOutputPath = path.join(payloadDir, builtAsset.outputRelativePath);
    copyFileToPath(builtAsset.outputAbsolutePath, bundleOutputPath);
  }

  const sourceManifestHash = computeStringHash(stableStringify(options.catalog.getManifest()));
  const manifest: ContentBundleManifest = {
    schemaVersion: 1,
    bundleVersion: options.bundleVersion,
    generatedAt: new Date().toISOString(),
    profile: options.profile,
    sourceManifestHash,
    assets: options.builtAssets
      .map((asset) => ({
        assetId: asset.assetId,
        kind: asset.kind,
        outputPath: path.join("assets", asset.outputRelativePath).replace(/\\/g, "/"),
        outputHash: asset.outputHash,
        sizeBytes: asset.sizeBytes
      }))
      .sort((left, right) => left.assetId.localeCompare(right.assetId)),
    dependencies: options.catalog.listDependencies()
  };

  const manifestPath = path.join(bundleDir, `bundle-manifest-${options.bundleVersion}.json`);
  ensureParentDir(manifestPath);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

  return {
    manifest,
    manifestPath
  };
}

/**
 * Functionality: Executes the function `buildAssetPipeline` for this module.
 * Parameters:
 * - options (AssetBuildPipelineOptions): full pipeline build options.
 * Output: AssetBuildPipelineResult.
 */
export function buildAssetPipeline(options: AssetBuildPipelineOptions): AssetBuildPipelineResult {
  const rootDir = path.resolve(options.rootDir);
  const outputDir = path.resolve(options.outputDir);
  const cacheDir = path.resolve(options.cacheDir);
  const stateFilePath = path.resolve(options.stateFilePath ?? path.join(outputDir, ".asset-pipeline-state.json"));
  const profile = options.targetProfile ?? "default";

  const catalog = importAssetsFromDirectory({
    rootDir,
    includeExtensions: options.includeExtensions,
    idPrefix: options.idPrefix ?? "asset",
    ignoreDotFiles: true
  });

  if (options.dependencyManifestPath) {
    const dependencyManifest = loadDependencyManifest(path.resolve(options.dependencyManifestPath));
    for (const dependency of dependencyManifest.dependencies) {
      catalog.addDependency(dependency.fromAssetId, dependency.toAssetId, dependency.reason);
    }
  }

  const validation = validateAssetCatalog(catalog, options.validationRules);
  if (!validation.valid) {
    return {
      manifest: catalog.getManifest(),
      validation,
      builtAssets: [],
      reusedAssets: []
    };
  }

  const importers = options.importers ?? createDefaultImporters();
  const cache = new ContentAddressedBuildCache(cacheDir);
  const state = loadPipelineState(stateFilePath);

  const builtAssets: BuiltAssetOutput[] = [];
  const reusedAssets: BuiltAssetOutput[] = [];

  for (const asset of catalog.listAssets()) {
    const importer = resolveImporter(importers, asset);
    const sourceBytes = fs.readFileSync(asset.sourcePath);
    const dependencyHash = computeDependencyHash(catalog, asset.id);

    const buildKey = computeStringHash(
      stableStringify({
        pipelineVersion: PIPELINE_VERSION,
        importer: importer.name,
        importerVersion: importer.version,
        profile,
        sourceHash: asset.contentHash,
        dependencyHash
      })
    );

    const targetFromIndex = state.buildKeyIndex[buildKey];
    const previousEntry = state.assets[asset.id];

    let outputHash: string;
    let outputBytes: Buffer;
    let outputExtension: string;
    let reason: AssetBuildReason;

    if (targetFromIndex && cache.hasObject(targetFromIndex)) {
      outputHash = targetFromIndex;
      outputBytes = cache.readObject(outputHash);
      outputExtension = previousEntry ? path.extname(previousEntry.outputRelativePath).replace(/^\./, "") : "bin";
      reason = "reused-from-cache";
    } else {
      const result = importer.importAsset({
        asset,
        sourceBytes,
        dependencyHashes: catalog
          .listDependenciesForAsset(asset.id)
          .map((dependency) => catalog.getAsset(dependency.toAssetId)?.contentHash ?? "missing"),
        targetProfile: profile
      });

      outputExtension = result.outputExtension;
      outputBytes = result.outputBytes;
      outputHash = computeHash(outputBytes);
      cache.writeObject(outputHash, outputBytes);
      state.buildKeyIndex[buildKey] = outputHash;

      if (!previousEntry) {
        reason = "built";
      } else if (previousEntry.dependencyHash !== dependencyHash) {
        reason = "dependency-update";
      } else {
        reason = "rebuilt";
      }
    }

    const outputRelativePath = path.join(asset.kind, `${asset.id}.${outputExtension}`).replace(/\\/g, "/");
    const outputAbsolutePath = path.join(outputDir, outputRelativePath);
    copyBufferToPath(outputAbsolutePath, outputBytes);

    const builtAsset: BuiltAssetOutput = {
      assetId: asset.id,
      kind: asset.kind,
      outputRelativePath,
      outputAbsolutePath,
      outputHash,
      sizeBytes: outputBytes.length,
      reused: reason === "reused-from-cache"
    };

    if (builtAsset.reused) {
      reusedAssets.push(builtAsset);
    } else {
      builtAssets.push(builtAsset);
    }

    state.assets[asset.id] = {
      sourceHash: asset.contentHash,
      dependencyHash,
      buildKey,
      outputHash,
      outputRelativePath,
      sizeBytes: outputBytes.length,
      lastBuiltAt: new Date().toISOString()
    };

    if (options.hotReloadChannel) {
      options.hotReloadChannel.publish({
        assetId: asset.id,
        kind: asset.kind,
        outputPath: outputAbsolutePath,
        reason
      });
    }
  }

  savePipelineState(stateFilePath, state);

  let bundleManifestPath: string | undefined;
  if (options.bundle?.enabled) {
    const bundle = createContentBundle({
      bundleDir: options.bundle.bundleDir,
      bundleVersion: options.bundle.bundleVersion,
      profile,
      catalog,
      builtAssets: [...builtAssets, ...reusedAssets]
    });
    bundleManifestPath = bundle.manifestPath;
  }

  return {
    manifest: catalog.getManifest(),
    validation,
    builtAssets,
    reusedAssets,
    bundleManifestPath
  };
}
