import { describe, expect, it } from "vitest";

import {
  GlobalConfigFileSchema,
  SecretRefSchema,
  TeamProfileSchema,
  detectScopeOverlaps,
  matchesScopePattern,
  normalizePosixRelpath,
  redactText,
  resolveLoadoutForAgent,
} from "../../src/domain/index.js";

describe("domain secrets & redaction", () => {
  it("accepts env: and keyring: secret references", () => {
    expect(SecretRefSchema.parse("env:DEEPSEEK_API_KEY")).toBe("env:DEEPSEEK_API_KEY");
    expect(SecretRefSchema.parse("keyring:ai_team/openai")).toBe("keyring:ai_team/openai");
  });

  it("rejects plaintext API keys and malformed references", () => {
    expect(() => SecretRefSchema.parse("sk-proj-1234567890abcdef1234567890")).toThrow();
    expect(() => SecretRefSchema.parse("ghp_1234567890abcdefghij1234567890")).toThrow();
    expect(() => SecretRefSchema.parse("my_plain_secret")).toThrow();
  });

  it("redacts leaked secrets in logs", () => {
    const raw = "Authorization: Bearer sk-1234567890abcdefghij1234567890 failed";
    const safe = redactText(raw);
    expect(safe).not.toContain("sk-1234567890");
    expect(safe).toContain("[REDACTED_SECRET]");
  });
});

describe("domain path normalization & overlap detection", () => {
  it("normalizes Windows backslashes and rejects path traversal", () => {
    expect(normalizePosixRelpath("src\\auth\\login.ts")).toBe("src/auth/login.ts");
    expect(() => normalizePosixRelpath("../secrets.txt")).toThrow();
    expect(() => normalizePosixRelpath("/etc/passwd")).toThrow();
  });

  it("matches glob patterns accurately", () => {
    expect(matchesScopePattern("src/auth/login.ts", "src/auth/**")).toBe(true);
    expect(matchesScopePattern("src/billing/invoice.ts", "src/auth/**")).toBe(false);
  });

  it("detects overlapping write scopes across modules", () => {
    const overlaps = detectScopeOverlaps([
      { moduleId: "auth", writeScope: ["src/auth/**", "src/shared/**"] },
      { moduleId: "billing", writeScope: ["src/billing/**", "src/shared/utils/**"] },
    ]);
    expect(overlaps.length).toBeGreaterThan(0);
    expect(overlaps[0]?.moduleA).toBe("auth");
    expect(overlaps[0]?.moduleB).toBe("billing");

    const disjoint = detectScopeOverlaps([
      { moduleId: "auth", writeScope: ["src/auth/**"] },
      { moduleId: "billing", writeScope: ["src/billing/**"] },
    ]);
    expect(disjoint).toEqual([]);
  });
});

describe("domain config schemas & role loadouts", () => {
  it("defaults TeamProfile to write_guard isolation with hidden tests for devs", () => {
    const profile = TeamProfileSchema.parse({});
    expect(profile.policy.isolation_mode).toBe("write_guard");
    expect(profile.policy.hide_tests_from_devs).toBe(true);
    expect(profile.schema_version).toBe("1.0");
  });

  it("rejects unknown extra fields via Zod strict mode", () => {
    expect(() => TeamProfileSchema.parse({ unknownFlag: true })).toThrow();
  });

  it("validates custom roles, external MCP servers, and resolves role loadouts", () => {
    const cfg = GlobalConfigFileSchema.parse({
      profile: {
        mcp_registry: [
          {
            server_id: "playwright",
            transport: "stdio",
            command: "npx",
            args: ["@playwright/mcp@latest"],
            env_refs: { API_TOKEN: "env:PW_TOKEN" },
          },
        ],
        custom_roles: [
          {
            role_id: "perf_tester",
            title: "性能测试员",
            responsibility: "使用 Playwright MCP 压测关键接口",
            stage: "verify",
            count: 1,
            loadout: {
              mcp_servers: ["playwright"],
              required_tool_prefixes: ["mcp__playwright__"],
            },
          },
        ],
        role_loadouts: {
          qa: {
            mcp_servers: ["playwright"],
            required_tool_prefixes: ["mcp__playwright__"],
          },
        },
      },
    });

    const qaResolved = resolveLoadoutForAgent(cfg.profile, "qa-1", "qa");
    expect(qaResolved.loadout.mcp_servers).toEqual(["playwright"]);
    expect(qaResolved.equippedMcps.map((m) => m.server_id)).toEqual(["playwright"]);

    const perfResolved = resolveLoadoutForAgent(cfg.profile, "perf_tester-1", "qa");
    expect(perfResolved.loadout.required_tool_prefixes).toEqual(["mcp__playwright__"]);
  });

  it("rejects plaintext secret inside external MCP env_refs", () => {
    expect(() =>
      GlobalConfigFileSchema.parse({
        profile: {
          mcp_registry: [
            {
              server_id: "bad_srv",
              command: "npx",
              env_refs: { KEY: "sk-1234567890abcdefghijklmnop" },
            },
          ],
        },
      }),
    ).toThrow();
  });
});
