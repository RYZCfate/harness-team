import { describe, expect, it } from "vitest";

import {
  DeepSeekHarnessAdapter,
  buildDshPatchYaml,
  normalizeDshJsonEvent,
} from "../../src/adapters/index.js";
import {
  SlidingWindowRateLimiter,
  detectWaitCycle,
  shouldIncrementDebateRound,
  validateAgentTransition,
  validateTicketTransition,
} from "../../src/bus/index.js";
import {
  ExternalMcpServerSchema,
  HarnessCliSlotSchema,
  InvalidTransitionError,
  RateLimitError,
  UnauthorizedTokenError,
  type MessageRecord,
  type WaitEdgeRecord,
  type WakeupContextPack,
} from "../../src/domain/index.js";
import { TurnTokenRegistry } from "../../src/mcp/index.js";

describe("state machine transitions & safety guards", () => {
  it("validates legal agent/ticket transitions and rejects illegal jumps", () => {
    expect(validateAgentTransition("Idle", "Working")).toBe("Working");
    expect(() => validateAgentTransition("Idle", "Waiting")).toThrow(InvalidTransitionError);

    expect(validateTicketTransition("Open", "In_Progress")).toBe("In_Progress");
    expect(() => validateTicketTransition("Merged", "In_Progress")).toThrow(InvalidTransitionError);
  });

  it("detects self-loops, 2-node, and 3-node DFS wait cycles while permitting DAGs", () => {
    const mkEdge = (edgeId: number, waiter: string, target: string): WaitEdgeRecord => ({
      edgeId,
      runId: "r1",
      waiterAgentId: waiter,
      targetAgentId: target,
      threadId: "th-1",
      state: "active",
      createdAt: "2026-01-01T00:00:00Z",
      resolvedAt: null,
    });

    expect(detectWaitCycle([], "dev-1", "dev-1")).toEqual(["dev-1", "dev-1"]);
    expect(detectWaitCycle([mkEdge(1, "a", "b")], "b", "c")).toBeNull();
    expect(detectWaitCycle([mkEdge(1, "a", "b")], "b", "a")).toEqual(["b", "a", "b"]);
    expect(detectWaitCycle([mkEdge(1, "a", "b"), mkEdge(2, "b", "c")], "c", "a")).toEqual([
      "c",
      "a",
      "b",
      "c",
    ]);
  });

  it("increments debate round only when opposing participant disagrees", () => {
    const msg = (senderId: string, stance: "proposal" | "disagree" | "agree"): MessageRecord => ({
      msgId: 1,
      threadId: "th-1",
      runId: "r1",
      senderId,
      recipientId: null,
      kind: "reply",
      stance,
      content: "text",
      basedOnRevId: 0,
      commitSha: null,
      isRead: false,
      createdAt: "2026-01-01T00:00:00Z",
    });

    expect(shouldIncrementDebateRound([msg("a", "proposal")], "b", "disagree")).toBe(true);
    expect(shouldIncrementDebateRound([msg("a", "disagree")], "a", "disagree")).toBe(false);
    expect(shouldIncrementDebateRound([msg("a", "proposal")], "b", "agree")).toBe(false);
  });

  it("enforces sliding-window rate limits and recovers after window expiry", () => {
    let nowMs = 1000;
    const limiter = new SlidingWindowRateLimiter({
      maxCalls: 2,
      windowSeconds: 10,
      clock: () => nowMs,
    });

    limiter.checkAndRecord("dev-1");
    limiter.checkAndRecord("dev-1");
    expect(() => limiter.checkAndRecord("dev-1")).toThrow(RateLimitError);

    nowMs += 11_000;
    expect(() => limiter.checkAndRecord("dev-1")).not.toThrow();
  });

  it("enforces TurnTokenRegistry issuance, resolution, revocation, and TTL expiry", () => {
    let nowMs = 1000;
    const reg = new TurnTokenRegistry({ defaultTtlSeconds: 60, clockMs: () => nowMs });
    const tok = reg.issue({ runId: "r1", agentId: "dev-1", role: "developer" });

    expect(reg.resolve(`Bearer ${tok}`).agentId).toBe("dev-1");
    expect(() => reg.resolve("invalid-token")).toThrow(UnauthorizedTokenError);

    nowMs += 61_000;
    expect(() => reg.resolve(tok)).toThrow(UnauthorizedTokenError);

    const tok2 = reg.issue({ runId: "r1", agentId: "dev-1", role: "developer" });
    reg.revoke(tok2);
    expect(() => reg.resolve(tok2)).toThrow(UnauthorizedTokenError);
  });
});

