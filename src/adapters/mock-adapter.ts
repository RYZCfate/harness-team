/** Zero-cost deterministic MockAdapter for TS-M2/M3 tests and offline demos. */

import fs from "node:fs";
import path from "node:path";

import type {
  AdapterCapabilities,
  McpToolResponse,
  NormalizedEvent,
  SecurityPolicy,
  WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter, McpToolCaller } from "./base.js";

export class MockTurnContext {
  readonly ctx: WakeupContextPack;
  readonly worktree: string;
  private readonly mcpCaller: McpToolCaller;
  private readonly eventsOut: NormalizedEvent[];
  private cancelledFlag: { value: boolean };

  constructor(options: {
    ctx: WakeupContextPack;
    worktree: string;
    mcpCaller: McpToolCaller;
    eventsOut: NormalizedEvent[];
    cancelledFlag: { value: boolean };
  }) {
    this.ctx = options.ctx;
    this.worktree = options.worktree;
    this.mcpCaller = options.mcpCaller;
    this.eventsOut = options.eventsOut;
    this.cancelledFlag = options.cancelledFlag;
  }

  get isCancelled(): boolean {
    return this.cancelledFlag.value;
  }

  emit(event: NormalizedEvent): void {
    this.eventsOut.push(event);
  }

  async callTool(
    toolName: string,
    args: Readonly<Record<string, unknown>> = {},
  ): Promise<McpToolResponse> {
    const resp = await this.mcpCaller.callTool(this.ctx.turnToken, toolName, args);
    this.eventsOut.push({
      kind: "tool_call",
      summary: `${toolName} -> ${resp.code}`,
      data: { tool: toolName, code: resp.code, directive: resp.directive },
      tokens: 0,
      costUsd: 0,
    });
    return resp;
  }

  writeFile(relPath: string, content: string): string {
    const target = path.join(this.worktree, relPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf8");
    this.eventsOut.push({
      kind: "file_edit",
      summary: `write ${relPath}`,
      data: { path: relPath },
      tokens: 0,
      costUsd: 0,
    });
    return target;
  }

  readFile(relPath: string): string {
    return fs.readFileSync(path.join(this.worktree, relPath), "utf8");
  }
}

export type MockTurnHandler = (turn: MockTurnContext) => Promise<void> | void;

export class MockAdapter implements HarnessAdapter {
  private readonly mcpCaller: McpToolCaller;
  private readonly tokensPerTurn: number;
  private readonly costPerTurnUsd: number;
  private readonly turnQueues = new Map<string, MockTurnHandler[]>();
  private readonly dynamicHandlers = new Map<string, MockTurnHandler>();
  private readonly turnCounts = new Map<string, number>();
  private readonly cancelFlags = new Map<string, { value: boolean }>();

  constructor(options: {
    mcpCaller: McpToolCaller;
    tokensPerTurn?: number;
    costPerTurnUsd?: number;
  }) {
    this.mcpCaller = options.mcpCaller;
    this.tokensPerTurn = options.tokensPerTurn ?? 100;
    this.costPerTurnUsd = options.costPerTurnUsd ?? 0;
  }

  get capabilities(): AdapterCapabilities {
    return {
      supportsResume: false,
      supportsMcpInjection: true,
      supportsPermissionHook: true,
      reportsUsage: true,
      supportsSandbox: false,
    };
  }

  turnCount(agentId: string): number {
    return this.turnCounts.get(agentId) ?? 0;
  }

  registerAgentTurns(agentId: string, turns: readonly MockTurnHandler[]): void {
    const q = this.turnQueues.get(agentId) ?? [];
    q.push(...turns);
    this.turnQueues.set(agentId, q);
  }

  registerAgentHandler(agentId: string, handler: MockTurnHandler): void {
    this.dynamicHandlers.set(agentId, handler);
  }

  async *startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    _mcpEndpoint: string,
    _policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent> {
    const cancelFlag = { value: false };
    this.cancelFlags.set(ctx.turnToken, cancelFlag);
    const nextCount = (this.turnCounts.get(ctx.agentId) ?? 0) + 1;
    this.turnCounts.set(ctx.agentId, nextCount);

    const events: NormalizedEvent[] = [
      {
        kind: "thought",
        summary: `Woke ${ctx.agentId} at rev v${ctx.integrationRevId}`,
        data: { turn_number: nextCount },
        tokens: 0,
        costUsd: 0,
      },
    ];

    const queue = this.turnQueues.get(ctx.agentId);
    const handler = queue && queue.length > 0 ? queue.shift() : this.dynamicHandlers.get(ctx.agentId);

    const turnCtx = new MockTurnContext({
      ctx,
      worktree,
      mcpCaller: this.mcpCaller,
      eventsOut: events,
      cancelledFlag: cancelFlag,
    });

    try {
      if (handler) {
        await handler(turnCtx);
      } else {
        await turnCtx.callTool("write_handoff", {
          summary: `No-op mock turn for ${ctx.agentId}`,
          next_steps: [],
          open_questions: [],
        });
      }
    } finally {
      this.cancelFlags.delete(ctx.turnToken);
    }

    events.push({
      kind: "usage",
      summary: "Mock turn usage",
      data: {},
      tokens: this.tokensPerTurn,
      costUsd: this.costPerTurnUsd,
    });
    events.push({
      kind: "done",
      summary: `Turn finished for ${ctx.agentId}`,
      data: {},
      tokens: 0,
      costUsd: 0,
    });

    for (const ev of events) {
      yield ev;
    }
  }

  async cancel(runToken: string): Promise<void> {
    const flag = this.cancelFlags.get(runToken);
    if (flag) {
      flag.value = true;
    }
  }

  async healthcheck(): Promise<boolean> {
    return true;
  }
}
