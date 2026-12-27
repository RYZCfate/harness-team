/** Deterministic 5-section WakeupContextPack assembler with Skill injection and folding. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { TERMINAL_TICKET_STATES } from "../bus/index.js";
import {
  MAX_THREAD_HISTORY_MESSAGES,
  RoleLoadoutSchema,
  defaultFrozenPathsForRole,
  redactText,
  resolveLoadoutForAgent,
  type CustomRoleConfig,
  type TeamProfile,
  type ThreadHistorySlice,
  type WakeupContextPack,
} from "../domain/index.js";
import { GitRunner, RUNTIME_DIR_NAME } from "../git-plane/index.js";
import type { StateRepository } from "../storage/index.js";

const MAX_FAILURE_TAIL_LINES = 40;
const MAX_SKILL_CHARS = 3500;

function expandTilde(rawPath: string): string {
  if (rawPath === "~") return os.homedir();
  if (rawPath.startsWith("~/") || rawPath.startsWith("~\\")) {
    return path.join(os.homedir(), rawPath.slice(2));
  }
  return rawPath;
}

function loadEquippedSkills(
  skillRefs: readonly string[],
  repoRoot: string,
): (readonly [string, string])[] {
  const loaded: (readonly [string, string])[] = [];
  for (const rawRef of skillRefs) {
    const cleaned = rawRef.trim();
    if (!cleaned) continue;
    const expanded = expandTilde(cleaned);
    const candidate = path.isAbsolute(expanded)
      ? expanded
      : path.resolve(repoRoot, expanded);
    let target = candidate;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      target = path.join(candidate, "SKILL.md");
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      loaded.push([cleaned, `(Skill file not found at ${target})`]);
      continue;
    }
    try {
      let body = redactText(fs.readFileSync(target, "utf8").trim());
      if (body.length > MAX_SKILL_CHARS) {
        body = `${body.slice(0, MAX_SKILL_CHARS)}\n...[truncated]`;
      }
      const base = path.basename(target).toLowerCase();
      const skillName =
        base === "skill.md"
          ? path.basename(path.dirname(target))
          : path.parse(target).name;
      loaded.push([skillName, body]);
    } catch (err) {
      loaded.push([cleaned, `(Failed to read skill: ${String(err)})`]);
    }
  }
  return loaded;
}

function tailLines(text: string, limit = MAX_FAILURE_TAIL_LINES): string {
  const cleaned = redactText(text.trim());
  if (!cleaned) return "";
  const lines = cleaned.split(/\r?\n/);
  return (lines.length > limit ? lines.slice(-limit) : lines).join("\n");
}

export class ContextPackAssembler {
  private readonly repoRoot: string;
  private readonly runId: string;
  private readonly store: StateRepository;
  private readonly runner: GitRunner;
  private readonly profile?: TeamProfile;
  private readonly customRoles: readonly CustomRoleConfig[];
  private readonly lastSeenEpoch = new Map<string, number>();

  constructor(options: {
    repoRoot: string;
    runId: string;
    store: StateRepository;
    runner?: GitRunner;
    customRoles?: readonly CustomRoleConfig[];
    profile?: TeamProfile;
  }) {
    this.repoRoot = path.resolve(options.repoRoot);
    this.runId = options.runId;
    this.store = options.store;
    this.runner = options.runner ?? new GitRunner();
    this.profile = options.profile;
    this.customRoles = options.profile?.custom_roles ?? options.customRoles ?? [];
  }

  private resolveCustomCharter(agentId: string, role: string): { title: string; instructions: string } {
    for (const cr of this.customRoles) {
      if (agentId.startsWith(`${cr.role_id}-`)) {
        return { title: cr.title, instructions: cr.responsibility };
      }
    }
    if (role === "architect" && this.customRoles.length > 0) {
      const roster = this.customRoles
        .map((cr) => `${cr.role_id}-1..${cr.count} (${cr.title}, stage=${cr.stage}): ${cr.responsibility}`)
        .join("; ");
      return {
        title: "Architect (with custom specialists)",
        instructions: `Additional specialist roles available for delegation: ${roster}`,
      };
    }
    return { title: "", instructions: "" };
  }

  private readHandoff(agentId: string): string {
    const filePath = path.join(this.repoRoot, RUNTIME_DIR_NAME, "handoffs", `${agentId}.md`);
    if (!fs.existsSync(filePath)) return "";
    return fs.readFileSync(filePath, "utf8");
  }

  async assemble(
    agentId: string,
    turnToken: string,
    precomputed?: {
      readonly revId?: number;
      readonly integrationSha?: string;
      readonly resolvedLoadout?: ReturnType<typeof resolveLoadoutForAgent>;
    },
  ): Promise<WakeupContextPack> {
    const run = this.store.getRun(this.runId);
    const agent = this.store.getAgent(agentId);
    const revId = precomputed?.revId ?? this.store.getLatestRevision(this.runId)?.revId ?? 0;
    const integrationSha =
      precomputed?.integrationSha ??
      (await this.runner.revParse(this.repoRoot, `refs/heads/${run.integrationBranch}`));

    const prevEpoch = this.lastSeenEpoch.get(agentId);
    const contractEpochChanged = prevEpoch !== undefined && prevEpoch !== run.contractEpoch;
    this.lastSeenEpoch.set(agentId, run.contractEpoch);

    const handoffNotes = this.readHandoff(agentId);
    const unreadMessages = this.store.listUnreadMessages(this.runId, agentId);

    const relatedThreadIds = [...new Set(unreadMessages.map((m) => m.threadId))];
    const threadHistories: ThreadHistorySlice[] = [];
    const humanDirectives: string[] = [];

    for (const tid of relatedThreadIds) {
      const thread = this.store.getThread(tid);
      const allMsgs = this.store.listThreadMessages(tid);
      const foldedEarlierCount = Math.max(0, allMsgs.length - MAX_THREAD_HISTORY_MESSAGES);
      const recentMessages = allMsgs.slice(-MAX_THREAD_HISTORY_MESSAGES);
      threadHistories.push({
        threadId: thread.threadId,
        topic: thread.topic,
        state: thread.state,
        debateRound: thread.debateRound,
        maxRounds: thread.maxRounds,
        foldedEarlierCount,
        recentMessages,
      });
      for (const msg of recentMessages) {
        if (msg.senderId === "human") {
          humanDirectives.push(msg.content);
        }
      }
    }

    const allTickets = this.store.listTickets(this.runId, agentId);
    const activeTickets = allTickets.filter((t) => !TERMINAL_TICKET_STATES.has(t.state));

    let failureTail = "";
    for (let i = activeTickets.length - 1; i >= 0; i -= 1) {
      const t = activeTickets[i]!;
      if (t.humanGuidance) {
        humanDirectives.push(t.humanGuidance);
      }
      if (!failureTail && t.lastFailureLog) {
        failureTail = tailLines(t.lastFailureLog);
      }
    }

    const charter = this.resolveCustomCharter(agent.agentId, agent.role);
    let roleInstructions = charter.instructions;
    let loadout = RoleLoadoutSchema.parse({});
    let equippedMcpServers: string[] = [];

    if (precomputed?.resolvedLoadout) {
      loadout = precomputed.resolvedLoadout.loadout;
      equippedMcpServers = precomputed.resolvedLoadout.equippedMcps.map((m) => m.server_id);
    } else if (this.profile) {
      const resolved = resolveLoadoutForAgent(
        this.profile,
        agent.agentId,
        agent.role,
        agent.moduleId,
      );
      loadout = resolved.loadout;
      equippedMcpServers = resolved.equippedMcps.map((m) => m.server_id);
    }
    if (loadout.custom_instructions.trim()) {
      roleInstructions = roleInstructions
        ? `${roleInstructions}\n${loadout.custom_instructions.trim()}`
        : loadout.custom_instructions.trim();
    }

    const equippedSkills =
      loadout.skills.length > 0 ? loadEquippedSkills(loadout.skills, this.repoRoot) : [];

    return {
      runId: this.runId,
      goal: run.goal,
      agentId: agent.agentId,
      role: agent.role,
      roleTitle: charter.title,
      roleInstructions,
      moduleId: agent.moduleId,
      turnToken,
      nativeSessionId: agent.nativeSessionId,
      writeScope: agent.writeScope,
      readContracts: agent.readContracts,
      frozenPaths: defaultFrozenPathsForRole(agent.role),
      equippedMcpServers,
      equippedSkills,
      requiredToolPrefixes: loadout.required_tool_prefixes,
      integrationRevId: revId,
      integrationSha,
      contractEpoch: run.contractEpoch,
      contractEpochChanged,
      handoffNotes,
      unreadMessages,
      threadHistories,
      activeTickets,
      lastFailureLogTail: failureTail,
      humanDirective: [...new Set(humanDirectives)].join("\n"),
    };
  }
}
