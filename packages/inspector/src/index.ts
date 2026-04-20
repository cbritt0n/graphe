/**
 * Module overview: packages\inspector\src\index.ts implements graphe source behavior for this module.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import type { GraphSnapshot } from "@graphe/core";

export interface InspectorRenderOptions {
  title?: string;
}

interface PositionedNode {
  id: string;
  labels: string[];
  data: Record<string, unknown>;
  x: number;
  y: number;
}

/**
 * Functionality: Executes the function `layoutNodes` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): input used by this function.
 * Output: PositionedNode[].
 */
function layoutNodes(snapshot: GraphSnapshot): PositionedNode[] {
  const radius = 280;
  const centerX = 400;
  const centerY = 320;
  const count = Math.max(1, snapshot.nodes.length);

  return snapshot.nodes.map((node, index) => {
    const angle = (Math.PI * 2 * index) / count;
    return {
      id: node.id,
      labels: node.labels,
      data: node.data,
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius
    };
  });
}

/**
 * Functionality: Executes the function `renderInspectorHtml` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): input used by this function.
 * - options (InspectorRenderOptions): input used by this function.
 * Output: string.
 */
export function renderInspectorHtml(snapshot: GraphSnapshot, options: InspectorRenderOptions = {}): string {
  const title = options.title ?? "graphe inspector";
  const nodes = layoutNodes(snapshot);
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  const graphPayload = {
    title,
    nodes,
    edges: snapshot.edges,
    metrics: {
      nodeCount: snapshot.nodes.length,
      edgeCount: snapshot.edges.length,
      sequence: snapshot.sequence
    }
  };

  const edgeSvg = snapshot.edges
    .map((edge) => {
      const from = nodeMap.get(edge.from);
      const to = nodeMap.get(edge.to);
      if (!from || !to) {
        return "";
      }

      return `<line class=\"edge\" x1=\"${from.x}\" y1=\"${from.y}\" x2=\"${to.x}\" y2=\"${to.y}\" />`;
    })
    .join("\n");

  const nodeSvg = nodes
    .map(
      (node) =>
        `<g class=\"node\" data-node-id=\"${node.id}\"><circle cx=\"${node.x}\" cy=\"${node.y}\" r=\"20\" /><text x=\"${node.x}\" y=\"${node.y + 4}\" text-anchor=\"middle\">${node.id.slice(0, 6)}</text></g>`
    )
    .join("\n");

  return `<!doctype html>
<html lang=\"en\">
<head>
  <meta charset=\"utf-8\" />
  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
  <title>${title}</title>
  <style>
    :root {
      --bg0: #0f1424;
      --bg1: #1f2a44;
      --panel: #ffffff;
      --ink: #112240;
      --edge: #8aa5d2;
      --node: #ffd166;
      --node-stroke: #ef476f;
    }

    body {
      margin: 0;
      font-family: "Segoe UI", "Trebuchet MS", sans-serif;
      background: radial-gradient(circle at top left, var(--bg1), var(--bg0));
      color: var(--panel);
      min-height: 100vh;
      display: grid;
      grid-template-columns: 1fr 340px;
    }

    .graph {
      padding: 24px;
    }

    svg {
      width: 100%;
      height: calc(100vh - 48px);
      background: rgba(255, 255, 255, 0.08);
      border-radius: 16px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    }

    .edge {
      stroke: var(--edge);
      stroke-width: 2;
      opacity: 0.8;
    }

    .node circle {
      fill: var(--node);
      stroke: var(--node-stroke);
      stroke-width: 2;
      cursor: pointer;
    }

    .node text {
      fill: var(--ink);
      font-size: 10px;
      pointer-events: none;
      font-weight: 600;
    }

    aside {
      background: rgba(255, 255, 255, 0.9);
      color: var(--ink);
      padding: 24px;
      overflow: auto;
    }

    pre {
      white-space: pre-wrap;
      background: #eef4ff;
      padding: 12px;
      border-radius: 8px;
      font-size: 12px;
    }

    h1 {
      margin-top: 0;
    }
  </style>
</head>
<body>
  <section class=\"graph\">
    <svg viewBox=\"0 0 800 640\" role=\"img\" aria-label=\"graph inspector\">
      ${edgeSvg}
      ${nodeSvg}
    </svg>
  </section>
  <aside>
    <h1>${title}</h1>
    <p>nodes: ${snapshot.nodes.length} | edges: ${snapshot.edges.length} | sequence: ${snapshot.sequence}</p>
    <h2>Selected node</h2>
    <pre id=\"node-data\">Click a node to inspect data.</pre>
    <h2>Snapshot JSON</h2>
    <pre>${JSON.stringify(graphPayload.metrics, null, 2)}</pre>
  </aside>
  <script>
    const graph = ${JSON.stringify(graphPayload)};
    const nodeData = document.getElementById("node-data");
    document.querySelectorAll(".node").forEach((element) => {
      element.addEventListener("click", () => {
        const nodeId = element.getAttribute("data-node-id");
        const node = graph.nodes.find((entry) => entry.id === nodeId);
        nodeData.textContent = JSON.stringify(node, null, 2);
      });
    });
  </script>
</body>
</html>`;
}

/**
 * Functionality: Executes the function `writeInspectorHtmlFile` for this module.
 * Parameters:
 * - filePath (string): input used by this function.
 * - snapshot (GraphSnapshot): input used by this function.
 * - options (InspectorRenderOptions): input used by this function.
 * Output: no value (void).
 */
export function writeInspectorHtmlFile(filePath: string, snapshot: GraphSnapshot, options: InspectorRenderOptions = {}): void {
  const html = renderInspectorHtml(snapshot, options);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, html, "utf8");
}

