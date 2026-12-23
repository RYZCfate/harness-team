/** Clean user-facing DeepSeek Harness `plugins.bundle.config` Settings Form (TSX). */

import React, { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";

import { parseHostModelCatalog, type DshModelGroup } from "./catalog-parser.js";
import {
  EMPTY_LOADOUT,
  RoleLoadoutPicker,
  type InventoryMcp,
  type InventorySkill,
  type RoleLoadoutDraft,
} from "./RoleLoadoutPicker.js";

export { parseHostModelCatalog, type DshModelGroup } from "./catalog-parser.js";

interface ConfigFormSnapshot {
  status?: string;
  writable?: boolean;
  value?: Record<string, unknown>;
  revision?: number;
}

export interface DshConfigFormHandle {
  getSnapshot?(): ConfigFormSnapshot;
  subscribe?(cb: () => void): () => void;
  mutate?(ops: readonly Record<string, unknown>[], revision?: number): Promise<boolean>;
  getValue?(): Record<string, unknown>;
  setValue?(next: Record<string, unknown>): Promise<void> | void;
  save?(next?: Record<string, unknown>): Promise<void> | void;
}

export interface SettingsFormProps {
  configForms?: {
    get?(id: string): DshConfigFormHandle | undefined;
  };
  remote?: {
    models?: {
      catalog?(): Promise<unknown>;
    };
    $on?(event: string, listener: () => void): (() => void) | void;
  };
  apiBaseUrl?: string;
}

interface CustomRoleDraft {
  roleId: string;
  title: string;
  stage: "develop" | "verify" | "review";
  count: number;
  slotId: string;
  writeScope: string;
  responsibility: string;
  mcpServers: string;
  skills: string;
  enabledPlugins: string;
  disabledPlugins: string;
  requiredTools: string;
  customInstructions: string;
}

interface CustomApiSlotDraft {
  slotId: string;
  baseUrl: string;
  model: string;
  apiKeyRef: string;
}

const DEFAULT_API_BASE = "http://127.0.0.1:18471";

const DEFAULTS = {
  defaultSlotId: "deepseek-harness-local",
  isolationMode: "write_guard" as "write_guard" | "strict_sparse",
  hideTestsFromDevs: true,
  architectCount: 1,
  architectSlotId: "inherit",
  devPerModule: 1,
  devSlotId: "inherit",
  maxConcurrentAgents: 3,
  qaCount: 1,
  qaSlotId: "inherit",
  bugfixMode: "module_owner" as "module_owner" | "leased_specialist",
  reviewerCount: 1,
  reviewerSlotId: "inherit",
  maxDebateRounds: 3,
  maxFixRetries: 3,
  budgetLimitUsd: 10,
  requirePlanApproval: true,
  requireDeliveryApproval: true,
  customRoles: [] as CustomRoleDraft[],
  roleLoadouts: {} as Record<string, RoleLoadoutDraft>,
  mcpRegistry: [] as Record<string, unknown>[],
  customApiSlots: [] as CustomApiSlotDraft[],
};

const cardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "16px 18px",
  borderRadius: "12px",
  border: "1px solid rgba(128,128,128,0.22)",
};

const subCardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "10px 12px",
  borderRadius: "8px",
  border: "1px dashed rgba(128,128,128,0.28)",
};

const inputStyle: CSSProperties = {
  height: "34px",
  padding: "0 10px",
  borderRadius: "8px",
  border: "1px solid rgba(128,128,128,0.28)",
  background: "transparent",
  color: "inherit",
  fontSize: "13px",
  width: "100%",
  boxSizing: "border-box",
};

const grid2Style: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px",
};

const grid3Style: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "12px",
};

