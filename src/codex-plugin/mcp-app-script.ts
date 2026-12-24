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
    snapshot: null,
    models: [],
    config: null,
    globalCfg: null,
    draft: null,
    openPickers: {},
    openModelMenu: null,
    modelSearch: "",
    advOpen: false,
    inventory: null,
    diffs: {},
  };

  document.addEventListener("click", (ev) => {
    if (state.openModelMenu && !ev.target?.closest?.("[data-msel-box]")) {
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

  async function callTool(name, args) {
    setToast("同步中...");
    try {
      let res;
      if (useHttpBridge) {
        const resp = await fetch("/api/tool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, arguments: args || {} }),
        });
        res = await resp.json();
      } else {
        try {
          res = await rpcRequest("tools/call", { name, arguments: args || {} });
        } catch {
          useHttpBridge = true;
          const resp = await fetch("/api/tool", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, arguments: args || {} }),
          });
          res = await resp.json();
        }
      }
      const sc = res?.structuredContent;
      if (sc) applyStructured(sc);
      if (res?.isError) setToast("错误: " + (sc?.error || "调用失败"));
      else setToast("已更新");
      return sc || res;
    } catch (err) {
      setToast("错误: " + (err?.message || String(err)));
      return null;
    }
  }

  function applyStructured(sc) {
    if (sc.snapshot !== undefined) state.snapshot = sc.snapshot;
    if (Array.isArray(sc.entries)) state.models = sc.entries;
    if (sc.effective_profile) {
      state.config = sc.effective_profile;
      state.draft = null;
    }
    if (sc.global) state.globalCfg = sc.global;
    if (Array.isArray(sc.skills) || Array.isArray(sc.mcpServers) || Array.isArray(sc.plugins)) {
      state.inventory = sc;
    }
    render();
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function setToast(txt) {
    const el = document.getElementById("toast");
    if (el) el.textContent = txt;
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
      (inv.plugins || []).map((p) => '<div class="msg"><strong>' + esc(p.displayName) + '</strong> <span class="badge">' + esc(p.pluginId) + '</span><div class="muted">' + esc(p.description) + '</div></div>').join("") +
      '</div><div class="card"><h3>已发现 Skills (' + (inv.skills?.length || 0) + ')</h3>' +
      (inv.skills || []).map((s) => '<div class="msg"><strong>' + esc(s.name) + '</strong> <span class="badge">' + esc(s.source) + '</span><div class="muted">' + esc(s.description) + '</div></div>').join("") +
      '</div><div class="card"><h3>已发现 MCP 服务 (' + (inv.mcpServers?.length || 0) + ')</h3>' +
      (inv.mcpServers || []).map((m) => '<div class="msg"><strong>' + esc(m.serverId) + '</strong> <span class="badge">' + esc(m.source) + '</span> <span class="muted">' + esc(m.transport) + '</span></div>').join("") +
      '</div>';
  }

  function render() {
    for (const t of ["settings", "room", "inv"]) {
      document.getElementById("panel-" + t)?.classList.toggle("hidden", state.tab !== t);
      document.querySelector('[data-tab="' + t + '"]')?.classList.toggle("active", state.tab === t);
    }
    if (state.tab === "room") renderRoom();
    if (state.tab === "settings") renderSettings();
    if (state.tab === "inv") renderInventory();
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.tab = btn.getAttribute("data-tab") || "settings";
      render();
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
          appInfo: { name: "harness-team-room", version: "2.0.0" },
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
    setInterval(() => {
      const st = state.snapshot?.run?.status;
      if (state.tab === "room" && st && st !== "delivered" && st !== "stopped" && st !== "failed") {
        void callTool("ai_team_status", { run_id: state.snapshot.run.runId });
      }
    }, 3000);
  })();
})();
`;
