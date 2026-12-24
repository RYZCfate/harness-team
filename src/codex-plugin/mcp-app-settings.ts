/** Modern Settings Panel: custom grouped ModelPicker dropdowns, Effort pills, switches & steppers. */

export const MCP_APP_SETTINGS_JS = `
  const PLATFORM_LABEL = {
    codex_cli: "Codex",
    deepseek_harness: "DSH",
    openai_compatible: "兼容 API",
    mock: "演示",
  };
  const EFFORT_ITEMS = [
    ["", "默认"],
    ["low", "低"],
    ["medium", "中"],
    ["high", "高"],
    ["xhigh", "极高"],
    ["max", "Max"],
  ];

  function getDraft() {
    if (!state.draft && state.config) {
      state.draft = JSON.parse(JSON.stringify(state.config));
      state.draft.roles = state.draft.roles || { architect: 1, dev_per_module: 1, qa: 1, reviewer: 1, bugfix_mode: "module_owner", module_overrides: {} };
      state.draft.roles.module_overrides = state.draft.roles.module_overrides || {};
      state.draft.models = state.draft.models || { default_slot_id: "default-mock", role_overrides: {}, agent_overrides: {}, role_reasoning_effort: {} };
      state.draft.models.role_overrides = state.draft.models.role_overrides || {};
      state.draft.models.role_reasoning_effort = state.draft.models.role_reasoning_effort || {};
      state.draft.role_loadouts = state.draft.role_loadouts || {};
      state.draft.custom_roles = state.draft.custom_roles || [];
    }
    return state.draft;
  }

  function ensureLoadout(draft, key) {
    if (!draft.role_loadouts[key]) {
      draft.role_loadouts[key] = { mcp_servers: [], skills: [], enabled_plugins: [], disabled_plugins: [], required_tool_prefixes: [], custom_instructions: "" };
    }
    return draft.role_loadouts[key];
  }

  function renderModelPicker(pickerId, curVal, allowInherit) {
    const models = (state.models || []).filter((m) => m.runnable);
    const open = state.openModelMenu === pickerId;
    const q = (state.modelSearch || "").trim().toLowerCase();
    const curEntry = models.find((m) => m.slot_id === curVal);
    const label = !curVal && allowInherit ? "跟随全局默认模型" : (curEntry?.model_name || curVal || "选择模型");
    const tag = !curVal && allowInherit ? "继承" : (PLATFORM_LABEL[curEntry?.platform] || "槽位");

    const groups = new Map();
    for (const m of models) {
      if (q && !(m.model_name + " " + m.slot_id + " " + m.provider_name).toLowerCase().includes(q)) continue;
      const g = PLATFORM_LABEL[m.platform] || m.platform;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(m);
    }

    let menuHtml = "";
    if (open) {
      let opts = "";
      if (allowInherit && !q) {
        opts += '<button type="button" class="msel-opt ' + (!curVal ? "on" : "") + '" data-mpick="' + esc(pickerId) + '" data-mval="">' +
          '<span class="msel-opt-main"><span class="msel-opt-name">跟随全局默认模型</span><span class="msel-opt-sub">inherit</span></span>' +
          (!curVal ? '<span>✓</span>' : '') + '</button>';
      }
      for (const [gName, items] of groups.entries()) {
        opts += '<div class="msel-grp">' + esc(gName) + '</div>';
        for (const m of items) {
          const on = m.slot_id === curVal;
          opts += '<button type="button" class="msel-opt ' + (on ? "on" : "") + '" data-mpick="' + esc(pickerId) + '" data-mval="' + esc(m.slot_id) + '">' +
            '<span class="msel-opt-main"><span class="msel-opt-name">' + esc(m.model_name) + '</span><span class="msel-opt-sub">' + esc(m.slot_id) + '</span></span>' +
            (on ? '<span>✓</span>' : '') + '</button>';
        }
      }
      if (!opts) opts = '<div class="muted" style="padding:10px;text-align:center">无匹配模型</div>';
      menuHtml = '<div class="msel-pop">' +
        (models.length > 5 ? '<input class="msel-search" data-msearch="1" placeholder="筛选模型..." value="' + esc(state.modelSearch || "") + '" />' : '') +
        opts + '</div>';
    }

    return '<div class="msel" data-msel-box="1">' +
      '<button type="button" class="msel-btn" data-mopen="' + esc(pickerId) + '">' +
      '<span class="msel-lbl">' + esc(label) + '</span>' +
      '<span class="msel-tag">' + esc(tag) + '</span>' +
      '<span class="muted" style="font-size:10px">' + (open ? "▲" : "▼") + '</span></button>' +
      menuHtml + '</div>';
  }

  function renderStepper(fieldKey, val, min, max) {
    return '<div class="stepper">' +
      '<button type="button" data-step="' + esc(fieldKey) + '" data-d="-1" data-min="' + min + '" data-max="' + max + '"' + (val <= min ? " disabled" : "") + '>−</button>' +
      '<span class="val">' + esc(val) + '</span>' +
      '<button type="button" data-step="' + esc(fieldKey) + '" data-d="1" data-min="' + min + '" data-max="' + max + '"' + (val >= max ? " disabled" : "") + '>+</button></div>';
  }

  function renderEffortPills(roleKey, cur) {
    return '<div class="pills">' + EFFORT_ITEMS.map(([v, txt]) =>
      '<button type="button" class="pill ' + ((cur || "") === v ? "on" : "") + '" data-effort="' + esc(roleKey) + '" data-eval="' + esc(v) + '">' + esc(txt) + '</button>'
    ).join("") + '</div>';
  }

  function renderSwitch(swKey, checked, title, desc) {
    return '<div class="switch-row"><div class="switch-copy"><strong>' + esc(title) + '</strong>' +
      (desc ? '<small>' + esc(desc) + '</small>' : '') + '</div>' +
      '<button type="button" role="switch" aria-checked="' + (checked ? "true" : "false") + '" class="switch ' + (checked ? "on" : "") + '" data-sw="' + esc(swKey) + '"></button></div>';
  }

  function renderChipPicker(draft, loadoutKey, label) {
    const lo = ensureLoadout(draft, loadoutKey);
    const invPlugins = state.inventory?.plugins || [];
    const invMcps = state.inventory?.mcpServers || [];
    const invSkills = state.inventory?.skills || [];
    const activeCount = (lo.enabled_plugins?.length || 0) + (lo.mcp_servers?.length || 0) + (lo.skills?.length || 0);
    const open = Boolean(state.openPickers[loadoutKey]);

    const pluginChips = invPlugins.map((p) => {
      const on = (lo.enabled_plugins || []).includes(p.pluginId);
      return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-chip="plugin" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(p.pluginId) + '" title="' + esc(p.description || p.pluginId) + '"><span class="dot"></span>' + esc(p.displayName) + '</button>';
    }).join("") || '<span class="muted">暂未检测到其他 Codex 插件</span>';

    const mcpChips = invMcps.map((m) => {
      const on = (lo.mcp_servers || []).includes(m.serverId);
      return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-chip="mcp" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(m.serverId) + '" title="' + esc(m.description || m.serverId) + '"><span class="dot"></span>' + esc(m.serverId) + '</button>';
    }).join("") || '<span class="muted">暂未检测到其他 MCP</span>';

    const reqChips = (lo.mcp_servers || []).map((sid) => {
      const pref = "mcp__" + sid + "__";
      const on = (lo.required_tool_prefixes || []).includes(pref);
      return '<button type="button" class="chip dashed ' + (on ? "on" : "") + '" data-chip="req" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(pref) + '">' + (on ? "✓ 必须调用 " : "+ 强制调用 ") + esc(sid) + '</button>';
    }).join("");

    const skillChips = invSkills.map((s) => {
      const on = (lo.skills || []).includes(s.path) || (lo.skills || []).includes(s.name);
      return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-chip="skill" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(s.path) + '" data-alt="' + esc(s.name) + '" title="' + esc(s.description || s.name) + '"><span class="dot"></span>' + esc(s.name) + '</button>';
    }).join("") || '<span class="muted">暂未检测到技能</span>';

    return '<div class="subbox">' +
      '<button type="button" class="ghost" data-toggle-picker="' + esc(loadoutKey) + '">' + (open ? "▾ " : "▸ ") + esc(label) + '装备（插件 / MCP / Skills）' + (activeCount > 0 ? ' <span class="badge ok">已选 ' + activeCount + '</span>' : '') + '</button>' +
      (open
        ? '<div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">' +
          '<div><div class="muted" style="margin-bottom:5px;font-weight:600">Codex 插件</div><div class="row">' + pluginChips + '</div></div>' +
          '<div><div class="muted" style="margin-bottom:5px;font-weight:600">MCP 工具</div><div class="row">' + mcpChips + '</div>' + (reqChips ? '<div class="row" style="margin-top:5px">' + reqChips + '</div>' : '') + '</div>' +
          '<div><div class="muted" style="margin-bottom:5px;font-weight:600">Skills 技能</div><div class="row">' + skillChips + '</div></div>' +
          '<label class="field">补充要求（可选）<textarea data-lo-inst="' + esc(loadoutKey) + '" placeholder="该角色或模块重点遵循的规范、技术偏好或验收标准">' + esc(lo.custom_instructions || "") + '</textarea></label>' +
          '</div>'
        : '') + '</div>';
  }

  function renderSettings() {
    const el = document.getElementById("panel-settings");
    if (!el) return;
    const d = getDraft();
    if (!d) {
      el.innerHTML = '<div class="card muted">正在加载团队配置、Codex 模型与宿主插件...</div>';
      return;
    }

    const models = (state.models || []).filter((m) => m.runnable);
    const inv = state.inventory || { plugins: [], mcpServers: [], skills: [] };
    const modNames = [...new Set([
      ...Object.keys(d.roles.module_overrides || {}),
      ...Object.keys(d.role_loadouts || {}).filter((k) => k.startsWith("module:")).map((k) => k.slice(7)),
      ...(state.snapshot?.modules || []).map((m) => m.moduleId),
    ])].sort();
    const apiSlots = (state.globalCfg?.slots || []).filter((s) => s.kind === "openai_compatible");

    el.innerHTML =
      '<div class="card row between" style="padding:12px 16px">' +
      '<div class="row"><span class="badge info">模型 ' + models.length + '</span><span class="badge">插件 ' + (inv.plugins?.length || 0) + '</span><span class="badge">MCP ' + (inv.mcpServers?.length || 0) + '</span><span class="badge">Skills ' + (inv.skills?.length || 0) + '</span></div>' +
      '<div class="row"><button type="button" id="btn-reload-cfg">刷新</button><button type="button" class="primary" id="btn-save-top">保存配置</button></div></div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">01</span> 架构设计</h3><span class="muted">先梳理模块与接口边界</span></div>' +
      '<div class="grid3">' +
      '<label class="field">架构师人数' + renderStepper("roles.architect", d.roles.architect, 1, 2) + '</label>' +
      '<label class="field">模型' + renderModelPicker("role:architect", d.models.role_overrides.architect || "", true) + '</label>' +
      '<label class="field">分歧上报轮数' + renderStepper("policy.max_debate_rounds", d.policy.max_debate_rounds, 1, 10) + '</label>' +
      '</div><div style="margin-top:10px"><label class="field">Codex 推理强度' + renderEffortPills("architect", d.models.role_reasoning_effort.architect) + '</label></div>' +
      renderSwitch("policy.require_plan_approval", d.policy.require_plan_approval, "方案先确认再开工", "架构师拆分模块后先交给你审批或打回重画") +
      renderChipPicker(d, "architect", "架构师") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">02</span> 并行开发</h3><span class="muted">独立 Git Worktree + 事前/事后双重防越界</span></div>' +
      '<div class="grid3">' +
      '<label class="field">每模块开发人数' + renderStepper("roles.dev_per_module", d.roles.dev_per_module, 1, 3) + '</label>' +
      '<label class="field">最大并行成员' + renderStepper("policy.max_concurrent_agents", d.policy.max_concurrent_agents, 1, 8) + '</label>' +
      '<label class="field">开发模型' + renderModelPicker("role:dev", d.models.role_overrides.dev || "", true) + '</label>' +
      '</div><div style="margin-top:10px"><label class="field">Codex 推理强度' + renderEffortPills("dev", d.models.role_reasoning_effort.dev) + '</label></div>' +
      renderSwitch("policy.hide_tests_from_devs", d.policy.hide_tests_from_devs, "开发时隐藏测试目录", "防止面向测试作弊，由独立隐藏沙箱统一跑通验收") +
      renderChipPicker(d, "dev", "通用开发") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">03</span> 按模块精细分配</h3><span class="muted">为特定模块覆盖人数与专属插件 / MCP / Skills</span></div>' +
      modNames.map((mod) => {
        const cnt = d.roles.module_overrides[mod] ?? d.roles.dev_per_module;
        return '<div class="brief-item"><div class="row between">' +
          '<div class="row"><strong class="mono">' + esc(mod) + '</strong>' + renderStepper("mod:" + mod, cnt, 1, 3) + '</div>' +
          '<button type="button" class="ghost" data-del-mod="' + esc(mod) + '">移除</button></div>' +
          renderChipPicker(d, "module:" + mod, "模块 " + mod) + '</div>';
      }).join("") +
      '<div class="row" style="margin-top:8px"><input id="new-mod-id" placeholder="添加模块名（如 auth、frontend、billing）" style="flex:1;min-width:200px" />' +
      '<button type="button" id="btn-add-mod">+ 添加模块覆盖</button></div></div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">04</span> 测试验收与修复</h3><span class="muted">合入后自动唤醒独立 QA</span></div>' +
      '<div class="grid3">' +
      '<label class="field">QA 人数' + renderStepper("roles.qa", d.roles.qa, 0, 3) + '</label>' +
      '<label class="field">QA 模型' + renderModelPicker("role:qa", d.models.role_overrides.qa || "", true) + '</label>' +
      '<label class="field">修复重试上限' + renderStepper("policy.max_fix_retries", d.policy.max_fix_retries, 1, 10) + '</label>' +
      '</div><div class="grid2" style="margin-top:10px">' +
      '<label class="field">Codex 推理强度' + renderEffortPills("qa", d.models.role_reasoning_effort.qa) + '</label>' +
      '<label class="field">缺陷修复方式<div class="pills">' +
      '<button type="button" class="pill ' + (d.roles.bugfix_mode === "module_owner" ? "on" : "") + '" data-bugfix="module_owner">模块开发者修复</button>' +
      '<button type="button" class="pill ' + (d.roles.bugfix_mode === "leased_specialist" ? "on" : "") + '" data-bugfix="leased_specialist">专项修复人员</button></div></label>' +
      '</div>' + renderChipPicker(d, "qa", "测试 QA") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">05</span> 代码审查与交付</h3><span class="muted">保护 main 分支，人类显式拍板交付</span></div>' +
      '<div class="grid2">' +
      '<label class="field">审查人数' + renderStepper("roles.reviewer", d.roles.reviewer, 0, 3) + '</label>' +
      '<label class="field">审查模型' + renderModelPicker("role:reviewer", d.models.role_overrides.reviewer || "", true) + '</label>' +
      '</div><div style="margin-top:10px"><label class="field">Codex 推理强度' + renderEffortPills("reviewer", d.models.role_reasoning_effort.reviewer) + '</label></div>' +
      renderSwitch("policy.require_delivery_approval", d.policy.require_delivery_approval, "合并主分支前必须经我确认", "验收通过仅停留在 team/integration，等你审阅 Diff 后交付") +
      renderChipPicker(d, "reviewer", "代码审查") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">06</span> 全局默认、隔离策略与扩展</h3></div>' +
      '<div class="grid3">' +
      '<label class="field">全局默认模型' + renderModelPicker("default", d.models.default_slot_id, false) + '</label>' +
      '<label class="field">单次预算上限 ($)<input id="p-budget" type="number" min="1" max="500" value="' + esc(d.policy.budget_limit_usd) + '" /></label>' +
      '<label class="field">目录隔离策略<div class="pills">' +
      '<button type="button" class="pill ' + (d.policy.isolation_mode === "write_guard" ? "on" : "") + '" data-iso="write_guard">write_guard</button>' +
      '<button type="button" class="pill ' + (d.policy.isolation_mode === "strict_sparse" ? "on" : "") + '" data-iso="strict_sparse">strict_sparse</button></div></label>' +
      '</div>' +
      '<details class="fold" style="margin-top:12px"' + (state.advOpen ? " open" : "") + '><summary id="sum-adv">高级扩展：自定义角色 (' + d.custom_roles.length + ') 与外部兼容 API 槽位 (' + apiSlots.length + ')</summary>' +
      '<div style="margin-top:10px;display:flex;flex-direction:column;gap:12px">' +
      '<div>' + d.custom_roles.map((r, i) => '<div class="brief-item row between"><span><strong>' + esc(r.title) + '</strong> <span class="badge">' + esc(r.role_id) + ' · ' + esc(r.stage) + ' ×' + esc(r.count) + '</span></span><button type="button" class="ghost" data-del-role="' + i + '">删除</button></div>').join("") +
      '<div class="grid3"><input id="cr-id" placeholder="role_id (如 sec_audit)" /><input id="cr-title" placeholder="角色名称" /><input id="cr-resp" placeholder="核心职责说明" /></div>' +
      '<div class="row" style="margin-top:6px"><button type="button" id="btn-add-role">+ 添加自定义角色</button></div></div>' +
      '<div class="subbox">' + apiSlots.map((s, i) => '<div class="brief-item row between"><span><strong class="mono">' + esc(s.slot_id) + '</strong> <span class="muted">' + esc(s.model) + ' (' + esc(s.api_key_ref) + ')</span></span><button type="button" class="ghost" data-del-api="' + i + '">删除</button></div>').join("") +
      '<div class="grid2"><input id="api-id" placeholder="槽位 ID (如 deepseek-api)" /><input id="api-url" placeholder="https://api.deepseek.com/v1" />' +
      '<input id="api-model" placeholder="模型名" /><input id="api-key" placeholder="env:DEEPSEEK_API_KEY" /></div>' +
      '<div class="row" style="margin-top:6px"><button type="button" id="btn-add-api">+ 添加外部兼容 API</button></div></div>' +
      '</div></details></div>' +

      '<div class="row" style="justify-content:flex-end"><button type="button" class="primary" id="btn-save-cfg">保存全部配置</button></div>';

    bindSettingsEvents(d, apiSlots);
  }

  function syncDraftText(d) {
    const b = Number(document.getElementById("p-budget")?.value);
    if (Number.isFinite(b) && b >= 1) d.policy.budget_limit_usd = b;
    document.querySelectorAll("[data-lo-inst]").forEach((ta) => {
      const lk = ta.getAttribute("data-lo-inst");
      if (lk) ensureLoadout(d, lk).custom_instructions = ta.value || "";
    });
  }

  function bindSettingsEvents(d, apiSlots) {
    document.querySelectorAll("[data-mopen]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        syncDraftText(d);
        const id = btn.getAttribute("data-mopen");
        state.openModelMenu = state.openModelMenu === id ? null : id;
        state.modelSearch = "";
        renderSettings();
      });
    });
    document.querySelector("[data-msearch]")?.addEventListener("input", (e) => {
      state.modelSearch = e.target.value || "";
      renderSettings();
      const inp = document.querySelector("[data-msearch]");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.querySelectorAll("[data-mpick]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const pid = btn.getAttribute("data-mpick");
        const val = btn.getAttribute("data-mval") || "";
        if (pid === "default") d.models.default_slot_id = val;
        else if (pid?.startsWith("role:")) {
          const rk = pid.slice(5);
          if (val) d.models.role_overrides[rk] = val;
          else delete d.models.role_overrides[rk];
        }
        state.openModelMenu = null;
        renderSettings();
      });
    });
    document.querySelectorAll("[data-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncDraftText(d);
        const key = btn.getAttribute("data-step");
        const delta = Number(btn.getAttribute("data-d"));
        const min = Number(btn.getAttribute("data-min"));
        const max = Number(btn.getAttribute("data-max"));
        if (key?.startsWith("roles.")) {
          const f = key.slice(6);
          d.roles[f] = Math.max(min, Math.min(max, Number(d.roles[f] ?? min) + delta));
        } else if (key?.startsWith("policy.")) {
          const f = key.slice(7);
          d.policy[f] = Math.max(min, Math.min(max, Number(d.policy[f] ?? min) + delta));
        } else if (key?.startsWith("mod:")) {
          const m = key.slice(4);
          d.roles.module_overrides[m] = Math.max(min, Math.min(max, Number(d.roles.module_overrides[m] ?? d.roles.dev_per_module) + delta));
        }
        renderSettings();
      });
    });
    document.querySelectorAll("[data-effort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rk = btn.getAttribute("data-effort");
        const ev = btn.getAttribute("data-eval") || "";
        if (ev) d.models.role_reasoning_effort[rk] = ev;
        else delete d.models.role_reasoning_effort[rk];
        renderSettings();
      });
    });
    document.querySelectorAll("[data-sw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-sw");
        if (k?.startsWith("policy.")) {
          const f = k.slice(7);
          d.policy[f] = !d.policy[f];
          renderSettings();
        }
      });
    });
    document.querySelectorAll("[data-bugfix]").forEach((b) => {
      b.addEventListener("click", () => { d.roles.bugfix_mode = b.getAttribute("data-bugfix"); renderSettings(); });
    });
    document.querySelectorAll("[data-iso]").forEach((b) => {
      b.addEventListener("click", () => { d.policy.isolation_mode = b.getAttribute("data-iso"); renderSettings(); });
    });
    document.querySelectorAll("[data-toggle-picker]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncDraftText(d);
        const lk = btn.getAttribute("data-toggle-picker");
        state.openPickers[lk] = !state.openPickers[lk];
        renderSettings();
      });
    });
    document.querySelectorAll("[data-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncDraftText(d);
        const kind = btn.getAttribute("data-chip");
        const lk = btn.getAttribute("data-lk");
        const val = btn.getAttribute("data-val");
        const alt = btn.getAttribute("data-alt");
        const lo = ensureLoadout(d, lk);
        const field = kind === "plugin" ? "enabled_plugins" : kind === "mcp" ? "mcp_servers" : kind === "req" ? "required_tool_prefixes" : "skills";
        const arr = [...(lo[field] || [])];
        const has = arr.includes(val) || (alt && arr.includes(alt));
        lo[field] = has ? arr.filter((x) => x !== val && x !== alt) : [...arr, val];
        renderSettings();
      });
    });
    document.getElementById("sum-adv")?.addEventListener("click", () => { state.advOpen = !state.advOpen; });
    document.getElementById("btn-add-mod")?.addEventListener("click", () => {
      syncDraftText(d);
      const mod = document.getElementById("new-mod-id")?.value?.trim();
      if (!mod) return setToast("请先输入模块名");
      d.roles.module_overrides[mod] = d.roles.dev_per_module || 1;
      ensureLoadout(d, "module:" + mod);
      state.openPickers["module:" + mod] = true;
      renderSettings();
    });
    document.querySelectorAll("[data-del-mod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mod = btn.getAttribute("data-del-mod");
        delete d.roles.module_overrides[mod];
        delete d.role_loadouts["module:" + mod];
        renderSettings();
      });
    });
    document.getElementById("btn-add-role")?.addEventListener("click", () => {
      syncDraftText(d);
      const role_id = document.getElementById("cr-id")?.value?.trim();
      const title = document.getElementById("cr-title")?.value?.trim();
      const responsibility = document.getElementById("cr-resp")?.value?.trim();
      if (!role_id || !title || !responsibility) return setToast("请填全自定义角色信息");
      d.custom_roles.push({ role_id, title, stage: "review", count: 1, responsibility, write_scope: [], loadout: {} });
      state.advOpen = true;
      renderSettings();
    });
    document.querySelectorAll("[data-del-role]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-del-role"));
        d.custom_roles = d.custom_roles.filter((_, i) => i !== idx);
        renderSettings();
      });
    });
    document.getElementById("btn-add-api")?.addEventListener("click", async () => {
      const slot_id = document.getElementById("api-id")?.value?.trim();
      const base_url = document.getElementById("api-url")?.value?.trim();
      const model = document.getElementById("api-model")?.value?.trim();
      const api_key_ref = document.getElementById("api-key")?.value?.trim();
      if (!slot_id || !base_url || !model || !api_key_ref) return setToast("请填全 API 槽位（密钥须为 env:VAR_NAME）");
      state.advOpen = true;
      await callTool("ai_team_configure", { scope: "global", custom_api_slots: [...apiSlots, { slot_id, base_url, model, api_key_ref }] });
      await callTool("ai_team_list_models", {});
    });
    document.querySelectorAll("[data-del-api]").forEach((b) => {
      b.addEventListener("click", async () => {
        const idx = Number(b.getAttribute("data-del-api"));
        await callTool("ai_team_configure", { scope: "global", custom_api_slots: apiSlots.filter((_, i) => i !== idx) });
        await callTool("ai_team_list_models", {});
      });
    });
    const saveAll = async () => {
      syncDraftText(d);
      const res = await callTool("ai_team_configure", {
        scope: "global",
        roles: d.roles,
        models: d.models,
        policy: d.policy,
        role_loadouts: d.role_loadouts,
        custom_roles: d.custom_roles,
      });
      if (res?.ok) { state.draft = null; setToast("已保存配置"); }
    };
    document.getElementById("btn-save-cfg")?.addEventListener("click", saveAll);
    document.getElementById("btn-save-top")?.addEventListener("click", saveAll);
    document.getElementById("btn-reload-cfg")?.addEventListener("click", async () => {
      state.draft = null;
      await Promise.all([callTool("ai_team_list_models", {}), callTool("ai_team_get_config", {}), callTool("ai_team_inventory", {})]);
    });
  }
`;
