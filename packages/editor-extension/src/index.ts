/**
 * Module overview: packages/editor-extension/src/index.ts implements graphe source behavior for this module.
 */
import type { GraphSnapshot } from "@graphe/core";

export interface ExtensionCommandContribution {
  id: string;
  title: string;
  category: string;
}

export interface GraphStateNodeView {
  id: string;
  labels: string[];
  summary: string;
}

export interface GraphStateEdgeView {
  id: string;
  from: string;
  to: string;
  type: string;
}

export interface GraphStateViewModel {
  title: string;
  generatedAt: string;
  nodes: GraphStateNodeView[];
  edges: GraphStateEdgeView[];
}

export interface ExtensionContributionManifest {
  name: string;
  contributes: {
    commands: Array<{ command: string; title: string; category: string }>;
    views: {
      explorer: Array<{ id: string; name: string }>;
    };
  };
}

/**
 * Functionality: Executes the function `createDefaultCommandContributions` for this module.
 * Parameters:
 * - prefix (string): command id prefix namespace.
 * Output: ExtensionCommandContribution[].
 */
export function createDefaultCommandContributions(prefix = "graphe"): ExtensionCommandContribution[] {
  return [
    {
      id: `${prefix}.showGraphState`,
      title: "Show Graph State View",
      category: "graphe"
    },
    {
      id: `${prefix}.refreshRemoteInspector`,
      title: "Refresh Remote Inspector",
      category: "graphe"
    },
    {
      id: `${prefix}.exportTimelineTrace`,
      title: "Export Timeline Trace",
      category: "graphe"
    }
  ];
}

/**
 * Functionality: Executes the function `buildGraphStateViewModel` for this module.
 * Parameters:
 * - snapshot (GraphSnapshot): graph snapshot transformed into view model rows.
 * - title (string): display title used by graph view.
 * Output: GraphStateViewModel.
 */
export function buildGraphStateViewModel(snapshot: GraphSnapshot, title = "Runtime Graph State"): GraphStateViewModel {
  return {
    title,
    generatedAt: new Date().toISOString(),
    nodes: snapshot.nodes
      .map((node) => ({
        id: node.id,
        labels: [...node.labels],
        summary: JSON.stringify(node.data)
      }))
      .sort((left, right) => left.id.localeCompare(right.id)),
    edges: snapshot.edges
      .map((edge) => ({
        id: edge.id,
        from: edge.from,
        to: edge.to,
        type: edge.type
      }))
      .sort((left, right) => left.id.localeCompare(right.id))
  };
}

/**
 * Functionality: Executes the function `createExtensionContributionManifest` for this module.
 * Parameters:
 * - extensionName (string): extension package name used in generated manifest.
 * - commandPrefix (string): command prefix namespace.
 * Output: ExtensionContributionManifest.
 */
export function createExtensionContributionManifest(
  extensionName = "graphe-editor-tools",
  commandPrefix = "graphe"
): ExtensionContributionManifest {
  const commands = createDefaultCommandContributions(commandPrefix);

  return {
    name: extensionName,
    contributes: {
      commands: commands.map((command) => ({
        command: command.id,
        title: command.title,
        category: command.category
      })),
      views: {
        explorer: [
          {
            id: `${commandPrefix}.graphState`,
            name: "Graph State"
          }
        ]
      }
    }
  };
}
