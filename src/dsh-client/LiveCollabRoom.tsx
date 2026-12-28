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
import { DEFAULT_API_BASE, colStyle } from "./styles.js";
import { useLiveRoom } from "./useLiveRoom.js";

export interface LiveCollabRoomProps {
  apiBaseUrl?: string;
}

export function LiveCollabRoom({ apiBaseUrl = DEFAULT_API_BASE }: LiveCollabRoomProps) {
  const room = useLiveRoom(apiBaseUrl);
  const [guidanceByDecision, setGuidanceByDecision] = useState<Record<string, string>>({});
  const [interjectByThread, setInterjectByThread] = useState<Record<string, string>>({});
  const [teamSteer, setTeamSteer] = useState<string>("");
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

  return (
    <div style={{ ...colStyle("14px"), padding: "18px 22px", height: "100%", overflowY: "auto", boxSizing: "border-box" }}>
      <StageProgressBar snapshot={snapshot} />
      <RunHeaderBar
        run={snapshot.run}
        revisions={snapshot.revisions}
        verification={snapshot.verification}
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

      <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: "16px" }}>
        <AgentSidebar
          agents={snapshot.agents}
          agentActivity={snapshot.agentActivity}
          liveFeed={room.liveFeed}
        />
        <div style={{ ...colStyle("14px"), minWidth: 0 }}>
          <ModuleTicketCard modules={snapshot.modules ?? []} tickets={snapshot.tickets ?? []} />
          <RevisionDiffList
            run={snapshot.run}
            revisions={snapshot.revisions}
            expandedDiffRev={room.expandedDiffRev}
            diffByRev={room.diffByRev}
            summaryDiff={room.summaryDiff}
            onToggleDiff={(revId) => void room.toggleDiff(revId)}
            onToggleSummaryDiff={() => void room.toggleSummaryDiff()}
          />
          <DiscussionThreadList
            threads={snapshot.threads}
            canSteer={!isTerminal}
            teamSteer={teamSteer}
            onTeamSteerChange={setTeamSteer}
            onTeamSteerSend={() => {
              const content = teamSteer.trim();
              if (!content) return;
              void room
                .postAction(room.runUrl("/interject"), {
                  body: { content },
                  okMsg: "已向全队发送您的实时指导。",
                  failPrefix: "发送失败",
                })
                .then((ok) => {
                  if (ok) setTeamSteer("");
                });
            }}
            interjectByThread={interjectByThread}
            onInterjectChange={(tid, val) => setInterjectByThread((prev) => ({ ...prev, [tid]: val }))}
            onInterjectSend={(threadId) => {
              const content = (interjectByThread[threadId] ?? "").trim();
              if (!content) return;
              void room
                .postAction(room.runUrl("/interject"), {
                  body: { threadId, content },
                  okMsg: "已发送您的指导意见。",
                  failPrefix: "发送失败",
                })
                .then((ok) => {
                  if (ok) setInterjectByThread((prev) => ({ ...prev, [threadId]: "" }));
                });
            }}
          />
        </div>
      </div>
    </div>
  );
}
