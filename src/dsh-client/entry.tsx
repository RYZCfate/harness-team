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
        () => React.createElement("span", null, "AI 团队协作室"),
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
