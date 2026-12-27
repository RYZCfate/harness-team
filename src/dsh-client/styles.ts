/** Shared browser-only layout styles, button variants, and API base constant for `dsh-client`. */

import type { CSSProperties } from "react";

export const DEFAULT_API_BASE = "http://127.0.0.1:18471";

export const cardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "16px 18px",
  borderRadius: "12px",
  border: "1px solid rgba(128,128,128,0.22)",
};

export const subCardStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "10px 12px",
  borderRadius: "8px",
  border: "1px dashed rgba(128,128,128,0.28)",
};

export const boxStyle: CSSProperties = {
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(128,128,128,0.22)",
};

export const inputStyle: CSSProperties = {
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

export const textareaStyle: CSSProperties = {
  padding: "8px 10px",
  borderRadius: "8px",
  border: "1px solid rgba(128,128,128,0.28)",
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

export type BtnVariant = "primary" | "success" | "warn" | "info" | "danger" | "ghost" | "dark";

const BTN_VARIANTS: Record<BtnVariant, CSSProperties> = {
  primary: { border: "none", background: "#2563eb", color: "#fff" },
  success: { border: "none", background: "#16a34a", color: "#fff" },
  warn: { border: "1px solid rgba(217,119,6,0.5)", background: "rgba(217,119,6,0.12)", color: "inherit" },
  info: { border: "1px solid rgba(37,99,235,0.45)", background: "rgba(37,99,235,0.12)", color: "inherit" },
  danger: { border: "1px solid rgba(220,38,38,0.45)", background: "rgba(220,38,38,0.10)", color: "#dc2626" },
  ghost: { border: "1px solid rgba(128,128,128,0.32)", background: "transparent", color: "inherit" },
  dark: { border: "none", background: "#111827", color: "#ffffff" },
};

export function btnStyle(variant: BtnVariant, extra?: CSSProperties): CSSProperties {
  return {
    padding: "7px 12px",
    borderRadius: "8px",
    fontSize: "12px",
    fontWeight: 600,
    cursor: "pointer",
    ...BTN_VARIANTS[variant],
    ...extra,
  };
}
