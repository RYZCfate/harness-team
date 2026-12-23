/** Deadlock DFS detector, debate counter, fix-retry circuit breaker, and rate limiter. */

import {
  RateLimitError,
  type MessageRecord,
  type MessageStance,
  type WaitEdgeRecord,
} from "../domain/index.js";

/**
 * Run DFS on active wait graph G plus edge `waiter -> target` to detect cycles.
 * Returns `[waiter, target, ..., waiter]` if a cycle exists, else `null`.
 */
export function detectWaitCycle(
  activeEdges: readonly WaitEdgeRecord[],
  waiterAgentId: string,
  targetAgentId: string,
): readonly string[] | null {
  if (waiterAgentId === targetAgentId) {
    return [waiterAgentId, targetAgentId];
  }

  const adj = new Map<string, string[]>();
  for (const edge of activeEdges) {
    if (edge.state !== "active") continue;
    const list = adj.get(edge.waiterAgentId) ?? [];
    list.push(edge.targetAgentId);
    adj.set(edge.waiterAgentId, list);
  }

  const visited = new Set<string>();
  const path: string[] = [waiterAgentId];

  function dfs(node: string): string[] | null {
    path.push(node);
    if (node === waiterAgentId) {
      return [...path];
    }
    if (visited.has(node)) {
      path.pop();
      return null;
    }
    visited.add(node);
    for (const nxt of adj.get(node) ?? []) {
      const found = dfs(nxt);
      if (found !== null) {
        return found;
      }
    }
    path.pop();
    return null;
  }

  return dfs(targetAgentId);
}

/** Return true iff `stance === "disagree"` and sender differs from last disagree/proposal. */
export function shouldIncrementDebateRound(
  existingMessages: readonly MessageRecord[],
  senderId: string,
  stance: MessageStance | null,
): boolean {
  if (stance !== "disagree") {
    return false;
  }
  for (let i = existingMessages.length - 1; i >= 0; i -= 1) {
    const msg = existingMessages[i]!;
    if (msg.stance === "disagree" || msg.stance === "proposal") {
      return msg.senderId !== senderId;
    }
  }
  return true;
}

export function isFixRetryExceeded(consecutiveFails: number, maxFixRetries: number): boolean {
  return consecutiveFails >= maxFixRetries;
}

export function isBudgetExceeded(totalCostUsd: number, budgetLimitUsd: number): boolean {
  return totalCostUsd >= budgetLimitUsd;
}

export class SlidingWindowRateLimiter {
  private readonly maxCalls: number;
  private readonly windowMs: number;
  private readonly clock: () => number;
  private readonly timestamps = new Map<string, number[]>();

  constructor(options?: { maxCalls?: number; windowSeconds?: number; clock?: () => number }) {
    this.maxCalls = options?.maxCalls ?? 15;
    this.windowMs = (options?.windowSeconds ?? 60) * 1000;
    this.clock = options?.clock ?? (() => Date.now());
  }

  checkAndRecord(agentId: string): void {
    const now = this.clock();
    const cutoff = now - this.windowMs;
    const bucket = (this.timestamps.get(agentId) ?? []).filter((ts) => ts > cutoff);
    if (bucket.length >= this.maxCalls) {
      this.timestamps.set(agentId, bucket);
      throw new RateLimitError(
        `Agent ${agentId} exceeded ${this.maxCalls} delegate/ask calls in ${Math.round(this.windowMs / 1000)}s`,
      );
    }
    bucket.push(now);
    this.timestamps.set(agentId, bucket);
  }
}
