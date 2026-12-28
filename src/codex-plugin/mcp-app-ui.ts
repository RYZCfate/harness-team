/** Self-contained HTML generator for Codex App MCP App (`ui://harness-team/room.html`) & Local Console. */

import { MCP_APP_CLIENT_JS } from "./mcp-app-script.js";
import { MCP_APP_CSS } from "./mcp-app-styles.js";

export function renderCodexLiveRoomHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Team 团队配置与协作室</title>
  <style>${MCP_APP_CSS}</style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-dot">AT</div>
        <div>
          <div class="title">AI Team 协作室</div>
          <div class="subtitle">隔离多智能体编排 · 角色装备与进度简报</div>
        </div>
      </div>
      <div class="row">
        <span id="toast" class="toast" role="status" aria-live="polite"></span>
        <nav class="seg-tabs" role="tablist">
          <button class="tab active" data-tab="settings">团队与模块配置<span id="badge-settings" class="tab-badge hidden"></span></button>
          <button class="tab" data-tab="room">协作简报<span id="badge-room" class="tab-badge hidden"></span></button>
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
