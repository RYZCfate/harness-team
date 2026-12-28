/** Self-contained HTML generator for Codex App MCP App (`ui://harness-team/room.html`) & Local Console. */

import { MCP_APP_CLIENT_JS } from "./mcp-app-script.js";
import { MCP_APP_CSS } from "./mcp-app-styles.js";

export function renderCodexLiveRoomHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Team · 多智能体协作工作台</title>
  <style>${MCP_APP_CSS}</style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="5.5" r="2.5"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/>
            <path d="M10.7 7.7 6.8 15.8M13.3 7.7l3.9 8.1M8 18h8"/>
          </svg>
        </div>
        <div>
          <div class="title">AI Team 协作室</div>
          <div class="subtitle">隔离多智能体研发工作台 · Worktree · 隐藏验收</div>
        </div>
      </div>
      <div class="row">
        <span id="live-pill" class="live-pill hidden" title="实时推送已连接"><span class="pulse-dot"></span>实时</span>
        <span id="toast" class="toast" role="status" aria-live="polite"></span>
        <nav class="seg-tabs" role="tablist">
          <button class="tab active" data-tab="settings">团队配置<span id="badge-settings" class="tab-badge hidden"></span></button>
          <button class="tab" data-tab="room">协作工作台<span id="badge-room" class="tab-badge hidden"></span></button>
          <button class="tab" data-tab="inv">插件与技能</button>
        </nav>
      </div>
    </header>
    <main>
      <div id="panel-settings"></div>
      <div id="panel-room" class="hidden"></div>
      <div id="panel-inv" class="hidden"></div>
    </main>
  </div>
  <script>${MCP_APP_CLIENT_JS}</script>
</body>
</html>
`;
}
