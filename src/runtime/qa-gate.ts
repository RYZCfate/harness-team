/** Post-merge QA acceptance gate loop for TeamOrchestrator. */

import { TERMINAL_TICKET_STATES } from "../bus/index.js";
import { shortId } from "../domain/index.js";
import type { RunSession } from "./orchestrator.js";

/**
 * Drain scheduled turns & merges, then automatically trigger post-merge QA acceptance
 * whenever all feature/bug tickets have merged and configured QA/verify agents haven't
 * signed off on the latest revision yet.
 */
export async function runQaAcceptanceGate(
  session: RunSession,
  emitSnapshot: (runId: string) => void,
  maxQaCycles = 6,
): Promise<void> {
  for (let cycle = 0; cycle < maxQaCycles; cycle += 1) {
    await session.scheduler.runUntilIdle();
    const run = session.store.getRun(session.runId);
    if (run.status !== "running") return;
    if (session.store.listOpenDecisions(session.runId).length > 0) return;

    const tickets = session.store.listTickets(session.runId);
    const workTickets = tickets.filter((t) => t.kind === "feature" || t.kind === "bug");
    if (
      workTickets.length === 0 ||
      !workTickets.every((t) => TERMINAL_TICKET_STATES.has(t.state)) ||
      !workTickets.some((t) => t.state === "Merged")
    ) {
      return;
    }

    const qaAgents = session.store.listAgents(session.runId).filter((a) => a.role === "qa");
    if (qaAgents.length === 0) {
      session.store.updateRunStatus(session.runId, "awaiting_delivery", "orchestrator");
      emitSnapshot(session.runId);
      return;
    }

    const latestRev = session.store.getLatestRevision(session.runId);
    const latestRevId = latestRev?.revId ?? 1;
    const latestSha =
      latestRev?.gitSha ??
      (await session.runner.revParse(session.repoRoot, `refs/heads/${run.integrationBranch}`));

    const signedOffOnLatest = new Set<string>(
      session.store
        .listEvents(session.runId)
        .filter((e) => e.eventType === "QaSignedOff" && e.revId === latestRevId && e.agentId)
        .map((e) => e.agentId!),
    );
    const pendingQa = qaAgents.filter((a) => !signedOffOnLatest.has(a.agentId));
    if (pendingQa.length === 0) {
      session.store.updateRunStatus(session.runId, "awaiting_delivery", "orchestrator");
      emitSnapshot(session.runId);
      return;
    }

    let dispatchedAny = false;
    const revisionsSummary = session.store
      .listRevisions(session.runId)
      .slice(1)
      .map((r) => `v${r.revId} (${r.sourceAgentId ?? "dev"}): ${r.summary}`)
      .join("; ");

    for (const qa of pendingQa) {
      const existingOpen = tickets.find(
        (t) =>
          t.kind === "review" &&
          t.assigneeAgentId === qa.agentId &&
          t.basedOnRevId === latestRevId &&
          t.state !== "Merged" &&
          t.state !== "Cancelled",
      );
      if (existingOpen) continue;

      const tid = shortId("QA");
      session.store.createTicket({
        ticketId: tid,
        runId: session.runId,
        kind: "review",
        title: `QA 集成回归验收 (v${latestRevId})`,
        objective: `Verify integrated build at v${latestRevId} (${revisionsSummary || "latest merges"}). Run real tests/MCP tools; call report_bug for any defect, or call signoff_qa(ticket_id="${tid}", passed=true, summary=...) once clean.`,
        creatorAgentId: "system",
        assigneeAgentId: qa.agentId,
        basedOnRevId: latestRevId,
        basedOnSha: latestSha,
        contractEpoch: run.contractEpoch,
        state: "In_Progress",
        actor: "orchestrator",
      });
      await session.bus.openThreadAndNotify({
        kind: "review",
        topic: `QA Acceptance v${latestRevId} (${tid})`,
        relatedTicketId: tid,
        senderId: "system",
        recipientId: qa.agentId,
        messageKind: "system",
        stance: "neutral",
        content: `[${tid}] All development tickets merged through v${latestRevId}. Please run acceptance verification and call signoff_qa or report_bug.`,
        basedOnRevId: latestRevId,
        wakeTargets: [qa.agentId],
        wakeReason: `qa_acceptance:${tid}`,
        actor: "orchestrator",
      });
      dispatchedAny = true;
    }
    emitSnapshot(session.runId);
    if (!dispatchedAny) return;
  }
}
