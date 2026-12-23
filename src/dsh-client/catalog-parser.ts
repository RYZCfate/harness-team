/** Pure parser for DeepSeek Harness `remote.models.catalog()` responses (zero React dependency). */

export interface DshModelGroup {
  readonly id: string;
  readonly name: string;
  readonly options: readonly { value: string; label: string }[];
}

/** Parse DSH `remote.models.catalog()` response (`{ ok: true, value: { groups: [...] } }`). */
export function parseHostModelCatalog(resp: unknown): DshModelGroup[] {
  if (!resp || typeof resp !== "object") return [];
  const rec = resp as Record<string, unknown>;
  const valueObj =
    rec.value && typeof rec.value === "object" ? (rec.value as Record<string, unknown>) : rec;
  const rawGroups = Array.isArray(valueObj.groups)
    ? valueObj.groups
    : Array.isArray(valueObj.providers)
      ? valueObj.providers
      : [];

  const normalized: DshModelGroup[] = [];
  for (const grp of rawGroups) {
    if (!grp || typeof grp !== "object") continue;
    const g = grp as Record<string, unknown>;
    const pid = String(g.id ?? g.provider ?? "").trim();
    const pname = String(g.name ?? g.label ?? pid).trim() || pid;
    const models = Array.isArray(g.models) ? g.models : [];
    if (!pid || models.length === 0) continue;

    const opts: { value: string; label: string }[] = [];
    for (const m of models) {
      if (typeof m === "string" && m.trim()) {
        opts.push({ value: `dsh:${pid}/${m.trim()}`, label: m.trim() });
      } else if (m && typeof m === "object") {
        const mRec = m as Record<string, unknown>;
        const mid = String(mRec.id ?? mRec.model ?? "").trim();
        const mname = String(mRec.name ?? mRec.label ?? mid).trim() || mid;
        if (mid) opts.push({ value: `dsh:${pid}/${mid}`, label: mname });
      }
    }
    if (opts.length > 0) {
      normalized.push({ id: pid, name: `宿主可用 · ${pname}`, options: opts });
    }
  }
  return normalized;
}
