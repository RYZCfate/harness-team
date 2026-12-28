/** Modern minimal light/dark CSS matching Codex Desktop App aesthetics (zero retro controls). */

export const MCP_APP_CSS = `
:root {
  color-scheme: light dark;
  --bg: #f6f7f9;
  --surface: #ffffff;
  --surface-2: #f1f3f6;
  --border: rgba(15, 23, 42, 0.09);
  --border-strong: rgba(15, 23, 42, 0.16);
  --text: #0f172a;
  --muted: #64748b;
  --accent: #0d9488;
  --accent-soft: rgba(13, 148, 136, 0.11);
  --accent-fg: #ffffff;
  --warn: #b45309;
  --warn-bg: rgba(245, 158, 11, 0.14);
  --danger: #dc2626;
  --danger-bg: rgba(239, 68, 68, 0.12);
  --ok: #15803d;
  --ok-bg: rgba(34, 197, 94, 0.13);
  --info: #2563eb;
  --info-bg: rgba(37, 99, 235, 0.11);
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-md: 0 12px 32px rgba(15, 23, 42, 0.12), 0 2px 6px rgba(15, 23, 42, 0.05);
  --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0c0e13;
    --surface: #141821;
    --surface-2: #1b212d;
    --border: rgba(255, 255, 255, 0.08);
    --border-strong: rgba(255, 255, 255, 0.16);
    --text: #f1f5f9;
    --muted: #94a3b8;
    --accent: #14b8a6;
    --accent-soft: rgba(20, 184, 166, 0.16);
    --accent-fg: #041f1c;
    --warn: #fbbf24;
    --warn-bg: rgba(245, 158, 11, 0.16);
    --danger: #f87171;
    --danger-bg: rgba(239, 68, 68, 0.16);
    --ok: #4ade80;
    --ok-bg: rgba(34, 197, 94, 0.16);
    --info: #60a5fa;
    --info-bg: rgba(59, 130, 246, 0.16);
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.25);
    --shadow-md: 0 16px 40px rgba(0, 0, 0, 0.45);
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: "Segoe UI Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  font-size: 13.5px;
  line-height: 1.5;
  background: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}
.shell { max-width: 1040px; margin: 0 auto; padding: 14px 20px 44px; }
.topbar {
  position: sticky; top: 0; z-index: 30;
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 0 14px; margin-bottom: 14px;
  background: color-mix(in srgb, var(--bg) 86%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand-dot {
  width: 28px; height: 28px; border-radius: 8px;
  background: linear-gradient(135deg, #0d9488, #2563eb);
  display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 13px;
}
.title { font-weight: 700; font-size: 15px; letter-spacing: -0.01em; }
.subtitle { font-size: 12px; color: var(--muted); }
.seg-tabs {
  display: inline-flex; padding: 3px; border-radius: 10px;
  background: var(--surface-2); border: 1px solid var(--border); gap: 2px;
}
.tab {
  border: none; background: transparent; color: var(--muted);
  padding: 6px 13px; border-radius: 7px; cursor: pointer; font-size: 12.5px; font-weight: 600;
  display: inline-flex; align-items: center; gap: 6px;
  transition: background 0.15s ease, color 0.15s ease;
}
.tab.active { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.tab-badge {
  font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 999px;
  background: var(--accent-soft); color: var(--accent); line-height: 1.4;
}
.tab-badge.warn { background: var(--warn-bg); color: var(--warn); }
.tab-badge.ok { background: var(--ok-bg); color: var(--ok); }
.tab-badge.dot-only { width: 7px; height: 7px; padding: 0; background: var(--warn); }
.card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 14px; padding: 16px 18px; margin-bottom: 14px; box-shadow: var(--shadow-sm);
}
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.card h3 { margin: 0; font-size: 14px; font-weight: 650; display: flex; align-items: center; gap: 8px; }
.stage-tag {
  font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 6px;
  background: var(--accent-soft); color: var(--accent); letter-spacing: 0.02em;
}
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.between { justify-content: space-between; }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
label.field { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 500; color: var(--muted); }
input[type="text"], input[type="number"], input:not([type]), textarea {
  width: 100%; padding: 8px 10px; border-radius: 9px;
  border: 1px solid var(--border-strong); background: var(--bg); color: var(--text);
  font: inherit; font-size: 13px; transition: border-color 0.14s ease, box-shadow 0.14s ease;
}
input:focus, textarea:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
textarea { min-height: 58px; resize: vertical; }
button {
  padding: 7px 13px; border-radius: 9px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600;
  cursor: pointer; transition: background 0.14s ease, border-color 0.14s ease, transform 0.06s ease;
}
button:hover:not(:disabled) { background: var(--surface-2); }
button:active:not(:disabled) { transform: scale(0.99); }
button.primary { background: var(--accent); color: var(--accent-fg); border-color: transparent; }
button.primary:hover:not(:disabled) { filter: brightness(1.06); background: var(--accent); }
button.danger { background: var(--danger-bg); color: var(--danger); border-color: transparent; }
button.ghost { background: transparent; border-color: transparent; color: var(--muted); padding: 5px 9px; }
button.ghost:hover { background: var(--surface-2); color: var(--text); }
button:disabled { opacity: 0.45; cursor: not-allowed; }
.stepper {
  display: inline-flex; align-items: center; border: 1px solid var(--border-strong);
  border-radius: 9px; background: var(--bg); overflow: hidden; height: 35px;
}
.stepper button {
  border: none; border-radius: 0; background: transparent; width: 32px; height: 100%;
  padding: 0; font-size: 15px; color: var(--muted);
}
.stepper button:hover { background: var(--surface-2); color: var(--text); }
.stepper .val { min-width: 34px; text-align: center; font-weight: 700; font-size: 13px; color: var(--text); }
.pills { display: inline-flex; flex-wrap: wrap; gap: 4px; background: var(--surface-2); padding: 3px; border-radius: 9px; }
.pill {
  border: none; background: transparent; color: var(--muted);
  padding: 4px 9px; border-radius: 6px; font-size: 12px; font-weight: 600;
}
.pill.on { background: var(--surface); color: var(--accent); box-shadow: var(--shadow-sm); }
.msel { position: relative; width: 100%; }
.msel-btn {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 7px 10px; border-radius: 9px; border: 1px solid var(--border-strong);
  background: var(--bg); color: var(--text); text-align: left; font-weight: 500; min-height: 35px;
}
.msel-btn:hover { border-color: var(--accent); background: var(--bg); }
.msel-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; font-size: 12.5px; }
.msel-tag {
  font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 5px;
  background: var(--surface-2); color: var(--muted); flex-shrink: 0;
}
.msel-pop {
  position: absolute; left: 0; right: 0; top: calc(100% + 5px); z-index: 60;
  background: var(--surface); border: 1px solid var(--border-strong); border-radius: 12px;
  box-shadow: var(--shadow-md); padding: 6px; max-height: 290px; overflow-y: auto;
}
.msel-search { margin-bottom: 6px; padding: 6px 9px !important; font-size: 12px !important; }
.msel-grp {
  font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  color: var(--muted); padding: 6px 8px 3px;
}
.msel-opt {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  border: none; border-radius: 8px; padding: 7px 9px; background: transparent; text-align: left;
}
.msel-opt:hover { background: var(--surface-2); }
.msel-opt.on { background: var(--accent-soft); color: var(--accent); }
.msel-opt-main { display: flex; flex-direction: column; min-width: 0; }
.msel-opt-name { font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msel-opt-sub { font-size: 11px; color: var(--muted); font-family: var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.switch-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 9px 11px; margin-top: 10px; border-radius: 10px; background: var(--bg); border: 1px solid var(--border);
}
.switch-copy { font-size: 12.5px; color: var(--text); }
.switch-copy small { display: block; color: var(--muted); font-size: 11.5px; }
.switch {
  position: relative; width: 38px; height: 22px; flex-shrink: 0;
  border-radius: 999px; border: none; padding: 0; background: var(--border-strong);
}
.switch::after {
  content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px;
  border-radius: 50%; background: #fff; transition: transform 0.16s ease; box-shadow: 0 1px 2px rgba(0,0,0,0.2);
}
.switch.on { background: var(--accent); }
.switch.on::after { transform: translateX(16px); }
.chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px;
  border-radius: 999px; border: 1px solid var(--border-strong); background: var(--bg);
  color: var(--text); font-size: 12px; font-weight: 500;
}
.chip.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.chip .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); }
.chip.on .dot { background: var(--accent); }
.chip.dashed { border-style: dashed; font-size: 11px; padding: 3px 9px; }
.subbox { border-top: 1px solid var(--border); margin-top: 12px; padding-top: 10px; }
.badge {
  display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
  font-size: 11px; font-weight: 650; background: var(--surface-2); color: var(--muted);
}
.badge.ok { background: var(--ok-bg); color: var(--ok); }
.badge.warn { background: var(--warn-bg); color: var(--warn); }
.badge.danger { background: var(--danger-bg); color: var(--danger); }
.badge.info { background: var(--info-bg); color: var(--info); }
.mono { font-family: var(--mono); font-size: 12px; }
.muted { color: var(--muted); font-size: 12px; }
.hidden { display: none !important; }
.toast { font-size: 12px; font-weight: 600; color: var(--accent); }
.stages-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
.stage-step {
  padding: 9px 11px; border-radius: 10px; border: 1px solid var(--border);
  background: var(--surface); font-size: 12px; font-weight: 600; color: var(--muted);
  display: flex; align-items: center; gap: 7px;
}
.stage-step.done { border-color: color-mix(in srgb, var(--ok) 35%, transparent); color: var(--ok); background: var(--ok-bg); }
.stage-step.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.brief-item {
  padding: 10px 12px; border-radius: 10px; background: var(--bg);
  border: 1px solid var(--border); margin-bottom: 8px;
}
.brief-item.key { border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent-soft) 45%, var(--bg)); }
.brief-item.warn { border-left: 3px solid var(--warn); background: color-mix(in srgb, var(--warn-bg) 50%, var(--bg)); }
.brief-meta { display: flex; align-items: center; gap: 7px; margin-bottom: 4px; font-size: 12px; }
.avatar {
  width: 22px; height: 22px; border-radius: 6px; background: var(--surface-2);
  display: inline-grid; place-items: center; font-size: 11px; font-weight: 700; color: var(--text);
}
.diff {
  margin-top: 8px; padding: 8px 0; border-radius: 9px; background: var(--bg);
  border: 1px solid var(--border); font-family: var(--mono); font-size: 11.5px;
  max-height: 320px; overflow: auto; line-height: 1.48;
}
.diff-line { padding: 0 10px; white-space: pre; min-width: max-content; }
.diff-line.add { background: var(--ok-bg); color: var(--ok); }
.diff-line.del { background: var(--danger-bg); color: var(--danger); }
.diff-line.hunk { background: var(--info-bg); color: var(--info); font-weight: 600; }
.diff-line.meta { color: var(--muted); font-weight: 600; }
.room-cols { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(260px, 0.85fr); gap: 14px; align-items: start; }
@media (max-width: 780px) { .room-cols { grid-template-columns: 1fr; } .stages-bar { grid-template-columns: repeat(2, 1fr); } }
.flow-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; margin-bottom: 14px; }
.flow-step {
  padding: 12px 13px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface);
}
.flow-step strong { display: block; font-size: 12.5px; margin-bottom: 3px; }
.dirty-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 14px; margin-bottom: 14px; border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--warn) 40%, transparent); background: var(--warn-bg);
}
.confirm-bar {
  margin-top: 10px; padding: 10px 12px; border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--warn) 45%, transparent); background: var(--warn-bg);
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
}
.scope-tag {
  display: inline-block; padding: 1px 6px; border-radius: 5px; margin: 2px 4px 2px 0;
  background: var(--surface-2); font-family: var(--mono); font-size: 11px; color: var(--text);
}
.preview-tags { display: inline-flex; flex-wrap: wrap; gap: 4px; margin-left: 6px; vertical-align: middle; }
.preview-tag {
  font-size: 10.5px; padding: 1px 6px; border-radius: 5px;
  background: var(--accent-soft); color: var(--accent); font-weight: 600;
}
.preset-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.preset-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px;
  padding: 12px 14px; border-radius: 12px; border: 1px solid var(--border-strong);
  background: var(--bg); text-align: left; width: 100%;
}
.preset-card:hover { border-color: var(--accent); background: var(--surface-2); }
.preset-card.on { border-color: var(--accent); background: var(--accent-soft); }
.preset-card strong { font-size: 13px; color: var(--text); }
.preset-card small { font-size: 11.5px; color: var(--muted); font-weight: 400; line-height: 1.4; }
.pulse-dot {
  display: inline-block; width: 7px; height: 7px; border-radius: 50%;
  background: var(--ok); margin-right: 5px; vertical-align: middle;
}
.pr-card {
  border-color: color-mix(in srgb, var(--ok) 40%, var(--border));
  background: color-mix(in srgb, var(--ok-bg) 35%, var(--surface));
}
.chat-stream {
  display: flex; flex-direction: column; gap: 8px;
  max-height: 460px; overflow-y: auto; padding-right: 4px;
}
.chat-bubble {
  padding: 10px 12px; border-radius: 11px; border: 1px solid var(--border);
  background: var(--bg);
}
.chat-bubble.ok { border-left: 3px solid var(--ok); background: color-mix(in srgb, var(--ok-bg) 42%, var(--bg)); }
.chat-bubble.warn { border-left: 3px solid var(--warn); background: color-mix(in srgb, var(--warn-bg) 48%, var(--bg)); }
.chat-bubble.info { border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent-soft) 40%, var(--bg)); }
.chat-bubble.human { border-left: 3px solid var(--info); background: color-mix(in srgb, var(--info-bg) 52%, var(--bg)); }
.chat-body { white-space: pre-wrap; word-break: break-word; font-size: 13px; margin-top: 3px; }
.agent-card { cursor: pointer; transition: border-color 0.14s ease, background 0.14s ease; }
.agent-card:hover { border-color: var(--accent); }
.agent-card.selected { border-color: var(--accent); background: color-mix(in srgb, var(--accent-soft) 35%, var(--bg)); }
.agent-drawer {
  margin-top: 9px; padding-top: 9px; border-top: 1px dashed var(--border-strong);
  display: flex; flex-direction: column; gap: 8px;
}
.trail-list { max-height: 150px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; }
.trail-item { font-size: 11.5px; color: var(--muted); display: flex; justify-content: space-between; gap: 8px; }
.diff-file {
  border: 1px solid var(--border); border-radius: 10px; background: var(--bg);
  margin-bottom: 8px; overflow: hidden;
}
.diff-file summary {
  cursor: pointer; padding: 7px 10px; font-family: var(--mono); font-size: 12px;
  font-weight: 600; background: var(--surface-2); display: flex; align-items: center;
  justify-content: space-between; gap: 8px; list-style: none;
}
.diff-file .diff { margin-top: 0; border: none; border-radius: 0; max-height: 260px; }
.dep-tag {
  display: inline-block; padding: 1px 6px; border-radius: 5px; margin-left: 4px;
  background: var(--info-bg); color: var(--info); font-size: 10.5px; font-weight: 600;
}
details.fold summary { cursor: pointer; font-size: 12px; color: var(--muted); user-select: none; padding: 4px 0; }
`;
