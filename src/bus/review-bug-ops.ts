/** CollaborationBus review, bug freshness triage, and QA signoff operations. */

import { RecordNotFoundError, type McpToolResponse } from "../domain/index.js";
import type { BusBase } from "./bus-base.js";

export async function handleRequestReview(
  bus: BusBase,
  input: { callerId: string; commitSha: string; summary: string; ticketId?: string | null },
): Promise<McpToolResponse> {
  const reviewers = bus.store.listAgents(bus.runId).filter((a) => a.role === "reviewer");
  if (reviewers.length === 0) {
    return {
      ok: false,
      code: "NO_REVIEWER_AVAILABLE",
      data: { error: "No reviewer agent configured" },
      directive: "CONTINUE",
    };
  }
  const reviewerId = reviewers[0]!.agentId;
  const { revId } = await bus.currentBaseline();
  const tid = bus.findActiveTicketForAgent(input.callerId, input.ticketId);
  if (tid) {
    const t = bus.ensureTicketInProgress(tid, input.callerId);
    if (t.state === "In_Progress") {
      bus.transitionTicket(tid, "In_Review", { candidateSha: input.commitSha, actor: input.callerId });
    }
  }

  const label = tid ?? input.commitSha.slice(0, 8);
  const threadId = await bus.openThreadAndNotify({
    kind: "review",
    topic: `Review ${label}: ${input.summary}`,
    relatedTicketId: tid,
    senderId: input.callerId,
    recipientId: reviewerId,
    messageKind: "review",
    stance: "proposal",
    content: `Please review ${input.commitSha.slice(0, 8)}: ${input.summary}`,
    basedOnRevId: revId,
    commitSha: input.commitSha,
    wakeTargets: [reviewerId],
    wakeReason: `review_requested:${label}`,
  });
  return {
    ok: true,
    code: "REVIEW_REQUESTED",
    data: { review_id: tid ?? threadId, thread_id: threadId, reviewer_id: reviewerId },
    directive: "CONTINUE",
  };
}

export async function handleSubmitReview(
  bus: BusBase,
  input: {
    callerId: string;
    reviewId: string;
    verdict: "approve" | "request_changes";
    comments: string;
  },
): Promise<McpToolResponse> {
  let ticket;
  try {
    ticket = bus.store.getTicket(input.reviewId);
  } catch (err) {
    if (!(err instanceof RecordNotFoundError)) throw err;
    const thread = bus.store.getThread(input.reviewId);
    if (!thread.relatedTicketId) throw err;
    ticket = bus.store.getTicket(thread.relatedTicketId);
  }

  const { revId, contractEpoch } = await bus.currentBaseline();
  if (input.verdict === "approve") {
    const owner = bus.store.getAgent(ticket.assigneeAgentId);
    if (!ticket.candidateSha || !owner.branchName) {
      return {
        ok: false,
        code: "MISSING_CANDIDATE_SHA",
        data: { ticket_id: ticket.ticketId },
        directive: "CONTINUE",
      };
    }
    const entry = await bus.enqueueTicketForMerge({
      ticketId: ticket.ticketId,
      ownerAgentId: owner.agentId,
      branchName: owner.branchName,
      candidateSha: ticket.candidateSha,
      basedOnRevId: revId,
      contractEpoch,
      actor: input.callerId,
    });
    bus.postProgressFeed({
      senderId: input.callerId,
      recipientId: owner.agentId,
      kind: "review",
      stance: "agree",
      content: `[审查通过 ${ticket.ticketId}] ${input.comments || "代码审查已通过"}，已推入隐藏验证与合入队列。`,
      basedOnRevId: revId,
      commitSha: ticket.candidateSha,
      relatedTicketId: ticket.ticketId,
    });
    return {
      ok: true,
      code: "REVIEW_APPROVED",
      data: { ticket_id: ticket.ticketId, queue_id: entry.queueId },
      directive: "CONTINUE",
    };
  }

  bus.transitionTicket(ticket.ticketId, "In_Progress", {
    failureLog: `Review changes requested by ${input.callerId}: ${input.comments}`,
    actor: input.callerId,
  });
  await bus.openThreadAndNotify({
    kind: "review",
    topic: `Changes requested on ${ticket.ticketId}`,
    relatedTicketId: ticket.ticketId,
    senderId: input.callerId,
    recipientId: ticket.assigneeAgentId,
    messageKind: "review",
    stance: "disagree",
    content: input.comments,
    basedOnRevId: revId,
    wakeTargets: [ticket.assigneeAgentId],
    wakeReason: `review_changes:${ticket.ticketId}`,
  });
  return {
    ok: true,
    code: "REVIEW_CHANGES_REQUESTED",
    data: { ticket_id: ticket.ticketId, owner: ticket.assigneeAgentId },
    directive: "CONTINUE",
  };
}

