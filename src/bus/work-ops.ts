/** CollaborationBus work operations: proposePlan (overlap check), verify, submit, review, bug. */

import { randomUUID } from "node:crypto";

import {
  RecordNotFoundError,
  detectScopeOverlaps,
  normalizePosixRelpath,
  type AgentRole,
  type McpToolResponse,
} from "../domain/index.js";
import { isFixRetryExceeded } from "./guards.js";
import { MessagingOpsBus } from "./messaging-ops.js";

export function defaultFrozenPathsForRole(role: AgentRole): readonly string[] {
  if (role === "developer") return ["contracts/**", "tests/**"];
  if (role === "qa") return ["src/**", "contracts/**"];
  if (role === "reviewer") return ["**"];
  if (role === "architect") return ["src/**", "tests/**"];
  return ["contracts/**", "tests/**"];
}

export interface ProposedModuleInput {
  module_id: string;
  name: string;
  write_scope: readonly string[];
  contract_paths?: readonly string[];
  depends_on?: readonly string[];
}

export class WorkOpsBus extends MessagingOpsBus {
  /** Register dynamic repository modules with static overlap rejection before approval/spawning. */
  async proposePlan(input: {
    callerId: string;
    summary: string;
    modules: readonly ProposedModuleInput[];
    initialTickets?: readonly Record<string, unknown>[];
    verificationCommand?: readonly string[] | string;
  }): Promise<McpToolResponse> {
    const caller = this.store.getAgent(input.callerId);
    if (caller.role !== "architect") {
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

    // TS v2 upgrade: statically reject overlapping module write_scopes BEFORE spawning!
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

    if (this.profile.policy.hide_tests_from_devs) {
      const forbiddenTestScopes = normalizedModules.flatMap((m) =>
        m.writeScope
          .filter((p) => p === "tests" || p.startsWith("tests/"))
          .map((p) => `${m.moduleId}:${p}`),
      );
      if (forbiddenTestScopes.length > 0) {
        return {
          ok: false,
          code: "FROZEN_TESTS_IN_DEV_SCOPE",
          data: {
            error:
              "tests/** is hidden and frozen for developers (managed by hidden Shadow Verification & independent QA). Remove tests/** from developer write_scope and resubmit propose_plan.",
            forbidden: forbiddenTestScopes,
          },
          directive: "CONTINUE",
        };
      }
    }

    const serializedModules: Record<string, unknown>[] = [];
    for (const mod of normalizedModules) {
      this.store.upsertModule({
        runId: this.runId,
        moduleId: mod.moduleId,
        name: mod.name,
        writeScope: mod.writeScope,
        contractPaths: mod.contractPaths,
        dependsOn: mod.dependsOn,
        actor: input.callerId,
      });
      serializedModules.push({
        module_id: mod.moduleId,
        name: mod.name,
        write_scope: mod.writeScope,
        contract_paths: mod.contractPaths,
        depends_on: mod.dependsOn,
      });
    }

    if (input.verificationCommand) {
      this.setDefaultVerificationCommand(input.verificationCommand);
    }

    const ticketsList = [...(input.initialTickets ?? [])];
    const { revId } = await this.currentBaseline();
    this.store.recordEvent(this.runId, "PlanProposed", input.callerId, {
      agentId: input.callerId,
      revId,
      payload: {
        summary: input.summary,
        modules: serializedModules,
        initial_tickets: ticketsList,
        verification_command: input.verificationCommand ?? null,
      },
    });

    if (this.profile.policy.require_plan_approval) {
      const decisionId = `D-PLAN-${randomUUID().replace(/-/g, "").slice(0, 6)}`;
      this.store.updateRunStatus(this.runId, "awaiting_plan", input.callerId);
      this.store.createHumanDecision({
        decisionId,
        runId: this.runId,
        triggerReason: "plan_approval",
        targetType: "run",
        targetId: this.runId,
        title: "Approve Architecture & Dynamic Module Plan",
        summary: input.summary,
        options: ["approve_plan", "reject_plan"],
        evidence: {
          modules: serializedModules,
          initial_tickets: ticketsList,
        },
        actor: input.callerId,
      });
      return {
        ok: true,
        code: "PLAN_AWAITING_APPROVAL",
        data: {
          decision_id: decisionId,
          modules: normalizedModules.map((m) => m.moduleId),
        },
        directive: "SUSPEND_NOW_WRITE_HANDOFF",
      };
    }

    const spawned = this.onPlanApproved ? await this.onPlanApproved(ticketsList) : [];
    return {
      ok: true,
      code: "PLAN_APPROVED_SPAWNED",
      data: {
        modules: normalizedModules.map((m) => m.moduleId),
        spawned_agents: [...spawned],
      },
      directive: "CONTINUE",
    };
  }

  private findActiveTicketForAgent(agentId: string, ticketId?: string | null): string | null {
    if (ticketId) return ticketId;
    const tickets = this.store.listTickets(this.runId, agentId);
    for (let i = tickets.length - 1; i >= 0; i -= 1) {
      const t = tickets[i]!;
      if (t.state === "In_Progress" || t.state === "Open") {
        return t.ticketId;
      }
    }
    return null;
  }

  async runVerification(input: {
    callerId: string;
    mode?: "unit" | "integration" | "build";
    command?: readonly string[] | string | null;
    ticketId?: string | null;
  }): Promise<McpToolResponse> {
    const agent = this.store.getAgent(input.callerId);
    if (!agent.worktreePath) {
      return {
        ok: false,
        code: "NO_WORKTREE",
        data: { error: `Agent ${input.callerId} has no assigned worktree` },
        directive: "CONTINUE",
      };
    }
    const { revId, integrationSha } = await this.currentBaseline();
    const baseSha = agent.lastGreenSha ?? integrationSha;
    const cmd = input.command ?? this.defaultVerificationCommand;

    const ver = await this.verifier.verifyAgentChanges(this.repoRoot, {
      integrationSha,
      integrationRevId: revId,
      agentWtPath: agent.worktreePath,
      agentBaseSha: baseSha,
      command: cmd,
      timeoutSeconds: this.profile.policy.turn_timeout_seconds,
    });
    this.store.recordEvent(
      this.runId,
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

    const activeTid = this.findActiveTicketForAgent(input.callerId, input.ticketId);
    if (activeTid) {
      let ticket = this.store.getTicket(activeTid);
      if (ticket.state === "Open") {
        ticket = this.transitionTicket(activeTid, "In_Progress", { actor: input.callerId });
      }
      if (ticket.state === "In_Progress") {
        ticket = this.transitionTicket(activeTid, "In_Progress", {
          failureLog: ver.logTail,
          incrementFails: true,
          actor: input.callerId,
        });
        if (isFixRetryExceeded(ticket.consecutiveFails, this.profile.policy.max_fix_retries)) {
          this.transitionTicket(activeTid, "Blocked_Human", { actor: "bus" });
          this.transitionAgent(input.callerId, "Blocked_Human", { actor: "bus" });
          const decisionId = this.newId("D");
          this.store.createHumanDecision({
            decisionId,
            runId: this.runId,
            triggerReason: "fix_retries_exceeded",
            targetType: "ticket",
            targetId: activeTid,
            title: `Fix retries exceeded (${ticket.consecutiveFails}/${this.profile.policy.max_fix_retries}): ${ticket.title}`,
            summary: `Agent ${input.callerId} failed verification consecutively on ${activeTid}.`,
            options: ["retry_with_guidance", "rollback_and_retry", "cancel_ticket"],
            evidence: {
              ticket_id: activeTid,
              agent_id: input.callerId,
              consecutive_fails: ticket.consecutiveFails,
              log_tail: ver.logTail,
            },
            actor: "bus",
          });
          return {
            ok: false,
            code: "FIX_RETRIES_ESCALATED",
            data: {
              verification_ref: ver.verificationRef,
              ticket_id: activeTid,
              decision_id: decisionId,
              consecutive_fails: ticket.consecutiveFails,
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

  async submitWork(input: {
    callerId: string;
    ticketId: string;
    summary: string;
    verificationRef: string;
    rationale?: string;
  }): Promise<McpToolResponse> {
    const agent = this.store.getAgent(input.callerId);
    let ticket = this.store.getTicket(input.ticketId);
    if (!agent.worktreePath || !agent.branchName) {
      return {
        ok: false,
        code: "NO_WORKTREE",
        data: { error: `Agent ${input.callerId} has no assigned worktree` },
        directive: "CONTINUE",
      };
    }
    if (ticket.state === "Open") {
      ticket = this.transitionTicket(input.ticketId, "In_Progress", { actor: input.callerId });
    }

    const { revId, integrationSha, contractEpoch } = await this.currentBaseline();
    const lastGreen = agent.lastGreenSha ?? integrationSha;
    const frozen = defaultFrozenPathsForRole(agent.role);

    const { check, newSha } = await this.scopeGuard.commitVerifiedChanges({
      repoRoot: this.repoRoot,
      wtPath: agent.worktreePath,
      agentId: input.callerId,
      baseSha: lastGreen,
      lastGreenSha: lastGreen,
      writeScope: agent.writeScope,
      frozenPaths: frozen,
      commitMessage: `[${input.ticketId}] ${input.summary}`,
    });

    if (!check.ok || newSha === null) {
      const updatedTicket = this.transitionTicket(input.ticketId, "In_Progress", {
        failureLog: `Scope violation: ${check.outOfScope.join(", ")}`,
        incrementFails: true,
        actor: "bus",
      });
      this.store.recordEvent(this.runId, "ScopeViolationRolledBack", "bus", {
        agentId: input.callerId,
        revId,
        payload: {
          ticket_id: input.ticketId,
          out_of_scope: [...check.outOfScope],
          snapshot_path: check.snapshotPath,
        },
      });
      let directive = "RETRY_IN_SCOPE";
      let decisionId: string | null = null;
      if (isFixRetryExceeded(updatedTicket.consecutiveFails, this.profile.policy.max_fix_retries)) {
        this.transitionTicket(input.ticketId, "Blocked_Human", { actor: "bus" });
        this.transitionAgent(input.callerId, "Blocked_Human", { actor: "bus" });
        decisionId = this.newId("D");
        this.store.createHumanDecision({
          decisionId,
          runId: this.runId,
          triggerReason: "scope_violation",
          targetType: "ticket",
          targetId: input.ticketId,
          title: `Repeated scope violations by ${input.callerId}`,
          summary: `Out-of-scope edits rolled back: ${check.outOfScope.join(", ")}`,
          options: ["warn_and_retry", "cancel_ticket"],
          evidence: {
            out_of_scope: [...check.outOfScope],
            snapshot_path: check.snapshotPath,
            agent_id: input.callerId,
          },
          actor: "bus",
        });
        directive = "SUSPEND_NOW_WRITE_HANDOFF";
      }
      return {
        ok: false,
        code: "SCOPE_VIOLATION_ROLLED_BACK",
        data: {
          out_of_scope: [...check.outOfScope],
          reset_to_sha: check.resetToSha,
          snapshot_path: check.snapshotPath,
          decision_id: decisionId,
        },
        directive,
      };
    }

    this.store.updateAgentWorkspace(input.callerId, {
      worktreePath: agent.worktreePath,
      branchName: agent.branchName,
      currentRevId: revId,
      lastGreenSha: newSha,
      actor: input.callerId,
    });

    const reviewers = this.store.listAgents(this.runId).filter((a) => a.role === "reviewer");
    if (this.profile.roles.reviewer > 0 && reviewers.length > 0 && (ticket.kind === "feature" || ticket.kind === "bug")) {
      this.transitionTicket(input.ticketId, "In_Review", {
        candidateSha: newSha,
        actor: input.callerId,
      });
      const reviewerId = reviewers[0]!.agentId;
      const threadId = this.newId("TH");
      this.store.createThread({
        threadId,
        runId: this.runId,
        kind: "review",
        topic: `Review ${input.ticketId}: ${input.summary}`,
        relatedTicketId: input.ticketId,
        maxRounds: this.profile.policy.max_debate_rounds,
        actor: input.callerId,
      });
      this.store.appendMessage({
        threadId,
        runId: this.runId,
        senderId: input.callerId,
        recipientId: reviewerId,
        kind: "review",
        stance: "proposal",
        content: `Review request for review_id=${input.ticketId} (commit ${newSha.slice(0, 8)}): ${input.summary}\nRationale: ${input.rationale ?? ""}\nWhen done, call submit_review(review_id="${input.ticketId}", verdict="approve"|"request_changes", comments="...").`,
        basedOnRevId: revId,
        commitSha: newSha,
      });
      await this.notifyWake(reviewerId, `review_requested:${input.ticketId}`);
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

    this.transitionTicket(input.ticketId, "Queued_Merge", {
      candidateSha: newSha,
      actor: input.callerId,
    });
    const entry = this.store.enqueueMerge({
      runId: this.runId,
      ticketId: input.ticketId,
      agentId: input.callerId,
      branchName: agent.branchName,
      candidateSha: newSha,
      basedOnRevId: revId,
      contractEpoch,
      actor: input.callerId,
    });
    await this.notifyMergeEnqueued();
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

  async requestReview(input: {
    callerId: string;
    commitSha: string;
    summary: string;
    ticketId?: string | null;
  }): Promise<McpToolResponse> {
    const reviewers = this.store.listAgents(this.runId).filter((a) => a.role === "reviewer");
    if (reviewers.length === 0) {
      return {
        ok: false,
        code: "NO_REVIEWER_AVAILABLE",
        data: { error: "No reviewer agent configured" },
        directive: "CONTINUE",
      };
    }
    const reviewerId = reviewers[0]!.agentId;
    const { revId } = await this.currentBaseline();
    const tid = this.findActiveTicketForAgent(input.callerId, input.ticketId);
    if (tid) {
      let t = this.store.getTicket(tid);
      if (t.state === "Open") {
        t = this.transitionTicket(tid, "In_Progress", { actor: input.callerId });
      }
      if (t.state === "In_Progress") {
        this.transitionTicket(tid, "In_Review", {
          candidateSha: input.commitSha,
          actor: input.callerId,
        });
      }
    }

    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "review",
      topic: `Review ${tid ?? input.commitSha.slice(0, 8)}: ${input.summary}`,
      relatedTicketId: tid,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId,
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: reviewerId,
      kind: "review",
      stance: "proposal",
      content: `Please review ${input.commitSha.slice(0, 8)}: ${input.summary}`,
      basedOnRevId: revId,
      commitSha: input.commitSha,
    });
    await this.notifyWake(reviewerId, `review_requested:${tid ?? input.commitSha.slice(0, 8)}`);
    return {
      ok: true,
      code: "REVIEW_REQUESTED",
      data: { review_id: tid ?? threadId, thread_id: threadId, reviewer_id: reviewerId },
      directive: "CONTINUE",
    };
  }

  async submitReview(input: {
    callerId: string;
    reviewId: string;
    verdict: "approve" | "request_changes";
    comments: string;
  }): Promise<McpToolResponse> {
    let ticket;
    try {
      ticket = this.store.getTicket(input.reviewId);
    } catch (err) {
      if (!(err instanceof RecordNotFoundError)) throw err;
      const thread = this.store.getThread(input.reviewId);
      if (!thread.relatedTicketId) throw err;
      ticket = this.store.getTicket(thread.relatedTicketId);
    }

    const { revId, contractEpoch } = await this.currentBaseline();
    if (input.verdict === "approve") {
      const owner = this.store.getAgent(ticket.assigneeAgentId);
      if (!ticket.candidateSha || !owner.branchName) {
        return {
          ok: false,
          code: "MISSING_CANDIDATE_SHA",
          data: { ticket_id: ticket.ticketId },
          directive: "CONTINUE",
        };
      }
      this.transitionTicket(ticket.ticketId, "Queued_Merge", { actor: input.callerId });
      const entry = this.store.enqueueMerge({
        runId: this.runId,
        ticketId: ticket.ticketId,
        agentId: owner.agentId,
        branchName: owner.branchName,
        candidateSha: ticket.candidateSha,
        basedOnRevId: revId,
        contractEpoch,
        actor: input.callerId,
      });
      await this.notifyMergeEnqueued();
      return {
        ok: true,
        code: "REVIEW_APPROVED",
        data: { ticket_id: ticket.ticketId, queue_id: entry.queueId },
        directive: "CONTINUE",
      };
    }

    this.transitionTicket(ticket.ticketId, "In_Progress", {
      failureLog: `Review changes requested by ${input.callerId}: ${input.comments}`,
      actor: input.callerId,
    });
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "review",
      topic: `Changes requested on ${ticket.ticketId}`,
      relatedTicketId: ticket.ticketId,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId,
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: ticket.assigneeAgentId,
      kind: "review",
      stance: "disagree",
      content: input.comments,
      basedOnRevId: revId,
    });
    await this.notifyWake(ticket.assigneeAgentId, `review_changes:${ticket.ticketId}`);
    return {
      ok: true,
      code: "REVIEW_CHANGES_REQUESTED",
      data: { ticket_id: ticket.ticketId, owner: ticket.assigneeAgentId },
      directive: "CONTINUE",
    };
  }

  async reportBug(input: {
    callerId: string;
    targetModule: string;
    title: string;
    reproCommand: readonly string[] | string;
    log?: string;
  }): Promise<McpToolResponse> {
    const { revId, integrationSha, contractEpoch } = await this.currentBaseline();
    const freshness = await this.verifier.checkBugFreshness(this.repoRoot, {
      latestIntegrationSha: integrationSha,
      latestRevId: revId,
      reproCommand: input.reproCommand,
      timeoutSeconds: this.profile.policy.turn_timeout_seconds,
    });

    const agents = this.store.listAgents(this.runId);
    const owner =
      agents.find((a) => a.role === "developer" && a.moduleId === input.targetModule) ??
      agents.find((a) => a.role === "architect") ??
      agents[0];
    if (!owner) {
      throw new RecordNotFoundError(`No agents registered for run ${this.runId}`);
    }

    const reproStr =
      typeof input.reproCommand === "string" ? input.reproCommand : input.reproCommand.join(" ");
    const ticketId = this.newId("BUG");
    this.store.createTicket({
      ticketId,
      runId: this.runId,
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
      this.transitionTicket(ticketId, "Auto_Closed_Stale", {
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
    this.transitionTicket(ticketId, "In_Progress", { failureLog: freshLog, actor: "bus" });
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "question",
      topic: `Bug ${ticketId}: ${input.title}`,
      relatedTicketId: ticketId,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId,
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: owner.agentId,
      kind: "bug",
      stance: "neutral",
      content: `[${ticketId} verified on v${revId}] ${input.title}\n${freshLog}`,
      basedOnRevId: revId,
    });
    await this.notifyWake(owner.agentId, `bug_dispatched:${ticketId}`);
    return {
      ok: true,
      code: "BUG_DISPATCHED",
      data: {
        ticket_id: ticketId,
        owner: owner.agentId,
        verified_rev: revId,
        log_tail: freshLog,
      },
      directive: "CONTINUE",
    };
  }

  /** QA or verification specialist signs off on the latest integrated revision. */
  async signoffQa(input: {
    callerId: string;
    ticketId: string;
    passed: boolean;
    summary: string;
    findings?: string;
  }): Promise<McpToolResponse> {
    const ticket = this.store.getTicket(input.ticketId);
    const { revId, integrationSha } = await this.currentBaseline();

    if (input.passed) {
      if (ticket.state === "Open") {
        this.transitionTicket(ticket.ticketId, "In_Progress", { actor: input.callerId });
      }
      if (this.store.getTicket(ticket.ticketId).state === "In_Progress") {
        this.transitionTicket(ticket.ticketId, "Queued_Merge", {
          candidateSha: integrationSha,
          actor: input.callerId,
        });
      }
      if (this.store.getTicket(ticket.ticketId).state === "Queued_Merge") {
        this.transitionTicket(ticket.ticketId, "Merged", {
          candidateSha: integrationSha,
          actor: input.callerId,
        });
      }
      this.store.recordEvent(this.runId, "QaSignedOff", input.callerId, {
        agentId: input.callerId,
        revId,
        payload: {
          ticket_id: ticket.ticketId,
          passed: true,
          summary: input.summary,
          verified_sha: integrationSha,
        },
      });
      return {
        ok: true,
        code: "QA_SIGNED_OFF",
        data: { ticket_id: ticket.ticketId, verified_rev: revId, verified_sha: integrationSha },
        directive: "CONTINUE",
      };
    }

    if (ticket.state === "Open") {
      this.transitionTicket(ticket.ticketId, "In_Progress", { actor: input.callerId });
    }
    this.transitionTicket(ticket.ticketId, "In_Progress", {
      failureLog: input.findings || input.summary,
      incrementFails: true,
      actor: input.callerId,
    });
    this.store.recordEvent(this.runId, "QaSignoffFailed", input.callerId, {
      agentId: input.callerId,
      revId,
      payload: {
        ticket_id: ticket.ticketId,
        passed: false,
        summary: input.summary,
        findings: input.findings ?? "",
      },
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
}
