import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { MockAdapter } from "../../src/adapters/index.js";
import { GitRunner, removeDirRecursive } from "../../src/git-plane/index.js";
import { LayeredConfigStore, TeamOrchestrator } from "../../src/runtime/index.js";
import { createTempDir } from "../helpers/git-fixture.js";

const dirsToClean: string[] = [];
const orchestratorsToClose: TeamOrchestrator[] = [];

afterEach(async () => {
  while (orchestratorsToClose.length > 0) {
    await orchestratorsToClose.pop()!.closeAll();
  }
  while (dirsToClean.length > 0) {
    removeDirRecursive(dirsToClean.pop()!);
  }
});

/** Build a realistic 32-file multi-module repository with shared utilities and hidden tests. */
async function createThirtyTwoFileRepo(): Promise<{ dir: string; runner: GitRunner }> {
  const dir = createTempDir("repo-32files");
  dirsToClean.push(dir);
  const runner = new GitRunner();

  await runner.run(["init", "-b", "main"], { cwd: dir });
  await runner.run(["config", "user.name", "Acceptance User"], { cwd: dir });
  await runner.run(["config", "user.email", "accept@local.invalid"], { cwd: dir });

  const files: Record<string, string> = {
    "AGENTS.md": "# Multi-module repo rules\n",
    "contracts/api.md": "# Cross-module contracts\n",
    "src/shared/format.js": "export function fmtCurrency(cents) { return `$${(cents / 100).toFixed(2)}`; }\n",
    "src/shared/strings.js": "export function cleanText(s) { return String(s ?? '').trim(); }\n",
    "src/shared/clock.js": "export function nowEpoch() { return 1700000000; }\n",
    "src/shared/index.js": 'export * from "./format.js";\nexport * from "./strings.js";\nexport * from "./clock.js";\n',
    "src/auth/index.js":
      'import { cleanText } from "../shared/index.js";\nexport function authenticate(u) { return cleanText(u).length > 0; }\n',
    "src/billing/index.js":
      'import { fmtCurrency } from "../shared/index.js";\nexport function formatBill(cents) { return fmtCurrency(cents); }\n',
    "src/analytics/index.js":
      'import { nowEpoch } from "../shared/index.js";\nexport function trackEvent(name) { return { name, ts: nowEpoch() }; }\n',
    "tests/integration.test.mjs": [
      'import assert from "node:assert/strict";',
      'import { authenticate } from "../src/auth/index.js";',
      'import { formatBill } from "../src/billing/index.js";',
      'import { trackEvent } from "../src/analytics/index.js";',
      'assert.equal(authenticate("alice"), true);',
      'assert.equal(authenticate("   "), false);',
      'assert.equal(formatBill(1500), "$15.00");',
      'assert.equal(trackEvent("checkout").name, "checkout");',
      'console.log("32_FILE_SUITE_OK");',
      "",
    ].join("\n"),
  };

  // Populate additional realistic module files so total tracked files >= 32.
  for (let i = 1; i <= 9; i += 1) {
    files[`src/auth/helper_${i}.js`] = `export const AUTH_HELPER_${i} = ${i};\n`;
    files[`src/billing/ledger_${i}.js`] = `export const LEDGER_${i} = ${i};\n`;
  }
  for (let i = 1; i <= 4; i += 1) {
    files[`src/analytics/metric_${i}.js`] = `export const METRIC_${i} = ${i};\n`;
  }

  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, "utf8");
  }

  await runner.run(["add", "-A"], { cwd: dir });
  await runner.run(["commit", "-m", "Initial 32-file project"], { cwd: dir, withIdentity: true });
  return { dir, runner };
}

