/** Clean user-facing one-click toggle picker for installed MCP tools and Skills per role. */

import React, { useState, type CSSProperties } from "react";

export interface InventorySkill {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly source: string;
}

export interface InventoryMcp {
  readonly serverId: string;
  readonly transport: string;
  readonly description: string;
  readonly source: string;
}

export interface RoleLoadoutDraft {
  mcpServers: string;
  skills: string;
  enabledPlugins: string;
  disabledPlugins: string;
  requiredTools: string;
  customInstructions: string;
}

export const EMPTY_LOADOUT: RoleLoadoutDraft = {
  mcpServers: "",
  skills: "",
  enabledPlugins: "",
  disabledPlugins: "",
  requiredTools: "",
  customInstructions: "",
};

function splitList(raw: string): string[] {
  return String(raw || "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function toggleListItem(raw: string, value: string): string {
  const items = splitList(raw);
  const exists = items.includes(value);
  const next = exists ? items.filter((item) => item !== value) : [...items, value];
  return next.join(", ");
}

const toggleChipStyle = (active: boolean): CSSProperties => ({
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  padding: "5px 12px",
  borderRadius: "999px",
  border: active ? "1px solid #2563eb" : "1px solid rgba(128,128,128,0.32)",
  background: active ? "rgba(37,99,235,0.14)" : "transparent",
  color: active ? "#2563eb" : "inherit",
  fontSize: "12px",
  fontWeight: active ? 600 : 400,
  cursor: "pointer",
  transition: "all 0.12s ease",
});

const dotStyle = (active: boolean): CSSProperties => ({
  width: "7px",
  height: "7px",
  borderRadius: "50%",
  background: active ? "#2563eb" : "rgba(128,128,128,0.45)",
  display: "inline-block",
});

export interface RoleLoadoutPickerProps {
  roleLabel: string;
  value: RoleLoadoutDraft;
  disabled?: boolean;
  availableSkills: readonly InventorySkill[];
  availableMcps: readonly InventoryMcp[];
  onChange: (next: RoleLoadoutDraft) => void;
}

export function RoleLoadoutPicker({
  roleLabel,
  value,
  disabled,
  availableSkills,
  availableMcps,
  onChange,
}: RoleLoadoutPickerProps) {
  const [open, setOpen] = useState(false);

  const selectedMcps = splitList(value.mcpServers);
  const selectedSkills = splitList(value.skills);
  const selectedReqTools = splitList(value.requiredTools);
  const activeCount = selectedMcps.length + selectedSkills.length;

  return (
    <div
      style={{
        borderTop: "1px dashed rgba(128,128,128,0.24)",
        paddingTop: "10px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          alignSelf: "flex-start",
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "4px 10px",
          borderRadius: "6px",
          border: "1px solid rgba(128,128,128,0.26)",
          background: activeCount > 0 ? "rgba(37,99,235,0.08)" : "rgba(128,128,128,0.05)",
          color: "inherit",
          fontSize: "12px",
          cursor: "pointer",
        }}
      >
        <span>{open ? "▾" : "▸"}</span>
        <span>
          {roleLabel}可用的 MCP 与技能{activeCount > 0 ? `（已启用 ${activeCount} 项）` : ""}
        </span>
      </button>

      {open ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", paddingLeft: "4px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ fontSize: "12px", fontWeight: 600 }}>MCP 工具</div>
            {availableMcps.length === 0 ? (
              <div style={{ fontSize: "12px", opacity: 0.65 }}>暂未检测到已安装的 MCP 工具</div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
                {availableMcps.map((srv) => {
                  const active = selectedMcps.includes(srv.serverId);
                  return (
                    <button
                      key={srv.serverId}
                      type="button"
                      disabled={disabled}
                      title={srv.description || srv.serverId}
                      style={toggleChipStyle(active)}
                      onClick={() =>
                        onChange({
                          ...value,
                          mcpServers: toggleListItem(value.mcpServers, srv.serverId),
                        })
                      }
                    >
                      <span style={dotStyle(active)} />
                      <span>{srv.serverId}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedMcps.length > 0 ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "2px" }}>
                {selectedMcps.map((sid) => {
                  const prefix = `mcp__${sid}__`;
                  const enforced = selectedReqTools.includes(prefix);
                  return (
                    <button
                      key={prefix}
                      type="button"
                      disabled={disabled}
                      style={{
                        ...toggleChipStyle(enforced),
                        borderStyle: "dashed",
                        fontSize: "11px",
                        padding: "3px 9px",
                      }}
                      onClick={() =>
                        onChange({
                          ...value,
                          requiredTools: toggleListItem(value.requiredTools, prefix),
                        })
                      }
                    >
                      <span>{enforced ? `✓ 必须调用 ${sid}` : `+ 要求必须调用 ${sid}`}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ fontSize: "12px", fontWeight: 600 }}>技能</div>
            {availableSkills.length === 0 ? (
              <div style={{ fontSize: "12px", opacity: 0.65 }}>暂未检测到已安装的技能</div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
                {availableSkills.map((sk) => {
                  const active =
                    selectedSkills.includes(sk.path) || selectedSkills.includes(sk.name);
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      disabled={disabled}
                      title={sk.description || sk.name}
                      style={toggleChipStyle(active)}
                      onClick={() => {
                        const cleaned = splitList(value.skills).filter(
                          (item) => item !== sk.name && item !== sk.path,
                        );
                        const next = active ? cleaned : [...cleaned, sk.path];
                        onChange({ ...value, skills: next.join(", ") });
                      }}
                    >
                      <span style={dotStyle(active)} />
                      <span>{sk.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <label style={{ fontSize: "12px", fontWeight: 500 }}>补充要求（可选）</label>
            <textarea
              disabled={disabled}
              value={value.customInstructions}
              placeholder={`例如：希望${roleLabel}重点关注哪些规范或验证方式`}
              onChange={(e: { target: { value: string } }) =>
                onChange({ ...value, customInstructions: e.target.value })
              }
              style={{
                minHeight: "52px",
                padding: "7px 10px",
                borderRadius: "8px",
                border: "1px solid rgba(128,128,128,0.28)",
                background: "transparent",
                color: "inherit",
                fontSize: "12px",
                width: "100%",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
