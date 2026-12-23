import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = path.resolve(process.cwd(), "src");

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsFiles(full));
    } else if (entry.name.endsWith(".ts")) {
      out.push(full);
    }
  }
  return out;
}

function extractImportSpecifiers(source: string): string[] {
  const specs: string[] = [];
  const regex = /\b(?:import|export)\s+(?:type\s+)?[\s\S]*?\bfrom\s+["']([^"']+)["']/g;
  for (const match of source.matchAll(regex)) {
    if (match[1]) {
      specs.push(match[1]);
    }
  }
  return specs;
}

describe("package-level architectural import boundaries", () => {
  it("domain/ has zero imports from sibling subpackages", () => {
    const files = collectTsFiles(path.join(SRC_ROOT, "domain"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, "utf8"));
      for (const spec of specs) {
        expect(spec, `${file} imported forbidden parent path ${spec}`).not.toMatch(/^\.\.\//);
      }
    }
  });

  it("storage/ never imports git-plane/ or verifier/", () => {
    const files = collectTsFiles(path.join(SRC_ROOT, "storage"));
    for (const file of files) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, "utf8"));
      for (const spec of specs) {
        expect(spec, `${file} violated storage boundary`).not.toContain("git-plane");
        expect(spec, `${file} violated storage boundary`).not.toContain("verifier");
      }
    }
  });

  it("git-plane/ never imports storage/ or verifier/", () => {
    const files = collectTsFiles(path.join(SRC_ROOT, "git-plane"));
    for (const file of files) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, "utf8"));
      for (const spec of specs) {
        expect(spec, `${file} violated git-plane boundary`).not.toContain("storage");
        expect(spec, `${file} violated git-plane boundary`).not.toContain("verifier");
      }
    }
  });

  it("adapters/ imports ONLY domain/ (never storage, git-plane, bus, verifier, mcp, scheduler)", () => {
    const files = collectTsFiles(path.join(SRC_ROOT, "adapters"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const specs = extractImportSpecifiers(fs.readFileSync(file, "utf8"));
      for (const spec of specs) {
        for (const forbidden of ["storage", "git-plane", "bus", "verifier", "mcp", "scheduler"]) {
          expect(spec, `${file} violated adapters boundary`).not.toContain(forbidden);
        }
      }
    }
  });

  it("only git-plane/ invokes git CLI", () => {
    for (const pkg of [
      "domain",
      "storage",
      "verifier",
      "bus",
      "adapters",
      "mcp",
      "scheduler",
      "runtime",
      "dsh-host",
      "cli",
    ]) {
      const files = collectTsFiles(path.join(SRC_ROOT, pkg));
      for (const file of files) {
        const content = fs.readFileSync(file, "utf8");
        expect(content, `${file} must not invoke git directly`).not.toMatch(
          /\bspawn\(\s*["']git["']|\bexecFile\(\s*["']git["']/,
        );
      }
    }
  });
});
