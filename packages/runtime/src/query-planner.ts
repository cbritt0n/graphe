import type { GraphStorage, GraphStorageStats } from "@graphe/core";

export interface QueryPlan {
  cacheKey: string;
  orderedComponents: string[];
  anchorComponent?: string;
  estimates: Record<string, number | undefined>;
}

function isGraphStorageStats(graph: GraphStorage): graph is GraphStorage & GraphStorageStats {
  return typeof (graph as Partial<GraphStorageStats>).estimateNodesByLabel === "function";
}

function estimateToSortValue(estimate: number | undefined): number {
  return estimate === undefined ? Number.POSITIVE_INFINITY : estimate;
}

export class QueryPlanner {
  private readonly planCache = new Map<string, QueryPlan>();

  constructor(private readonly graph: GraphStorage) {}

  getPlan(requiredComponents: string[]): QueryPlan {
    const uniqueComponents = Array.from(new Set(requiredComponents.filter((item) => item.length > 0)));
    const cacheKey = [...uniqueComponents].sort().join("|");

    const cached = this.planCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const estimates: Record<string, number | undefined> = {};
    for (const componentType of uniqueComponents) {
      estimates[componentType] = this.estimateComponentLabel(componentType);
    }

    const orderedComponents = [...uniqueComponents].sort((left, right) => {
      const byEstimate = estimateToSortValue(estimates[left]) - estimateToSortValue(estimates[right]);
      if (byEstimate !== 0) {
        return byEstimate;
      }

      return left.localeCompare(right);
    });

    const plan: QueryPlan = {
      cacheKey,
      orderedComponents,
      anchorComponent: orderedComponents[0],
      estimates
    };

    this.planCache.set(cacheKey, plan);
    return plan;
  }

  invalidate(): void {
    this.planCache.clear();
  }

  private estimateComponentLabel(componentType: string): number | undefined {
    if (!isGraphStorageStats(this.graph)) {
      return undefined;
    }

    return this.graph.estimateNodesByLabel(componentType);
  }
}
