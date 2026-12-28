import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { CodexPluginMcpServer, renderCodexLiveRoomHtml } from "../../src/codex-plugin/index.js";
import { GitRunner, removeDirRecursive } from "../../src/git-plane/index.js";
import {
  LayeredConfigStore,
  TeamOrchestrator,
  detectProjectVerificationCommand,
  summarizeRunSnapshot,
} from "../../src/runtime/index.js";
import { createTempDir } from "../helpers/git-fixture.js";

const dirsToClean: string[] = [];
const orchestrators: TeamOrchestrator[] = [];

afterEach(async () => {
  while (orchestrators.length > 0) {
    await orchestrators.pop()!.closeAll();
  }
  while (dirsToClean.length > 0) {
    removeDirRecursive(dirsToClean.pop()!);
  }
});

async function initBareGitRepo(prefix: string): Promise<string> {
  const dir = createTempDir(prefix);
  dirsToClean.push(dir);
  const git = new GitRunner();
  await git.run(["init", "-b", "main"], { cwd: dir });
  await git.run(["config", "user.name", "Test Bot"], { cwd: dir });
  await git.run(["config", "user.email", "test@example.com"], { cwd: dir });
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src", "app.ts"), "export const v = 1;\n", "utf8");
  await git.run(["add", "-A"], { cwd: dir });
  await git.run(["commit", "-m", "initial"], { cwd: dir });
  return dir;
}

