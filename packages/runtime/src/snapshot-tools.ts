import type { GraphEdge, GraphSnapshot } from "@graphe/core";

export interface GraphSnapshotDiff {
  addedNodeIds: string[];
  removedNodeIds: string[];
  changedNodeIds: string[];
  addedEdgeIds: string[];
  removedEdgeIds: string[];
  changedEdgeIds: string[];
}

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

function hashFNV1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function canonicalizeSnapshot(snapshot: GraphSnapshot): GraphSnapshot {
  return {
    sequence: snapshot.sequence,
    nodes: [...snapshot.nodes]
      .map((node) => ({
        id: node.id,
        labels: [...node.labels].sort((left, right) => left.localeCompare(right)),
        data: JSON.parse(stableStringify(node.data)) as Record<string, unknown>
      }))
      .sort((left, right) => left.id.localeCompare(right.id)),
    edges: [...snapshot.edges]
      .map((edge) => ({
        id: edge.id,
        from: edge.from,
        to: edge.to,
        type: edge.type,
        data: JSON.parse(stableStringify(edge.data)) as Record<string, unknown>
      }))
      .sort((left, right) => left.id.localeCompare(right.id))
  };
}

function sameEdge(left: GraphEdge<Record<string, unknown>>, right: GraphEdge<Record<string, unknown>>): boolean {
  return (
    left.id === right.id &&
    left.from === right.from &&
    left.to === right.to &&
    left.type === right.type &&
    stableStringify(left.data) === stableStringify(right.data)
  );
}

export function hashSnapshot(snapshot: GraphSnapshot): string {
  const canonical = canonicalizeSnapshot(snapshot);
  return hashFNV1aHex(stableStringify(canonical));
}

export function diffSnapshots(fromSnapshot: GraphSnapshot, toSnapshot: GraphSnapshot): GraphSnapshotDiff {
  const fromCanonical = canonicalizeSnapshot(fromSnapshot);
  const toCanonical = canonicalizeSnapshot(toSnapshot);

  const fromNodes = new Map(fromCanonical.nodes.map((node) => [node.id, node]));
  const toNodes = new Map(toCanonical.nodes.map((node) => [node.id, node]));

  const addedNodeIds = Array.from(toNodes.keys())
    .filter((id) => !fromNodes.has(id))
    .sort((left, right) => left.localeCompare(right));
  const removedNodeIds = Array.from(fromNodes.keys())
    .filter((id) => !toNodes.has(id))
    .sort((left, right) => left.localeCompare(right));
  const changedNodeIds = Array.from(fromNodes.keys())
    .filter((id) => toNodes.has(id))
    .filter((id) => {
      const left = fromNodes.get(id);
      const right = toNodes.get(id);
      if (!left || !right) {
        return false;
      }

      return stableStringify(left) !== stableStringify(right);
    })
    .sort((left, right) => left.localeCompare(right));

  const fromEdges = new Map(fromCanonical.edges.map((edge) => [edge.id, edge]));
  const toEdges = new Map(toCanonical.edges.map((edge) => [edge.id, edge]));

  const addedEdgeIds = Array.from(toEdges.keys())
    .filter((id) => !fromEdges.has(id))
    .sort((left, right) => left.localeCompare(right));
  const removedEdgeIds = Array.from(fromEdges.keys())
    .filter((id) => !toEdges.has(id))
    .sort((left, right) => left.localeCompare(right));
  const changedEdgeIds = Array.from(fromEdges.keys())
    .filter((id) => toEdges.has(id))
    .filter((id) => {
      const left = fromEdges.get(id);
      const right = toEdges.get(id);
      return !!left && !!right && !sameEdge(left, right);
    })
    .sort((left, right) => left.localeCompare(right));

  return {
    addedNodeIds,
    removedNodeIds,
    changedNodeIds,
    addedEdgeIds,
    removedEdgeIds,
    changedEdgeIds
  };
}
