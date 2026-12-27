/** Concurrency semaphore and bounded adapter turn stream runner for WakeupScheduler. */

import type { HarnessAdapter } from "../adapters/index.js";
import type { NormalizedEvent, SecurityPolicy, WakeupContextPack } from "../domain/index.js";

export class AsyncSemaphore {
  private available: number;
  private readonly waiters: (() => void)[] = [];

  constructor(maxConcurrent: number) {
    this.available = Math.max(1, maxConcurrent);
  }

  async acquire(): Promise<void> {
    if (this.available > 0) {
      this.available -= 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.waiters.push(resolve);
    });
  }

  release(): void {
    const next = this.waiters.shift();
    if (next) next();
    else this.available += 1;
  }
}

export interface TurnStreamOutcome {
  readonly timedOut: boolean;
  readonly turnTokens: number;
  readonly turnCost: number;
  readonly capturedSessionId: string | null;
  readonly observedTools: readonly string[];
}

/** Consume an adapter's turn stream with a hard timeout race, returning collected telemetry. */
export async function streamAdapterTurnWithTimeout(options: {
  readonly adapter: HarnessAdapter;
  readonly ctx: WakeupContextPack;
  readonly wtPath: string;
  readonly mcpEndpoint: string;
  readonly policy: SecurityPolicy;
  readonly timeoutMs: number;
  readonly onLiveEvent?: (agentId: string, event: NormalizedEvent) => void;
}): Promise<TurnStreamOutcome> {
  let turnTokens = 0;
  let turnCost = 0;
  let capturedSessionId: string | null = null;
  const observedTools: string[] = [];
  let timedOut = false;

  const consumeTurn = async (): Promise<void> => {
    for await (const ev of options.adapter.startTurn(
      options.ctx,
      options.wtPath,
      options.mcpEndpoint,
      options.policy,
    )) {
      if (timedOut) break;
      options.onLiveEvent?.(options.ctx.agentId, ev);
      if (ev.kind === "tool_call") observedTools.push(String(ev.data.tool ?? ev.summary));
      if (ev.kind === "usage") {
        turnTokens += ev.tokens;
        turnCost += ev.costUsd;
      }
      const sidVal = ev.data.native_session_id;
      if (typeof sidVal === "string" && sidVal.length > 0) capturedSessionId = sidVal;
    }
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      consumeTurn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(new Error("TURN_TIMEOUT"));
        }, options.timeoutMs);
      }),
    ]);
  } catch (err) {
    if (timedOut || (err instanceof Error && err.message === "TURN_TIMEOUT")) {
      return { timedOut: true, turnTokens, turnCost, capturedSessionId, observedTools };
    }
    throw err;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }

  return { timedOut: false, turnTokens, turnCost, capturedSessionId, observedTools };
}
