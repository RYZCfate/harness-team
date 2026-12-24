/** Cross-harness AdapterRouter and dynamic slot materializer (domain-only imports). */

import type {
  AdapterCapabilities,
  ExecutorSlot,
  NormalizedEvent,
  SecurityPolicy,
  WakeupContextPack,
} from "../domain/index.js";
import type { HarnessAdapter, McpToolCaller } from "./base.js";
import { CodexAppServerAdapter } from "./codex-app-server.js";
import { CodexCliAdapter } from "./codex-cli.js";
import { DeepSeekHarnessAdapter } from "./deepseek-harness.js";
import { MockAdapter } from "./mock-adapter.js";
import { OpenAICompatibleAdapter } from "./openai-compatible.js";

export interface ParsedDynamicSlot {
  readonly platform: string;
  readonly providerId: string;
  readonly modelId: string;
}

/** Parse dynamic `<prefix>:<provider>/<model>` slot IDs (supports both short `dsh:`/`openai:` and full names). */
export function parseDynamicSlotId(slotId: string): ParsedDynamicSlot | null {
  const colonIdx = slotId.indexOf(":");
  if (colonIdx <= 0) return null;
  const rawPrefix = slotId.slice(0, colonIdx).trim();
  const rest = slotId.slice(colonIdx + 1).trim();
  const slashIdx = rest.indexOf("/");
  if (slashIdx <= 0) return null;
  const providerId = rest.slice(0, slashIdx).trim();
  const modelId = rest.slice(slashIdx + 1).trim();
  if (!rawPrefix || !providerId || !modelId) return null;

  const prefixMap: Record<string, string> = {
    dsh: "deepseek_harness",
    deepseek_harness: "deepseek_harness",
    openai: "openai_compatible",
    openai_compatible: "openai_compatible",
    claude: "claude_code",
    claude_code: "claude_code",
    codex: "codex_cli",
    codex_cli: "codex_cli",
  };
  const platform = prefixMap[rawPrefix];
  if (!platform) return null;
  return { platform, providerId, modelId };
}

export function buildAdapterForSlot(slot: ExecutorSlot, mcpCaller: McpToolCaller): HarnessAdapter {
  if (slot.kind === "mock") {
    return new MockAdapter({ mcpCaller });
  }
  if (slot.kind === "harness_cli") {
    if (slot.harness_type === "deepseek_harness") {
      return new DeepSeekHarnessAdapter(slot);
    }
    if (slot.harness_type === "codex_cli") {
      if (slot.extra_args.includes("--use-exec")) {
        return new CodexCliAdapter(slot);
      }
      return new CodexAppServerAdapter(slot);
    }
    throw new Error(`Unsupported harness_type: ${slot.harness_type}`);
  }
  if (slot.kind === "openai_compatible") {
    return new OpenAICompatibleAdapter({ slot, mcpCaller });
  }
  throw new Error(`Unknown slot kind`);
}

export class AdapterRouter implements HarnessAdapter {
  private readonly adapters: Map<string, HarnessAdapter>;
  private readonly agentSlotMap: Map<string, string>;
  private readonly defaultSlotId: string;
  private readonly tokenToAdapter = new Map<string, HarnessAdapter>();

  constructor(options: {
    adaptersBySlot: ReadonlyMap<string, HarnessAdapter> | Readonly<Record<string, HarnessAdapter>>;
    agentSlotMap: ReadonlyMap<string, string> | Readonly<Record<string, string>>;
    defaultSlotId?: string;
  }) {
    this.adapters =
      options.adaptersBySlot instanceof Map
        ? new Map(options.adaptersBySlot)
        : new Map(Object.entries(options.adaptersBySlot));
    this.agentSlotMap =
      options.agentSlotMap instanceof Map
        ? new Map(options.agentSlotMap)
        : new Map(Object.entries(options.agentSlotMap));
    this.defaultSlotId = options.defaultSlotId ?? "default-mock";
  }

  registerAgentSlot(agentId: string, slotId: string, adapter?: HarnessAdapter): void {
    this.agentSlotMap.set(agentId, slotId);
    if (adapter && !this.adapters.has(slotId)) {
      this.adapters.set(slotId, adapter);
    }
  }

  resolveAdapter(agentId: string): HarnessAdapter {
    const slotId = this.agentSlotMap.get(agentId) ?? this.defaultSlotId;
    const adapter = this.adapters.get(slotId) ?? this.adapters.get(this.defaultSlotId);
    if (!adapter) {
      throw new Error(`No HarnessAdapter registered for agent=${agentId}, slot=${slotId}`);
    }
    return adapter;
  }

  get capabilities(): AdapterCapabilities {
    const caps = [...this.adapters.values()].map((a) => a.capabilities);
    return {
      supportsResume: caps.some((c) => c.supportsResume),
      supportsMcpInjection: caps.length === 0 ? true : caps.every((c) => c.supportsMcpInjection),
      supportsPermissionHook: caps.some((c) => c.supportsPermissionHook),
      reportsUsage: caps.some((c) => c.reportsUsage),
      supportsSandbox: caps.some((c) => c.supportsSandbox),
    };
  }

  async *startTurn(
    ctx: WakeupContextPack,
    worktree: string,
    mcpEndpoint: string,
    policy: SecurityPolicy,
  ): AsyncIterable<NormalizedEvent> {
    const adapter = this.resolveAdapter(ctx.agentId);
    this.tokenToAdapter.set(ctx.turnToken, adapter);
    try {
      for await (const ev of adapter.startTurn(ctx, worktree, mcpEndpoint, policy)) {
        yield ev;
      }
    } finally {
      this.tokenToAdapter.delete(ctx.turnToken);
    }
  }

  async cancel(runToken: string): Promise<void> {
    const adapter = this.tokenToAdapter.get(runToken);
    if (adapter) {
      await adapter.cancel(runToken);
    }
  }

  async steerTurn(runId: string, agentId: string, guidance: string): Promise<boolean> {
    const adapter = this.resolveAdapter(agentId);
    if (typeof adapter.steerTurn === "function") {
      return adapter.steerTurn(runId, agentId, guidance);
    }
    return false;
  }

  async dispose(): Promise<void> {
    const unique = new Set(this.adapters.values());
    for (const adapter of unique) {
      if (typeof adapter.dispose === "function") {
        await adapter.dispose();
      }
    }
  }

  async healthcheck(): Promise<boolean> {
    for (const adapter of this.adapters.values()) {
      if (!(await adapter.healthcheck())) return false;
    }
    return true;
  }
}
