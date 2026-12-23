import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { afterEach, describe, expect, it } from "vitest";

import { CONTROL_MCP_TOOLS } from "../../src/cli/index.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import { createTempDir } from "../helpers/git-fixture.js";

const dirsToClean: string[] = [];

afterEach(() => {
  while (dirsToClean.length > 0) {
    removeDirRecursive(dirsToClean.pop()!);
  }
});

function runNodeCli(args: readonly string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: process.cwd(),
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout?.on("data", (c: Buffer) => out.push(c));
    child.stderr?.on("data", (c: Buffer) => err.push(c));
    child.once("close", (code) => {
      resolve({
        code: code ?? -1,
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
      });
    });
  });
}

describe("Universal stdio MCP (`ai-team-mcp`) & headless `ai-team` CLI", () => {
  it("speaks MCP JSON-RPC 2.0 over stdio and rejects plaintext secrets cleanly", async () => {
    const cfgDir = createTempDir("stdio-mcp-cfg");
    dirsToClean.push(cfgDir);
    const binPath = path.resolve(process.cwd(), "dist", "cli", "stdio-mcp.js");

    const child = spawn(process.execPath, [binPath, "--config-dir", cfgDir], {
      cwd: process.cwd(),
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });

    const rl = readline.createInterface({ input: child.stdout!, crlfDelay: Infinity });
    const responses: Record<string, unknown>[] = [];
    let nextResolver: ((v: Record<string, unknown>) => void) | null = null;

    rl.on("line", (line) => {
      const parsed = JSON.parse(line) as Record<string, unknown>;
      if (nextResolver) {
        const res = nextResolver;
        nextResolver = null;
        res(parsed);
      } else {
        responses.push(parsed);
      }
    });

    const sendAndWait = (payload: Record<string, unknown>): Promise<Record<string, unknown>> =>
      new Promise((resolve) => {
        if (responses.length > 0) {
          resolve(responses.shift()!);
          return;
        }
        nextResolver = resolve;
        child.stdin!.write(`${JSON.stringify(payload)}\n`);
      });

    try {
      const initRes = await sendAndWait({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-03-26" },
      });
      const initResult = initRes.result as { serverInfo: { name: string; version: string } };
      expect(initResult.serverInfo.name).toBe("ai-team-mcp");

      const listRes = await sendAndWait({ jsonrpc: "2.0", id: 2, method: "tools/list" });
      const listResult = listRes.result as { tools: { name: string }[] };
      expect(listResult.tools.map((t) => t.name)).toEqual(CONTROL_MCP_TOOLS.map((t) => t.name));

      const cfgRes = await sendAndWait({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "ai_team_configure",
          arguments: {
            scope: "global",
            policy: { isolation_mode: "strict_sparse", max_debate_rounds: 5 },
          },
        },
      });
      expect((cfgRes.result as { isError: boolean }).isError).toBe(false);

      const getRes = await sendAndWait({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "ai_team_get_config", arguments: {} },
      });
      const getText = (getRes.result as { content: { text: string }[] }).content[0]!.text;
      expect(getText).toContain("strict_sparse");

      // Failure case: plaintext API key rejected by Zod SecretRef guard.
      const badRes = await sendAndWait({
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: {
          name: "ai_team_configure",
          arguments: {
            scope: "global",
            mcp_registry: [
              {
                server_id: "leaky",
                transport: "stdio",
                command: "npx",
                env_refs: { API_KEY: "sk-1234567890abcdefghijklmnop" },
              },
            ],
          },
        },
      });
      expect((badRes.result as { isError: boolean }).isError).toBe(true);
    } finally {
      child.stdin!.end();
      rl.close();
      await new Promise<void>((resolve) => child.once("close", () => resolve()));
    }
  });

  it("runs `ai-team doctor` and `ai-team config apply/show` cleanly", async () => {
    const cfgDir = createTempDir("cli-doctor-cfg");
    dirsToClean.push(cfgDir);
    const cliPath = path.resolve(process.cwd(), "dist", "cli", "ai-team.js");

    const docRes = await runNodeCli([cliPath, "doctor", "--config-dir", cfgDir]);
    expect(docRes.code).toBe(0);
    const report = JSON.parse(docRes.stdout) as { ok: boolean; checks: { name: string; ok: boolean }[] };
    expect(report.ok).toBe(true);
    expect(report.checks.find((c) => c.name === "node_sqlite")?.ok).toBe(true);
    expect(report.checks.find((c) => c.name === "git_version")?.ok).toBe(true);

    const applyRes = await runNodeCli([
      cliPath,
      "config",
      "apply",
      "--config-dir",
      cfgDir,
      "--json",
      JSON.stringify({ roles: { qa: 2 }, policy: { budget_limit_usd: 25 } }),
    ]);
    expect(applyRes.code).toBe(0);

    const showRes = await runNodeCli([cliPath, "config", "show", "--config-dir", cfgDir]);
    expect(showRes.code).toBe(0);
    const shown = JSON.parse(showRes.stdout) as {
      effective_profile: { roles: { qa: number }; policy: { budget_limit_usd: number } };
    };
    expect(shown.effective_profile.roles.qa).toBe(2);
    expect(shown.effective_profile.policy.budget_limit_usd).toBe(25);
  });
});