export async function handleReportBug(
  bus: BusBase,
  input: {
    callerId: string;
    targetModule: string;
    title: string;
    reproCommand: readonly string[] | string;
    log?: string;
  },
): Promise<McpToolResponse> {
  const { revId, integrationSha, contractEpoch } = await bus.currentBaseline();
  const freshness = await bus.verifier.checkBugFreshness(bus.repoRoot, {
    latestIntegrationSha: integrationSha,
    latestRevId: revId,
    reproCommand: input.reproCommand,
    timeoutSeconds: bus.profile.policy.turn_timeout_seconds,
  });

  const agents = bus.store.listAgents(bus.runId);
  const owner =
    agents.find((a) => a.role === "developer" && a.moduleId === input.targetModule) ??
    agents.find((a) => a.role === "architect") ??
    agents[0];
  if (!owner) throw new RecordNotFoundError(`No agents registered for run ${bus.runId}`);

  const reproStr =
    typeof input.reproCommand === "string" ? input.reproCommand : input.reproCommand.join(" ");
  const ticketId = bus.newId("BUG");
  bus.store.createTicket({
    ticketId,
    runId: bus.runId,
    kind: "bug",
    title: input.title,
    objective: `Fix bug in module \`${input.targetModule}\` reproduced via: ${reproStr}`,
    moduleId: input.targetModule,
    creatorAgentId: input.callerId,
    assigneeAgentId: owner.agentId,
    basedOnRevId: revId,
    basedOnSha: integrationSha,
    contractEpoch,
    state: "Open",
    reproCommand: reproStr,
    actor: input.callerId,
  });

  if (!freshness.stillReproduces) {
    bus.transitionTicket(ticketId, "Auto_Closed_Stale", {
      failureLog: `Resolved_By_Newer_Revision (v${revId})`,
      actor: "bus",
    });
    return {
      ok: true,
      code: "AUTO_CLOSED_STALE",
      data: {
        ticket_id: ticketId,
        repro_tested_rev: revId,
        message: `Bug no longer reproduces on v${revId}.`,
      },
      directive: "CONTINUE",
    };
  }

  const freshLog = freshness.logTail || input.log || "";
  bus.transitionTicket(ticketId, "In_Progress", { failureLog: freshLog, actor: "bus" });
  await bus.openThreadAndNotify({
    kind: "question",
    topic: `Bug ${ticketId}: ${input.title}`,
    relatedTicketId: ticketId,
    senderId: input.callerId,
    recipientId: owner.agentId,
    messageKind: "bug",
    stance: "neutral",
    content: `[${ticketId} verified on v${revId}] ${input.title}\n${freshLog}`,
    basedOnRevId: revId,
    wakeTargets: [owner.agentId],
    wakeReason: `bug_dispatched:${ticketId}`,
  });
  return {
    ok: true,
    code: "BUG_DISPATCHED",
    data: { ticket_id: ticketId, owner: owner.agentId, verified_rev: revId, log_tail: freshLog },
    directive: "CONTINUE",
  };
}

export async function handleSignoffQa(
  bus: BusBase,
  input: {
    callerId: string;
    ticketId: string;
    passed: boolean;
    summary: string;
    findings?: string;
  },
): Promise<McpToolResponse> {
  let ticket = bus.ensureTicketInProgress(input.ticketId, input.callerId);
  const { revId, integrationSha } = await bus.currentBaseline();

  if (input.passed) {
    if (ticket.state === "In_Progress") {
      ticket = bus.transitionTicket(ticket.ticketId, "Queued_Merge", {
        candidateSha: integrationSha,
        actor: input.callerId,
      });
    }
    if (ticket.state === "Queued_Merge") {
      bus.transitionTicket(ticket.ticketId, "Merged", {
        candidateSha: integrationSha,
        actor: input.callerId,
      });
    }
    bus.store.recordEvent(bus.runId, "QaSignedOff", input.callerId, {
      agentId: input.callerId,
      revId,
      payload: {
        ticket_id: ticket.ticketId,
        passed: true,
        summary: input.summary,
        verified_sha: integrationSha,
      },
    });
    bus.postProgressFeed({
      senderId: input.callerId,
      recipientId: "human",
      kind: "review",
      stance: "agree",
      content: `[QA 验收通过 v${revId}] ${input.summary}`,
      basedOnRevId: revId,
      commitSha: integrationSha,
      relatedTicketId: ticket.ticketId,
    });
    return {
      ok: true,
      code: "QA_SIGNED_OFF",
      data: { ticket_id: ticket.ticketId, verified_rev: revId, verified_sha: integrationSha },
      directive: "CONTINUE",
    };
  }

  bus.transitionTicket(ticket.ticketId, "In_Progress", {
    failureLog: input.findings || input.summary,
    incrementFails: true,
    actor: input.callerId,
  });
  bus.store.recordEvent(bus.runId, "QaSignoffFailed", input.callerId, {
    agentId: input.callerId,
    revId,
    payload: {
      ticket_id: ticket.ticketId,
      passed: false,
      summary: input.summary,
      findings: input.findings ?? "",
    },
  });
  bus.postProgressFeed({
    senderId: input.callerId,
    recipientId: "human",
    kind: "bug",
    stance: "disagree",
    content: `[QA 验收未通过 v${revId}] ${input.summary}${input.findings ? `\n问题详情：${input.findings}` : ""}`,
    basedOnRevId: revId,
    commitSha: integrationSha,
    relatedTicketId: ticket.ticketId,
  });
  return {
    ok: true,
    code: "QA_SIGNOFF_FAILED",
    data: {
      ticket_id: ticket.ticketId,
      verified_rev: revId,
      message: "Use report_bug to dispatch reproducible defects to module owners.",
    },
    directive: "CONTINUE",
  };
}
