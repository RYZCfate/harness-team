/** Clean user-facing DeepSeek Harness left-sidebar Live Collaboration Room (TSX). */

import React, { useState } from "react";

import {
  AgentSidebar,
  DecisionCardList,
  DiscussionThreadList,
  RevisionDiffList,
  RoomEmptyState,
  RunHeaderBar,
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
      />
    );
  }

  const { snapshot } = room;

  return (
    <div style={{ ...colStyle("16px"), padding: "18px 22px", height: "100%", overflowY: "auto", boxSizing: "border-box" }}>
      <RunHeaderBar
        run={snapshot.run}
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
        guidanceByDecision={guidanceByDecision}
        onGuidanceChange={(id, val) => setGuidanceByDecision((prev) => ({ ...prev, [id]: val }))}
        onResolve={(decisionId, option) =>
          void room.postAction(room.runUrl(`/decisions/${encodeURIComponent(decisionId)}`), {
            body: { option, guidance: guidanceByDecision[decisionId] ?? "", background: true },
            pendingMsg: "正在提交您的决定...",
            okMsg: "已生效，相关成员继续工作中。",
            failPrefix: "提交失败",
          })
        }
      />

      <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: "16px" }}>
        <AgentSidebar agents={snapshot.agents} liveFeed={room.liveFeed} />
        <div style={{ ...colStyle("14px"), minWidth: 0 }}>
          <RevisionDiffList
            revisions={snapshot.revisions}
            expandedDiffRev={room.expandedDiffRev}
            diffByRev={room.diffByRev}
            onToggleDiff={(revId) => void room.toggleDiff(revId)}
          />
          <DiscussionThreadList
            threads={snapshot.threads}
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
