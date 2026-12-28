/** Briefing-style Collaboration Room: stage bar, module boundaries, colored Diff, polling-safe inputs. */

import {
  AGENT_STATE_LABELS,
  DECISION_OPTION_LABELS,
  KEY_DECISION_RE,
  ROLE_LABELS,
  RUN_STATUS_LABELS,
  THREAD_STATE_LABELS,
  TICKET_STATE_LABELS,
} from "../runtime/index.js";

export const MCP_APP_ROOM_JS = `
  const STATE_CLS = {
    Working: "ok",
    Waiting: "info",
    Idle: "",
    Blocked_Human: "warn",
    Done: "ok",
    Paused: "warn",
    Error: "danger",
  };
  const STATE_CN = ${JSON.stringify(AGENT_STATE_LABELS)};
  const ROLE_CN = ${JSON.stringify(ROLE_LABELS)};
  const RUN_CN = ${JSON.stringify(RUN_STATUS_LABELS)};
  const TICKET_CN = ${JSON.stringify(TICKET_STATE_LABELS)};
  const THREAD_CN = ${JSON.stringify(THREAD_STATE_LABELS)};
  const OPT_CN = ${JSON.stringify(DECISION_OPTION_LABELS)};
  const KEY_RE = new RegExp(${JSON.stringify(KEY_DECISION_RE.source)}, "i");

  function fmtActor(id, role, mod) {
    if (id === "human") return "我";
    if (id === "system") return "系统";
    if (role && ROLE_CN[role]) return mod ? ROLE_CN[role] + " · " + mod : ROLE_CN[role];
    if (String(id).startsWith("architect")) return "架构师";
    if (String(id).startsWith("qa")) return "测试 QA";
    if (String(id).startsWith("reviewer")) return "审查";
    const m = /^dev-(.+)-\\d+$/.exec(String(id));
    return m && m[1] ? "开发 · " + m[1] : String(id || "");
  }

  function cleanMsg(raw) {
    return String(raw || "")
      .replace(/\\n?When done, call submit_review\\([^)]*\\)\\.?/gi, "")
      .replace(/^Review request for review_id=[^\\s]+ \\((commit [a-f0-9]+)\\):\\s*/i, "提交代码审查（$1）：")
      .replace(/^\\[QA-[a-f0-9]+\\]\\s*/i, "")
      .replace(/^\\[PLAN REJECTED\\]\\s*/i, "方案退回意见：")
      .trim();
  }

  function isKeyMsg(m) {
    return m.stance === "disagree" || m.stance === "proposal" || m.kind === "contract" || m.kind === "bug" || m.kind === "human_interject" || KEY_RE.test(m.content || "");
  }

  function isBaselineRev(r) {
    return r && r.revId === 1 && !r.sourceAgentId && r.summary === "Initial integration baseline";
  }

  function computeStageIndex(snap) {
    if (!snap?.run) return -1;
    const st = snap.run.status;
    if (st === "delivered") return 4;
    if (st === "awaiting_delivery") return 3;
    if (st === "awaiting_plan") return 0;
    const verifiedRevs = (snap.revisions || []).filter((r) => !isBaselineRev(r)).length;
    const hasQa = (snap.agents || []).some((a) => (a.role === "qa" || a.role === "reviewer") && a.state === "Working");
    if (verifiedRevs > 0 && hasQa) return 2;
    if ((snap.modules?.length || 0) > 0) return 1;
    return 0;
  }

  function renderColoredDiff(diffText) {
    return String(diffText || "(空 Diff)").split(/\\r?\\n/).map((line) => {
      let cls = "";
      if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("diff --git") || line.startsWith("index ")) cls = "meta";
      else if (line.startsWith("@@")) cls = "hunk";
      else if (line.startsWith("+")) cls = "add";
      else if (line.startsWith("-")) cls = "del";
      return '<div class="diff-line ' + cls + '">' + esc(line || " ") + '</div>';
    }).join("");
  }

  function fmtRelTime(iso) {
    if (!iso) return "";
    const diff = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
    if (!Number.isFinite(diff) || diff < 5) return "刚刚";
    if (diff < 60) return diff + "s 前";
    return Math.floor(diff / 60) + "m 前";
  }

  function computeRoomSig(snap) {
    const run = snap?.run;
    const msgCount = (snap?.threads || []).reduce((n, t) => n + (t.messages?.length || 0), 0);
    const actEntries = Object.entries(snap?.agentActivity || {}).map(([k, v]) => k + ":" + (v?.summary || "") + ":" + (v?.updatedAt || ""));
    return JSON.stringify([
      run?.runId || "", run?.status || "", run?.totalTokens || 0,
      snap?.verification?.configured ? snap?.verification?.command : "none",
      snap?.modules?.length || 0,
      (snap?.tickets || []).map((t) => t.ticketId + ":" + t.state),
      (snap?.agents || []).map((a) => a.agentId + ":" + a.state),
      actEntries,
      (snap?.openDecisions || []).map((d) => d.decisionId),
      (snap?.revisions || []).length,
      msgCount,
      Object.keys(state.diffs).sort(),
      state.summaryDiff ? (state.summaryDiff.files_changed?.length || 1) : 0,
      JSON.stringify(state.planModCounts),
      state.confirmAction || "",
      state.showNewRunForm ? 1 : 0,
      state.config?.models?.default_slot_id || "",
      state.config?.roles?.architect || 0,
      state.config?.roles?.dev_per_module || 0,
    ]);
  }

  function captureInteractionState(root) {
    const scrollByRev = {};
    root.querySelectorAll("[data-diff-box]").forEach((box) => {
      scrollByRev[box.getAttribute("data-diff-box")] = box.scrollTop;
    });
    const active = document.activeElement;
    let focusKey = null;
    let selStart = null;
    let selEnd = null;
    if (active && root.contains(active)) {
      if (active.id) focusKey = "#" + active.id;
      else if (active.hasAttribute("data-interject-in")) focusKey = '[data-interject-in="' + active.getAttribute("data-interject-in") + '"]';
      else if (active.hasAttribute("data-guide")) focusKey = '[data-guide="' + active.getAttribute("data-guide") + '"]';
      else if (active.hasAttribute("data-plan-verify")) focusKey = '[data-plan-verify]';
      if (typeof active.selectionStart === "number") { selStart = active.selectionStart; selEnd = active.selectionEnd; }
    }
    return { scrollByRev, focusKey, selStart, selEnd };
  }

  function restoreInteractionState(root, saved) {
    for (const [rev, top] of Object.entries(saved.scrollByRev || {})) {
      const box = root.querySelector('[data-diff-box="' + rev + '"]');
      if (box) box.scrollTop = top;
    }
    if (saved.focusKey) {
      const el = root.querySelector(saved.focusKey);
      if (el && typeof el.focus === "function") {
        el.focus();
        if (saved.selStart != null && typeof el.setSelectionRange === "function") {
          try { el.setSelectionRange(saved.selStart, saved.selEnd ?? saved.selStart); } catch {}
        }
      }
    }
  }

  function renderRoom(force) {
    const snap = state.snapshot;
    const el = document.getElementById("panel-room");
    if (!el) return;
    const sig = computeRoomSig(snap);
    if (!force && sig === state.lastRoomSig) return;
    const savedUi = captureInteractionState(el);
    state.lastRoomSig = sig;

    const run = snap?.run;
    const cfg = state.config;
    const showIdle = !run || state.showNewRunForm;

    if (showIdle) {
      const lineup = cfg
        ? '架构 ×' + esc(cfg.roles?.architect ?? 1) + ' · 开发 ×' + esc(cfg.roles?.dev_per_module ?? 1) + '/模块 · QA ×' + esc(cfg.roles?.qa ?? 1) + ' · 审查 ×' + esc(cfg.roles?.reviewer ?? 1) + ' · 默认模型 <span class="mono">' + esc(cfg.models?.default_slot_id || "-") + '</span>'
        : "正在读取团队配置...";
      const bestReal = typeof findBestRealModel === "function" ? findBestRealModel() : null;
      const idleMockWarn = cfg?.models?.default_slot_id === "default-mock"
        ? '<div class="dirty-bar"><span><strong>⚠️ 当前默认模型为模拟演示（Mock）</strong> <span class="muted">建议先切为真实宿主模型再开工。</span></span>' +
          (bestReal ? '<button type="button" class="primary" data-room-use-real="' + esc(bestReal.slot_id) + '">一键切到 ' + esc(bestReal.model_name) + '</button>' : '<button type="button" id="btn-goto-cfg">前往配置模型</button>') + '</div>'
        : "";
      let idleHtml =
        idleMockWarn +
        '<div class="flow-grid">' +
        '<div class="flow-step"><strong>1. 架构先出方案</strong><span class="muted">划清模块边界与验收命令，你批准后再开工</span></div>' +
        '<div class="flow-step"><strong>2. 独立 Worktree 开发</strong><span class="muted">各模块并行编码，事前与事后双重防越界</span></div>' +
        '<div class="flow-step"><strong>3. 隐藏全量验收</strong><span class="muted">开发阶段隐藏测试防作弊，合入后自动 QA</span></div>' +
        '<div class="flow-step"><strong>4. PR 总览再交付</strong><span class="muted">只动集成分支，审阅净改动后才合入 main</span></div></div>' +
        '<div class="card row between" style="padding:11px 15px">' +
        '<div class="muted">当前编制：' + lineup + '</div>' +
        '<div class="row">' + (run ? '<button type="button" id="btn-back-run">返回当前任务</button>' : '') +
        '<button type="button" id="btn-goto-cfg">调整团队与装备</button></div></div>' +
        '<div class="card"><div class="card-head"><h3>发起协作任务</h3><span class="muted">也可以直接在 Codex 对话中下达开发目标</span></div>' +
        '<div class="grid2"><label class="field">Git 仓库路径<input id="in-repo" placeholder="留空默认当前工作区" value="' + esc(state.startForm.repo || "") + '" /></label>' +
        '<label class="field">开发目标<input id="in-goal" placeholder="例如：实现订单导出模块并补全单元测试" value="' + esc(state.startForm.goal || "") + '" /></label></div>' +
        '<div style="margin-top:8px"><label class="field">隐藏验收命令（可选，留空自动探测项目测试脚本）<input id="in-verify" placeholder="例如：pnpm test / pytest -q / go test ./..." value="' + esc(state.startForm.verifyCmd || "") + '" /></label></div>' +
        '<div class="row" style="margin-top:10px"><button type="button" class="primary" id="btn-start">启动 AI 团队</button>' +
        '<button type="button" id="btn-refresh">刷新状态</button></div></div>';
      el.innerHTML = idleHtml;
      restoreInteractionState(el, savedUi);
      return;
    }

    const stageIdx = computeStageIndex(snap);
    const stageNames = ["1. 方案设计", "2. 并行开发", "3. 隐藏验收与 QA", "4. 审查与交付"];
    let html = '<div class="stages-bar">' + stageNames.map((name, i) => {
      const cls = i < stageIdx ? "done" : i === stageIdx ? "active" : "";
      return '<div class="stage-step ' + cls + '">' + (i < stageIdx ? "✓ " : i === stageIdx ? "● " : "") + esc(name) + '</div>';
    }).join("") + '</div>';

    const revs = snap.revisions || [];
    const verifiedRevs = revs.filter((r) => !isBaselineRev(r));
    const latestVer = verifiedRevs.length > 0 ? verifiedRevs[verifiedRevs.length - 1] : null;
    const isTerminal = run.status === "delivered" || run.status === "stopped" || run.status === "failed";
    const runStatusCls = run.status === "delivered" || run.status === "awaiting_delivery" ? "ok" : run.status === "paused" || run.status === "awaiting_plan" ? "warn" : run.status === "failed" ? "danger" : "info";
    const runStatusText = RUN_CN[run.status] || run.status;
    const tokenNote = run.totalTokens > 0 ? ' · 已消耗 ' + esc(run.totalTokens.toLocaleString()) + ' tokens' + (run.totalCostUsd > 0 ? ' ($' + esc(Number(run.totalCostUsd).toFixed(3)) + ')' : '') : '';
    const verInfo = snap.verification;
    const verBadge = verInfo
      ? (verInfo.configured && verInfo.command
          ? '<span class="badge ok" title="隐藏沙箱验收命令">验收：' + esc(verInfo.command) + '</span>'
          : '<span class="badge warn" title="未检测到项目测试脚本，当前仅做代码审查">⚠️ 未检测到测试命令（仅代码审查）</span>')
      : "";

    let actionBtns = '<button type="button" id="btn-refresh">刷新</button>';
    if (run.status === "running") actionBtns += '<button type="button" id="btn-pause">暂停</button>';
    if (run.status === "paused") actionBtns += '<button type="button" class="primary" id="btn-resume">继续推进</button>';
    if (!isTerminal) actionBtns += '<button type="button" class="danger" id="btn-ask-stop">停止</button>';
    if (run.status === "awaiting_delivery") actionBtns += '<button type="button" class="primary" id="btn-ask-deliver">确认交付至主分支</button>';
    if (isTerminal) actionBtns += '<button type="button" class="primary" id="btn-new-run">发起新任务</button>';

    let confirmHtml = "";
    if (state.confirmAction === "stop") {
      confirmHtml = '<div class="confirm-bar"><span><strong>确认停止当前任务？</strong>停止后将取消正在进行的轮次（已有集成分支改动会保留）。</span>' +
        '<div class="row"><button type="button" id="btn-cancel-confirm">取消</button><button type="button" class="danger" id="btn-confirm-stop">确认停止</button></div></div>';
    } else if (state.confirmAction === "deliver") {
      confirmHtml = '<div class="confirm-bar"><span><strong>确认合并交付到主分支 <span class="mono">' + esc(run.sourceBranch || "main") + '</span>？</strong>请确保已审阅下方 PR 总 Diff 且目标仓库无未提交修改。</span>' +
        '<div class="row"><button type="button" id="btn-cancel-confirm">先看 Diff</button><button type="button" class="primary" id="btn-confirm-deliver">确认合并至主分支</button></div></div>';
    }

    html += '<div class="card"><div class="row between">' +
      '<div class="row"><strong>当前任务</strong><span class="badge ' + runStatusCls + '">' + esc(runStatusText) + '</span>' + verBadge +
      '<span class="muted">集成分支 <span class="mono">' + esc(run.integrationBranch) + '</span> · 已验收 ' + verifiedRevs.length + ' 版' + (latestVer ? ' (最新 v' + esc(latestVer.revId) + ')' : '') + tokenNote + '</span></div>' +
      '<div class="row">' + actionBtns + '</div></div>' +
      '<div style="margin-top:8px;font-size:13.5px;font-weight:500">' + esc(run.goal) + '</div>' + confirmHtml + '</div>';

    const mods = snap.modules || [];
    const decisions = snap.openDecisions || [];
    if (decisions.length > 0) {
      html += '<div class="card"><div class="card-head"><h3><span class="stage-tag">需拍板</span> 等待你的决断 (' + decisions.length + ')</h3><span class="muted">拍板后团队将自动继续推进</span></div>';
      for (const d of decisions) {
        const dTitle = d.title === "Approve Architecture & Dynamic Module Plan" ? "确认架构与模块拆分方案" : d.title;
        let planControls = "";
        if (d.triggerReason === "plan_approval") {
          if (mods.length > 0) {
            planControls += '<div style="margin:8px 0 6px">' + mods.map((m) => {
              const curCnt = state.planModCounts[m.moduleId] ?? (cfg?.roles?.module_overrides?.[m.moduleId] ?? cfg?.roles?.dev_per_module ?? 1);
              return '<div class="row between" style="padding:5px 0;border-bottom:1px dashed var(--border)">' +
                '<div><strong>' + esc(m.name) + '</strong> <span class="mono muted">(' + esc(m.moduleId) + ')</span> ' +
                (m.writeScope || []).map((s) => '<span class="scope-tag">' + esc(s) + '</span>').join("") + '</div>' +
                '<div class="row"><span class="muted">开发人数</span><div class="stepper">' +
                '<button type="button" data-plan-mod="' + esc(m.moduleId) + '" data-plan-d="-1"' + (curCnt <= 1 ? " disabled" : "") + '>−</button>' +
                '<span class="val">' + esc(curCnt) + '</span>' +
                '<button type="button" data-plan-mod="' + esc(m.moduleId) + '" data-plan-d="1"' + (curCnt >= 3 ? " disabled" : "") + '>+</button></div></div></div>';
            }).join("") + '</div>';
          }
          const verifyVal = state.planVerifyCmd || verInfo?.command || "";
          planControls += '<label class="field" style="margin:6px 0">隐藏验收测试命令' +
            (verInfo && !verInfo.configured ? ' <span style="color:var(--warn)">（⚠️ 未自动检测到测试命令，建议在此补填）</span>' : '') +
            '<input data-plan-verify="1" value="' + esc(verifyVal) + '" placeholder="如 pnpm test / pytest -q（留空沿用当前设置）" /></label>';
        }
        html += '<div class="brief-item warn"><div><strong>' + esc(dTitle) + '</strong></div>' +
          '<div class="muted" style="margin-top:3px">' + esc(d.summary) + '</div>' + planControls +
          '<input data-guide="' + esc(d.decisionId) + '" value="' + esc(state.guideDrafts[d.decisionId] || "") + '" placeholder="可选：补充修改意见或技术要求（如打回方案时请填写改动方向）" style="margin:8px 0" />' +
          '<div class="row">' +
          (d.options || []).map((opt, idx) =>
            '<button type="button" class="' + (idx === 0 ? "primary" : "") + '" data-decide="' + esc(d.decisionId) + '" data-opt="' + esc(opt) + '">' + esc(OPT_CN[opt] || opt) + '</button>'
          ).join("") + '</div></div>';
      }
      html += '</div>';
    }

    let leftCol = "";
    if (verifiedRevs.length > 0) {
      const sd = state.summaryDiff;
      const prCls = run.status === "awaiting_delivery" ? "card pr-card" : "card";
      leftCol += '<div class="' + prCls + '"><div class="card-head"><h3><span class="stage-tag">PR 总览</span> 交付前净改动（' + esc(run.sourceBranch || "main") + ' → ' + esc(run.integrationBranch) + '）</h3>' +
        '<button type="button" class="' + (run.status === "awaiting_delivery" ? "primary" : "") + '" id="btn-summary-diff">' + (sd ? "收起总 Diff" : "查看全部净改动") + '</button></div>';
      if (sd) {
        leftCol += '<div class="row" style="margin-bottom:6px">' +
          '<span class="badge info">改动 ' + esc(sd.files_changed?.length || 0) + ' 个文件</span>' +
          '<span class="badge ok">+' + esc(sd.insertions || 0) + '</span>' +
          '<span class="badge danger">-' + esc(sd.deletions || 0) + '</span></div>' +
          (sd.files_changed?.length ? '<div style="margin-bottom:6px">' + sd.files_changed.map((f) => '<span class="scope-tag">' + esc(f) + '</span>').join("") + '</div>' : '') +
          '<div class="diff" data-diff-box="summary">' + renderColoredDiff(sd.diff || "(无代码文本差异)") + '</div>';
      } else {
        leftCol += '<div class="muted">共经过 ' + verifiedRevs.length + ' 次验收合入。点击右侧按钮可一键查看合并到 <span class="mono">' + esc(run.sourceBranch || "main") + '</span> 前的全部净代码差异。</div>';
      }
      leftCol += '</div>';
    }

    const tks = snap.tickets || [];
    if (mods.length > 0 || tks.length > 0) {
      leftCol += '<div class="card"><div class="card-head"><h3>模块边界与任务进度</h3><span class="muted">' + mods.length + ' 个模块 · ' + tks.length + ' 项任务</span></div>';
      if (mods.length > 0) {
        leftCol += '<div style="margin-bottom:' + (tks.length > 0 ? "10px" : "0") + '">' + mods.map((m) =>
          '<div class="brief-item"><div class="row between"><strong>' + esc(m.name) + '</strong><span class="badge">' + esc(m.moduleId) + '</span></div>' +
          '<div style="margin-top:4px">' + (m.writeScope || []).map((s) => '<span class="scope-tag">' + esc(s) + '</span>').join("") + '</div></div>'
        ).join("") + '</div>';
      }
      if (tks.length > 0) {
        leftCol += tks.map((t) => {
          const cls = t.state === "Merged" || t.state === "Verified" ? "ok" : t.state.includes("Fail") || t.state.includes("Block") || t.state === "Rework" ? "warn" : "info";
          return '<div class="brief-item"><div class="row between"><strong>' + esc(t.title) + '</strong><span class="badge ' + cls + '">' + esc(TICKET_CN[t.state] || t.state) + '</span></div>' +
            '<div class="muted" style="margin-top:3px">负责：' + esc(fmtActor(t.assigneeAgentId)) + (t.moduleId ? ' · 模块 ' + esc(t.moduleId) : '') + '</div></div>';
        }).join("");
      }
      leftCol += '</div>';
    }

    if (verifiedRevs.length > 0) {
      leftCol += '<div class="card"><div class="card-head"><h3>按版本明细 (' + verifiedRevs.length + ')</h3><span class="muted">可单独展开某次合入的 Diff</span></div>';
      for (const r of verifiedRevs) {
        const revKey = "v" + String(r.revId);
        const diffTxt = state.diffs[revKey];
        leftCol += '<div class="brief-item"><div class="row between">' +
          '<div><strong class="mono">' + esc(revKey) + '</strong> <span class="muted">' + esc(r.summary || r.sourceTicketId || "已验收合入") + ' · ' + esc(fmtActor(r.sourceAgentId || "")) + '</span></div>' +
          '<button type="button" data-diff="' + esc(revKey) + '">' + (diffTxt ? "收起 Diff" : "查看 Diff") + '</button></div>' +
          (diffTxt ? '<div class="diff" data-diff-box="' + esc(revKey) + '">' + renderColoredDiff(diffTxt) + '</div>' : '') + '</div>';
      }
      leftCol += '</div>';
    }

    const threads = snap.threads || [];
    leftCol += '<div class="card"><div class="card-head"><h3>团队讨论与实时插话</h3><span class="muted">随时可向全队发话（运行中成员即时收到）</span></div>' +
      (!isTerminal
        ? '<div class="row" style="margin-bottom:10px"><input id="in-team-steer" value="' + esc(state.teamSteerDraft || "") + '" placeholder="向正在工作的团队随时发送临时要求或纠正方向（按 Enter 发送）..." style="flex:1" />' +
          '<button type="button" class="primary" id="btn-team-steer">发送给全队</button></div>'
        : "");
    if (threads.length === 0) {
      leftCol += '<div class="muted">成员正在各自工作区独立推进，暂无内部讨论记录。你可以在上方直接给全队发话。</div>';
    }
    for (const t of threads.slice(-6)) {
      const msgs = t.messages || [];
      const keyMsgs = msgs.filter(isKeyMsg);
      const routineMsgs = msgs.filter((m) => !isKeyMsg(m));
      const foldOpen = Boolean(state.openFolds[t.threadId]);
      leftCol += '<div class="brief-item"><div class="row between" style="margin-bottom:6px"><strong>' + esc(t.topic || "协作讨论") + '</strong><span class="badge">' + esc(THREAD_CN[t.state] || t.state) + '</span></div>';
      if (keyMsgs.length > 0) {
        for (const m of keyMsgs.slice(-5)) {
          const isWarn = m.stance === "disagree" || m.kind === "bug";
          leftCol += '<div class="brief-item ' + (isWarn ? "warn" : "key") + '">' +
            '<div class="brief-meta"><strong>' + esc(fmtActor(m.senderId)) + '</strong>' + (m.recipientId ? '<span class="muted">→ ' + esc(fmtActor(m.recipientId)) + '</span>' : '') +
            '<span class="badge ' + (isWarn ? "warn" : "info") + '">' + (m.senderId === "human" ? "我的指导" : isWarn ? "分歧 / 风险" : "关键抉择") + '</span></div>' +
            '<div>' + esc(cleanMsg(m.content)) + '</div></div>';
        }
      } else if (routineMsgs.length > 0) {
        const latest = routineMsgs[routineMsgs.length - 1];
        leftCol += '<div class="muted">最近同步（' + esc(fmtActor(latest.senderId)) + '）：' + esc(cleanMsg(latest.content).slice(0, 110)) + '</div>';
      }
      if (routineMsgs.length > 0) {
        leftCol += '<details class="fold" data-fold-id="' + esc(t.threadId) + '"' + (foldOpen ? " open" : "") + '><summary>展开其余 ' + routineMsgs.length + ' 条常规同步记录</summary>' +
          routineMsgs.slice(-8).map((m) => '<div class="muted" style="padding:3px 0"><strong>' + esc(fmtActor(m.senderId)) + '</strong>：' + esc(cleanMsg(m.content)) + '</div>').join("") + '</details>';
      }
      leftCol += '<div class="row" style="margin-top:8px"><input data-interject-in="' + esc(t.threadId) + '" value="' + esc(state.interjectDrafts[t.threadId] || "") + '" placeholder="回复该讨论串..." style="flex:1" />' +
        '<button type="button" data-interject-btn="' + esc(t.threadId) + '">回复</button></div></div>';
    }
    leftCol += '</div>';

    const activityMap = snap.agentActivity || {};
    let rightCol = '<div class="card"><div class="card-head"><h3>团队成员与实时动态</h3><span class="muted">共 ' + (snap.agents?.length || 0) + ' 位</span></div>';
    for (const a of snap.agents || []) {
      const stText = STATE_CN[a.state] || a.state;
      const stCls = STATE_CLS[a.state] || "";
      const actor = fmtActor(a.agentId, a.role, a.moduleId);
      const act = activityMap[a.agentId];
      const actLine = act?.summary
        ? '<div class="muted" style="margin-top:4px">' + (a.state === "Working" ? '<span class="pulse-dot"></span>' : '') + esc(act.summary) + ' · ' + esc(fmtRelTime(act.updatedAt)) + '</div>'
        : "";
      rightCol += '<div class="brief-item"><div class="row between"><div class="row"><span class="avatar">' + esc(actor.slice(0, 1)) + '</span><strong>' + esc(actor) + '</strong></div>' +
        '<span class="badge ' + stCls + '">' + esc(stText) + '</span></div>' + actLine +
        (a.writeScope?.length ? '<div style="margin-top:4px">' + a.writeScope.map((s) => '<span class="scope-tag">' + esc(s) + '</span>').join("") + '</div>' : '<div class="muted" style="margin-top:4px">只读分析 / 验收</div>') + '</div>';
    }
    rightCol += '</div>';

    html += '<div class="room-cols"><div>' + leftCol + '</div><div>' + rightCol + '</div></div>';
    el.innerHTML = html;
    restoreInteractionState(el, savedUi);
  }

  const roomPanelEl = document.getElementById("panel-room");
  roomPanelEl?.addEventListener("input", (ev) => {
    const t = ev.target;
    if (!t) return;
    if (t.id === "in-repo") state.startForm.repo = t.value || "";
    else if (t.id === "in-goal") state.startForm.goal = t.value || "";
    else if (t.id === "in-verify") state.startForm.verifyCmd = t.value || "";
    else if (t.id === "in-team-steer") state.teamSteerDraft = t.value || "";
    else if (t.hasAttribute?.("data-plan-verify")) state.planVerifyCmd = t.value || "";
    else if (t.hasAttribute?.("data-interject-in")) state.interjectDrafts[t.getAttribute("data-interject-in")] = t.value || "";
    else if (t.hasAttribute?.("data-guide")) state.guideDrafts[t.getAttribute("data-guide")] = t.value || "";
  });
  roomPanelEl?.addEventListener("toggle", (ev) => {
    const det = ev.target;
    if (det?.hasAttribute?.("data-fold-id")) {
      state.openFolds[det.getAttribute("data-fold-id")] = Boolean(det.open);
    }
  }, true);
  roomPanelEl?.addEventListener("keydown", async (ev) => {
    if (ev.key === "Enter" && ev.target?.id === "in-team-steer") {
      ev.preventDefault();
      document.getElementById("btn-team-steer")?.click();
    } else if (ev.key === "Enter" && ev.target?.hasAttribute?.("data-interject-in")) {
      ev.preventDefault();
      const tid = ev.target.getAttribute("data-interject-in");
      const btn = roomPanelEl.querySelector('[data-interject-btn="' + tid + '"]');
      if (btn) btn.click();
    }
  });
  roomPanelEl?.addEventListener("click", async (ev) => {
    const btn = ev.target?.closest?.("button");
    if (!btn) return;
    const runId = state.snapshot?.run?.runId;
    if (btn.hasAttribute("data-room-use-real")) {
      const slotId = btn.getAttribute("data-room-use-real");
      if (slotId && state.config) {
        const nextModels = { ...(state.config.models || {}), default_slot_id: slotId };
        const res = await callTool("ai_team_configure", { scope: "global", models: nextModels }, { forceRoom: true });
        if (res?.ok) setToast("已切换为真实模型");
      }
    } else if (btn.hasAttribute("data-plan-mod")) {
      const modId = btn.getAttribute("data-plan-mod");
      const delta = Number(btn.getAttribute("data-plan-d"));
      const base = state.planModCounts[modId] ?? (state.config?.roles?.module_overrides?.[modId] ?? state.config?.roles?.dev_per_module ?? 1);
      state.planModCounts[modId] = Math.max(1, Math.min(3, base + delta));
      renderRoom(true);
    } else if (btn.id === "btn-goto-cfg") {
      state.tab = "settings";
      state.hasExplicitTab = true;
      render(true);
    } else if (btn.id === "btn-new-run") {
      state.showNewRunForm = true;
      state.confirmAction = null;
      renderRoom(true);
    } else if (btn.id === "btn-back-run") {
      state.showNewRunForm = false;
      renderRoom(true);
    } else if (btn.id === "btn-start") {
      const goal = (state.startForm.goal || document.getElementById("in-goal")?.value || "").trim();
      const repo_root = (state.startForm.repo || document.getElementById("in-repo")?.value || "").trim() || undefined;
      const verification_command = (state.startForm.verifyCmd || document.getElementById("in-verify")?.value || "").trim() || undefined;
      if (!goal) return setToast("请先填写开发目标");
      state.showNewRunForm = false;
      state.confirmAction = null;
      state.summaryDiff = null;
      state.planModCounts = {};
      state.planVerifyCmd = "";
      const res = await callTool("ai_team_start", { goal, repo_root, verification_command, background: true }, { forceRoom: true });
      if (res?.ok) {
        state.startForm.goal = "";
        rpcNotify("ui/update-model-context", { content: [{ type: "text", text: "User started AI Team run: " + goal }] });
      }
    } else if (btn.id === "btn-refresh") {
      await callTool("ai_team_status", { run_id: runId }, { forceRoom: true });
    } else if (btn.id === "btn-summary-diff") {
      if (state.summaryDiff) { state.summaryDiff = null; renderRoom(true); return; }
      const res = await callTool("ai_team_diff", { run_id: runId, revision_id: "summary" });
      if (res?.ok) { state.summaryDiff = res; renderRoom(true); }
    } else if (btn.id === "btn-team-steer") {
      const content = (state.teamSteerDraft || "").trim();
      if (!content) return;
      const res = await callTool("ai_team_interject", { run_id: runId, content }, { forceRoom: true });
      if (res?.ok) {
        state.teamSteerDraft = "";
        setToast("已向全队发送指导");
        renderRoom(true);
      }
    } else if (btn.id === "btn-pause" || btn.id === "btn-resume") {
      state.confirmAction = null;
      await callTool("ai_team_control", { run_id: runId, action: btn.id.slice(4) }, { forceRoom: true });
    } else if (btn.id === "btn-ask-stop") {
      state.confirmAction = "stop";
      renderRoom(true);
    } else if (btn.id === "btn-ask-deliver") {
      state.confirmAction = "deliver";
      renderRoom(true);
    } else if (btn.id === "btn-cancel-confirm") {
      state.confirmAction = null;
      renderRoom(true);
    } else if (btn.id === "btn-confirm-stop") {
      state.confirmAction = null;
      await callTool("ai_team_control", { run_id: runId, action: "stop" }, { forceRoom: true });
    } else if (btn.id === "btn-confirm-deliver") {
      state.confirmAction = null;
      await callTool("ai_team_deliver", { run_id: runId }, { forceRoom: true });
    } else if (btn.hasAttribute("data-decide")) {
      const decision_id = btn.getAttribute("data-decide");
      const option = btn.getAttribute("data-opt");
      const guidance = (state.guideDrafts[decision_id] || "").trim();
      const module_overrides = Object.keys(state.planModCounts).length > 0 ? { ...state.planModCounts } : undefined;
      const verification_command = (state.planVerifyCmd || "").trim() || undefined;
      const res = await callTool("ai_team_decide", { run_id: runId, decision_id, option, guidance, module_overrides, verification_command, background: true }, { forceRoom: true });
      if (res?.ok) {
        delete state.guideDrafts[decision_id];
        state.planModCounts = {};
        state.planVerifyCmd = "";
      }
      rpcNotify("ui/update-model-context", { content: [{ type: "text", text: "User decided " + option + " on " + decision_id }] });
    } else if (btn.hasAttribute("data-interject-btn")) {
      const thread_id = btn.getAttribute("data-interject-btn");
      const content = (state.interjectDrafts[thread_id] || "").trim();
      if (!content) return;
      const res = await callTool("ai_team_interject", { run_id: runId, thread_id, content }, { forceRoom: true });
      if (res?.ok) {
        state.interjectDrafts[thread_id] = "";
        renderRoom(true);
      }
    } else if (btn.hasAttribute("data-diff")) {
      const rev = btn.getAttribute("data-diff");
      if (state.diffs[rev]) { delete state.diffs[rev]; renderRoom(true); return; }
      const res = await callTool("ai_team_diff", { run_id: runId, revision_id: rev });
      if (res?.diff != null) { state.diffs[rev] = res.diff || "(空 Diff)"; renderRoom(true); }
    }
  });
`;
