/** Briefing-style Collaboration Room: stage bar, key decisions highlight, folded routine syncs. */

export const MCP_APP_ROOM_JS = `
  const STATE_CN = {
    Working: ["进行中", "ok"],
    Waiting: ["等待协作", "info"],
    Idle: ["待命", ""],
    Blocked_Human: ["等待你拍板", "warn"],
    Done: ["已完成", "ok"],
    Error: ["需关注", "danger"],
  };
  const ROLE_CN = { architect: "架构师", developer: "开发", dev: "开发", qa: "测试 QA", reviewer: "审查" };
  const KEY_RE = /(选型|架构|接口|契约|方案|权衡|调整|重构|兼容|风险|性能|安全|拆分|放弃|改用|采用|反对|分歧|trade-?off|schema|contract|breaking|refactor|migrate|decision|proposal|reject)/i;

  function isKeyMsg(m) {
    return m.stance === "disagree" || m.stance === "proposal" || m.kind === "contract" || m.kind === "bug" || m.kind === "human_interject" || KEY_RE.test(m.content || "");
  }

  function computeStageIndex(snap) {
    if (!snap?.run) return -1;
    if (snap.run.status === "delivered") return 4;
    const revs = snap.revisions?.length || 0;
    const mods = snap.modules?.length || 0;
    const hasQa = (snap.agents || []).some((a) => (a.role === "qa" || a.role === "reviewer") && a.state === "Working");
    if (revs > 0 && hasQa) return 2;
    if (revs > 0 && (snap.openDecisions?.length || 0) === 0 && !(snap.agents || []).some((a) => a.state === "Working")) return 3;
    if (mods > 0) return 1;
    return 0;
  }

  function renderRoom() {
    const snap = state.snapshot;
    const el = document.getElementById("panel-room");
    if (!el) return;
    const run = snap?.run;

    let html = '<div class="card"><div class="card-head"><h3>发起新任务</h3><span class="muted">架构先行 · 物理隔离 · 验收后交付</span></div>' +
      '<div class="grid2"><label class="field">Git 仓库路径<input id="in-repo" placeholder="留空默认当前工作区" /></label>' +
      '<label class="field">开发目标<input id="in-goal" placeholder="例如：实现订单导出模块并补全单元测试" /></label></div>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="primary" id="btn-start">启动 AI 团队</button>' +
      '<button type="button" id="btn-refresh">刷新简报</button></div></div>';

    if (!run) {
      html += '<div class="card muted" style="text-align:center;padding:24px">当前没有进行中的协作任务。可以在上方发起，或直接在 Codex 对话中下达目标。</div>';
      el.innerHTML = html;
      bindRoomEvents();
      return;
    }

    const stageIdx = computeStageIndex(snap);
    const stageNames = ["1. 方案设计", "2. 并行开发", "3. 隐藏验收与 QA", "4. 审查与交付"];
    html += '<div class="stages-bar">' + stageNames.map((name, i) => {
      const cls = i < stageIdx ? "done" : i === stageIdx ? "active" : "";
      return '<div class="stage-step ' + cls + '">' + (i < stageIdx ? "✓ " : i === stageIdx ? "● " : "") + esc(name) + '</div>';
    }).join("") + '</div>';

    const revs = snap.revisions || [];
    const latestRev = revs.length > 0 ? revs[revs.length - 1].revId : 0;
    const runStatusCls = run.status === "delivered" ? "ok" : run.status === "paused" || run.status.includes("block") ? "warn" : "info";
    html += '<div class="card"><div class="row between">' +
      '<div class="row"><strong>任务简报</strong><span class="badge ' + runStatusCls + '">' + esc(run.status) + '</span>' +
      '<span class="muted">集成分支 <span class="mono">' + esc(run.integrationBranch) + '</span> · v' + esc(latestRev) + '</span></div>' +
      '<div class="row"><button type="button" id="btn-pause">暂停</button><button type="button" id="btn-resume">继续</button>' +
      '<button type="button" class="danger" id="btn-stop">停止</button>' +
      '<button type="button" class="primary" id="btn-deliver">确认交付至主分支</button></div></div>' +
      '<div style="margin-top:8px;font-size:13px">' + esc(run.goal) + '</div></div>';

    const decisions = snap.openDecisions || [];
    if (decisions.length > 0) {
      html += '<div class="card"><div class="card-head"><h3><span class="stage-tag">需拍板</span> 等待你的决断 (' + decisions.length + ')</h3></div>';
      for (const d of decisions) {
        html += '<div class="brief-item warn"><div><strong>' + esc(d.title) + '</strong></div>' +
          '<div class="muted" style="margin-top:3px">' + esc(d.summary) + '</div>' +
          '<input data-guide="' + esc(d.decisionId) + '" placeholder="可选：补充修改意见或技术要求" style="margin:8px 0" />' +
          '<div class="row">' +
          (d.options || []).map((opt) =>
            '<button type="button" class="primary" data-decide="' + esc(d.decisionId) + '" data-opt="' + esc(opt) + '">' + esc(opt) + '</button>'
          ).join("") + '</div></div>';
      }
      html += '</div>';
    }

    const mods = snap.modules || [];
    const tks = snap.tickets || [];
    if (mods.length > 0 || tks.length > 0) {
      html += '<div class="card"><div class="card-head"><h3>模块进度与交付物</h3><span class="muted">' + mods.length + ' 个模块 · ' + tks.length + ' 项任务</span></div><div class="grid2">';
      for (const t of tks) {
        const cls = t.state === "Merged" || t.state === "Verified" ? "ok" : t.state.includes("Fail") || t.state.includes("Block") ? "warn" : "info";
        html += '<div class="brief-item"><div class="row between"><strong>' + esc(t.title) + '</strong><span class="badge ' + cls + '">' + esc(t.state) + '</span></div>' +
          '<div class="muted" style="margin-top:3px">负责：' + esc(t.assigneeAgentId) + (t.moduleId ? ' · 模块 ' + esc(t.moduleId) : '') + '</div></div>';
      }
      html += '</div></div>';
    }

    html += '<div class="card"><div class="card-head"><h3>团队成员状态</h3><span class="muted">共 ' + (snap.agents?.length || 0) + ' 位</span></div><div class="grid3">';
    for (const a of snap.agents || []) {
      const [stText, stCls] = STATE_CN[a.state] || [a.state, ""];
      const rLabel = ROLE_CN[a.role] || a.role;
      html += '<div class="brief-item"><div class="row between"><div class="row"><span class="avatar">' + esc(rLabel.slice(0, 1)) + '</span><strong>' + esc(rLabel) + '</strong></div>' +
        '<span class="badge ' + stCls + '">' + esc(stText) + '</span></div>' +
        '<div class="muted" style="margin-top:4px">' + esc(a.agentId) + (a.moduleId ? ' · ' + esc(a.moduleId) : '') + '</div></div>';
    }
    html += '</div></div>';

    if (revs.length > 0) {
      html += '<div class="card"><div class="card-head"><h3>已通过验收的版本</h3><span class="muted">随时可展开审阅 Diff</span></div>';
      for (const r of revs) {
        const revKey = "v" + String(r.revId);
        const diffTxt = state.diffs[revKey];
        html += '<div class="brief-item"><div class="row between">' +
          '<div><strong class="mono">' + esc(revKey) + '</strong> <span class="muted">' + esc(r.summary || r.sourceTicketId || "已通过隐藏测试") + ' · ' + esc(r.sourceAgentId || "") + '</span></div>' +
          '<button type="button" data-diff="' + esc(revKey) + '">' + (diffTxt ? "收起 Diff" : "查看 Diff") + '</button></div>' +
          (diffTxt ? '<div class="diff">' + esc(diffTxt) + '</div>' : '') + '</div>';
      }
      html += '</div>';
    }

    const threads = snap.threads || [];
    html += '<div class="card"><div class="card-head"><h3>团队讨论摘要</h3><span class="muted">突出关键技术抉择，常规同步自动收起 · 支持实时插话</span></div>';
    if (threads.length === 0) {
      html += '<div class="muted">暂无内部讨论记录。</div>';
    }
    for (const t of threads.slice(-5)) {
      const msgs = t.messages || [];
      const keyMsgs = msgs.filter(isKeyMsg);
      const routineMsgs = msgs.filter((m) => !isKeyMsg(m));
      html += '<div class="brief-item"><div class="row between" style="margin-bottom:6px"><strong>' + esc(t.topic || "协作讨论") + '</strong><span class="badge">' + esc(t.state) + '</span></div>';
      if (keyMsgs.length > 0) {
        for (const m of keyMsgs.slice(-5)) {
          const isWarn = m.stance === "disagree" || m.kind === "bug";
          html += '<div class="brief-item ' + (isWarn ? "warn" : "key") + '">' +
            '<div class="brief-meta"><strong>' + esc(m.senderId) + '</strong>' + (m.recipientId ? '<span class="muted">→ ' + esc(m.recipientId) + '</span>' : '') +
            '<span class="badge ' + (isWarn ? "warn" : "info") + '">' + (isWarn ? "分歧 / 风险" : "关键抉择") + '</span></div>' +
            '<div>' + esc(m.content) + '</div></div>';
        }
      } else if (routineMsgs.length > 0) {
        const latest = routineMsgs[routineMsgs.length - 1];
        html += '<div class="muted">最近同步（' + esc(latest.senderId) + '）：' + esc(String(latest.content || "").slice(0, 110)) + '</div>';
      }
      if (routineMsgs.length > 0) {
        html += '<details class="fold"><summary>展开其余 ' + routineMsgs.length + ' 条常规同步记录</summary>' +
          routineMsgs.slice(-8).map((m) => '<div class="muted" style="padding:3px 0"><strong>' + esc(m.senderId) + '</strong>：' + esc(m.content) + '</div>').join("") + '</details>';
      }
      html += '<div class="row" style="margin-top:8px"><input data-interject-in="' + esc(t.threadId) + '" placeholder="向团队实时插话（运行中的 Codex 成员会即时收到）..." style="flex:1" />' +
        '<button type="button" data-interject-btn="' + esc(t.threadId) + '">发送插话</button></div></div>';
    }
    html += '</div>';
    el.innerHTML = html;
    bindRoomEvents();
  }

  function bindRoomEvents() {
    const runId = state.snapshot?.run?.runId;
    document.getElementById("btn-start")?.addEventListener("click", async () => {
      const goal = document.getElementById("in-goal")?.value?.trim();
      const repo_root = document.getElementById("in-repo")?.value?.trim() || undefined;
      if (!goal) return setToast("请先填写开发目标");
      await callTool("ai_team_start", { goal, repo_root, background: true });
      rpcNotify("ui/update-model-context", { content: [{ type: "text", text: "User started AI Team run: " + goal }] });
    });
    document.getElementById("btn-refresh")?.addEventListener("click", () => callTool("ai_team_status", { run_id: runId }));
    document.getElementById("btn-pause")?.addEventListener("click", () => callTool("ai_team_control", { run_id: runId, action: "pause" }));
    document.getElementById("btn-resume")?.addEventListener("click", () => callTool("ai_team_control", { run_id: runId, action: "resume" }));
    document.getElementById("btn-stop")?.addEventListener("click", () => callTool("ai_team_control", { run_id: runId, action: "stop" }));
    document.getElementById("btn-deliver")?.addEventListener("click", () => callTool("ai_team_deliver", { run_id: runId }));

    document.querySelectorAll("[data-decide]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const decision_id = btn.getAttribute("data-decide");
        const option = btn.getAttribute("data-opt");
        const guidance = document.querySelector('[data-guide="' + decision_id + '"]')?.value || "";
        await callTool("ai_team_decide", { run_id: runId, decision_id, option, guidance, background: true });
        rpcNotify("ui/update-model-context", { content: [{ type: "text", text: "User decided " + option + " on " + decision_id }] });
      });
    });

    document.querySelectorAll("[data-interject-btn]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const thread_id = btn.getAttribute("data-interject-btn");
        const input = document.querySelector('[data-interject-in="' + thread_id + '"]');
        const content = input?.value?.trim();
        if (!content) return;
        await callTool("ai_team_interject", { run_id: runId, thread_id, content });
        if (input) input.value = "";
      });
    });

    document.querySelectorAll("[data-diff]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rev = btn.getAttribute("data-diff");
        if (state.diffs[rev]) { delete state.diffs[rev]; renderRoom(); return; }
        const res = await callTool("ai_team_diff", { run_id: runId, revision_id: rev });
        if (res?.diff != null) { state.diffs[rev] = res.diff || "(空 Diff)"; renderRoom(); }
      });
    });
  }
`;