export function SettingsForm({
  configForms,
  remote,
  apiBaseUrl = DEFAULT_API_BASE,
}: SettingsFormProps) {
  const formRef = useMemo(() => configForms?.get?.("ai-team-orchestrator"), [configForms]);
  const readSnap = (): ConfigFormSnapshot =>
    formRef?.getSnapshot
      ? formRef.getSnapshot()
      : { status: "ready", writable: true, value: formRef?.getValue?.() ?? {}, revision: 0 };

  const [snap, setSnap] = useState<ConfigFormSnapshot>(() => readSnap());
  const [draft, setDraft] = useState(() => ({ ...DEFAULTS, ...(snap.value ?? {}) }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [hostModelGroups, setHostModelGroups] = useState<DshModelGroup[]>([]);
  const [catalogState, setCatalogState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [hostSkills, setHostSkills] = useState<InventorySkill[]>([]);
  const [hostMcps, setHostMcps] = useState<InventoryMcp[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const loadHostModels = useCallback(async () => {
    if (!remote?.models?.catalog) {
      setCatalogState("error");
      return;
    }
    setCatalogState("loading");
    try {
      const resp = await remote.models.catalog();
      const groups = parseHostModelCatalog(resp);
      setHostModelGroups(groups);
      setCatalogState("ready");
    } catch {
      setCatalogState("error");
    }
  }, [remote]);

  const loadHostInventory = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/api/host-inventory`);
      if (!res.ok) return;
      const body = (await res.json()) as {
        skills?: InventorySkill[];
        mcpServers?: InventoryMcp[];
      };
      if (Array.isArray(body.skills)) setHostSkills(body.skills);
      if (Array.isArray(body.mcpServers)) setHostMcps(body.mcpServers);
    } catch {
      // Host live server may still be starting; refresh button remains available.
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    void loadHostModels();
    void loadHostInventory();
    if (!remote?.$on) return undefined;
    const offAdapters = remote.$on("llm/adapters-updated", () => void loadHostModels());
    const offSettings = remote.$on("settings/document-updated", () => {
      void loadHostModels();
      void loadHostInventory();
    });
    return () => {
      if (typeof offAdapters === "function") offAdapters();
      if (typeof offSettings === "function") offSettings();
    };
  }, [remote, loadHostModels, loadHostInventory]);

  useEffect(() => {
    if (!formRef?.subscribe) return undefined;
    return formRef.subscribe(() => {
      const next = readSnap();
      setSnap(next);
      setDraft((prev) => (dirty ? prev : { ...DEFAULTS, ...(next.value ?? {}) }));
    });
  }, [formRef, dirty]);

  const effectiveModelGroups = useMemo(() => {
    const groups: DshModelGroup[] = hostModelGroups.map((g) => ({
      ...g,
      name: g.name.replace(/^宿主可用 · /, ""),
    }));
    const apiOpts = (draft.customApiSlots ?? [])
      .filter((a) => a.slotId?.trim() && a.model?.trim())
      .map((a) => ({ value: a.slotId.trim(), label: `${a.model.trim()} (${a.slotId.trim()})` }));
    if (apiOpts.length > 0) {
      groups.push({ id: "custom-api", name: "自定义接口模型", options: apiOpts });
    }
    return groups;
  }, [hostModelGroups, draft.customApiSlots]);

  const totalDiscoveredModels = effectiveModelGroups.reduce((acc, g) => acc + g.options.length, 0);
  const ro = snap.writable === false;

  const update = <K extends keyof typeof DEFAULTS>(key: K, value: (typeof DEFAULTS)[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setNotice(null);
  };

  const updateLoadout = (roleKey: string, nextLoadout: RoleLoadoutDraft) => {
    update("roleLoadouts", { ...(draft.roleLoadouts ?? {}), [roleKey]: nextLoadout });
  };

  const renderSlotSelect = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    allowInherit = true,
  ) => {
    const currentVal = value || (allowInherit ? "inherit" : "deepseek-harness-local");
    const hasLiveModels = effectiveModelGroups.length > 0;
    const known = new Set<string>(["inherit", "deepseek-harness-local"]);
    for (const g of effectiveModelGroups) for (const o of g.options) known.add(o.value);
    const showDefaultFallback = !hasLiveModels || currentVal === "deepseek-harness-local";
    const hasUnknownSaved = Boolean(currentVal && !known.has(currentVal) && currentVal !== "default-mock");

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <label style={{ fontSize: "13px", fontWeight: 500 }}>{label}</label>
        <select
          style={inputStyle}
          value={currentVal === "default-mock" && hasLiveModels ? "deepseek-harness-local" : currentVal}
          disabled={ro}
          onChange={(e: { target: { value: string } }) => onChange(e.target.value)}
        >
          {allowInherit ? <option value="inherit">跟随全局默认模型</option> : null}
          {effectiveModelGroups.map((g) => (
            <optgroup key={g.id} label={g.name}>
              {g.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </optgroup>
          ))}
          {showDefaultFallback ? (
            <option value="deepseek-harness-local">使用当前默认模型</option>
          ) : null}
          {hasUnknownSaved ? <option value={currentVal}>{currentVal}</option> : null}
        </select>
      </div>
    );
  };

  const renderNum = (
    label: string,
    value: number,
    min: number,
    max: number,
    onChange: (v: number) => void,
  ) => (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <label style={{ fontSize: "13px", fontWeight: 500 }}>{label}</label>
      <input
        type="number"
        min={min}
        max={max}
        disabled={ro}
        style={inputStyle}
        value={value}
        onChange={(e: { target: { value: string } }) =>
          onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))
        }
      />
    </div>
  );

  const handleSave = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    if (ro || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      if (formRef?.mutate) {
        const ops = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).map((k) => ({
          op: "set",
          path: [k],
          value: draft[k],
        }));
        const ok = await formRef.mutate(ops, snap.revision);
        if (ok) {
          setDirty(false);
          setNotice({ ok: true, text: "配置已保存" });
        } else {
          setNotice({ ok: false, text: "保存失败，请重试。" });
        }
      } else {
        await formRef?.setValue?.(draft);
        await formRef?.save?.(draft);
        setDirty(false);
        setNotice({ ok: true, text: "配置已保存" });
      }
    } catch (err) {
      setNotice({ ok: false, text: `保存失败：${String(err)}` });
    } finally {
      setSaving(false);
    }
  };

  if (snap.status === "loading") {
    return <div style={{ fontSize: "13px", opacity: 0.7 }}>正在加载配置...</div>;
  }

  return (
    <form
      onSubmit={handleSave}
      style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "740px" }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          padding: "10px 14px",
          borderRadius: "10px",
          border: "1px solid rgba(128,128,128,0.22)",
          background: "rgba(128,128,128,0.04)",
          fontSize: "12px",
        }}
      >
        <span>
          {catalogState === "loading"
            ? "正在读取可用模型与工具..."
            : `可用模型 ${totalDiscoveredModels} · MCP 工具 ${hostMcps.length} · 技能 ${hostSkills.length}`}
        </span>
        <button
          type="button"
          style={{
            padding: "4px 12px",
            borderRadius: "999px",
            border: "1px solid rgba(128,128,128,0.3)",
            background: "transparent",
            color: "inherit",
            fontSize: "12px",
            cursor: "pointer",
          }}
          onClick={() => {
            void loadHostModels();
            void loadHostInventory();
          }}
        >
          刷新
        </button>
      </div>

      {/* Stage 1 */}
      <div style={cardStyle}>
        <strong style={{ fontSize: "15px" }}>架构设计</strong>
        <div style={grid3Style}>
          {renderNum("架构师人数", draft.architectCount, 1, 2, (v) =>
            update("architectCount", v),
          )}
          {renderSlotSelect("使用模型", draft.architectSlotId, (v) =>
            update("architectSlotId", v),
          )}
          {renderNum("分歧上报轮数", draft.maxDebateRounds, 1, 10, (v) =>
            update("maxDebateRounds", v),
          )}
        </div>
        <label style={{ display: "flex", gap: "8px", fontSize: "13px", alignItems: "center" }}>
          <input
            type="checkbox"
            disabled={ro}
            checked={draft.requirePlanApproval}
            onChange={(e: { target: { checked: boolean } }) =>
              update("requirePlanApproval", e.target.checked)
            }
          />
          <span>拆分模块后先请我确认方案，不满意时可填写意见让架构师重画</span>
        </label>
        <RoleLoadoutPicker
          roleLabel="架构师"
          value={draft.roleLoadouts?.architect ?? EMPTY_LOADOUT}
          disabled={ro}
          availableMcps={hostMcps}
          availableSkills={hostSkills}
          onChange={(next) => updateLoadout("architect", next)}
        />
      </div>

      {/* Stage 2 */}
      <div style={cardStyle}>
        <strong style={{ fontSize: "15px" }}>并行开发</strong>
        <div style={grid3Style}>
          {renderNum("每模块开发人数", draft.devPerModule, 1, 3, (v) =>
            update("devPerModule", v),
          )}
          {renderSlotSelect("使用模型", draft.devSlotId, (v) => update("devSlotId", v))}
          {renderNum("最大同时工作人数", draft.maxConcurrentAgents, 1, 8, (v) =>
            update("maxConcurrentAgents", v),
          )}
        </div>
        <label style={{ display: "flex", gap: "8px", fontSize: "13px", alignItems: "center" }}>
          <input
            type="checkbox"
            disabled={ro}
            checked={draft.hideTestsFromDevs}
            onChange={(e: { target: { checked: boolean } }) =>
              update("hideTestsFromDevs", e.target.checked)
            }
          />
          <span>开发时隐藏测试用例，由独立验收环境统一检验</span>
        </label>
        <RoleLoadoutPicker
          roleLabel="开发"
          value={draft.roleLoadouts?.dev ?? EMPTY_LOADOUT}
          disabled={ro}
          availableMcps={hostMcps}
          availableSkills={hostSkills}
          onChange={(next) => updateLoadout("dev", next)}
        />
      </div>

      {/* Stage 3 */}
      <div style={cardStyle}>
        <strong style={{ fontSize: "15px" }}>测试与修复</strong>
        <div style={grid3Style}>
          {renderNum("测试人数", draft.qaCount, 0, 3, (v) => update("qaCount", v))}
          {renderSlotSelect("使用模型", draft.qaSlotId, (v) => update("qaSlotId", v))}
          {renderNum("失败重试上限", draft.maxFixRetries, 1, 10, (v) =>
            update("maxFixRetries", v),
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <label style={{ fontSize: "13px", fontWeight: 500 }}>问题修复方式</label>
          <select
            style={inputStyle}
            disabled={ro}
            value={draft.bugfixMode}
            onChange={(e: { target: { value: string } }) =>
              update(
                "bugfixMode",
                e.target.value === "leased_specialist" ? "leased_specialist" : "module_owner",
              )
            }
          >
            <option value="module_owner">由对应模块开发者直接修复（推荐）</option>
            <option value="leased_specialist">交由专项修复人员处理</option>
          </select>
        </div>
        <RoleLoadoutPicker
          roleLabel="测试"
          value={draft.roleLoadouts?.qa ?? EMPTY_LOADOUT}
          disabled={ro}
          availableMcps={hostMcps}
          availableSkills={hostSkills}
          onChange={(next) => updateLoadout("qa", next)}
        />
      </div>

      {/* Stage 4 */}
      <div style={cardStyle}>
        <strong style={{ fontSize: "15px" }}>代码审查与交付</strong>
        <div style={grid2Style}>
          {renderNum("审查人数", draft.reviewerCount, 0, 3, (v) =>
            update("reviewerCount", v),
          )}
          {renderSlotSelect("使用模型", draft.reviewerSlotId, (v) =>
            update("reviewerSlotId", v),
          )}
        </div>
        <label style={{ display: "flex", gap: "8px", fontSize: "13px", alignItems: "center" }}>
          <input
            type="checkbox"
            disabled={ro}
            checked={draft.requireDeliveryApproval}
            onChange={(e: { target: { checked: boolean } }) =>
              update("requireDeliveryApproval", e.target.checked)
            }
          />
          <span>全部验收通过后等我确认，再合并到主分支</span>
        </label>
        <RoleLoadoutPicker
          roleLabel="代码审查"
          value={draft.roleLoadouts?.reviewer ?? EMPTY_LOADOUT}
          disabled={ro}
          availableMcps={hostMcps}
          availableSkills={hostSkills}
          onChange={(next) => updateLoadout("reviewer", next)}
        />
      </div>

      {/* Global Defaults & More Settings */}
      <div style={cardStyle}>
        <strong style={{ fontSize: "15px" }}>默认模型与预算</strong>
        <div style={grid2Style}>
          {renderSlotSelect(
            "全局默认模型",
            draft.defaultSlotId,
            (v) => update("defaultSlotId", v),
            false,
          )}
          {renderNum("单次任务预算上限 ($)", draft.budgetLimitUsd, 1, 500, (v) =>
            update("budgetLimitUsd", v),
          )}
        </div>

        <button
          type="button"
          style={{
            alignSelf: "flex-start",
            padding: "6px 12px",
            borderRadius: "8px",
            border: "1px solid rgba(128,128,128,0.28)",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
            fontSize: "12px",
          }}
          onClick={() => setShowAdvanced((v) => !v)}
        >
          {showAdvanced ? "收起更多设置" : "展开更多设置（自定义角色、隔离策略、外部接口）"}
        </button>

        {showAdvanced ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", paddingTop: "6px" }}>
            <div style={subCardStyle}>
              <label style={{ fontSize: "13px", fontWeight: 500 }}>目录隔离策略</label>
              <select
                style={inputStyle}
                disabled={ro}
                value={draft.isolationMode}
                onChange={(e: { target: { value: string } }) =>
                  update(
                    "isolationMode",
                    e.target.value === "strict_sparse" ? "strict_sparse" : "write_guard",
                  )
                }
              >
                <option value="write_guard">标准隔离（全量可读，越界写入自动撤销）</option>
                <option value="strict_sparse">严格目录隔离（仅显示所属模块目录）</option>
              </select>
            </div>

            <div style={subCardStyle}>
              <strong style={{ fontSize: "13px" }}>自定义职责角色</strong>
              {(draft.customRoles ?? []).map((cr, idx) => (
                <div key={`${cr.roleId}-${idx}`} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={grid2Style}>
                    <input
                      style={inputStyle}
                      disabled={ro}
                      value={cr.title}
                      placeholder="角色名称（如 安全审计员）"
                      onChange={(e: { target: { value: string } }) => {
                        const next = [...draft.customRoles];
                        next[idx] = { ...cr, title: e.target.value };
                        update("customRoles", next);
                      }}
                    />
                    <input
                      style={inputStyle}
                      disabled={ro}
                      value={cr.responsibility}
                      placeholder="负责内容"
                      onChange={(e: { target: { value: string } }) => {
                        const next = [...draft.customRoles];
                        next[idx] = { ...cr, responsibility: e.target.value };
                        update("customRoles", next);
                      }}
                    />
                  </div>
                  <RoleLoadoutPicker
                    roleLabel={cr.title || "自定义角色"}
                    value={cr}
                    disabled={ro}
                    availableMcps={hostMcps}
                    availableSkills={hostSkills}
                    onChange={(nextLo) => {
                      const next = [...draft.customRoles];
                      next[idx] = { ...cr, ...nextLo };
                      update("customRoles", next);
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                disabled={ro}
                style={{ alignSelf: "flex-start", padding: "5px 10px", borderRadius: "6px", cursor: "pointer" }}
                onClick={() =>
                  update("customRoles", [
                    ...(draft.customRoles ?? []),
                    {
                      roleId: `specialist_${(draft.customRoles ?? []).length + 1}`,
                      title: `专项角色 #${(draft.customRoles ?? []).length + 1}`,
                      stage: "verify",
                      count: 1,
                      slotId: "inherit",
                      writeScope: "",
                      responsibility: "协助完成专项检查与验证。",
                      ...EMPTY_LOADOUT,
                    },
                  ])
                }
              >
                + 添加自定义角色
              </button>
            </div>

            <div style={subCardStyle}>
              <strong style={{ fontSize: "13px" }}>自定义模型接口（可选）</strong>
              {(draft.customApiSlots ?? []).map((api, idx) => (
                <div key={`${api.slotId}-${idx}`} style={grid2Style}>
                  <input
                    style={inputStyle}
                    disabled={ro}
                    value={api.slotId}
                    placeholder="名称"
                    onChange={(e: { target: { value: string } }) => {
                      const next = [...draft.customApiSlots];
                      next[idx] = { ...api, slotId: e.target.value.trim() };
                      update("customApiSlots", next);
                    }}
                  />
                  <input
                    style={inputStyle}
                    disabled={ro}
                    value={api.model}
                    placeholder="模型名称"
                    onChange={(e: { target: { value: string } }) => {
                      const next = [...draft.customApiSlots];
                      next[idx] = { ...api, model: e.target.value.trim() };
                      update("customApiSlots", next);
                    }}
                  />
                  <input
                    style={inputStyle}
                    disabled={ro}
                    value={api.baseUrl}
                    placeholder="接口地址（如 https://api.deepseek.com/v1）"
                    onChange={(e: { target: { value: string } }) => {
                      const next = [...draft.customApiSlots];
                      next[idx] = { ...api, baseUrl: e.target.value.trim() };
                      update("customApiSlots", next);
                    }}
                  />
                  <input
                    style={inputStyle}
                    disabled={ro}
                    value={api.apiKeyRef}
                    placeholder="密钥环境变量（如 env:DEEPSEEK_API_KEY）"
                    onChange={(e: { target: { value: string } }) => {
                      const next = [...draft.customApiSlots];
                      next[idx] = { ...api, apiKeyRef: e.target.value.trim() };
                      update("customApiSlots", next);
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                disabled={ro}
                style={{ alignSelf: "flex-start", padding: "5px 10px", borderRadius: "6px", cursor: "pointer" }}
                onClick={() =>
                  update("customApiSlots", [
                    ...(draft.customApiSlots ?? []),
                    {
                      slotId: `api-${(draft.customApiSlots ?? []).length + 1}`,
                      baseUrl: "https://api.deepseek.com/v1",
                      model: "deepseek-reasoner",
                      apiKeyRef: "env:DEEPSEEK_API_KEY",
                    },
                  ])
                }
              >
                + 添加自定义模型接口
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Save bar */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <button
          type="submit"
          disabled={!dirty || ro || saving}
          style={{
            padding: "8px 18px",
            borderRadius: "8px",
            border: "none",
            background: !dirty || ro || saving ? "rgba(128,128,128,0.35)" : "#111827",
            color: "#ffffff",
            fontWeight: 600,
            cursor: !dirty || ro || saving ? "not-allowed" : "pointer",
          }}
        >
          {saving ? "保存中..." : "保存配置"}
        </button>
        {notice ? (
          <span style={{ fontSize: "13px", color: notice.ok ? "#16a34a" : "#dc2626" }}>
            {notice.text}
          </span>
        ) : (
          <span style={{ fontSize: "12px", opacity: 0.7 }}>保存后立即生效</span>
        )}
      </div>
    </form>
  );
}