describe("Product-first P0/P1/P2 closure", () => {
  it("P0-1: auto-selects signed-in host model on first launch without overwriting saved config", () => {
    const fakeHome = createTempDir("fake-home");
    const cfgDir = createTempDir("first-launch-cfg");
    dirsToClean.push(fakeHome, cfgDir);

    // Boundary case: no host config -> returns null cleanly
    const emptyStore = new LayeredConfigStore(cfgDir);
    expect(
      emptyStore.ensureHostDefaultModel("codex_cli", {
        homeDir: fakeHome,
        sourceEnv: { CODEX_HOME: path.join(fakeHome, ".codex") },
      }),
    ).toBeNull();

    // Signed-in Codex config -> auto-binds real model on first launch
    fs.mkdirSync(path.join(fakeHome, ".codex"), { recursive: true });
    fs.writeFileSync(
      path.join(fakeHome, ".codex", "config.toml"),
      'model_provider = "openai"\nmodel = "gpt-5.4"\n',
      "utf8",
    );
    const picked = emptyStore.ensureHostDefaultModel("codex_cli", {
      homeDir: fakeHome,
      sourceEnv: { CODEX_HOME: path.join(fakeHome, ".codex") },
    });
    expect(picked).toBe("codex:openai/gpt-5.4");
    expect(emptyStore.loadProfile().models.default_slot_id).toBe("codex:openai/gpt-5.4");

    // Existing saved config is respected and never overwritten
    emptyStore.applyPatch({ models: { default_slot_id: "default-mock" } }, { scope: "global" });
    expect(
      emptyStore.ensureHostDefaultModel("codex_cli", {
        homeDir: fakeHome,
        sourceEnv: { CODEX_HOME: path.join(fakeHome, ".codex") },
      }),
    ).toBeNull();
    expect(emptyStore.loadProfile().models.default_slot_id).toBe("default-mock");
  });

  it("P0-2: detects single-level workspace tests (ts/package.json) and transparently warns when none exist", async () => {
    const monorepo = createTempDir("monorepo-detect");
    dirsToClean.push(monorepo);
    fs.mkdirSync(path.join(monorepo, "ts"), { recursive: true });
    fs.writeFileSync(path.join(monorepo, "ts", "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n", "utf8");
    fs.writeFileSync(
      path.join(monorepo, "ts", "package.json"),
      JSON.stringify({ name: "sub", scripts: { test: "vitest run" } }),
      "utf8",
    );
    const detected = detectProjectVerificationCommand(monorepo);
    expect(detected?.detectedFrom).toBe("ts/package.json#scripts.test");
    expect(detected?.command.slice(1)).toEqual(["--dir", "ts", "test"]);

    // Repo with NO test command at all -> explicit warning, never silent false green!
    const noTestRepo = await initBareGitRepo("no-test-repo");
    const cfgDir = createTempDir("no-test-cfg");
    dirsToClean.push(cfgDir);
    const orch = new TeamOrchestrator({ configStore: new LayeredConfigStore(cfgDir) });
    orchestrators.push(orch);

    const snap = await orch.startRun({
      goal: "Update app",
      repoRoot: noTestRepo,
      autoDrain: false,
      startHttpMcp: false,
    });
    expect(snap.verification?.configured).toBe(false);
    expect(summarizeRunSnapshot(snap)).toContain("未自动检测到项目测试命令");
  });

  it("P0-4 + P1-2 + P2: PR summary diff, threadless broadcast interject, and inline plan_approval overrides", async () => {
    const repo = await initBareGitRepo("pr-diff-repo");
    const cfgDir = createTempDir("pr-diff-cfg");
    dirsToClean.push(cfgDir);
    const store = new LayeredConfigStore(cfgDir);
    const orch = new TeamOrchestrator({ configStore: store });
    orchestrators.push(orch);
    const server = new CodexPluginMcpServer({ configStore: store, orchestrator: orch });

    try {
      const snap0 = await orch.startRun({
        goal: "Build auth feature",
        repoRoot: repo,
        autoDrain: false,
        startHttpMcp: false,
      });

      // P1-2: Broadcast interject works even when zero discussion threads exist!
      expect(snap0.threads).toHaveLength(0);
      const steerRes = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "ai_team_interject",
          arguments: { run_id: snap0.run.runId, content: "请保持 API 向后兼容" },
        },
      });
      expect((steerRes?.result as Record<string, unknown>).isError).toBe(false);
      const afterSteer = orch.getSnapshot(snap0.run.runId);
      expect(afterSteer.threads.some((t) => t.topic.includes("全队广播"))).toBe(true);

      // P2: Plan approval inline module_overrides spawns 2 devs for `auth` and applies verification_command
      const session = orch.getSession(snap0.run.runId);
      session.store.upsertModule({
        runId: snap0.run.runId,
        moduleId: "auth",
        name: "认证模块",
        writeScope: ["src/**"],
        contractPaths: [],
        actor: "architect-1",
      });
      session.store.createHumanDecision({
        decisionId: "D-PLAN-99",
        runId: snap0.run.runId,
        triggerReason: "plan_approval",
        targetType: "run",
        targetId: snap0.run.runId,
        title: "Approve Architecture & Dynamic Module Plan",
        summary: "单模块认证开发",
        options: ["approve_plan", "reject_plan"],
        evidence: { initial_tickets: [] },
        actor: "architect-1",
      });

      const approved = await orch.resolveDecision({
        runId: snap0.run.runId,
        decisionId: "D-PLAN-99",
        chosenOption: "approve_plan",
        moduleOverrides: { auth: 2 },
        verificationCommand: "node -e \"process.exit(0)\"",
        autoDrain: false,
      });
      expect(approved.agents.filter((a) => a.moduleId === "auth")).toHaveLength(2);
      expect(approved.verification?.configured).toBe(true);
      expect(approved.verification?.command).toContain("process.exit(0)");

      // P0-4: PR-style summary diff (`main...team/integration`)
      const wtPath = approved.agents.find((a) => a.agentId === "dev-auth-1")!.worktreePath!;
      fs.writeFileSync(path.join(wtPath, "src", "app.ts"), "export const v = 2;\nexport const ok = true;\n", "utf8");
      await session.runner.run(["add", "src/app.ts"], { cwd: wtPath });
      await session.runner.run(["commit", "-m", "feat: bump v2"], { cwd: wtPath, withIdentity: true });
      const devSha = await session.runner.revParse(wtPath, "HEAD");
      await session.runner.run(["update-ref", "refs/heads/team/integration", devSha], { cwd: repo });

      const diffResp = await server.handleJsonRpc({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "ai_team_diff",
          arguments: { run_id: snap0.run.runId, revision_id: "summary" },
        },
      });
      const sc = (diffResp?.result as { structuredContent: Record<string, unknown> }).structuredContent;
      expect(sc.ok).toBe(true);
      expect(sc.files_changed).toEqual(["src/app.ts"]);
      expect(sc.insertions).toBe(2);
      expect(sc.deletions).toBe(1);
      expect(String(sc.diff)).toContain("+export const ok = true;");
    } finally {
      await server.close();
    }
  });

  it("P1-1: embeds 3-second presets, Mock 1-click switch, PR diff & global steer in Codex UI HTML", () => {
    const html = renderCodexLiveRoomHtml();
    expect(html).toContain('data-preset="lite"');
    expect(html).toContain('data-preset="standard"');
    expect(html).toContain('data-preset="strict"');
    expect(html).toContain("data-use-real-model");
    expect(html).toContain("btn-summary-diff");
    expect(html).toContain("btn-team-steer");
    expect(html).toContain("data-plan-mod");
    expect(html).toContain("data-plan-verify");
  });
});
