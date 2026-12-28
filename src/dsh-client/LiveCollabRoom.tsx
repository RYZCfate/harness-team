/** Clean user-facing DeepSeek Harness left-sidebar Live Collaboration Room (TSX). */

import React, { useState } from "react";

import {
  AgentSidebar,
  DecisionCardList,
  DiscussionThreadList,
  ModuleTicketCard,
  RevisionDiffList,
  RoomEmptyState,
  RunHeaderBar,
  StageProgressBar,
} from "./RoomPanels.js";
import {
  buildWorkGroupStream,
  countVerifiedRevisions,
} from "../runtime/presentation.js";
import { DEFAULT_API_BASE, boxStyle, colStyle } from "./styles.js";
import { useLiveRoom } from "./useLiveRoom.js";

export interface LiveCollabRoomProps {
  apiBaseUrl?: string;
}

export function LiveCollabRoom({ apiBaseUrl = DEFAULT_API_BASE }: LiveCollabRoomProps) {
  const room = useLiveRoom(apiBaseUrl);
  const [guidanceByDecision, setGuidanceByDecision] = useState<Record<string, string>>({});
  const [teamSteer, setTeamSteer] = useState<string>("");
  const [chatTarget, setChatTarget] = useState<string>("");
  const [chatFilter, setChatFilter] = useState<"all" | "discuss" | "agent">("all");
  const [wsTab, setWsTab] = useState<"chat" | "diff" | "modules">("chat");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [quickRepo, setQuickRepo] = useState<string>("");
  const [quickGoal, setQuickGoal] = useState<string>("");

  if (!room.snapshot) {
    return (
      <RoomEmptyState
        quickRepo={quickRepo}
        quickGoal={quickGoal}
        starting={room.starting}
        statusMsg={room.statusMsg}
        onRepoChange={setQuickRepo}
        onGoalChange={setQuickGoal}
        onStart={() => void room.quickStart(quickRepo.trim(), quickGoal.trim())}
        onRecover={() => void room.recoverRun(quickRepo.trim())}
      />
    );
  }

  const { snapshot } = room;
  const isTerminal =
    snapshot.run.status === "delivered" ||
    snapshot.run.status === "stopped" ||
    snapshot.run.status === "failed";
  const bubbleCount = buildWorkGroupStream(snapshot.threads).length;
  const verifiedCount = countVerifiedRevisions(snapshot.revisions);
  const tickets = snapshot.tickets ?? [];
  const doneTickets = tickets.filter((t) => t.state === "Merged" || t.state === "Verified").length;

  const wsTabBtn = (key: "chat" | "diff" | "modules", label: string, count?: string) => (
    <button
      key={key}
      type="button"
      onClick={() => {
        setWsTab(key);
        if (key === "diff" && verifiedCount > 0 && !room.summaryDiff) {
          void room.toggleSummaryDiff();
        }
      }}
      style={{
        border: "none",
        borderBottom: wsTab === key ? "2px solid currentColor" : "2px solid transparent",
        background: "transparent",
        color: "inherit",
        opacity: wsTab === key ? 1 : 0.62,
        padding: "8px 11px",
        fontSize: "12.5px",
        fontWeight: 600,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        marginBottom: "-1px",
      }}
    >
      {label}
      {count ? (
        <span style={{ fontSize: "10.5px", padding: "1px 6px", borderRadius: "6px", background: "rgba(128,128,128,0.14)", fontVariantNumeric: "tabular-nums" }}>
          {count}
        </span>
      ) : null}
    </button>
  );

  return (
    <div style={{ ...colStyle("14px"), padding: "18px 22px", height: "100%", overflowY: "auto", boxSizing: "border-box" }}>
      <StageProgressBar snapshot={snapshot} />
      <RunHeaderBar
        run={snapshot.run}
        revisions={snapshot.revisions}
        verification={snapshot.verification}
        usageStats={snapshot.usageStats}
        onControl={(action, label) =>
          void room.postAction(room.runUrl(`/${action}`), {
            pendingMsg: `正在${label}...`,
            okMsg: `已${label}`,
            failPrefix: `${label}失败`,
          })
        }
        onDeliver={() =>
          void room.postAction(room.runUrl("/deliver"), {
            pendingMsg: "正在交付并合并到主分支...",
            okMsg: "交付完成，代码已合入主分支。",
            failPrefix: "交付失败",
            fallbackError: "当前目录有未保存的本地修改",
          })
        }
        onReset={room.resetView}
      />

      {room.statusMsg ? <div style={{ fontSize: "13px", color: "#2563eb", fontWeight: 500 }}>{room.statusMsg}</div> : null}

      <DecisionCardList
        decisions={snapshot.openDecisions}
        modules={snapshot.modules ?? []}
        verification={snapshot.verification}
        guidanceByDecision={guidanceByDecision}
        onGuidanceChange={(id, val) => setGuidanceByDecision((prev) => ({ ...prev, [id]: val }))}
        onResolve={(decisionId, option, extra) =>
          void room.postAction(room.runUrl(`/decisions/${encodeURIComponent(decisionId)}`), {
            body: {
              option,
              guidance: guidanceByDecision[decisionId] ?? "",
              ...(extra?.verificationCommand ? { verificationCommand: extra.verificationCommand } : {}),
              background: true,
            },
            pendingMsg: "正在提交您的决定...",
            okMsg: "已生效，相关成员继续工作中。",
            failPrefix: "提交失败",
          })
        }
      />

      <div style={{ display: "grid", gridTemplateColumns: "290px 1fr", gap: "16px", alignItems: "start" }}>
        <div style={{ position: "sticky", top: "0px" }}>
          <AgentSidebar
            agents={snapshot.agents}
            tickets={tickets}
            agentActivity={snapshot.agentActivity}
            agentInspect={snapshot.agentInspect}
            inventory={room.inventory}
            selectedAgentId={selectedAgentId}
            onSelectAgent={(aid) => {
              setSelectedAgentId((prev) => (prev === aid ? null : aid));
              if (selectedAgentId === aid && chatFilter === "agent") setChatFilter("all");
            }}
            onAgentAction={(agentId, action, label) =>
              void room.postAction(
                room.runUrl(`/agents/${encodeURIComponent(agentId)}/${action}`),
                {
                  pendingMsg: `正在对 ${agentId} 执行${label}...`,
                  okMsg: `已${label} ${agentId}`,
                  failPrefix: `${label}失败`,
                },
              )
            }
            onAgentLoadoutChange={(agentId, loadout) =>
              void room.postAction(
                room.runUrl(`/agents/${encodeURIComponent(agentId)}/loadout`),
                {
                  body: { loadout },
                  okMsg: `已更新 ${agentId} 的独立装备`,
                  failPrefix: "更新装备失败",
                },
              )
            }
            onDirectMessage={(agentId) => {
              setChatTarget(agentId);
              setWsTab("chat");
            }}
            liveFeed={room.liveFeed}
          />
        </div>
        <div style={{ ...boxStyle, padding: "0 14px 14px", ...colStyle("12px"), minWidth: 0 }}>
          <div style={{ display: "flex", gap: "4px", borderBottom: "1px solid rgba(128,128,128,0.18)", margin: "0 -14px", padding: "0 12px" }}>
            {wsTabBtn("chat", "工作进度群", String(bubbleCount))}
            {wsTabBtn("diff", "PR 改动审阅", verifiedCount > 0 ? `${verifiedCount} 版` : undefined)}
            {wsTabBtn("modules", "模块与工单", tickets.length > 0 ? `${doneTickets}/${tickets.length}` : undefined)}
          </div>
          {wsTab === "chat" ? (
            <DiscussionThreadList
              threads={snapshot.threads}
              agents={snapshot.agents}
              selectedAgentId={selectedAgentId}
              chatFilter={chatFilter}
              onChatFilterChange={setChatFilter}
              canSteer={!isTerminal}
              chatTarget={chatTarget}
              onChatTargetChange={setChatTarget}
              teamSteer={teamSteer}
              onTeamSteerChange={setTeamSteer}
              onTeamSteerSend={() => {
                const content = teamSteer.trim();
                if (!content) return;
                void room
                  .postAction(room.runUrl("/interject"), {
                    body: chatTarget ? { targetAgentId: chatTarget, content } : { content },
                    okMsg: chatTarget ? `已定向发送给 @${chatTarget}` : "已向全队发送您的实时指导。",
                    failPrefix: "发送失败",
                  })
                  .then((ok) => {
                    if (ok) setTeamSteer("");
                  });
              }}
            />
          ) : wsTab === "diff" ? (
            <RevisionDiffList
              run={snapshot.run}
              modules={snapshot.modules ?? []}
              revisions={snapshot.revisions}
              expandedDiffRev={room.expandedDiffRev}
              diffByRev={room.diffByRev}
              summaryDiff={room.summaryDiff}
              canRework={!isTerminal}
              onToggleDiff={(revId) => void room.toggleDiff(revId)}
              onToggleSummaryDiff={() => void room.toggleSummaryDiff()}
              onRequestRework={(feedback, moduleId) =>
                void room
                  .postAction(room.runUrl("/rework"), {
                    body: {
                      feedback,
                      ...(moduleId ? { moduleId } : {}),
                      background: true,
                    },
                    pendingMsg: "正在打回返工...",
                    okMsg: "已打回对应成员返工修改并重新验收。",
                    failPrefix: "打回返工失败",
                  })
                  .then((ok) => {
                    if (ok) {
                      room.clearSummaryDiff();
                      setWsTab("chat");
                    }
                  })
              }
            />
          ) : (
            <ModuleTicketCard modules={snapshot.modules ?? []} tickets={tickets} />
          )}
        </div>
      </div>
    </div>
  );
}
