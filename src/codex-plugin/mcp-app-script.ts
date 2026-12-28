/** Dual-mode Vanilla JS bridge: works natively inside Codex MCP App iframe AND 127.0.0.1 Console. */

import { MCP_APP_ROOM_JS } from "./mcp-app-room.js";
import { MCP_APP_SETTINGS_JS } from "./mcp-app-settings.js";

export const MCP_APP_CLIENT_JS = `
(() => {
  const pending = new Map();
  let nextId = 1;
  const urlTab = new URLSearchParams(window.location.search).get("tab");
  const isEmbeddedFrame = window.parent !== window;
  let useHttpBridge = !isEmbeddedFrame;
  let state = {
    tab: urlTab === "room" || urlTab === "inv" ? urlTab : "settings",
    hasExplicitTab: Boolean(urlTab === "room" || urlTab === "inv" || urlTab === "settings"),
    autoSwitchedOnce: false,
    snapshot: null,
    models: [],
    config: null,
    globalCfg: null,
    draft: null,
    dirty: false,
    openPickers: {},
    openModelMenu: null,
    modelSearch: "",
    fineTuneOpen: false,
    advOpen: false,
    inventory: null,
    diffs: {},
    summaryDiff: null,
    selectedAgentId: null,
    chatFilter: "all",
    chatTarget: "",
    roomSubTab: "chat",
    hasExplicitSubTab: false,
    reworkDraft: "",
    reworkTarget: "",
    chatHasRendered: false,
    sseConnected: false,
    interjectDrafts: {},
    teamSteerDraft: "",
    guideDrafts: {},
    planModCounts: {},
    planVerifyCmd: "",
    startForm: { repo: "", goal: "", verifyCmd: "" },
    openFolds: {},
    confirmAction: null,
    showNewRunForm: false,
    lastRoomSig: "",
  };

  document.addEventListener("click", (ev) => {
    if (state.openModelMenu && !ev.target?.closest?.("[data-msel-box]")) {
      state.openModelMenu = null;
      if (state.tab === "settings") renderSettings();
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && state.openModelMenu) {
      state.openModelMenu = null;
      if (state.tab === "settings") renderSettings();
    }
  });

  function rpcRequest(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      window.parent.postMessage({ jsonrpc: "2.0", id, method, params: params || {} }, "*");
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error("Host RPC timeout: " + method));
        }
      }, 6000);
    });
  }

  function rpcNotify(method, params) {
    if (!useHttpBridge) {
      window.parent.postMessage({ jsonrpc: "2.0", method, params: params || {} }, "*");
    }
  }

  window.addEventListener("message", (ev) => {
    const msg = ev.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.id != null && pending.has(msg.id)) {
      const h = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) h.reject(new Error(msg.error.message || "RPC error"));
      else h.resolve(msg.result);
      return;
    }
    if (msg.method === "ui/notifications/tool-result" && msg.params?.structuredContent) {
      applyStructured(msg.params.structuredContent);
    }
  });

  async function postToolHttp(name, args) {
    const resp = await fetch("/api/tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, arguments: args || {} }),
    });
    return resp.json();
  }

  async function callTool(name, args, opts) {
    const silent = Boolean(opts && opts.silent);
    if (!silent) setToast("同步中...");
    try {
      let res;
      if (useHttpBridge) {
        res = await postToolHttp(name, args);
      } else {
        try {
          res = await rpcRequest("tools/call", { name, arguments: args || {} });
        } catch {
          useHttpBridge = true;
          res = await postToolHttp(name, args);
        }
      }
      const sc = res?.structuredContent;
      if (sc) applyStructured(sc, opts);
      if (res?.isError) setToast("错误: " + (sc?.error || "调用失败"));
      else if (!silent) setToast("已更新");
      return sc || res;
    } catch (err) {
      if (!silent) setToast("错误: " + (err?.message || String(err)));
      return null;
    }
  }

  function applyStructured(sc, opts) {
    if (sc.snapshot !== undefined) {
      state.snapshot = sc.snapshot;
      if (sc.snapshot?.run && !state.hasExplicitTab && !state.autoSwitchedOnce) {
        const st = sc.snapshot.run.status;
        if (st === "running" || st === "awaiting_plan" || st === "awaiting_delivery" || (sc.snapshot.openDecisions?.length || 0) > 0) {
          state.tab = "room";
          state.autoSwitchedOnce = true;
        }
      }
      if (sc.snapshot?.run?.status === "awaiting_delivery" && !state.hasExplicitSubTab) {
        state.roomSubTab = "diff";
      }
    }
    if (Array.isArray(sc.entries)) state.models = sc.entries;
    if (sc.effective_profile) {
      state.config = sc.effective_profile;
      if (!state.dirty) state.draft = null;
    }
    if (sc.global) state.globalCfg = sc.global;
    if (Array.isArray(sc.skills) || Array.isArray(sc.mcpServers) || Array.isArray(sc.plugins)) {
      state.inventory = sc;
    }
    render(Boolean(opts && opts.forceRoom));
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function setToast(txt) {
    const el = document.getElementById("toast");
    if (el) el.textContent = txt;
  }
  function updateTabBadges() {
    const sb = document.getElementById("badge-settings");
    if (sb) {
      sb.className = state.dirty ? "tab-badge dot-only" : "tab-badge hidden";
      sb.textContent = "";
    }
    const rb = document.getElementById("badge-room");
    if (!rb) return;
    const snap = state.snapshot;
    const run = snap?.run;
    const decCount = snap?.openDecisions?.length || 0;
    if (decCount > 0) {
      rb.className = "tab-badge warn";
      rb.textContent = "待拍板 " + decCount;
    } else if (run?.status === "awaiting_delivery") {
      rb.className = "tab-badge ok";
      rb.textContent = "待交付";
    } else if (run && (run.status === "running" || run.status === "bootstrapping" || run.status === "awaiting_plan")) {
      rb.className = "tab-badge";
      rb.textContent = "进行中";
    } else {
      rb.className = "tab-badge hidden";
      rb.textContent = "";
    }
  }

${MCP_APP_ROOM_JS}
${MCP_APP_SETTINGS_JS}

  function renderInventory() {
    const el = document.getElementById("panel-inv");
    if (!el) return;
    const inv = state.inventory;
    if (!inv) {
      el.innerHTML = '<div class="card muted">正在发现宿主插件、Skills 与 MCP 工具...</div>';
      return;
    }
    el.innerHTML =
      '<div class="card"><h3>已发现 Codex 插件 (' + (inv.plugins?.length || 0) + ')</h3>' +
      (inv.plugins || []).map((p) => '<div class="brief-item"><strong>' + esc(p.displayName) + '</strong> <span class="badge">' + esc(p.pluginId) + '</span><div class="muted">' + esc(p.description) + '</div></div>').join("") +
      '</div><div class="card"><h3>已发现 Skills (' + (inv.skills?.length || 0) + ')</h3>' +
      (inv.skills || []).map((s) => '<div class="brief-item"><strong>' + esc(s.name) + '</strong> <span class="badge">' + esc(s.source) + '</span><div class="muted">' + esc(s.description) + '</div></div>').join("") +
      '</div><div class="card"><h3>已发现 MCP 服务 (' + (inv.mcpServers?.length || 0) + ')</h3>' +
      (inv.mcpServers || []).map((m) => '<div class="brief-item"><strong>' + esc(m.serverId) + '</strong> <span class="badge">' + esc(m.source) + '</span> <span class="muted">' + esc(m.transport) + '</span></div>').join("") +
      '</div>';
  }

  function render(forceRoom) {
    updateTabBadges();
    for (const t of ["settings", "room", "inv"]) {
      document.getElementById("panel-" + t)?.classList.toggle("hidden", state.tab !== t);
      document.querySelector('[data-tab="' + t + '"]')?.classList.toggle("active", state.tab === t);
    }
    if (state.tab === "room") renderRoom(Boolean(forceRoom));
    if (state.tab === "settings") renderSettings();
    if (state.tab === "inv") renderInventory();
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.tab = btn.getAttribute("data-tab") || "settings";
      state.hasExplicitTab = true;
      render(true);
      if (state.tab === "settings") {
        await Promise.all([callTool("ai_team_list_models", {}), callTool("ai_team_get_config", {}), callTool("ai_team_inventory", {})]);
      } else if (state.tab === "inv") {
        await callTool("ai_team_inventory", {});
      } else {
        await callTool("ai_team_status", {});
      }
    });
  });

  (async () => {
    if (!useHttpBridge) {
      try {
        await rpcRequest("ui/initialize", {
          appInfo: { name: "harness-team-room", version: "2.4.2" },
          appCapabilities: {},
          protocolVersion: "2026-01-26",
        });
        rpcNotify("ui/notifications/initialized", {});
      } catch {
        useHttpBridge = true;
      }
    }
    await Promise.all([
      callTool("ai_team_list_models", {}),
      callTool("ai_team_get_config", {}),
      callTool("ai_team_inventory", {}),
      callTool("ai_team_status", {}),
    ]);
    if (useHttpBridge && typeof EventSource !== "undefined") {
      try {
        const es = new EventSource("/api/events");
        es.onopen = () => {
          state.sseConnected = true;
          document.getElementById("live-pill")?.classList.remove("hidden");
        };
        es.onerror = () => {
          state.sseConnected = false;
          document.getElementById("live-pill")?.classList.add("hidden");
        };
        es.addEventListener("snapshot", (ev) => {
          try {
            const parsed = JSON.parse(ev.data || "{}");
            if (parsed.snapshot) applyStructured({ snapshot: parsed.snapshot });
          } catch {}
        });
      } catch {}
    }
    setInterval(() => {
      const st = state.snapshot?.run?.status;
      if (!state.sseConnected && state.tab === "room" && st && st !== "delivered" && st !== "stopped" && st !== "failed") {
        void callTool("ai_team_status", { run_id: state.snapshot.run.runId }, { silent: true });
      }
    }, 3000);
  })();
})();
`;
