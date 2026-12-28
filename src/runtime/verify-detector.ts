/** Auto-detect real project build/test verification commands from repository manifests. */

import fs from "node:fs";
import path from "node:path";

export interface DetectedVerification {
  readonly command: readonly string[];
  readonly detectedFrom: string;
}

const WORKSPACE_SUBDIRS = [
  "ts",
  "frontend",
  "backend",
  "server",
  "client",
  "web",
  "app",
  "api",
] as const;

function isExecutableOnPath(
  binName: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const rawPath = env.PATH ?? env.Path ?? "";
  const sep = platform === "win32" ? ";" : ":";
  const names = platform === "win32" ? [`${binName}.cmd`, `${binName}.exe`, binName] : [binName];
  for (const dir of rawPath.split(sep)) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const n of names) {
      if (fs.existsSync(path.join(trimmed, n))) return true;
    }
  }
  return false;
}

function detectInDirectory(
  dir: string,
  relPrefix: string | null,
  sourceEnv: NodeJS.ProcessEnv = process.env,
): DetectedVerification | null {
  const labelPrefix = relPrefix ? `${relPrefix}/` : "";

  // 1. Node.js / TypeScript (`package.json`)
  const pkgPath = path.join(dir, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
        scripts?: Record<string, string>;
      };
      const scripts = pkg.scripts ?? {};
      const usePnpm =
        fs.existsSync(path.join(dir, "pnpm-lock.yaml")) && isExecutableOnPath("pnpm", sourceEnv);
      const pm = process.platform === "win32" ? (usePnpm ? "pnpm.cmd" : "npm.cmd") : usePnpm ? "pnpm" : "npm";
      const dirArgs = relPrefix ? (usePnpm ? ["--dir", relPrefix] : ["--prefix", relPrefix]) : [];

      if (
        typeof scripts.test === "string" &&
        scripts.test.trim() &&
        !scripts.test.includes("no test specified")
      ) {
        return {
          command: [pm, ...dirArgs, "test"],
          detectedFrom: `${labelPrefix}package.json#scripts.test`,
        };
      }
      if (typeof scripts.typecheck === "string" && scripts.typecheck.trim()) {
        return {
          command: [pm, ...dirArgs, "run", "typecheck"],
          detectedFrom: `${labelPrefix}package.json#scripts.typecheck`,
        };
      }
      if (typeof scripts.build === "string" && scripts.build.trim()) {
        return {
          command: [pm, ...dirArgs, "run", "build"],
          detectedFrom: `${labelPrefix}package.json#scripts.build`,
        };
      }
    } catch {
      // Ignore malformed package.json and continue checking other ecosystems.
    }
  }

  // 2. Python (`pyproject.toml` / `pytest.ini`)
  const hasPyproject = fs.existsSync(path.join(dir, "pyproject.toml"));
  const hasPytestIni = fs.existsSync(path.join(dir, "pytest.ini"));
  if (hasPyproject || hasPytestIni) {
    const winVenvPytest = path.join(dir, ".venv", "Scripts", "pytest.exe");
    const posixVenvPytest = path.join(dir, ".venv", "bin", "pytest");
    const extra = relPrefix ? [relPrefix] : [];
    if (fs.existsSync(winVenvPytest)) {
      return { command: [winVenvPytest, "-q", ...extra], detectedFrom: `${labelPrefix}.venv pytest` };
    }
    if (fs.existsSync(posixVenvPytest)) {
      return { command: [posixVenvPytest, "-q", ...extra], detectedFrom: `${labelPrefix}.venv pytest` };
    }
    return {
      command: ["pytest", "-q", ...extra],
      detectedFrom: `${labelPrefix}${hasPyproject ? "pyproject.toml" : "pytest.ini"}`,
    };
  }

  // 3. Go (`go.mod`)
  if (!relPrefix && fs.existsSync(path.join(dir, "go.mod"))) {
    return { command: ["go", "test", "./..."], detectedFrom: "go.mod" };
  }

  // 4. Rust (`Cargo.toml`)
  if (fs.existsSync(path.join(dir, "Cargo.toml"))) {
    return relPrefix
      ? {
          command: ["cargo", "test", "--manifest-path", path.posix.join(relPrefix, "Cargo.toml")],
          detectedFrom: `${labelPrefix}Cargo.toml`,
        }
      : { command: ["cargo", "test"], detectedFrom: "Cargo.toml" };
  }

  // 5. Makefile with `test:` target (root only)
  if (!relPrefix) {
    const mkPath = path.join(dir, "Makefile");
    if (fs.existsSync(mkPath)) {
      try {
        const mk = fs.readFileSync(mkPath, "utf8");
        if (/^test\s*:/m.test(mk)) {
          return { command: ["make", "test"], detectedFrom: "Makefile#test" };
        }
      } catch {
        // Ignore unreadable Makefile.
      }
    }
  }

  // 6. Fallback: standalone Node test file (`tests/*.test.mjs` or `tests/*.test.js`)
  const testsDir = path.join(dir, "tests");
  if (fs.existsSync(testsDir) && fs.statSync(testsDir).isDirectory()) {
    const testFiles = fs
      .readdirSync(testsDir)
      .filter((f) => f.endsWith(".test.mjs") || f.endsWith(".test.js"))
      .sort();
    if (testFiles.length > 0) {
      const relFile = relPrefix
        ? path.posix.join(relPrefix, "tests", testFiles[0]!)
        : path.posix.join("tests", testFiles[0]!);
      return {
        command: [process.execPath, relFile],
        detectedFrom: relFile,
      };
    }
  }

  return null;
}

/**
 * Inspect target repository root (and common single-level workspace subdirectories like `ts/`,
 * `backend/`, `frontend/`) to infer the safest real verification command.
 */
export function detectProjectVerificationCommand(
  repoRoot: string,
  options?: { readonly env?: NodeJS.ProcessEnv },
): DetectedVerification | null {
  const root = path.resolve(repoRoot);
  const env = options?.env ?? process.env;
  const rootDetected = detectInDirectory(root, null, env);
  if (rootDetected) return rootDetected;

  for (const sub of WORKSPACE_SUBDIRS) {
    const subDir = path.join(root, sub);
    if (fs.existsSync(subDir) && fs.statSync(subDir).isDirectory()) {
      const detected = detectInDirectory(subDir, sub, env);
      if (detected) return detected;
    }
  }
  return null;
}
