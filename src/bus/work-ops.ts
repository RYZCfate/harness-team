/** CollaborationBus work operations: proposePlan (overlap check), verify, submit. */

import {
  defaultFrozenPathsForRole,
  detectScopeOverlaps,
  normalizePosixRelpath,
  type McpToolResponse,
} from "../domain/index.js";
import type { BusBase } from "./bus-base.js";

export { defaultFrozenPathsForRole };

export interface ProposedModuleInput {
  module_id: string;
  name: string;
  write_scope: readonly string[];
  contract_paths?: readonly string[];
  depends_on?: readonly string[];
}

export async function handleProposePlan(
  bus: BusBase,
  input: {
    callerId: string;
    summary: string;
    modules: readonly ProposedModuleInput[];
    initialTickets?: readonly Record<string, unknown>[];
    verificationCommand?: readonly string[] | string;
  },
): Promise<McpToolResponse> {
  if (bus.store.getAgent(input.callerId).role !== "architect") {
    return {
      ok: false,
      code: "FORBIDDEN_ROLE",
      data: { error: "Only the architect role may call propose_plan." },
      directive: "CONTINUE",
    };
  }
  if (input.modules.length === 0) {
    return {
      ok: false,
      code: "EMPTY_PLAN",
      data: { error: "At least one module must be proposed." },
      directive: "CONTINUE",
    };
  }

  const normalizedModules = input.modules.map((mod) => ({
    moduleId: String(mod.module_id).trim(),
    name: String(mod.name).trim(),
    writeScope: (mod.write_scope ?? []).map((p) => normalizePosixRelpath(String(p))),
    contractPaths: (mod.contract_paths ?? []).map((p) => normalizePosixRelpath(String(p))),
    dependsOn: (mod.depends_on ?? []).map((d) => String(d).trim()).filter(Boolean),
  }));

  const overlaps = detectScopeOverlaps(normalizedModules);
  if (overlaps.length > 0) {
    return {
      ok: false,
      code: "MODULE_SCOPE_OVERLAP",
      data: {
        error: "Proposed modules have overlapping write_scope boundaries; assign disjoint paths.",
        overlaps,
      },
      directive: "CONTINUE",
    };
  }

  if (bus.profile.policy.hide_tests_from_devs) {
    const forbidden = normalizedModules.flatMap((m) =>
      m.writeScope
        .filter((p) => p === "tests" || p.startsWith("tests/"))
        .map((p) => `${m.moduleId}:${p}`),
    );
    if (forbidden.length > 0) {
      return {
        ok: false,
        code: "FROZEN_TESTS_IN_DEV_SCOPE",
        data: {
          error:
            "tests/** is hidden and frozen for developers (managed by hidden Shadow Verification & independent QA). Remove tests/** from developer write_scope and resubmit propose_plan.",
          forbidden,
        },
        directive: "CONTINUE",
      };
    }
  }

  const serializedModules = normalizedModules.map((mod) => {
    bus.store.upsertModule({
      runId: bus.runId,
      moduleId: mod.moduleId,
      name: mod.name,
      writeScope: mod.writeScope,
      contractPaths: mod.contractPaths,
      dependsOn: mod.dependsOn,
      actor: input.callerId,
    });
    return {
      module_id: mod.moduleId,
      name: mod.name,
      write_scope: mod.writeScope,
      contract_paths: mod.contractPaths,
      depends_on: mod.dependsOn,
    };
  });

  if (input.verificationCommand) bus.setDefaultVerificationCommand(input.verificationCommand);

  const ticketsList = [...(input.initialTickets ?? [])];
  const { revId } = await bus.currentBaseline();
  bus.store.recordEvent(bus.runId, "PlanProposed", input.callerId, {
    agentId: input.callerId,
    revId,
    payload: {
      summary: input.summary,
      modules: serializedModules,
      initial_tickets: ticketsList,
      verification_command: input.verificationCommand ?? null,
    },
  });

  const modSummary = normalizedModules
    .map((m) => `${m.name}(${m.moduleId}: ${m.writeScope.join(", ")})`)
    .join("；");
  bus.postProgressFeed({
    senderId: input.callerId,
    recipientId: "human",
    kind: "delegate",
    stance: "proposal",
    content: `[方案提交] ${input.summary}\n模块划分：${modSummary}`,
    basedOnRevId: revId,
  });

  if (bus.profile.policy.require_plan_approval) {
    const decisionId = bus.newId("D-PLAN", 6);
    bus.store.updateRunStatus(bus.runId, "awaiting_plan", input.callerId);
    bus.store.createHumanDecision({
      decisionId,
      runId: bus.runId,
      triggerReason: "plan_approval",
      targetType: "run",
      targetId: bus.runId,
      title: "Approve Architecture & Dynamic Module Plan",
      summary: input.summary,
      options: ["approve_plan", "reject_plan"],
      evidence: { modules: serializedModules, initial_tickets: ticketsList },
      actor: input.callerId,
    });
    return {
      ok: true,
      code: "PLAN_AWAITING_APPROVAL",
      data: { decision_id: decisionId, modules: normalizedModules.map((m) => m.moduleId) },
      directive: "SUSPEND_NOW_WRITE_HANDOFF",
    };
  }

  const spawned = bus.onPlanApproved ? await bus.onPlanApproved(ticketsList) : [];
  return {
    ok: true,
    code: "PLAN_APPROVED_SPAWNED",
    data: { modules: normalizedModules.map((m) => m.moduleId), spawned_agents: [...spawned] },
    directive: "CONTINUE",
  };
}

