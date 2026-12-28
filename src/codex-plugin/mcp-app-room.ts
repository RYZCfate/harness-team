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

  function splitDiffByFile(diffText) {
    const raw = String(diffText || "").trim();
    if (!raw) return [];
    const chunks = raw.split(/(?=^diff --git )/m).filter((c) => c.trim());
    if (chunks.length <= 1 && !raw.startsWith("diff --git ")) {
      return [{ file: "变更详情", add: 0, del: 0, body: raw }];
    }
    return chunks.map((chunk) => {
      const lines = chunk.split(/\\r?\\n/);
      const hdr = /^diff --git a\/(.+?) b\/(.+)$/.exec(lines[0] || "");
      const file = hdr ? hdr[2] : (lines[0] || "file");
      let add = 0;
      let del = 0;
      for (const ln of lines) {
        if (ln.startsWith("+") && !ln.startsWith("+++")) add += 1;
        else if (ln.startsWith("-") && !ln.startsWith("---")) del += 1;
      }
      return { file, add, del, body: chunk };
    });
  }

  function avatarToneClass(id, role) {
    if (id === "human") return "av-human";
    const s = String(role || id || "");
    if (s.startsWith("architect")) return "av-arch";
    if (s.startsWith("dev")) return "av-dev";
    if (s.startsWith("qa")) return "av-qa";
    if (s.startsWith("reviewer")) return "av-rev";
    return "";
  }

  function renderDiffStatSquares(add, del) {
    const total = add + del;
    if (total <= 0) return "";
    const slots = 5;
    let addSq = add > 0 ? Math.max(1, Math.round((add / total) * slots)) : 0;
    let delSq = del > 0 ? Math.max(1, Math.round((del / total) * slots)) : 0;
    while (addSq + delSq > slots) {
      if (addSq >= delSq && addSq > 1) addSq -= 1;
      else if (delSq > 1) delSq -= 1;
      else break;
    }
    const neuSq = Math.max(0, slots - addSq - delSq);
    return '<span class="diffstat">' +
      '<span class="ds-sq ds-add"></span>'.repeat(addSq) +
      '<span class="ds-sq ds-del"></span>'.repeat(delSq) +
      '<span class="ds-sq ds-neu"></span>'.repeat(neuSq) +
      '</span>';
  }

  function renderFileGroupedDiff(diffText) {
    const files = splitDiffByFile(diffText);
    if (files.length === 0) return '<div class="muted">(无代码文本差异)</div>';
    return files.map((f, idx) => {
      const slash = f.file.lastIndexOf("/");
      const dirPart = slash >= 0 ? f.file.slice(0, slash + 1) : "";
      const namePart = slash >= 0 ? f.file.slice(slash + 1) : f.file;
      return '<details class="diff-file"' + (idx < 4 ? " open" : "") + '>' +
        '<summary><span class="diff-file-title"><span class="diff-chev">▸</span>' +
        (dirPart ? '<span class="diff-dir">' + esc(dirPart) + '</span>' : '') +
        '<span class="diff-name">' + esc(namePart) + '</span></span>' +
        '<span class="row" style="gap:5px;flex-shrink:0">' +
        (f.add > 0 ? '<span class="badge ok num">+' + f.add + '</span>' : '') +
        (f.del > 0 ? '<span class="badge danger num">-' + f.del + '</span>' : '') +
        renderDiffStatSquares(f.add, f.del) +
        '</span></summary><div class="diff">' + renderColoredDiff(f.body) + '</div></details>';
    }).join("");
  }

  function fmtRelTime(iso) {
    if (!iso) return "";
    const diff = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
    if (!Number.isFinite(diff) || diff < 5) return "刚刚";
    if (diff < 60) return diff + "s 前";
    return Math.floor(diff / 60) + "m 前";
  }

  function classifyBubble(m) {
    const c = String(m.content || "");
    if (m.senderId === "human" || m.kind === "human_interject") return ["我的指令", "human"];
    if (c.startsWith("[已合入")) return ["已验收合入", "ok"];
    if (c.startsWith("[QA 验收通过")) return ["QA 通过", "ok"];
    if (c.startsWith("[QA 验收未通过")) return ["QA 发现问题", "warn"];
    if (c.startsWith("[审查通过")) return ["审查通过", "ok"];
    if (c.startsWith("[方案提交")) return ["架构方案", "info"];
    if (c.startsWith("[提交合入")) return ["提交合入", "info"];
    if (m.kind === "bug") return ["提报 Bug", "warn"];
    if (m.kind === "review" && m.stance === "disagree") return ["审查打回", "warn"];
    if (m.kind === "review") return ["交付提审", "info"];
    if (m.kind === "delegate") return ["任务派发", "info"];
    if (m.kind === "contract") return ["接口变更", "warn"];
    if (m.kind === "ask") return ["发起提问", "info"];
    if (m.stance === "disagree") return ["提出异议", "warn"];
    if (m.stance === "agree") return ["表示赞同", "ok"];
    if (m.stance === "proposal") return ["方案建议", "info"];
    return ["讨论回复", "normal"];
  }

  function buildGroupBubbles(threads) {
    const out = [];
    for (const t of threads || []) {
      for (const m of t.messages || []) {
        const [tag, tone] = classifyBubble(m);
        out.push({ ...m, threadId: t.threadId, topic: t.topic || "协作讨论", tag, tone });
      }
    }
    out.sort((a, b) => Number(a.msgId || 0) - Number(b.msgId || 0));
    return out;
  }

  function computeRoomSig(snap) {
    const run = snap?.run;
    const msgCount = (snap?.threads || []).reduce((n, t) => n + (t.messages?.length || 0), 0);
    const actEntries = Object.entries(snap?.agentActivity || {}).map(([k, v]) => k + ":" + (v?.summary || "") + ":" + (v?.updatedAt || ""));
    const inspectEntries = Object.entries(snap?.agentInspect || {}).map(([k, v]) => k + ":" + (v?.equippedMcps?.length || 0) + ":" + (v?.equippedSkills?.length || 0) + ":" + (v?.enabledPlugins?.length || 0) + ":" + (v?.recentActions?.length || 0) + ":" + (v?.usage?.totalTokens || 0));
    return JSON.stringify([
      run?.runId || "", run?.status || "", run?.totalTokens || 0,
      snap?.verification?.configured ? snap?.verification?.command : "none",
      snap?.modules?.length || 0,
      (snap?.tickets || []).map((t) => t.ticketId + ":" + t.state),
      (snap?.agents || []).map((a) => a.agentId + ":" + a.state),
      actEntries,
      inspectEntries,
      (snap?.openDecisions || []).map((d) => d.decisionId),
      (snap?.revisions || []).length,
      msgCount,
      Object.keys(state.diffs).sort(),
      state.summaryDiff ? (state.summaryDiff.files_changed?.length || 1) : 0,
      state.selectedAgentId || "",
      state.chatFilter || "all",
      state.chatTarget || "",
      state.roomSubTab || "chat",
      state.reworkTarget || "",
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
    let chatAtBottom = !state.chatHasRendered;
    root.querySelectorAll("[data-diff-box]").forEach((box) => {
      const k = box.getAttribute("data-diff-box");
      if (k === "chat-stream") {
        chatAtBottom = box.scrollHeight - box.scrollTop - box.clientHeight <= 48;
      }
      scrollByRev[k] = box.scrollTop;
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
    return { scrollByRev, chatAtBottom, focusKey, selStart, selEnd };
  }

  function restoreInteractionState(root, saved) {
    for (const [rev, top] of Object.entries(saved.scrollByRev || {})) {
      const box = root.querySelector('[data-diff-box="' + rev + '"]');
      if (box) {
        if (rev === "chat-stream" && saved.chatAtBottom) box.scrollTop = box.scrollHeight;
        else box.scrollTop = top;
      }
    }
    const chatBox = root.querySelector('[data-diff-box="chat-stream"]');
    if (chatBox) {
      if (!state.chatHasRendered || saved.chatAtBottom) chatBox.scrollTop = chatBox.scrollHeight;
      state.chatHasRendered = true;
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
    const stageNames = ["方案设计", "并行开发", "隐藏验收与 QA", "审阅与交付"];
    let html = '<div class="stages-bar">' + stageNames.map((name, i) => {
      const done = i < stageIdx;
      const active = i === stageIdx;
      const cls = done ? "done" : active ? "active" : "";
      const dot = done ? "✓" : String(i + 1);
      return '<div class="stage-step ' + cls + '"><span class="stage-dot">' + dot + '</span><span>' + esc(name) + '</span></div>' +
        (i < stageNames.length - 1 ? '<span class="stage-line ' + (done ? "done" : "") + '"></span>' : '');
    }).join("") + '</div>';

    const revs = snap.revisions || [];
    const verifiedRevs = revs.filter((r) => !isBaselineRev(r));
    const latestVer = verifiedRevs.length > 0 ? verifiedRevs[verifiedRevs.length - 1] : null;
    const isTerminal = run.status === "delivered" || run.status === "stopped" || run.status === "failed";
    const runStatusCls = run.status === "delivered" || run.status === "awaiting_delivery" ? "ok" : run.status === "paused" || run.status === "awaiting_plan" ? "warn" : run.status === "failed" ? "danger" : "info";
    const runStatusText = RUN_CN[run.status] || run.status;
    const uStats = snap.usageStats;
    const hitPct = uStats && uStats.inputTokens > 0 ? Math.round(uStats.cacheHitRate * 100) : null;
    const budgetLim = uStats?.budgetLimitUsd || cfg?.policy?.budget_limit_usd || 10;
    const costRatio = budgetLim > 0 ? Math.min(1, Number(run.totalCostUsd || 0) / budgetLim) : 0;
    const verInfo = snap.verification;

    let actionBtns = '<button type="button" class="ghost" id="btn-refresh">刷新</button>';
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
      confirmHtml = '<div class="confirm-bar"><span><strong>确认合并交付到主分支 <span class="mono">' + esc(run.sourceBranch || "main") + '</span>？</strong>请确保已审阅 PR 总 Diff 且目标仓库无未提交修改。</span>' +
        '<div class="row"><button type="button" id="btn-cancel-confirm">先看 Diff</button><button type="button" class="primary" id="btn-confirm-deliver">确认合并至主分支</button></div></div>';
    }

    const telemetryParts = [
      '<span class="tel-item">分支 <span class="scope-tag" style="margin:0">' + esc(run.integrationBranch) + '</span></span>',
      '<span class="tel-item">已验收 <strong class="num" style="color:var(--text)">' + verifiedRevs.length + '</strong> 版' + (latestVer ? ' <span class="mono">(v' + esc(latestVer.revId) + ')</span>' : '') + '</span>',
    ];
    if (verInfo) {
      telemetryParts.push(
        verInfo.configured && verInfo.command
          ? '<span class="tel-item" title="隐藏沙箱验收命令"><span style="color:var(--ok)">●</span> 验收 <span class="mono">' + esc(verInfo.command) + '</span></span>'
          : '<span class="tel-item" style="color:var(--warn)" title="未检测到项目测试脚本">● 未检测到测试命令（仅代码审查）</span>'
      );
    }
    if (hitPct !== null) {
      telemetryParts.push(
        '<span class="tel-item" title="KV 前缀缓存命中率">KV 缓存 <strong class="num" style="color:var(--text)">' + hitPct + '%</strong>' +
        '<span class="meter-bar"><span class="meter-fill ' + (hitPct < 50 ? "warn" : "") + '" style="width:' + Math.min(100, hitPct) + '%"></span></span></span>'
      );
    }
    if (run.totalTokens > 0 || run.totalCostUsd > 0) {
      telemetryParts.push(
        '<span class="tel-item" title="累计 Token 与单次预算上限">' +
        '<strong class="num" style="color:var(--text)">' + esc(run.totalTokens.toLocaleString()) + '</strong> tok · $' + esc(Number(run.totalCostUsd || 0).toFixed(3)) + ' / $' + esc(Number(budgetLim).toFixed(0)) +
        '<span class="meter-bar"><span class="meter-fill ' + (costRatio >= 0.75 ? "warn" : "") + '" style="width:' + Math.round(costRatio * 100) + '%"></span></span></span>'
      );
    }

    html += '<div class="card"><div class="row between" style="align-items:flex-start">' +
      '<div style="flex:1;min-width:220px"><div class="row" style="margin-bottom:4px">' +
      '<span class="badge ' + runStatusCls + '">' + (run.status === "running" ? '<span class="pulse-dot"></span>' : '') + esc(runStatusText) + '</span>' +
      '<span class="muted mono">' + esc(run.runId) + '</span></div>' +
      '<div style="font-size:14.5px;font-weight:650;letter-spacing:-0.01em">' + esc(run.goal) + '</div></div>' +
      '<div class="row">' + actionBtns + '</div></div>' +
      '<div class="telemetry">' + telemetryParts.join("") + '</div>' + confirmHtml + '</div>';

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
                (m.writeScope || []).map((s) => '<span class="scope-tag">' + esc(s) + '</span>').join("") +
                ((m.dependsOn || []).length > 0 ? '<span class="dep-tag">依赖 ' + esc(m.dependsOn.join(", ")) + '</span>' : '') + '</div>' +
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

    const tks = snap.tickets || [];
    const threads = snap.threads || [];
    const allBubbles = buildGroupBubbles(threads);
    const filteredBubbles = allBubbles.filter((b) => {
      if (state.chatFilter === "discuss") {
        return b.kind === "bug" || b.kind === "ask" || b.kind === "reply" || b.kind === "contract" || b.kind === "human_interject" || b.stance === "disagree";
      }
      if (state.chatFilter === "agent" && state.selectedAgentId) {
        return b.senderId === state.selectedAgentId || b.recipientId === state.selectedAgentId;
      }
      return true;
    });
    const chatAgents = snap.agents || [];
    const curSubTab = state.roomSubTab || "chat";
    const doneTickets = tks.filter((t) => t.state === "Merged" || t.state === "Verified").length;

    let stageBody = "";
    if (curSubTab === "chat") {
      const filterBar =
        '<div class="row between" style="margin-bottom:10px"><span class="muted">团队工作进度对话群 · 按时间线实时同步交接、审查与 Bug 讨论</span>' +
        '<div class="pills">' +
        '<button type="button" class="pill ' + (state.chatFilter === "all" ? "on" : "") + '" data-chat-filter="all">全部 (' + allBubbles.length + ')</button>' +
        '<button type="button" class="pill ' + (state.chatFilter === "discuss" ? "on" : "") + '" data-chat-filter="discuss">讨论与 Bug</button>' +
        (state.selectedAgentId ? '<button type="button" class="pill ' + (state.chatFilter === "agent" ? "on" : "") + '" data-chat-filter="agent">仅看 ' + esc(fmtActor(state.selectedAgentId)) + '</button>' : '') +
        '</div></div>';

      stageBody += filterBar;
      if (filteredBubbles.length === 0) {
        stageBody += '<div class="muted" style="padding:20px 4px;text-align:center">暂无符合筛选的工作群消息；成员开始协作后会自动在此实时呈现。</div>';
      } else {
        stageBody += '<div class="chat-stream" data-diff-box="chat-stream">';
        for (const b of filteredBubbles.slice(-60)) {
          const fromLabel = fmtActor(b.senderId);
          const toLabel = b.recipientId ? (b.recipientId === "human" ? "工作群" : fmtActor(b.recipientId)) : "全队";
          const badgeCls = b.tone === "ok" ? "ok" : b.tone === "warn" ? "warn" : b.tone === "human" ? "info" : "";
          const avCls = avatarToneClass(b.senderId);
          stageBody += '<div class="chat-bubble ' + b.tone + '">' +
            '<div class="brief-meta"><span class="avatar ' + avCls + '">' + esc(fromLabel.slice(0, 1)) + '</span><strong>' + esc(fromLabel) + '</strong>' +
            '<span class="muted">→ ' + esc(toLabel) + '</span>' +
            '<span class="badge ' + badgeCls + '">' + esc(b.tag) + '</span>' +
            (b.topic && b.topic !== "团队工作进度群" ? '<span class="muted" style="margin-left:auto;font-size:11px">' + esc(b.topic.slice(0, 34)) + '</span>' : '') +
            '</div><div class="chat-body">' + esc(cleanMsg(b.content)) + '</div></div>';
        }
        stageBody += '</div>';
      }

      if (!isTerminal) {
        const targetPills =
          '<div class="composer-top"><span class="muted" style="font-size:11.5px">发给</span>' +
          '<button type="button" class="chip ' + (!state.chatTarget ? "on" : "") + '" data-chat-target="">@全队</button>' +
          chatAgents.map((ag) =>
            '<button type="button" class="chip ' + (state.chatTarget === ag.agentId ? "on" : "") + '" data-chat-target="' + esc(ag.agentId) + '">@' + esc(fmtActor(ag.agentId, ag.role, ag.moduleId)) + '</button>'
          ).join("") + '</div>';
        const targetHint = state.chatTarget
          ? '单独给 @' + fmtActor(state.chatTarget) + ' 发送指令（不污染其他成员上下文，Enter 发送）...'
          : '在工作群向全队发送要求或纠正方向（Enter 发送）...';
        stageBody += '<div class="composer">' + targetPills +
          '<div class="composer-row"><input id="in-team-steer" class="composer-input" value="' + esc(state.teamSteerDraft || "") + '" placeholder="' + esc(targetHint) + '" />' +
          '<button type="button" class="primary" id="btn-team-steer">' + (state.chatTarget ? '发给 @' + esc(fmtActor(state.chatTarget)) : '发送') + '</button></div></div>';
      }
    } else if (curSubTab === "diff") {
      if (verifiedRevs.length === 0) {
        stageBody += '<div class="muted" style="padding:20px 4px;text-align:center">尚无已验收合入的版本。开发者通过隐藏验证与审查合入后，将在此提供 PR 级按文件 Diff 与打回返工能力。</div>';
      } else {
        const sd = state.summaryDiff;
        stageBody += '<div class="row between" style="margin-bottom:10px">' +
          '<div class="row"><strong>PR 净改动</strong><span class="scope-tag" style="margin:0">' + esc(run.sourceBranch || "main") + ' → ' + esc(run.integrationBranch) + '</span>' +
          (sd ? '<span class="badge num">' + esc(sd.files_changed?.length || 0) + ' 文件</span><span class="badge ok num">+' + esc(sd.insertions || 0) + '</span><span class="badge danger num">-' + esc(sd.deletions || 0) + '</span>' : '') + '</div>' +
          '<button type="button" class="' + (run.status === "awaiting_delivery" && !sd ? "primary" : "") + '" id="btn-summary-diff">' + (sd ? "收起总 Diff" : "按文件审阅全部净改动") + '</button></div>';
        if (sd) {
          stageBody += renderFileGroupedDiff(sd.diff || "");
        } else {
          stageBody += '<div class="muted" style="margin-bottom:10px">共经过 ' + verifiedRevs.length + ' 次验收合入。点击右侧按钮可按文件折叠审阅全部净代码差异。</div>';
        }
        if (!isTerminal) {
          const modPills = mods.length > 0
            ? '<div class="composer-top"><span class="muted" style="font-size:11.5px">打回给</span>' +
              '<button type="button" class="chip ' + (!state.reworkTarget ? "on" : "") + '" data-rework-mod="">自动指派</button>' +
              mods.map((m) => '<button type="button" class="chip ' + (state.reworkTarget === m.moduleId ? "on" : "") + '" data-rework-mod="' + esc(m.moduleId) + '">' + esc(m.name) + ' (' + esc(m.moduleId) + ')</button>').join("") + '</div>'
            : "";
          stageBody += '<div class="composer">' + modPills +
            '<div class="composer-row"><input id="in-rework-fb" class="composer-input" value="' + esc(state.reworkDraft || "") + '" placeholder="审阅 Diff 发现瑕疵？写下修改意见，一键打回对应开发者返工并重新验收..." />' +
            '<button type="button" id="btn-send-rework">打回返工修改</button></div></div>';
        }
        stageBody += '<div class="subbox"><div class="muted" style="font-weight:600;margin-bottom:7px">按版本明细 (' + verifiedRevs.length + ')</div>';
        for (const r of verifiedRevs) {
          const revKey = "v" + String(r.revId);
          const diffTxt = state.diffs[revKey];
          stageBody += '<div class="brief-item"><div class="row between">' +
            '<div><strong class="mono">' + esc(revKey) + '</strong> <span class="muted">' + esc(r.summary || r.sourceTicketId || "已验收合入") + ' · ' + esc(fmtActor(r.sourceAgentId || "")) + '</span></div>' +
            '<button type="button" class="ghost" data-diff="' + esc(revKey) + '">' + (diffTxt ? "收起 Diff" : "查看 Diff") + '</button></div>' +
            (diffTxt ? '<div class="diff" data-diff-box="' + esc(revKey) + '">' + renderColoredDiff(diffTxt) + '</div>' : '') + '</div>';
        }
        stageBody += '</div>';
      }
    } else {
      if (mods.length === 0 && tks.length === 0) {
        stageBody += '<div class="muted" style="padding:20px 4px;text-align:center">架构师正在规划模块边界与任务拆解...</div>';
      } else {
        if (mods.length > 0) {
          stageBody += '<div class="muted" style="font-weight:600;margin-bottom:7px">模块边界 (' + mods.length + ')</div>' +
            '<div style="margin-bottom:12px">' + mods.map((m) =>
              '<div class="brief-item"><div class="row between"><div><strong>' + esc(m.name) + '</strong>' +
              ((m.dependsOn || []).length > 0 ? '<span class="dep-tag">依赖 ' + esc(m.dependsOn.join(", ")) + '</span>' : '') +
              '</div><span class="badge mono">' + esc(m.moduleId) + '</span></div>' +
              '<div style="margin-top:4px">' + (m.writeScope || []).map((s) => '<span class="scope-tag">' + esc(s) + '</span>').join("") + '</div></div>'
            ).join("") + '</div>';
        }
        if (tks.length > 0) {
          stageBody += '<div class="muted" style="font-weight:600;margin-bottom:7px">任务工单 (' + doneTickets + '/' + tks.length + ' 已完成)</div>' +
            tks.map((t) => {
              const cls = t.state === "Merged" || t.state === "Verified" ? "ok" : t.state.includes("Fail") || t.state.includes("Block") || t.state === "Rework" ? "warn" : "info";
              return '<div class="brief-item"><div class="row between"><strong>' + esc(t.title) + '</strong><span class="badge ' + cls + '">' + esc(TICKET_CN[t.state] || t.state) + '</span></div>' +
                '<div class="muted" style="margin-top:3px">负责：' + esc(fmtActor(t.assigneeAgentId)) + (t.moduleId ? ' · 模块 ' + esc(t.moduleId) : '') + '</div></div>';
            }).join("");
        }
      }
    }

    const leftCol = '<div class="card ' + (run.status === "awaiting_delivery" && curSubTab === "diff" ? "pr-card" : "") + '">' +
      '<div class="ws-tabs" role="tablist">' +
      '<button type="button" class="ws-tab ' + (curSubTab === "chat" ? "active" : "") + '" data-ws-tab="chat">工作进度群 <span class="badge num">' + allBubbles.length + '</span></button>' +
      '<button type="button" class="ws-tab ' + (curSubTab === "diff" ? "active" : "") + '" data-ws-tab="diff">PR 改动审阅 ' + (verifiedRevs.length > 0 ? '<span class="badge ' + (run.status === "awaiting_delivery" ? "ok" : "") + ' num">' + verifiedRevs.length + ' 版</span>' : '') + '</button>' +
      '<button type="button" class="ws-tab ' + (curSubTab === "modules" ? "active" : "") + '" data-ws-tab="modules">模块与工单 ' + (tks.length > 0 ? '<span class="badge num">' + doneTickets + '/' + tks.length + '</span>' : (mods.length > 0 ? '<span class="badge num">' + mods.length + '</span>' : '')) + '</button>' +
      '</div>' + stageBody + '</div>';

    const activityMap = snap.agentActivity || {};
    const inspectMap = snap.agentInspect || {};
    const invPlugins = state.inventory?.plugins || [];
    const invMcps = state.inventory?.mcpServers || [];
    const invSkills = state.inventory?.skills || [];

    let rightCol = '<div class="agent-rail"><div class="card"><div class="card-head"><h3>团队成员</h3><span class="muted">点击独立操控 · ' + chatAgents.length + ' 位</span></div>';
    for (const a of chatAgents) {
      const stText = STATE_CN[a.state] || a.state;
      const stCls = STATE_CLS[a.state] || "";
      const actor = fmtActor(a.agentId, a.role, a.moduleId);
      const act = activityMap[a.agentId];
      const insp = inspectMap[a.agentId];
      const isSel = state.selectedAgentId === a.agentId;
      const actLine = act?.summary
        ? '<div class="muted" style="margin-top:4px">' + (a.state === "Working" ? '<span class="pulse-dot"></span>' : '') + esc(act.summary) + ' · ' + esc(fmtRelTime(act.updatedAt)) + '</div>'
        : "";
      const equipCount = (insp?.equippedMcps?.length || 0) + (insp?.equippedSkills?.length || 0) + (insp?.enabledPlugins?.length || 0);
      const agUsage = insp?.usage;
      const agUsageLine = agUsage && (agUsage.totalTokens > 0 || agUsage.costUsd > 0)
        ? '<div class="muted" style="margin-top:3px;font-size:11px">用量：' + esc(agUsage.totalTokens.toLocaleString()) + ' tok' +
          (agUsage.inputTokens > 0 ? ' · 缓存 ' + Math.round(agUsage.cacheHitRate * 100) + '%' : '') +
          (agUsage.costUsd > 0 ? ' · $' + esc(Number(agUsage.costUsd).toFixed(3)) : '') + '</div>'
        : "";

      let drawerHtml = "";
      if (isSel) {
        const agTickets = tks.filter((t) => t.assigneeAgentId === a.agentId);
        const ctrlBtns =
          (a.state === "Paused" || a.state === "Error" || a.state === "Blocked_Human"
            ? '<button type="button" class="primary" data-ag-act="resume" data-ag-id="' + esc(a.agentId) + '">恢复工作</button>'
            : '<button type="button" data-ag-act="pause" data-ag-id="' + esc(a.agentId) + '">暂停</button>') +
          (a.state === "Working"
            ? '<button type="button" class="danger" data-ag-act="interrupt" data-ag-id="' + esc(a.agentId) + '">打断本轮</button>'
            : '') +
          (a.state === "Idle"
            ? '<button type="button" data-ag-act="wake" data-ag-id="' + esc(a.agentId) + '">唤醒</button>'
            : '') +
          '<button type="button" data-ag-dm="' + esc(a.agentId) + '">@单独发话</button>';

        const mcpChips = invMcps.map((m) => {
          const on = (insp?.equippedMcps || []).includes(m.serverId);
          return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-ag-lo="mcp" data-ag-id="' + esc(a.agentId) + '" data-val="' + esc(m.serverId) + '"><span class="dot"></span>' + esc(m.serverId) + '</button>';
        }).join("");
        const skillChips = invSkills.map((s) => {
          const on = (insp?.equippedSkills || []).includes(s.path) || (insp?.equippedSkills || []).includes(s.name);
          return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-ag-lo="skill" data-ag-id="' + esc(a.agentId) + '" data-val="' + esc(s.path) + '" data-alt="' + esc(s.name) + '"><span class="dot"></span>' + esc(s.name) + '</button>';
        }).join("");
        const pluginChips = invPlugins.map((p) => {
          const on = (insp?.enabledPlugins || []).includes(p.pluginId);
          return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-ag-lo="plugin" data-ag-id="' + esc(a.agentId) + '" data-val="' + esc(p.pluginId) + '"><span class="dot"></span>' + esc(p.displayName) + '</button>';
        }).join("");

        const trail = insp?.recentActions || [];
        const wtPath = insp?.worktreePath || a.worktreePath || "";
        const brName = insp?.branchName || a.branchName || "";
        drawerHtml = '<div class="agent-drawer">' +
          '<div class="row">' + ctrlBtns + '</div>' +
          '<div class="muted">模型：<span class="mono">' + esc(insp?.slotId || a.slotId || "-") + '</span>' +
          (insp?.reasoningEffort ? ' · 推理 ' + esc(insp.reasoningEffort) : '') +
          (insp?.nativeSessionId ? ' · 原生线程 <span class="mono">' + esc(insp.nativeSessionId.slice(0, 14)) + '</span>' : '') + '</div>' +
          (wtPath
            ? '<div class="row between"><span class="muted mono" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1" title="' + esc(wtPath) + '">' + (brName ? esc(brName) + ' · ' : '') + esc(wtPath) + '</span>' +
              '<button type="button" class="ghost" style="padding:2px 7px;font-size:11px" data-copy-text="' + esc(wtPath) + '">复制路径</button></div>'
            : '') +
          (agTickets.length > 0
            ? '<div><div class="muted" style="font-weight:600;margin-bottom:3px">当前工单</div>' +
              agTickets.map((t) => '<div class="muted">• ' + esc(t.title) + '（' + esc(TICKET_CN[t.state] || t.state) + '）</div>').join("") + '</div>'
            : '') +
          '<div><div class="muted" style="font-weight:600;margin-bottom:4px">独立装备（点击即时生效，仅作用于本成员）</div>' +
          (mcpChips || skillChips || pluginChips
            ? '<div class="row">' + pluginChips + mcpChips + skillChips + '</div>'
            : '<div class="muted">宿主暂未发现额外插件 / MCP / Skills</div>') + '</div>' +
          '<div><div class="muted" style="font-weight:600;margin-bottom:3px">近期行为轨迹 (' + trail.length + ')</div>' +
          (trail.length > 0
            ? '<div class="trail-list">' + trail.map((tr) => '<div class="trail-item"><span>• ' + esc(tr.summary) + '</span><span>' + esc(fmtRelTime(tr.updatedAt)) + '</span></div>').join("") + '</div>'
            : '<div class="muted">尚无工具调用记录</div>') + '</div></div>';
      }

      rightCol += '<div class="brief-item agent-card ' + (isSel ? "selected" : "") + '" data-select-agent="' + esc(a.agentId) + '">' +
        '<div class="row between"><div class="row"><span class="avatar ' + avatarToneClass(a.agentId, a.role) + '">' + esc(actor.slice(0, 1)) + '</span><strong>' + esc(actor) + '</strong>' +
        (equipCount > 0 ? '<span class="badge num">装备 ' + equipCount + '</span>' : '') + '</div>' +
        '<span class="badge ' + stCls + '">' + (a.state === "Working" ? '<span class="pulse-dot"></span>' : '') + esc(stText) + '</span></div>' + actLine + agUsageLine +
        (a.writeScope?.length ? '<div style="margin-top:4px">' + a.writeScope.map((s) => '<span class="scope-tag">' + esc(s) + '</span>').join("") + '</div>' : '<div class="muted" style="margin-top:4px">只读分析 / 验收</div>') +
        drawerHtml + '</div>';
    }
    rightCol += '</div></div>';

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
    else if (t.id === "in-rework-fb") state.reworkDraft = t.value || "";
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
    } else if (ev.key === "Enter" && ev.target?.id === "in-rework-fb") {
      ev.preventDefault();
      document.getElementById("btn-send-rework")?.click();
    } else if (ev.key === "Enter" && ev.target?.hasAttribute?.("data-interject-in")) {
      ev.preventDefault();
      const tid = ev.target.getAttribute("data-interject-in");
      const btn = roomPanelEl.querySelector('[data-interject-btn="' + tid + '"]');
      if (btn) btn.click();
    }
  });
  roomPanelEl?.addEventListener("click", async (ev) => {
    const btn = ev.target?.closest?.("button");
    const runId = state.snapshot?.run?.runId;
    if (!btn) {
      const agCard = ev.target?.closest?.("[data-select-agent]");
      if (agCard) {
        const aid = agCard.getAttribute("data-select-agent");
        state.selectedAgentId = state.selectedAgentId === aid ? null : aid;
        if (!state.selectedAgentId && state.chatFilter === "agent") state.chatFilter = "all";
        renderRoom(true);
      }
      return;
    }
    if (btn.hasAttribute("data-ws-tab")) {
      state.roomSubTab = btn.getAttribute("data-ws-tab") || "chat";
      state.hasExplicitSubTab = true;
      renderRoom(true);
      if (state.roomSubTab === "diff" && !state.summaryDiff && runId && (state.snapshot?.revisions || []).some((r) => !isBaselineRev(r))) {
        const res = await callTool("ai_team_diff", { run_id: runId, revision_id: "summary" }, { silent: true });
        if (res?.ok) { state.summaryDiff = res; renderRoom(true); }
      }
    } else if (btn.hasAttribute("data-copy-text")) {
      ev.stopPropagation();
      const val = btn.getAttribute("data-copy-text") || "";
      if (val) {
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(val);
          else {
            const ta = document.createElement("textarea");
            ta.value = val;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
          }
          setToast("已复制工作区路径");
        } catch {
          setToast("复制失败，请手动复制");
        }
      }
    } else if (btn.hasAttribute("data-rework-mod")) {
      state.reworkTarget = btn.getAttribute("data-rework-mod") || "";
      renderRoom(true);
    } else if (btn.id === "btn-send-rework") {
      const feedback = (state.reworkDraft || document.getElementById("in-rework-fb")?.value || "").trim();
      if (!feedback) return setToast("请先填写返工修改意见");
      const res = await callTool("ai_team_request_rework", {
        run_id: runId,
        feedback,
        module_id: state.reworkTarget || undefined,
        background: true,
      }, { forceRoom: true });
      if (res?.ok) {
        state.reworkDraft = "";
        state.summaryDiff = null;
        state.roomSubTab = "chat";
        setToast("已打回返工，相关成员正在修改");
        renderRoom(true);
      }
    } else if (btn.hasAttribute("data-chat-filter")) {
      state.chatFilter = btn.getAttribute("data-chat-filter") || "all";
      renderRoom(true);
    } else if (btn.hasAttribute("data-chat-target")) {
      state.chatTarget = btn.getAttribute("data-chat-target") || "";
      renderRoom(true);
      document.getElementById("in-team-steer")?.focus();
    } else if (btn.hasAttribute("data-ag-dm")) {
      ev.stopPropagation();
      state.chatTarget = btn.getAttribute("data-ag-dm") || "";
      state.roomSubTab = "chat";
      state.hasExplicitSubTab = true;
      renderRoom(true);
      document.getElementById("in-team-steer")?.focus();
    } else if (btn.hasAttribute("data-ag-act")) {
      ev.stopPropagation();
      const agent_id = btn.getAttribute("data-ag-id");
      const action = btn.getAttribute("data-ag-act");
      await callTool("ai_team_agent_control", { run_id: runId, agent_id, action }, { forceRoom: true });
    } else if (btn.hasAttribute("data-ag-lo")) {
      ev.stopPropagation();
      const agent_id = btn.getAttribute("data-ag-id");
      const kind = btn.getAttribute("data-ag-lo");
      const val = btn.getAttribute("data-val");
      const alt = btn.getAttribute("data-alt");
      const insp = state.snapshot?.agentInspect?.[agent_id] || {};
      const next = {
        mcp_servers: [...(insp.equippedMcps || [])],
        skills: [...(insp.equippedSkills || [])],
        enabled_plugins: [...(insp.enabledPlugins || [])],
      };
      const field = kind === "mcp" ? "mcp_servers" : kind === "plugin" ? "enabled_plugins" : "skills";
      const has = next[field].includes(val) || (alt && next[field].includes(alt));
      next[field] = has ? next[field].filter((x) => x !== val && x !== alt) : [...next[field], val];
      await callTool("ai_team_agent_control", { run_id: runId, agent_id, action: "update_loadout", loadout: next }, { forceRoom: true });
    } else if (btn.hasAttribute("data-room-use-real")) {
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
      const target_agent = state.chatTarget || undefined;
      const res = await callTool("ai_team_interject", { run_id: runId, target_agent, content }, { forceRoom: true });
      if (res?.ok) {
        state.teamSteerDraft = "";
        setToast(target_agent ? "已定向发送给 " + fmtActor(target_agent) : "已向全队发送指导");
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