describe("Multi-module (32-file) parallel acceptance with write_guard, scope rollback & delivery", () => {
  it("runs 3 concurrent module developers sharing src/shared/ with hidden tests, rollback recovery, and clean main delivery", async () => {
    const { dir, runner } = await createThirtyTwoFileRepo();
    const trackedCount = (await runner.run(["ls-files"], { cwd: dir })).stdout
      .trim()
      .split(/\r?\n/).length;
    expect(trackedCount).toBeGreaterThanOrEqual(32);

    const cfgDir = createTempDir("repo-32-cfg");
    dirsToClean.push(cfgDir);
    const configStore = new LayeredConfigStore(cfgDir);
    configStore.applyPatch({
      roles: { architect: 1, dev_per_module: 1, qa: 0, reviewer: 0 },
      policy: {
        isolation_mode: "write_guard",
        hide_tests_from_devs: true,
        max_concurrent_agents: 3,
        require_plan_approval: false,
      },
    });

    const verifyCmd = [process.execPath, "tests/integration.test.mjs"];
    const orchestrator = new TeamOrchestrator({
      configStore,
      defaultVerificationCommand: verifyCmd,
    });
    orchestratorsToClose.push(orchestrator);

    let activeRunId = "";
    const adapter = new MockAdapter({
      mcpCaller: {
        callTool: (tok, name, args) =>
          orchestrator.getSession(activeRunId).mcpServer.callTool(tok, name, args),
      },
    });

    adapter.registerAgentTurns("architect-1", [
      async (turn) => {
        const res = await turn.callTool("propose_plan", {
          summary: "Parallel 3-module feature delivery",
          modules: [
            { module_id: "auth", name: "Auth", write_scope: ["src/auth/**"] },
            { module_id: "billing", name: "Billing", write_scope: ["src/billing/**"] },
            { module_id: "analytics", name: "Analytics", write_scope: ["src/analytics/**"] },
          ],
          initial_tickets: [
            { module_id: "auth", title: "Enhance auth", objective: "Add role helper" },
            { module_id: "billing", title: "Enhance billing", objective: "Add tax helper" },
            { module_id: "analytics", title: "Enhance analytics", objective: "Add event tag" },
          ],
        });
        expect(res.code).toBe("PLAN_APPROVED_SPAWNED");
      },
    ]);

    adapter.registerAgentTurns("dev-auth-1", [
      async (turn) => {
        // Shared utilities are visible; tests/ is hidden!
        expect(fs.existsSync(path.join(turn.worktree, "src/shared/strings.js"))).toBe(true);
        expect(fs.existsSync(path.join(turn.worktree, "tests/integration.test.mjs"))).toBe(false);
        const tid = turn.ctx.activeTickets[0]!.ticketId;
        turn.writeFile("src/auth/role.js", 'export const DEFAULT_ROLE = "member";\n');
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: tid,
          summary: "Add auth role constant",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("QUEUED_FOR_MERGE");
      },
    ]);

    let billingRolledBackOnce = false;
    adapter.registerAgentTurns("dev-billing-1", [
      async (turn) => {
        const tid = turn.ctx.activeTickets[0]!.ticketId;
        // Fault injection: dev-billing-1 tries to edit shared file outside write_scope -> rolled back!
        turn.writeFile("src/shared/format.js", "// unauthorized shared edit\n");
        const badSub = await turn.callTool("submit_work", {
          ticket_id: tid,
          summary: "Bad out-of-scope edit",
          verification_ref: "V-fake",
        });
        expect(badSub.code).toBe("SCOPE_VIOLATION_ROLLED_BACK");
        billingRolledBackOnce = true;

        // Now comply strictly within src/billing/**
        turn.writeFile("src/billing/tax.js", "export function taxCents(c) { return Math.round(c * 0.1); }\n");
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const okSub = await turn.callTool("submit_work", {
          ticket_id: tid,
          summary: "Add billing tax helper",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(okSub.code).toBe("QUEUED_FOR_MERGE");
      },
    ]);

    adapter.registerAgentTurns("dev-analytics-1", [
      async (turn) => {
        const tid = turn.ctx.activeTickets[0]!.ticketId;
        turn.writeFile("src/analytics/tags.js", 'export const SOURCE = "web";\n');
        const ver = await turn.callTool("run_verification", { mode: "unit" });
        expect(ver.ok).toBe(true);
        const sub = await turn.callTool("submit_work", {
          ticket_id: tid,
          summary: "Add analytics source tag",
          verification_ref: String(ver.data.verification_ref),
        });
        expect(sub.code).toBe("QUEUED_FOR_MERGE");
      },
    ]);

    const started = await orchestrator.startRun({
      goal: "Parallel 3-module upgrade on 32-file repo",
      repoRoot: dir,
      adapterOverride: adapter,
      autoDrain: false,
    });
    activeRunId = started.run.runId;
    await orchestrator.getSession(activeRunId).scheduler.runUntilIdle();

    const snap = orchestrator.getSnapshot(activeRunId);
    expect(billingRolledBackOnce).toBe(true);
    expect(snap.tickets.every((t) => t.state === "Merged")).toBe(true);
    // 1 initial baseline revision + 3 merged feature revisions = 4 total
    expect(snap.revisions).toHaveLength(4);

    // Explicit human delivery to main
    const { snapshot: delivered } = await orchestrator.deliverToMain(activeRunId);
    expect(delivered.run.status).toBe("delivered");
    expect(fs.existsSync(path.join(dir, "src/auth/role.js"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "src/billing/tax.js"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "src/analytics/tags.js"))).toBe(true);

    // Verify full integration test suite passes directly on delivered main branch!
    const testExit = await new Promise<number>((resolve) => {
      const p = spawn(process.execPath, ["tests/integration.test.mjs"], {
        cwd: dir,
        shell: false,
        windowsHide: true,
      });
      p.once("close", (c) => resolve(c ?? -1));
    });
    expect(testExit).toBe(0);
  });
});