export async function handleRunVerification(
  bus: BusBase,
  input: {
    callerId: string;
    mode?: "unit" | "integration" | "build";
    command?: readonly string[] | string | null;
    ticketId?: string | null;
  },
): Promise<McpToolResponse> {
  const agent = bus.store.getAgent(input.callerId);
  if (!agent.worktreePath) {
    return {
      ok: false,
      code: "NO_WORKTREE",
      data: { error: `Agent ${input.callerId} has no assigned worktree` },
      directive: "CONTINUE",
    };
  }
  const { revId, integrationSha } = await bus.currentBaseline();
  const ver = await bus.verifier.verifyAgentChanges(bus.repoRoot, {
    integrationSha,
    integrationRevId: revId,
    agentWtPath: agent.worktreePath,
    agentBaseSha: agent.lastGreenSha ?? integrationSha,
    command: input.command ?? bus.getDefaultVerificationCommand(),
    timeoutSeconds: bus.profile.policy.turn_timeout_seconds,
  });

  bus.store.recordEvent(
    bus.runId,
    ver.passed ? "VerificationPassed" : "VerificationFailed",
    input.callerId,
    {
      agentId: input.callerId,
      revId,
      payload: {
        verification_ref: ver.verificationRef,
        mode: input.mode ?? "unit",
        exit_code: ver.exitCode,
        timed_out: ver.timedOut,
      },
    },
  );

  if (ver.passed) {
    return {
      ok: true,
      code: "VERIFY_PASSED",
      data: {
        verification_ref: ver.verificationRef,
        tested_against_rev: ver.testedAgainstRev,
        exit_code: ver.exitCode,
        log_tail: ver.logTail,
      },
      directive: "CONTINUE",
    };
  }

  const activeTid = bus.findActiveTicketForAgent(input.callerId, input.ticketId);
  if (activeTid) {
    const ticket = bus.ensureTicketInProgress(activeTid, input.callerId);
    if (ticket.state === "In_Progress") {
      const { ticket: updated, decisionId } = bus.recordFailureAndMaybeEscalate({
        ticketId: activeTid,
        agentId: input.callerId,
        failureLog: ver.logTail,
        actor: input.callerId,
        triggerReason: "fix_retries_exceeded",
        title: (fails, max, t) => `Fix retries exceeded (${fails}/${max}): ${t.title}`,
        summary: `Agent ${input.callerId} failed verification consecutively on ${activeTid}.`,
        options: ["retry_with_guidance", "rollback_and_retry", "cancel_ticket"],
        evidence: (t) => ({
          ticket_id: activeTid,
          agent_id: input.callerId,
          consecutive_fails: t.consecutiveFails,
          log_tail: ver.logTail,
        }),
      });
      if (decisionId) {
        return {
          ok: false,
          code: "FIX_RETRIES_ESCALATED",
          data: {
            verification_ref: ver.verificationRef,
            ticket_id: activeTid,
            decision_id: decisionId,
            consecutive_fails: updated.consecutiveFails,
            log_tail: ver.logTail,
          },
          directive: "SUSPEND_NOW_WRITE_HANDOFF",
        };
      }
    }
  }

  return {
    ok: false,
    code: "VERIFY_FAILED",
    data: {
      verification_ref: ver.verificationRef,
      tested_against_rev: ver.testedAgainstRev,
      exit_code: ver.exitCode,
      log_tail: ver.logTail,
      conflict_files: [...ver.conflictFiles],
    },
    directive: "CONTINUE",
  };
}

