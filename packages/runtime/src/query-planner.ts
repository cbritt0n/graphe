/**
 * Module overview: packages\runtime\src\query-planner.ts implements graphe source behavior for this module.
 */
import type { GraphStorage, GraphStorageStats } from "@graphe/core";

export interface QueryPlan {
  cacheKey: string;
  orderedComponents: string[];
  anchorComponent?: string;
  estimates: Record<string, number | undefined>;
}

/**
 * Functionality: Executes the function `isGraphStorageStats` for this module.
 * Parameters:
 * - graph (GraphStorage): input used by this function.
 * Output: graph is GraphStorage & GraphStorageStats.
 */
function isGraphStorageStats(graph: GraphStorage): graph is GraphStorage & GraphStorageStats {
  return typeof (graph as Partial<GraphStorageStats>).estimateNodesByLabel === "function";
}

/**
 * Functionality: Executes the function `estimateToSortValue` for this module.
 * Parameters:
 * - estimate (number | undefined): input used by this function.
 * Output: number.
 */
function estimateToSortValue(estimate: number | undefined): number {
  return estimate === undefined ? Number.POSITIVE_INFINITY : estimate;
}

export class QueryPlanner {
  private readonly planCache = new Map<string, QueryPlan>();

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - graph (GraphStorage): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(private readonly graph: GraphStorage) {}

    /**
   * Functionality: Executes the method `getPlan` for this module.
   * Parameters:
   * - requiredComponents (string[]): input used by this method.
   * Output: QueryPlan.
   */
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

    /**
   * Functionality: Executes the method `invalidate` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
invalidate(): void {
    this.planCache.clear();
  }

    /**
   * Functionality: Executes the method `estimateComponentLabel` for this module.
   * Parameters:
   * - componentType (string): input used by this method.
   * Output: number | undefined.
   */
private estimateComponentLabel(componentType: string): number | undefined {
    if (!isGraphStorageStats(this.graph)) {
      return undefined;
    }

    return this.graph.estimateNodesByLabel(componentType);
  }
}

