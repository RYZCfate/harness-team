/** White-box discussion & governance timeline Markdown renderer. */

import type { StateRepository } from "../storage/index.js";

export function renderWhiteboxTimelineMarkdown(store: StateRepository, runId: string): string {
  const run = store.getRun(runId);
  const agents = store.listAgents(runId);
  const modules = store.listModules(runId);
  const threads = store.listThreads(runId);
  const decisions = store.listOpenDecisions(runId);
  const revisions = store.listRevisions(runId);

  const lines: string[] = [
    `# AI Team 实时协作白盒时间线 (${run.runId})`,
    "",
    `- **目标**: ${run.goal}`,
    `- **状态**: \`${run.status}\` | **契约代际**: v${run.contractEpoch} | **集成分支**: \`${run.integrationBranch}\``,
    `- **累计消耗**: ${run.totalTokens} tokens / $${run.totalCostUsd.toFixed(4)}`,
    "",
    "## 成员与边界",
  ];

  for (const ag of agents) {
    lines.push(
      `- \`${ag.agentId}\` (${ag.role}, state=\`${ag.state}\`, module=\`${ag.moduleId ?? "global"}\`, scope=\`${ag.writeScope.join(", ") || "read-only"}\`)`,
    );
  }

  if (modules.length > 0) {
    lines.push("", "## 模块划分");
    for (const m of modules) {
      lines.push(
        `- **${m.moduleId}** (${m.name}): write=\`${m.writeScope.join(", ")}\`, contracts=\`${m.contractPaths.join(", ") || "-"}\``,
      );
    }
  }

  if (decisions.length > 0) {
    lines.push("", "## 待人类拍板事项");
    for (const d of decisions) {
      lines.push(
        `- **[${d.decisionId}]** (${d.triggerReason}) ${d.title}: ${d.summary} | 选项: ${d.options.join(" / ")}`,
      );
    }
  }

  lines.push("", "## 实时讨论串");
  if (threads.length === 0) {
    lines.push("（暂无讨论记录）");
  }
  for (const th of threads) {
    lines.push(
      `### [${th.threadId}] ${th.topic} (\`${th.state}\`, round ${th.debateRound}/${th.maxRounds})`,
    );
    const msgs = store.listThreadMessages(th.threadId);
    for (const m of msgs) {
      const stance = m.stance ? `/${m.stance}` : "";
      lines.push(`- **${m.senderId}** (v${m.basedOnRevId}, ${m.kind}${stance}): ${m.content}`);
    }
  }

  if (revisions.length > 0) {
    lines.push("", "## 已合入版本");
    for (const r of revisions) {
      lines.push(`- **v${r.revId}** \`${r.gitSha.slice(0, 8)}\` (${r.sourceAgentId ?? "system"}): ${r.summary}`);
    }
  }

  return `${lines.join("\n")}\n`;
}
