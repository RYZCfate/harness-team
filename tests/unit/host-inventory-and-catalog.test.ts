import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { parseHostModelCatalog } from "../../src/dsh-client/catalog-parser.js";
import { removeDirRecursive } from "../../src/git-plane/index.js";
import { discoverHostInventory } from "../../src/runtime/index.js";
import { createTempDir } from "../helpers/git-fixture.js";

const dirsToClean: string[] = [];

afterEach(() => {
  while (dirsToClean.length > 0) {
    removeDirRecursive(dirsToClean.pop()!);
  }
});

describe("DSH host model catalog parser & host MCP/Skills auto-discovery", () => {
  it("parses exact DSH 0.3.x remote.models.catalog() `{ ok, value: { groups } }` payload", () => {
    const groups = parseHostModelCatalog({
      ok: true,
      value: {
        groups: [
          {
            id: "deepseek-account",
            name: "DeepSeek Account",
            models: [
              { id: "deepseek-flash", name: "DeepSeek-V4.1-Flash" },
              { id: "deepseek-pro", name: "DeepSeek-V4-Pro" },
            ],
          },
        ],
      },
    });
    expect(groups).toHaveLength(1);
    expect(groups[0]?.name).toBe("宿主可用 · DeepSeek Account");
    expect(groups[0]?.options).toEqual([
      { value: "dsh:deepseek-account/deepseek-flash", label: "DeepSeek-V4.1-Flash" },
      { value: "dsh:deepseek-account/deepseek-pro", label: "DeepSeek-V4-Pro" },
    ]);
  });

  it("discovers installed Skills (DSH + ~/.agents/skills) and MCP servers (DSH cordis.patch.yml + Claude)", () => {
    const fakeHome = createTempDir("host-inv-home");
    dirsToClean.push(fakeHome);

    // Create a DSH skill + an ~/.agents/skills entry
    const dshSkillDir = path.join(fakeHome, ".dsh", "skills", "qa-runner");
    fs.mkdirSync(dshSkillDir, { recursive: true });
    fs.writeFileSync(
      path.join(dshSkillDir, "SKILL.md"),
      "---\nname: qa-runner\ndescription: Run browser tests via Playwright\n---\n# Body\n",
      "utf8",
    );

    const agentsSkillDir = path.join(fakeHome, ".agents", "skills", "code-reviewer");
    fs.mkdirSync(agentsSkillDir, { recursive: true });
    fs.writeFileSync(
      path.join(agentsSkillDir, "SKILL.md"),
      "---\nname: code-reviewer\ndescription: Security and quality review\n---\n# Body\n",
      "utf8",
    );

    // Create DSH desktop cordis.patch.yml with an installed MCP server
    const dshProfDir = path.join(fakeHome, ".dsh", "profiles", "desktop");
    fs.mkdirSync(dshProfDir, { recursive: true });
    fs.writeFileSync(
      path.join(dshProfDir, "cordis.patch.yml"),
      [
        "- insert:",
        "    - id: mcp-playwright",
        "      name: '@deepseek-ai/dsh-mcp-client'",
        "      config:",
        "        serverName: playwright",
        "        transport: stdio",
        "        command: npx",
        "",
      ].join("\n"),
      "utf8",
    );

    // Create Claude .claude.json with another MCP server
    fs.writeFileSync(
      path.join(fakeHome, ".claude.json"),
      JSON.stringify({
        mcpServers: {
          postgres_ro: { command: "npx", args: ["-y", "@modelcontextprotocol/server-postgres"] },
        },
      }),
      "utf8",
    );

    const inv = discoverHostInventory({ homeDir: fakeHome });
    expect(inv.skills.map((s) => s.name)).toEqual(["code-reviewer", "qa-runner"]);
    expect(inv.skills.find((s) => s.name === "qa-runner")?.source).toBe("dsh");
    expect(inv.mcpServers.map((m) => m.serverId)).toEqual(["playwright", "postgres_ro"]);
    expect(inv.mcpServers.find((m) => m.serverId === "playwright")?.source).toBe("dsh");
  });
});