describe("DeepSeekHarnessAdapter patch generation, incremental --session-id & NDJSON parsing", () => {
  it("builds Cordis patch YAML disabling native subagents and mounting role MCP servers", () => {
    const extraSrv = ExternalMcpServerSchema.parse({
      server_id: "playwright",
      transport: "stdio",
      command: "npx",
      args: ["@playwright/mcp@latest"],
      env_refs: { PW_KEY: "env:TEST_PW_KEY" },
    });

    const yaml = buildDshPatchYaml({
      model: "deepseek-reasoner",
      useApiKeyProvider: false,
      mcpEndpoint: "http://127.0.0.1:43210/mcp",
      turnToken: "tok-secret-123",
      extraMcpServers: [extraSrv],
      enabledHostPlugins: ["subagent", "web-search"],
      sourceEnv: { TEST_PW_KEY: "resolved-pw-val" },
    });

    // Native subagent MUST remain disabled even if listed in enabledHostPlugins.
    expect(yaml).toContain("- id: subagent\n  disabled: true");
    expect(yaml).not.toContain("- id: subagent\n  disabled: false");
    // Legitimate host plugin enabled.
    expect(yaml).toContain("- id: web-search\n  disabled: false");
    // Internal bus MCP & role external MCP both mounted.
    expect(yaml).toContain('url: "http://127.0.0.1:43210/mcp"');
    expect(yaml).toContain("playwright:");
    expect(yaml).toContain('"resolved-pw-val"');
  });

  it("uses --session-id and compact incremental prompt on subsequent turns", () => {
    const slot = HarnessCliSlotSchema.parse({
      kind: "harness_cli",
      slot_id: "dsh-1",
      harness_type: "deepseek_harness",
      command: "dsh",
      model: "deepseek-reasoner",
    });
    const adapter = new DeepSeekHarnessAdapter(slot);

    const baseCtx: WakeupContextPack = {
      runId: "r1",
      goal: "Build app",
      agentId: "dev-auth-1",
      role: "developer",
      roleTitle: "",
      roleInstructions: "",
      moduleId: "auth",
      turnToken: "tok-1",
      nativeSessionId: null,
      writeScope: ["src/auth/**"],
      readContracts: ["contracts/api.md"],
      frozenPaths: ["contracts/**", "tests/**"],
      equippedMcpServers: [],
      equippedSkills: [],
      requiredToolPrefixes: [],
      integrationRevId: 1,
      integrationSha: "a".repeat(40),
      contractEpoch: 1,
      contractEpochChanged: false,
      handoffNotes: "",
      unreadMessages: [],
      threadHistories: [],
      activeTickets: [],
      lastFailureLogTail: "",
      humanDirective: "",
    };

    const firstArgs = adapter.buildCliArgs(baseCtx, "/tmp/p.yml");
    expect(firstArgs).not.toContain("--session-id");
    expect(firstArgs.at(-1)).toContain("=== 1. ROLE CHARTER & CONSTRAINTS ===");

    const secondArgs = adapter.buildCliArgs({ ...baseCtx, nativeSessionId: "sess-abc" }, "/tmp/p.yml");
    expect(secondArgs).toContain("--session-id");
    expect(secondArgs).toContain("sess-abc");
    expect(secondArgs.at(-1)).toContain("=== INCREMENTAL WAKEUP");
    expect(secondArgs.at(-1)).not.toContain("=== 1. ROLE CHARTER & CONSTRAINTS ===");
  });

  it("normalizes DSH NDJSON stream events and redacts secrets in error payloads", () => {
    const sessEv = normalizeDshJsonEvent({ type: "session", sessionId: "s-1", cwd: "/repo" });
    expect(sessEv?.data.native_session_id).toBe("s-1");

    const usageEv = normalizeDshJsonEvent({
      type: "status",
      phase: "step_end",
      usage: { totalTokens: 512, inputTokens: 400, outputTokens: 112 },
    });
    expect(usageEv?.kind).toBe("usage");
    expect(usageEv?.tokens).toBe(512);

    const errEv = normalizeDshJsonEvent({
      type: "final",
      reason: { kind: "error", error: { msg: "bad key sk-1234567890abcdefghijklmnop" } },
    });
    expect(errEv?.kind).toBe("error");
    expect(errEv?.summary).not.toContain("sk-1234567890");
    expect(errEv?.summary).toContain("[REDACTED_SECRET]");

    const toolEv = normalizeDshJsonEvent({
      type: "tool_call",
      callId: "call_1",
      tool: "mcp__playwright__navigate",
      input: { url: "http://127.0.0.1:3000" },
    });
    expect(toolEv?.kind).toBe("tool_call");
    expect(toolEv?.data.tool).toBe("mcp__playwright__navigate");

    const resEv = normalizeDshJsonEvent({
      type: "tool_result",
      callId: "call_1",
      status: "error",
    });
    expect(resEv?.data.is_error).toBe(true);
  });
});
