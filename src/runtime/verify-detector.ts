/** Auto-detect real project build/test verification commands from repository manifests. */

import fs from "node:fs";
import path from "node:path";

export interface DetectedVerification {
  readonly command: readonly string[];
  readonly detectedFrom: string;
}

/**
 * Inspect target repository root and infer the safest real verification command.
 * Supports Node/TS (pnpm/npm scripts), Python (pytest), Go (`go test`), and Rust (`cargo test`).
 */
export function detectProjectVerificationCommand(repoRoot: string): DetectedVerification | null {
  const root = path.resolve(repoRoot);

  // 1. Node.js / TypeScript (`package.json`)
  const pkgPath = path.join(root, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
        scripts?: Record<string, string>;
      };
      const scripts = pkg.scripts ?? {};
      const usePnpm = fs.existsSync(path.join(root, "pnpm-lock.yaml"));
      const pm = process.platform === "win32" ? (usePnpm ? "pnpm.cmd" : "npm.cmd") : usePnpm ? "pnpm" : "npm";

      if (
        typeof scripts.test === "string" &&
        scripts.test.trim() &&
        !scripts.test.includes("no test specified")
      ) {
        return { command: [pm, "test"], detectedFrom: "package.json#scripts.test" };
      }
      if (typeof scripts.typecheck === "string" && scripts.typecheck.trim()) {
        return { command: [pm, "run", "typecheck"], detectedFrom: "package.json#scripts.typecheck" };
      }
      if (typeof scripts.build === "string" && scripts.build.trim()) {
        return { command: [pm, "run", "build"], detectedFrom: "package.json#scripts.build" };
      }
    } catch {
      // Ignore malformed package.json and continue checking other ecosystems.
    }
  }

  // 2. Python (`pyproject.toml` / `pytest.ini` / `tests/`)
  const hasPyproject = fs.existsSync(path.join(root, "pyproject.toml"));
  const hasPytestIni = fs.existsSync(path.join(root, "pytest.ini"));
  if (hasPyproject || hasPytestIni) {
    const winVenvPytest = path.join(root, ".venv", "Scripts", "pytest.exe");
    const posixVenvPytest = path.join(root, ".venv", "bin", "pytest");
    if (fs.existsSync(winVenvPytest)) {
      return { command: [winVenvPytest, "-q"], detectedFrom: ".venv pytest" };
    }
    if (fs.existsSync(posixVenvPytest)) {
      return { command: [posixVenvPytest, "-q"], detectedFrom: ".venv pytest" };
    }
    return { command: ["pytest", "-q"], detectedFrom: hasPyproject ? "pyproject.toml" : "pytest.ini" };
  }

  // 3. Go (`go.mod`)
  if (fs.existsSync(path.join(root, "go.mod"))) {
    return { command: ["go", "test", "./..."], detectedFrom: "go.mod" };
  }

  // 4. Rust (`Cargo.toml`)
  if (fs.existsSync(path.join(root, "Cargo.toml"))) {
    return { command: ["cargo", "test"], detectedFrom: "Cargo.toml" };
  }

  // 5. Fallback: standalone Node test file (`tests/*.test.mjs` or `tests/*.test.js`)
  const testsDir = path.join(root, "tests");
  if (fs.existsSync(testsDir) && fs.statSync(testsDir).isDirectory()) {
    const testFiles = fs
      .readdirSync(testsDir)
      .filter((f) => f.endsWith(".test.mjs") || f.endsWith(".test.js"))
      .sort();
    if (testFiles.length > 0) {
      return {
        command: [process.execPath, path.posix.join("tests", testFiles[0]!)],
        detectedFrom: `tests/${testFiles[0]}`,
      };
    }
  }

  return null;
}
