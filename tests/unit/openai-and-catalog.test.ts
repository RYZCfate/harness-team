import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  OpenAICompatibleAdapter,
  collectModelCatalog,
  parseDynamicSlotId,
} from "../../src/adapters/index.js";
import {
  OpenAICompatibleSlotSchema,
  type McpToolResponse,
  type SecurityPolicy,
  type WakeupContextPack,
} from "../../src/domain/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import { createTempDir } from "../helpers/git-fixture.js";

describe("OpenAICompatibleAdapter & cross-platform ModelCatalog parity", () => {
  it("parses both Python v1.2 short prefixes (dsh:/openai:) and full platform prefixes", () => {
    expect(parseDynamicSlotId("dsh:deepseek-account/DeepSeek-V4-Pro")).toEqual({
      platform: "deepseek_harness",
      providerId: "deepseek-account",
      modelId: "DeepSeek-V4-Pro",
    });
    expect(parseDynamicSlotId("openai:my-api/gpt-4.1")).toEqual({
      platform: "openai_compatible",
      providerId: "my-api",
      modelId: "gpt-4.1",
    });
    expect(parseDynamicSlotId("deepseek_harness:deepseek-account/DeepSeek-V4.1-Flash")).toEqual({
      platform: "deepseek_harness",
      providerId: "deepseek-account",
      modelId: "DeepSeek-V4.1-Flash",
    });
  });

  it("executes OpenAICompatibleAdapter tool-calling loop and enforces write_scope boundary", async () => {
    const wt = createTempDir("openai-wt");
    try {
      const slot = OpenAICompatibleSlotSchema.parse({
        kind: "openai_compatible",
        slot_id: "api-1",
        base_url: "https://api.example.invalid/v1",
        model: "deepseek-reasoner",
        api_key_ref: "env:TEST_OPENAI_KEY",
      });

      const mcpCalls: string[] = [];
      let callCount = 0;
      const fakeFetch: typeof fetch = async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              usage: { total_tokens: 120 },
              choices: [
                {
                  message: {
                    role: "assistant",
                    tool_calls: [
                      {
                        id: "tc-bad",
                        type: "function",
                        function: {
                          name: "write_workspace_file",
                          arguments: JSON.stringify({ path: "tests/cheat.js", content: "hack" }),
                        },
                      },
                      {
                        id: "tc-ok",
                        type: "function",
                        function: {
                          name: "write_handoff",
                          arguments: JSON.stringify({ summary: "Done via OpenAI API" }),
                        },
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ choices: [{ message: { content: "done" } }] }), {
          status: 200,
        });
      };

      const adapter = new OpenAICompatibleAdapter({
        slot,
        sourceEnv: { TEST_OPENAI_KEY: "dummy-runtime-key" },
        fetchImpl: fakeFetch,
        mcpCaller: {
          callTool: async (_tok, name): Promise<McpToolResponse> => {
            mcpCalls.push(name);
            return { ok: true, code: "HANDOFF_SAVED", data: {}, directive: "EXIT_TURN" };
          },
        },
      });

      const ctx: WakeupContextPack = {
        runId: "r1",
        goal: "Test API adapter",
        agentId: "dev-1",
        role: "developer",
        roleTitle: "",
        roleInstructions: "",
        moduleId: "auth",
        turnToken: "tok",
        nativeSessionId: null,
        writeScope: ["src/auth/**"],
        readContracts: [],
        frozenPaths: ["tests/**"],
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
      for await (const ev of adapter.startTurn(ctx, wt, "in-process://mcp", policy)) {
        events.push(ev);
      }
      expect(events.some((e) => e.summary.includes("write_workspace_file denied"))).toBe(true);
      expect(mcpCalls).toEqual(["write_handoff"]);
      expect(events.some((e) => e.kind === "usage" && e.tokens === 120)).toBe(true);
      expect(events.at(-1)?.kind).toBe("done");

      // Catalog probe test
      const catalog = await collectModelCatalog({
        slots: [slot],
        probeHttp: true,
        homeDir: path.join(wt, "empty-home"),
        sourceEnv: { TEST_OPENAI_KEY: "dummy-runtime-key" },
        fetchImpl: async () =>
          new Response(JSON.stringify({ data: [{ id: "deepseek-chat" }, { id: "deepseek-reasoner" }] }), {
            status: 200,
          }),
      });
      expect(catalog.entries.some((e) => e.slot_id === "openai:api-1/deepseek-chat")).toBe(true);
    } finally {
      removeDirRecursive(wt);
    }
  });
});
