import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { OpenAICompatibleAdapter, normalizeDshJsonEvent } from "../../src/adapters/index.js";
import {
  OpenAICompatibleSlotSchema,
  UnauthorizedTokenError,
  estimateTokenCostUsd,
  extractUsageBreakdown,
  renderDynamicTurnPrompt,
  renderStaticSystemPrompt,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../../src/domain/index.js";
import { TurnTokenRegistry } from "../../src/mcp/index.js";

const tmpDirs: string[] = [];

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
  }
});

function makePack(overrides?: Partial<WakeupContextPack>): WakeupContextPack {
  const unreadMsg = {
    msgId: 10,
    threadId: "TH-1",
    runId: "run-1",
    senderId: "architect-1",
    recipientId: "dev-auth-1",
    kind: "delegate" as const,
    stance: "proposal" as const,
    content: "请实现登录参数校验",
    basedOnRevId: 1,
    commitSha: null,
    createdAt: "2026-01-01T00:00:00Z",
  };
  return {
    runId: "run-1",
    goal: "加固登录校验",
    agentId: "dev-auth-1",
    role: "developer",
    roleTitle: "",
    roleInstructions: "",
    moduleId: "auth",
    turnToken: "tok-1",
    nativeSessionId: null,
    writeScope: ["src/auth/**"],
    readContracts: ["contracts/auth.ts"],
    frozenPaths: ["contracts/**", "tests/**"],
    equippedMcpServers: ["context7"],
    equippedSkills: [["clean-code", "Keep functions concise."]],
    requiredToolPrefixes: [],
    integrationRevId: 1,
    integrationSha: "sha-aaa",
    contractEpoch: 1,
    contractEpochChanged: false,
    handoffNotes: "",
    unreadMessages: [unreadMsg],
    threadHistories: [
      {
        threadId: "TH-1",
        topic: "登录校验",
        state: "Open",
        debateRound: 0,
        maxRounds: 3,
        foldedEarlierCount: 0,
        recentMessages: [unreadMsg],
      },
    ],
    activeTickets: [],
    lastFailureLogTail: "",
    humanDirective: "",
    ...overrides,
  };
}

