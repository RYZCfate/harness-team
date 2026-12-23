/** POSIX path normalization, scope glob matching, and static module overlap checks. */

export const IGNORED_CONTROL_DIRS: readonly string[] = [".ai_team", ".git"];

const DRIVE_PREFIX_RE = /^[a-zA-Z]:/;

export function normalizePosixRelpath(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, "/").trim();
  if (!cleaned) {
    throw new Error("Path must not be empty.");
  }
  if (cleaned.startsWith("/") || DRIVE_PREFIX_RE.test(cleaned)) {
    throw new Error(`Absolute path forbidden: ${rawPath}`);
  }
  const parts: string[] = [];
  for (const seg of cleaned.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      throw new Error(`Parent traversal forbidden in path: ${rawPath}`);
    }
    parts.push(seg);
  }
  if (parts.length === 0) {
    throw new Error(`Path resolved to empty relative path: ${rawPath}`);
  }
  return parts.join("/");
}

export function isIgnoredControlPath(relPath: string): boolean {
  const norm = normalizePosixRelpath(relPath);
  return IGNORED_CONTROL_DIRS.some((dir) => norm === dir || norm.startsWith(`${dir}/`));
}

function globToRegExp(pattern: string): RegExp {
  const norm = normalizePosixRelpath(pattern);
  let regex = "^";
  let i = 0;
  while (i < norm.length) {
    const ch = norm[i];
    if (ch === "*") {
      if (norm[i + 1] === "*") {
        if (norm[i + 2] === "/") {
          regex += "(?:.*/)?";
          i += 3;
          continue;
        }
        regex += ".*";
        i += 2;
        continue;
      }
      regex += "[^/]*";
      i += 1;
      continue;
    }
    if (ch === "?") {
      regex += "[^/]";
      i += 1;
      continue;
    }
    if ("\\^$+?.()|[]{}".includes(ch ?? "")) {
      regex += `\\${ch}`;
    } else {
      regex += ch;
    }
    i += 1;
  }
  regex += "$";
  return new RegExp(regex);
}

export function matchesScopePattern(relPath: string, pattern: string): boolean {
  const normPath = normalizePosixRelpath(relPath);
  const normPat = normalizePosixRelpath(pattern);
  if (normPat.endsWith("/**")) {
    const prefix = normPat.slice(0, -3);
    if (normPath === prefix || normPath.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return globToRegExp(normPat).test(normPath);
}

export function toSparsePattern(pattern: string): string {
  const norm = normalizePosixRelpath(pattern);
  if (norm.endsWith("/**")) {
    return `/${norm.slice(0, -3)}/`;
  }
  return `/${norm}`;
}

function scopePrefix(pattern: string): string {
  const norm = normalizePosixRelpath(pattern);
  const wildcardIdx = norm.search(/[*?]/);
  if (wildcardIdx === -1) return norm;
  const head = norm.slice(0, wildcardIdx).replace(/\/+$/, "");
  return head;
}

export interface ModuleScopeInput {
  readonly moduleId: string;
  readonly writeScope: readonly string[];
}

export interface ScopeOverlapIssue {
  readonly moduleA: string;
  readonly patternA: string;
  readonly moduleB: string;
  readonly patternB: string;
}

/** Statically detect overlapping write_scope patterns between distinct planned modules. */
export function detectScopeOverlaps(modules: readonly ModuleScopeInput[]): ScopeOverlapIssue[] {
  const issues: ScopeOverlapIssue[] = [];
  for (let i = 0; i < modules.length; i += 1) {
    const modA = modules[i]!;
    for (let j = i + 1; j < modules.length; j += 1) {
      const modB = modules[j]!;
      for (const patA of modA.writeScope) {
        const pA = scopePrefix(patA);
        for (const patB of modB.writeScope) {
          const pB = scopePrefix(patB);
          const overlaps =
            pA === "" ||
            pB === "" ||
            pA === pB ||
            pA.startsWith(`${pB}/`) ||
            pB.startsWith(`${pA}/`) ||
            matchesScopePattern(pA, patB) ||
            matchesScopePattern(pB, patA);
          if (overlaps) {
            issues.push({
              moduleA: modA.moduleId,
              patternA: patA,
              moduleB: modB.moduleId,
              patternB: patB,
            });
          }
        }
      }
    }
  }
  return issues;
}