export async function handleSubmitWork(
  bus: BusBase,
  input: {
    callerId: string;
    ticketId: string;
    summary: string;
    verificationRef: string;
    rationale?: string;
  },
): Promise<McpToolResponse> {
  const agent = bus.store.getAgent(input.callerId);
  if (!agent.worktreePath || !agent.branchName) {
    return {
      ok: false,
      code: "NO_WORKTREE",
      data: { error: `Agent ${input.callerId} has no assigned worktree` },
      directive: "CONTINUE",
    };
  }
  const ticket = bus.ensureTicketInProgress(input.ticketId, input.callerId);
  const { revId, integrationSha, contractEpoch } = await bus.currentBaseline();
  const lastGreen = agent.lastGreenSha ?? integrationSha;

  const { check, newSha } = await bus.scopeGuard.commitVerifiedChanges({
    repoRoot: bus.repoRoot,
    wtPath: agent.worktreePath,
    agentId: input.callerId,
    baseSha: lastGreen,
    lastGreenSha: lastGreen,
    writeScope: agent.writeScope,
    frozenPaths: defaultFrozenPathsForRole(agent.role),
    commitMessage: `[${input.ticketId}] ${input.summary}`,
  });

  if (!check.ok || newSha === null) {
    const { decisionId } = bus.recordFailureAndMaybeEscalate({
      ticketId: input.ticketId,
      agentId: input.callerId,
      failureLog: `Scope violation: ${check.outOfScope.join(", ")}`,
      actor: "bus",
      triggerReason: "scope_violation",
      title: () => `Repeated scope violations by ${input.callerId}`,
      summary: `Out-of-scope edits rolled back: ${check.outOfScope.join(", ")}`,
      options: ["warn_and_retry", "cancel_ticket"],
      evidence: () => ({
        out_of_scope: [...check.outOfScope],
        snapshot_path: check.snapshotPath,
        agent_id: input.callerId,
      }),
    });
    bus.store.recordEvent(bus.runId, "ScopeViolationRolledBack", "bus", {
      agentId: input.callerId,
      revId,
      payload: {
        ticket_id: input.ticketId,
        out_of_scope: [...check.outOfScope],
        snapshot_path: check.snapshotPath,
      },
    });
    return {
      ok: false,
      code: "SCOPE_VIOLATION_ROLLED_BACK",
      data: {
        out_of_scope: [...check.outOfScope],
        reset_to_sha: check.resetToSha,
        snapshot_path: check.snapshotPath,
        decision_id: decisionId,
      },
      directive: decisionId ? "SUSPEND_NOW_WRITE_HANDOFF" : "RETRY_IN_SCOPE",
    };
  }

  bus.store.updateAgentWorkspace(input.callerId, {
    worktreePath: agent.worktreePath,
    branchName: agent.branchName,
    currentRevId: revId,
    lastGreenSha: newSha,
    actor: input.callerId,
  });

  const reviewers = bus.store.listAgents(bus.runId).filter((a) => a.role === "reviewer");
  if (
    bus.profile.roles.reviewer > 0 &&
    reviewers.length > 0 &&
    (ticket.kind === "feature" || ticket.kind === "bug")
  ) {
    bus.transitionTicket(input.ticketId, "In_Review", { candidateSha: newSha, actor: input.callerId });
    const reviewerId = reviewers[0]!.agentId;
    const threadId = await bus.openThreadAndNotify({
      kind: "review",
      topic: `Review ${input.ticketId}: ${input.summary}`,
      relatedTicketId: input.ticketId,
      senderId: input.callerId,
      recipientId: reviewerId,
      messageKind: "review",
      stance: "proposal",
      content: `Review request for review_id=${input.ticketId} (commit ${newSha.slice(0, 8)}): ${input.summary}\nRationale: ${input.rationale ?? ""}\nWhen done, call submit_review(review_id="${input.ticketId}", verdict="approve"|"request_changes", comments="...").`,
      basedOnRevId: revId,
      commitSha: newSha,
      wakeTargets: [reviewerId],
      wakeReason: `review_requested:${input.ticketId}`,
    });
    return {
      ok: true,
      code: "SUBMITTED_FOR_REVIEW",
      data: {
        ticket_id: input.ticketId,
        commit_sha: newSha,
        reviewer_id: reviewerId,
        review_thread_id: threadId,
        verification_ref: input.verificationRef,
      },
      directive: "CONTINUE",
    };
  }

  const entry = await bus.enqueueTicketForMerge({
    ticketId: input.ticketId,
    ownerAgentId: input.callerId,
    branchName: agent.branchName,
    candidateSha: newSha,
    basedOnRevId: revId,
    contractEpoch,
    actor: input.callerId,
    updateCandidateSha: true,
  });
  bus.postProgressFeed({
    senderId: input.callerId,
    recipientId: "human",
    kind: "review",
    stance: "proposal",
    content: `[提交合入 ${input.ticketId}] ${input.summary}${input.rationale ? `（说明：${input.rationale}）` : ""}，已推入隐藏全量验证与合入队列。`,
    basedOnRevId: revId,
    commitSha: newSha,
    relatedTicketId: input.ticketId,
  });
  return {
    ok: true,
    code: "QUEUED_FOR_MERGE",
    data: {
      ticket_id: input.ticketId,
      commit_sha: newSha,
      queue_id: entry.queueId,
      verification_ref: input.verificationRef,
    },
    directive: "CONTINUE",
  };
}
