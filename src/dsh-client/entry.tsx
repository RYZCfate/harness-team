/** DeepSeek Harness browser plugin entry: registers Settings Form + Left-Sidebar Live Collab Room. */

import React from "react";

import { LiveCollabRoom } from "./LiveCollabRoom.js";
import { SettingsForm } from "./SettingsForm.js";

interface DshClientContext {
  slots: {
    inject(slotName: string, fn: () => void): void;
    register(meta: Record<string, unknown>, render: () => unknown): void;
  };
  configForms?: {
    get?(id: string): Record<string, unknown> | undefined;
  };
  remote?: {
    models?: {
      catalog?(): Promise<unknown>;
    };
  };
}

function SidebarTeamIcon() {
  return React.createElement(
    "svg",
    {
      width: 16,
      height: 16,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
    },
    React.createElement("circle", { cx: 12, cy: 6, r: 2.5 }),
    React.createElement("circle", { cx: 6, cy: 17, r: 2.5 }),
    React.createElement("circle", { cx: 18, cy: 17, r: 2.5 }),
    React.createElement("path", { d: "M10.8 8.2L7.2 14.8M13.2 8.2L16.8 14.8M8.5 17h7" }),
  );
}

export const name = "dsh-plugin-ai-team:client";
export const inject = ["slots", "configForms", "remote", "remote.models"];

export function apply(ctx: DshClientContext): void {
  // 1. Native Settings -> Plugins configuration form
  ctx.slots.inject("plugins.bundle.config", () =>
    ctx.slots.register({ name: "plugins.bundle.config", key: "dsh-plugin-ai-team" }, () =>
      React.createElement(SettingsForm, {
        configForms: ctx.configForms,
        remote: ctx.remote,
      }),
    ),
  );

  // 2. Native Left-Sidebar 「AI 团队协作室」 + Main View (guarded for cross-version DSH resilience)
  try {
    ctx.slots.inject("sidebar.panellist", () =>
      ctx.slots.register(
        {
          name: "sidebar.panellist",
          id: "ai-team-live-room",
          key: "ai-team-live-room",
          label: "AI 团队协作室",
          order: 45,
        },
        () => React.createElement(SidebarTeamIcon, null),
      ),
    );
    ctx.slots.inject("main", () =>
      ctx.slots.register({ name: "main", key: "ai-team-live-room" }, () =>
        React.createElement(LiveCollabRoom, {}),
      ),
    );
  } catch {
    // Non-fatal if a future DSH layout changes sidebar slot registration.
  }
}

export default { name, inject, apply };