describe("KV Prefix Cache & Cost Control Optimization", () => {
  it("computes accurate cache-discounted USD costs across DeepSeek, OpenAI, and unknown models", () => {
    const deepseekHit = extractUsageBreakdown(
      { prompt_cache_hit_tokens: 900_000, prompt_cache_miss_tokens: 100_000, completion_tokens: 10_000 },
      "deepseek-chat",
    );
    const deepseekMiss = extractUsageBreakdown(
      { prompt_cache_hit_tokens: 0, prompt_cache_miss_tokens: 1_000_000, completion_tokens: 10_000 },
      "deepseek-chat",
    );
    expect(deepseekHit.cachedInputTokens).toBe(900_000);
    expect(deepseekHit.costUsd).toBeLessThan(deepseekMiss.costUsd * 0.3);

    const openaiUsage = extractUsageBreakdown(
      {
        prompt_tokens: 100_000,
        completion_tokens: 2_000,
        prompt_tokens_details: { cached_tokens: 80_000 },
      },
      "gpt-5.4",
    );
    expect(openaiUsage.cachedInputTokens).toBe(80_000);
    expect(openaiUsage.costUsd).toBeGreaterThan(0);

    // DSH event normalization carries cached_input_tokens and non-zero costUsd
    const dshEv = normalizeDshJsonEvent(
      {
        type: "status",
        phase: "step_end",
        usage: { inputTokens: 20_000, cachedInputTokens: 15_000, outputTokens: 1_000, totalTokens: 21_000 },
      },
      "deepseek-reasoner",
    );
    expect(dshEv?.kind).toBe("usage");
    expect(dshEv?.costUsd).toBeGreaterThan(0);
    expect(dshEv?.data.cached_input_tokens).toBe(15_000);

    // Boundary cases: unknown model uses conservative fallback, null usage returns 0 safely
    expect(estimateTokenCostUsd({ model: "mystery-llm", inputTokens: 100_000, outputTokens: 1_000 })).toBeGreaterThan(0);
    expect(extractUsageBreakdown(null, "gpt-5.4").totalTokens).toBe(0);
  });

  it("keeps static system prompt byte-identical across turns and deduplicates unread messages from threadHistories", () => {
    const p1 = makePack({ integrationSha: "sha-111" });
    const p2 = makePack({ integrationSha: "sha-222", integrationRevId: 2 });
    expect(renderStaticSystemPrompt(p1)).toBe(renderStaticSystemPrompt(p2));

    const dyn = renderDynamicTurnPrompt(p1, true);
    const occurrences = dyn.split("请实现登录参数校验").length - 1;
    expect(occurrences).toBe(1);
  });

  it("reuses stable session tokens per agent via TurnTokenRegistry and revokes cleanly on run close", () => {
    let now = 1_000;
    const reg = new TurnTokenRegistry({ defaultTtlSeconds: 60, clockMs: () => now });
    const t1 = reg.issueOrReuseForAgent({ runId: "r1", agentId: "dev-1", role: "developer" });
    now += 30_000;
    const t2 = reg.issueOrReuseForAgent({ runId: "r1", agentId: "dev-1", role: "developer" });
    expect(t2).toBe(t1);

    expect(reg.revokeAllForRun("r1")).toBe(1);
    expect(() => reg.resolve(t1)).toThrow(UnauthorizedTokenError);
  });

  it("uses Static-First system prompt, truncates huge file reads, masks old tool outputs, and tracks cached cost in OpenAICompatibleAdapter", async () => {
    const wt = fs.mkdtempSync(path.join(os.tmpdir(), "oai-cache-wt-"));
    tmpDirs.push(wt);
    fs.mkdirSync(path.join(wt, "src", "auth"), { recursive: true });
    fs.writeFileSync(path.join(wt, "src", "auth", "huge.txt"), "A".repeat(25_000), "utf8");

    const capturedBodies: Record<string, unknown>[] = [];
    let callIdx = 0;
    const mockFetch: typeof fetch = (async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      capturedBodies.push(body);
      callIdx += 1;
      if (callIdx <= 4) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: `tc-${callIdx}`,
                      type: "function",
                      function: {
                        name: "read_workspace_file",
                        arguments: JSON.stringify({ path: "src/auth/huge.txt" }),
                      },
                    },
                  ],
                },
              },
            ],
            usage: {
              prompt_tokens: 10_000,
              completion_tokens: 100,
              total_tokens: 10_100,
              prompt_tokens_details: { cached_tokens: 8_000 },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { role: "assistant", content: "done" } }],
          usage: {
            prompt_tokens: 12_000,
            completion_tokens: 50,
            total_tokens: 12_050,
            prompt_tokens_details: { cached_tokens: 10_000 },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const slot = OpenAICompatibleSlotSchema.parse({
      kind: "openai_compatible",
      slot_id: "ds-api",
      base_url: "http://127.0.0.1:9999/v1",
      model: "deepseek-chat",
      api_key_ref: "env:DUMMY_KEY",
    });
    const adapter = new OpenAICompatibleAdapter({
      slot,
      mcpCaller: { callTool: async () => ({ ok: true, code: "OK", data: {}, directive: "CONTINUE" }) },
      fetchImpl: mockFetch,
      sourceEnv: { DUMMY_KEY: "test-key" },
    });
    const policy: SecurityPolicy = {
      worktreeRoot: wt,
      writeScope: ["src/auth/**"],
      readContracts: [],
      frozenPaths: ["tests/**"],
      disableNativeSubagents: true,
      turnTimeoutSeconds: 60,
      extraMcpServers: [],
      enabledHostPlugins: [],
      disabledHostPlugins: [],
      requiredToolPrefixes: [],
    };

    const events = [];
    for await (const ev of adapter.startTurn(makePack(), wt, "in-process://mcp", policy)) {
      events.push(ev);
    }

    // 1. Static system message contains role charter & skills (Static-First)
    const firstMsgs = capturedBodies[0]!.messages as { role: string; content: string }[];
    expect(firstMsgs[0]!.role).toBe("system");
    expect(firstMsgs[0]!.content).toContain("ROLE CHARTER & CONSTRAINTS");
    expect(firstMsgs[0]!.content).toContain("Keep functions concise.");

    // 2. Oversized 25KB file was truncated to <= 16KB + notice on first read
    const secondMsgs = capturedBodies[1]!.messages as { role: string; content: string }[];
    const firstToolRes = secondMsgs.find((m) => m.role === "tool")!;
    expect(firstToolRes.content).toContain("truncated at 16000 chars");

    // 3. Observation masking compacted earliest tool output by step 5
    const lastMsgs = capturedBodies[4]!.messages as { role: string; content: string }[];
    const maskedTool = lastMsgs.find((m) => m.role === "tool")!;
    expect(maskedTool.content).toContain("earlier tool output omitted");

    // 4. Real usage breakdown emitted with cached_input_tokens and positive costUsd
    const usageEv = events.find((e) => e.kind === "usage")!;
    expect(usageEv.costUsd).toBeGreaterThan(0);
    expect(usageEv.data.cached_input_tokens).toBe(8_000);
  });
});
