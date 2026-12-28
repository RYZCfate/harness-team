/** Conductor / Linear / T3 Code inspired adaptive light & dark stylesheet (zero build). */

export const MCP_APP_CSS = `
:root {
  color-scheme: light dark;
  --bg: #fafafa;
  --surface: #ffffff;
  --surface-2: #f4f4f5;
  --surface-3: #e4e4e7;
  --border: rgba(24, 24, 27, 0.085);
  --border-strong: rgba(24, 24, 27, 0.16);
  --text: #09090b;
  --text-2: #3f3f46;
  --muted: #71717a;
  --primary: #18181b;
  --primary-fg: #fafafa;
  --accent: #0f766e;
  --accent-soft: rgba(15, 118, 110, 0.10);
  --accent-fg: #ffffff;
  --warn: #b45309;
  --warn-bg: rgba(245, 158, 11, 0.12);
  --danger: #dc2626;
  --danger-bg: rgba(239, 68, 68, 0.10);
  --ok: #15803d;
  --ok-bg: rgba(22, 163, 74, 0.11);
  --info: #2563eb;
  --info-bg: rgba(37, 99, 235, 0.10);
  --shadow-sm: 0 1px 2px rgba(9, 9, 11, 0.04);
  --shadow-md: 0 12px 32px rgba(9, 9, 11, 0.11), 0 2px 6px rgba(9, 9, 11, 0.04);
  --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #09090b;
    --surface: #111113;
    --surface-2: #18181b;
    --surface-3: #27272a;
    --border: rgba(255, 255, 255, 0.08);
    --border-strong: rgba(255, 255, 255, 0.15);
    --text: #fafafa;
    --text-2: #d4d4d8;
    --muted: #a1a1aa;
    --primary: #fafafa;
    --primary-fg: #09090b;
    --accent: #2dd4bf;
    --accent-soft: rgba(45, 212, 191, 0.13);
    --accent-fg: #042f2e;
    --warn: #fbbf24;
    --warn-bg: rgba(245, 158, 11, 0.14);
    --danger: #f87171;
    --danger-bg: rgba(239, 68, 68, 0.14);
    --ok: #4ade80;
    --ok-bg: rgba(34, 197, 94, 0.14);
    --info: #60a5fa;
    --info-bg: rgba(59, 130, 246, 0.14);
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
    --shadow-md: 0 16px 40px rgba(0, 0, 0, 0.52);
  }
}
* { box-sizing: border-box; }
*::-webkit-scrollbar { width: 6px; height: 6px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;
  font-size: 13.5px; line-height: 1.5; background: var(--bg); color: var(--text);
  -webkit-font-smoothing: antialiased; font-feature-settings: "cv02", "cv03", "cv04", "cv11";
}
.num { font-variant-numeric: tabular-nums; }
.shell { max-width: 1240px; margin: 0 auto; padding: 10px 22px 48px; }
.topbar {
  position: sticky; top: 0; z-index: 30;
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 0 11px; margin-bottom: 14px;
  background: color-mix(in srgb, var(--bg) 84%, transparent);
  backdrop-filter: blur(14px); border-bottom: 1px solid var(--border);
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand-mark {
  width: 28px; height: 28px; border-radius: 8px;
  background: var(--surface); border: 1px solid var(--border-strong);
  display: grid; place-items: center; color: var(--text); box-shadow: var(--shadow-sm);
}
.title { font-weight: 650; font-size: 14px; letter-spacing: -0.015em; }
.subtitle { font-size: 11.5px; color: var(--muted); }
.live-pill {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px;
  font-size: 11px; font-weight: 600; color: var(--ok); background: var(--ok-bg);
}
.seg-tabs {
  display: inline-flex; padding: 3px; border-radius: 9px;
  background: var(--surface-2); border: 1px solid var(--border); gap: 2px;
}
.tab {
  border: none; background: transparent; color: var(--muted);
  padding: 5px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600;
  display: inline-flex; align-items: center; gap: 6px; transition: background 0.14s, color 0.14s;
}
.tab:hover { color: var(--text); background: transparent; }
.tab.active { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.tab-badge {
  font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 999px;
  background: var(--surface-2); color: var(--text-2); line-height: 1.4;
}
.tab-badge.warn { background: var(--warn-bg); color: var(--warn); }
.tab-badge.ok { background: var(--ok-bg); color: var(--ok); }
.tab-badge.dot-only { width: 6px; height: 6px; padding: 0; background: var(--warn); }
.card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 12px; padding: 15px 17px; margin-bottom: 12px; box-shadow: var(--shadow-sm);
}
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 11px; }
.card h3 { margin: 0; font-size: 13.5px; font-weight: 650; letter-spacing: -0.01em; display: flex; align-items: center; gap: 8px; }
.stage-tag {
  font-size: 10.5px; font-weight: 650; padding: 2px 7px; border-radius: 5px;
  background: var(--surface-2); color: var(--text-2); border: 1px solid var(--border);
}
.row { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
.between { justify-content: space-between; }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
label.field { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 500; color: var(--muted); }
input[type="text"], input[type="number"], input:not([type]), textarea {
  width: 100%; padding: 7px 10px; border-radius: 8px;
  border: 1px solid var(--border-strong); background: var(--bg); color: var(--text);
  font: inherit; font-size: 13px; transition: border-color 0.14s, box-shadow 0.14s;
}
input:focus, textarea:focus { outline: none; border-color: var(--text-2); box-shadow: 0 0 0 3px color-mix(in srgb, var(--text) 8%, transparent); }
textarea { min-height: 58px; resize: vertical; }
button {
  padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text); font: inherit; font-size: 12px; font-weight: 550;
  cursor: pointer; transition: background 0.13s, border-color 0.13s, opacity 0.13s, transform 0.06s;
}
button:hover:not(:disabled) { background: var(--surface-2); }
button:active:not(:disabled) { transform: scale(0.985); }
button.primary { background: var(--primary); color: var(--primary-fg); border-color: transparent; font-weight: 600; }
button.primary:hover:not(:disabled) { opacity: 0.88; background: var(--primary); }
button.danger { background: var(--danger-bg); color: var(--danger); border-color: color-mix(in srgb, var(--danger) 28%, transparent); }
button.danger:hover:not(:disabled) { background: color-mix(in srgb, var(--danger) 18%, transparent); }
button.ghost { background: transparent; border-color: transparent; color: var(--muted); padding: 4px 8px; }
button.ghost:hover:not(:disabled) { background: var(--surface-2); color: var(--text); }
button:disabled { opacity: 0.42; cursor: not-allowed; }
.stepper {
  display: inline-flex; align-items: center; border: 1px solid var(--border-strong);
  border-radius: 8px; background: var(--bg); overflow: hidden; height: 33px;
}
.stepper button { border: none; border-radius: 0; background: transparent; width: 30px; height: 100%; padding: 0; font-size: 14px; color: var(--muted); }
.stepper button:hover { background: var(--surface-2); color: var(--text); }
.stepper .val { min-width: 32px; text-align: center; font-weight: 650; font-size: 12.5px; font-variant-numeric: tabular-nums; }
.pills { display: inline-flex; flex-wrap: wrap; gap: 2px; background: var(--surface-2); padding: 2px; border-radius: 8px; border: 1px solid var(--border); }
.pill { border: none; background: transparent; color: var(--muted); padding: 3px 9px; border-radius: 6px; font-size: 11.5px; font-weight: 550; }
.pill:hover { color: var(--text); background: transparent; }
.pill.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); font-weight: 600; }
.msel { position: relative; width: 100%; }
.msel-btn {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border-strong);
  background: var(--bg); color: var(--text); text-align: left; font-weight: 500; min-height: 33px;
}
.msel-btn:hover { border-color: var(--text-2); background: var(--bg); }
.msel-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; font-size: 12.5px; }
.msel-tag { font-size: 10.5px; font-weight: 600; padding: 1px 6px; border-radius: 5px; background: var(--surface-2); color: var(--muted); flex-shrink: 0; }
.msel-pop {
  position: absolute; left: 0; right: 0; top: calc(100% + 5px); z-index: 60;
  background: var(--surface); border: 1px solid var(--border-strong); border-radius: 11px;
  box-shadow: var(--shadow-md); padding: 5px; max-height: 290px; overflow-y: auto;
}
.msel-search { margin-bottom: 5px; padding: 6px 9px !important; font-size: 12px !important; }
.msel-grp { font-size: 10px; font-weight: 650; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); padding: 6px 8px 3px; }
.msel-opt { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; border: none; border-radius: 7px; padding: 6px 9px; background: transparent; text-align: left; }
.msel-opt:hover { background: var(--surface-2); }
.msel-opt.on { background: var(--surface-2); color: var(--text); font-weight: 650; }
.msel-opt-main { display: flex; flex-direction: column; min-width: 0; }
.msel-opt-name { font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msel-opt-sub { font-size: 11px; color: var(--muted); font-family: var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.switch-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 11px; margin-top: 9px; border-radius: 9px; background: var(--bg); border: 1px solid var(--border); }
.switch-copy { font-size: 12.5px; color: var(--text); }
.switch-copy small { display: block; color: var(--muted); font-size: 11.5px; }
.switch { position: relative; width: 36px; height: 20px; flex-shrink: 0; border-radius: 999px; border: none; padding: 0; background: var(--surface-3); }
.switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform 0.16s ease; box-shadow: 0 1px 2px rgba(0,0,0,0.22); }
.switch.on { background: var(--primary); }
.switch.on::after { transform: translateX(16px); background: var(--primary-fg); }
.chip {
  display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px;
  border-radius: 999px; border: 1px solid var(--border); background: var(--bg);
  color: var(--text-2); font-size: 11.5px; font-weight: 500;
}
.chip:hover { border-color: var(--border-strong); color: var(--text); }
.chip.on { border-color: var(--primary); background: var(--primary); color: var(--primary-fg); font-weight: 600; }
.chip .dot { width: 5px; height: 5px; border-radius: 50%; background: var(--muted); }
.chip.on .dot { background: var(--primary-fg); }
.chip.dashed { border-style: dashed; font-size: 11px; padding: 2px 8px; }
.subbox { border-top: 1px solid var(--border); margin-top: 11px; padding-top: 10px; }
.badge {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 6px;
  font-size: 11px; font-weight: 600; background: var(--surface-2); color: var(--text-2);
  font-variant-numeric: tabular-nums;
}
.badge.ok { background: var(--ok-bg); color: var(--ok); }
.badge.warn { background: var(--warn-bg); color: var(--warn); }
.badge.danger { background: var(--danger-bg); color: var(--danger); }
.badge.info { background: var(--info-bg); color: var(--info); }
.mono { font-family: var(--mono); font-size: 11.5px; }
.muted { color: var(--muted); font-size: 12px; }
.hidden { display: none !important; }
.toast { font-size: 11.5px; font-weight: 550; color: var(--muted); }
.stages-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 8px 14px; margin-bottom: 12px; border-radius: 10px;
  background: var(--surface); border: 1px solid var(--border);
}
.stage-step {
  display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 550;
  color: var(--muted); white-space: nowrap;
}
.stage-dot {
  width: 17px; height: 17px; border-radius: 50%; display: inline-grid; place-items: center;
  font-size: 10px; font-weight: 700; border: 1px solid var(--border-strong); background: var(--bg); color: var(--muted);
}
.stage-step.done { color: var(--text-2); }
.stage-step.done .stage-dot { background: var(--ok); border-color: var(--ok); color: #fff; }
.stage-step.active { color: var(--text); font-weight: 650; }
.stage-step.active .stage-dot { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.stage-line { flex: 1; height: 1px; background: var(--border-strong); min-width: 14px; }
.stage-line.done { background: color-mix(in srgb, var(--ok) 55%, transparent); }
.telemetry {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px;
  margin-top: 9px; padding-top: 9px; border-top: 1px solid var(--border);
  font-size: 11.5px; color: var(--muted); font-variant-numeric: tabular-nums;
}
.tel-item { display: inline-flex; align-items: center; gap: 6px; }
.meter-bar { width: 42px; height: 5px; border-radius: 999px; background: var(--surface-3); overflow: hidden; display: inline-block; vertical-align: middle; }
.meter-fill { display: block; height: 100%; border-radius: 999px; background: var(--ok); }
.meter-fill.warn { background: var(--warn); }
.ws-tabs {
  display: flex; align-items: center; gap: 4px; border-bottom: 1px solid var(--border);
  margin: -4px -17px 12px; padding: 0 14px;
}
.ws-tab {
  border: none; border-bottom: 2px solid transparent; border-radius: 0; background: transparent;
  color: var(--muted); padding: 8px 11px; font-size: 12.5px; font-weight: 600;
  display: inline-flex; align-items: center; gap: 6px; margin-bottom: -1px;
}
.ws-tab:hover { color: var(--text); background: transparent; }
.ws-tab.active { color: var(--text); border-bottom-color: var(--text); }
.brief-item {
  padding: 10px 12px; border-radius: 9px; background: var(--bg);
  border: 1px solid var(--border); margin-bottom: 7px;
}
.brief-item.warn { border-color: color-mix(in srgb, var(--warn) 35%, var(--border)); background: color-mix(in srgb, var(--warn-bg) 45%, var(--surface)); }
.brief-meta { display: flex; align-items: center; gap: 7px; margin-bottom: 3px; font-size: 12px; }
.avatar {
  width: 22px; height: 22px; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--border);
  display: inline-grid; place-items: center; font-size: 10.5px; font-weight: 700; color: var(--text-2); flex-shrink: 0;
}
.av-arch { background: rgba(99, 102, 241, 0.13); color: #6366f1; border-color: rgba(99, 102, 241, 0.24); }
.av-dev { background: rgba(16, 185, 129, 0.13); color: #059669; border-color: rgba(16, 185, 129, 0.24); }
.av-qa { background: rgba(245, 158, 11, 0.14); color: #d97706; border-color: rgba(245, 158, 11, 0.26); }
.av-rev { background: rgba(139, 92, 246, 0.13); color: #7c3aed; border-color: rgba(139, 92, 246, 0.24); }
.av-human { background: var(--primary); color: var(--primary-fg); border-color: transparent; }
.diff {
  margin-top: 6px; padding: 6px 0; border-radius: 8px; background: var(--bg);
  border: 1px solid var(--border); font-family: var(--mono); font-size: 12px;
  max-height: 360px; overflow: auto; line-height: 1.56;
}
.diff-line { padding: 0 12px; white-space: pre; min-width: max-content; }
.diff-line.add { background: color-mix(in srgb, var(--ok) 11%, transparent); color: var(--ok); }
.diff-line.del { background: color-mix(in srgb, var(--danger) 11%, transparent); color: var(--danger); }
.diff-line.hunk { background: var(--info-bg); color: var(--info); font-weight: 600; }
.diff-line.meta { color: var(--muted); font-weight: 500; }
.room-cols { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(295px, 0.85fr); gap: 14px; align-items: start; }
.agent-rail { position: sticky; top: 64px; }
@media (max-width: 860px) { .room-cols { grid-template-columns: 1fr; } .agent-rail { position: static; } .stages-bar { flex-wrap: wrap; } .stage-line { display: none; } }
.flow-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 10px; margin-bottom: 12px; }
.flow-step { padding: 12px 14px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); }
.flow-step strong { display: block; font-size: 12.5px; margin-bottom: 3px; }
.dirty-bar, .confirm-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  padding: 9px 13px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--warn) 38%, var(--border)); background: var(--warn-bg);
}
.dirty-bar { margin-bottom: 12px; }
.confirm-bar { margin-top: 10px; }
.scope-tag {
  display: inline-block; padding: 1px 6px; border-radius: 5px; margin: 2px 4px 2px 0;
  background: var(--surface-2); border: 1px solid var(--border); font-family: var(--mono); font-size: 11px; color: var(--text-2);
}
.preview-tags { display: inline-flex; flex-wrap: wrap; gap: 4px; margin-left: 6px; vertical-align: middle; }
.preview-tag { font-size: 10.5px; padding: 1px 6px; border-radius: 5px; background: var(--surface-2); color: var(--text-2); font-weight: 600; }
.preset-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.preset-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px;
  padding: 12px 14px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg); text-align: left; width: 100%;
}
.preset-card:hover { border-color: var(--border-strong); background: var(--surface-2); }
.preset-card.on { border-color: var(--primary); background: var(--surface); box-shadow: inset 0 0 0 1px var(--primary); }
.preset-card strong { font-size: 13px; color: var(--text); }
.preset-card small { font-size: 11.5px; color: var(--muted); font-weight: 400; line-height: 1.45; }
@keyframes pulse-ring { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(0.85); } }
.pulse-dot {
  display: inline-block; width: 7px; height: 7px; border-radius: 50%;
  background: var(--ok); margin-right: 4px; vertical-align: middle;
  animation: pulse-ring 1.8s ease-in-out infinite;
}
.pr-card { border-color: color-mix(in srgb, var(--ok) 35%, var(--border)); }
.chat-stream { display: flex; flex-direction: column; gap: 2px; max-height: 520px; overflow-y: auto; padding-right: 4px; }
.chat-bubble {
  padding: 9px 11px; border-radius: 9px; border: 1px solid transparent;
  transition: background 0.12s;
}
.chat-bubble:hover { background: var(--surface-2); }
.chat-bubble.ok { border-left: 2px solid var(--ok); }
.chat-bubble.warn { border-left: 2px solid var(--warn); background: color-mix(in srgb, var(--warn-bg) 42%, transparent); }
.chat-bubble.info { border-left: 2px solid var(--border-strong); }
.chat-bubble.human { border-left: 2px solid var(--primary); background: var(--surface-2); }
.chat-body { white-space: pre-wrap; word-break: break-word; font-size: 13px; color: var(--text); margin-top: 3px; padding-left: 29px; }
.composer {
  margin-top: 12px; border: 1px solid var(--border-strong); border-radius: 12px;
  background: var(--bg); padding: 8px 10px; transition: border-color 0.14s, box-shadow 0.14s;
}
.composer:focus-within { border-color: var(--text-2); box-shadow: 0 0 0 3px color-mix(in srgb, var(--text) 7%, transparent); }
.composer-top { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding-bottom: 7px; margin-bottom: 7px; border-bottom: 1px solid var(--border); }
.composer-row { display: flex; align-items: center; gap: 8px; }
.composer-input { border: none !important; background: transparent !important; box-shadow: none !important; padding: 4px 2px !important; flex: 1; }
.agent-card { cursor: pointer; transition: border-color 0.13s, background 0.13s; padding: 10px 11px; }
.agent-card:hover { border-color: var(--border-strong); background: var(--surface-2); }
.agent-card.selected { border-color: var(--primary); background: var(--surface); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary) 35%, transparent); }
.agent-drawer { margin-top: 9px; padding-top: 9px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 8px; }
.trail-list { max-height: 145px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; }
.trail-item { font-size: 11.5px; color: var(--muted); display: flex; justify-content: space-between; gap: 8px; }
.diff-file { border: 1px solid var(--border); border-radius: 9px; background: var(--bg); margin-bottom: 8px; overflow: hidden; }
.diff-file summary {
  cursor: pointer; padding: 7px 11px; font-family: var(--mono); font-size: 12px;
  background: var(--surface-2); display: flex; align-items: center; justify-content: space-between; gap: 8px; list-style: none;
}
.diff-file summary::-webkit-details-marker { display: none; }
.diff-file-title { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; }
.diff-chev { display: inline-block; font-size: 10px; color: var(--muted); transition: transform 0.14s ease; }
.diff-file[open] .diff-chev { transform: rotate(90deg); }
.diff-dir { color: var(--muted); font-weight: 400; }
.diff-name { color: var(--text); font-weight: 650; }
.diffstat { display: inline-flex; align-items: center; gap: 2px; margin-left: 6px; }
.ds-sq { width: 7px; height: 7px; border-radius: 2px; display: inline-block; }
.ds-add { background: var(--ok); }
.ds-del { background: var(--danger); }
.ds-neu { background: var(--surface-3); }
.diff-file .diff { margin-top: 0; border: none; border-radius: 0; max-height: 300px; }
.dep-tag {
  display: inline-block; padding: 1px 6px; border-radius: 5px; margin-left: 5px;
  background: var(--info-bg); color: var(--info); font-size: 10.5px; font-weight: 600;
}
details.fold summary { cursor: pointer; font-size: 12px; color: var(--muted); user-select: none; padding: 4px 0; }
`;
