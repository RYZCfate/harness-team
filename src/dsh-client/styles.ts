/** Shared browser-only layout styles, button variants, and API base constant for `dsh-client`. */

import type { CSSProperties } from "react";

export const DEFAULT_API_BASE = "http://127.0.0.1:18471";

export const cardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "15px 17px",
  borderRadius: "12px",
  border: "1px solid rgba(128,128,128,0.18)",
  boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
};

export const subCardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "10px 12px",
  borderRadius: "9px",
  border: "1px dashed rgba(128,128,128,0.24)",
};

export const boxStyle: CSSProperties = {
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(128,128,128,0.18)",
  boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
};

export const inputStyle: CSSProperties = {
  height: "34px",
  padding: "0 10px",
  borderRadius: "8px",
  border: "1px solid rgba(128,128,128,0.24)",
  background: "transparent",
  color: "inherit",
  fontSize: "13px",
  width: "100%",
  boxSizing: "border-box",
};

export const textareaStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: "8px",
  border: "1px solid rgba(128,128,128,0.24)",
  background: "transparent",
  color: "inherit",
  fontSize: "13px",
  resize: "vertical",
};

export const grid2Style: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px",
};

export const grid3Style: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "12px",
};

export const colStyle = (gap = "10px"): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap,
});

export function avatarPillStyle(agentId: string, role?: string): CSSProperties {
  const base: CSSProperties = {
    width: "21px",
    height: "21px",
    borderRadius: "6px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "10.5px",
    fontWeight: 700,
    flexShrink: 0,
  };
  if (agentId === "human") {
    return { ...base, background: "#18181b", color: "#fafafa" };
  }
  const key = role || agentId;
  if (key.startsWith("architect")) {
    return { ...base, background: "rgba(99,102,241,0.14)", color: "#6366f1", border: "1px solid rgba(99,102,241,0.25)" };
  }
  if (key.startsWith("dev")) {
    return { ...base, background: "rgba(16,185,129,0.14)", color: "#059669", border: "1px solid rgba(16,185,129,0.25)" };
  }
  if (key.startsWith("qa")) {
    return { ...base, background: "rgba(245,158,11,0.15)", color: "#d97706", border: "1px solid rgba(245,158,11,0.26)" };
  }
  if (key.startsWith("reviewer")) {
    return { ...base, background: "rgba(139,92,246,0.14)", color: "#7c3aed", border: "1px solid rgba(139,92,246,0.25)" };
  }
  return { ...base, background: "rgba(128,128,128,0.14)", color: "inherit", border: "1px solid rgba(128,128,128,0.22)" };
}

export type BtnVariant = "primary" | "success" | "warn" | "info" | "danger" | "ghost" | "dark";

const BTN_VARIANTS: Record<BtnVariant, CSSProperties> = {
  primary: { border: "1px solid rgba(255,255,255,0.12)", background: "#18181b", color: "#fafafa" },
  success: { border: "none", background: "#15803d", color: "#ffffff" },
  warn: { border: "1px solid rgba(217,119,6,0.38)", background: "rgba(245,158,11,0.12)", color: "inherit" },
  info: { border: "1px solid rgba(15,118,110,0.35)", background: "rgba(15,118,110,0.11)", color: "inherit" },
  danger: { border: "1px solid rgba(220,38,38,0.32)", background: "rgba(239,68,68,0.10)", color: "#dc2626" },
  ghost: { border: "1px solid rgba(128,128,128,0.22)", background: "transparent", color: "inherit" },
  dark: { border: "1px solid rgba(255,255,255,0.12)", background: "#18181b", color: "#fafafa" },
};

export function btnStyle(variant: BtnVariant, extra?: CSSProperties): CSSProperties {
  return {
    padding: "6px 12px",
    borderRadius: "8px",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    ...BTN_VARIANTS[variant],
    ...extra,
  };
}
