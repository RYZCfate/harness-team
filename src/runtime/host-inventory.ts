/** Auto-discovery of installed Skills and MCP servers from DeepSeek Harness and host configs. */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { ExternalMcpServerConfig } from "../domain/index.js";

export interface DiscoveredSkill {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly source: "dsh" | "agents" | "claude" | "codex" | "project";
}

export interface DiscoveredMcpServer {
  readonly serverId: string;
  readonly transport: "stdio" | "streamable_http";
  readonly command?: string;
  readonly args?: readonly string[];
  readonly url?: string;
  readonly description: string;
  readonly source: "dsh" | "claude" | "codex" | "ai_team_registry";
}

export interface HostInventory {
  readonly skills: readonly DiscoveredSkill[];
  readonly mcpServers: readonly DiscoveredMcpServer[];
}

function parseSkillFrontmatter(raw: string): { name?: string; description?: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!match?.[1]) return {};
  const fm = match[1];
  const nameMatch = /^\s*name:\s*["']?([^"'\r\n]+)["']?/m.exec(fm);
  const descMatch = /^\s*description:\s*["']?([^"'\r\n]+)["']?/m.exec(fm);
  return {
    name: nameMatch?.[1]?.trim(),
    description: descMatch?.[1]?.trim(),
  };
}

function scanSkillsDir(
  dir: string,
  source: DiscoveredSkill["source"],
  out: Map<string, DiscoveredSkill>,
): void {
  if (!fs.existsSync(dir)) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    let skillFile: string | null = null;
    let fallbackId = entry.name;

    if (entry.isDirectory()) {
      const candidate = path.join(full, "SKILL.md");
      if (fs.existsSync(candidate)) {
        skillFile = candidate;
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      skillFile = full;
      fallbackId = path.parse(entry.name).name;
    }

    if (!skillFile) continue;
    try {
      const raw = fs.readFileSync(skillFile, "utf8");
      const meta = parseSkillFrontmatter(raw);
      const id = (meta.name || fallbackId).trim();
      if (!id || out.has(id)) continue;
      out.set(id, {
        id,
        name: id,
        description: (meta.description ?? "").slice(0, 180),
        path: entry.isDirectory() ? full : skillFile,
        source,
      });
    } catch {
      // Skip unreadable skill file.
    }
  }
}

/** Parse MCP server definitions from DSH Cordis `cordis.patch.yml` (both mcp-manager & mcp-client). */
function scanDshCordisPatchMcps(
  patchPath: string,
  out: Map<string, DiscoveredMcpServer>,
): void {
  if (!fs.existsSync(patchPath)) return;
  let text: string;
  try {
    text = fs.readFileSync(patchPath, "utf8");
  } catch {
    return;
  }

  // 1. `@deepseek-ai/dsh-mcp-client` blocks with `serverName:`
  const clientRegex = /dsh-mcp-client[\s\S]*?(?=\r?\n-\s+(?:id:|insert:)|$)/g;
  for (const m of text.matchAll(clientRegex)) {
    const seg = m[0];
    const nameMatch = /serverName:\s*["']?([a-zA-Z0-9_.-]+)["']?/.exec(seg);
    const sid = nameMatch?.[1]?.trim();
    if (!sid || sid === "ai_team" || sid === "ai-team" || out.has(sid)) continue;
    const transportMatch = /transport:\s*["']?([a-zA-Z0-9_-]+)["']?/.exec(seg);
    const urlMatch = /url:\s*["']?([^\s"']+)["']?/.exec(seg);
    const cmdMatch = /command:\s*["']?([^\r\n"']+)["']?/.exec(seg);
    const isHttp = transportMatch?.[1]?.includes("http") || Boolean(urlMatch?.[1]);
    out.set(sid, {
      serverId: sid,
      transport: isHttp ? "streamable_http" : "stdio",
      command: cmdMatch?.[1]?.trim(),
      url: urlMatch?.[1]?.trim(),
      description: "DeepSeek Harness 已安装 MCP",
      source: "dsh",
    });
  }

  // 2. `@deepseek-ai/dsh-mcp-manager` `servers:` map entries with command/args/url extraction
  const mgrMatch = /servers:\s*\r?\n((?:[ \t]+.+\r?\n?)*)/.exec(text);
  if (mgrMatch?.[1]) {
    const lines = mgrMatch[1].split(/\r?\n/);
    let baseIndent: number | null = null;
    let currentId: string | null = null;
    let currentBuf: string[] = [];

    const flushServer = (): void => {
      if (!currentId || currentId === "ai_team" || currentId === "ai-team" || out.has(currentId)) {
        return;
      }
      const seg = currentBuf.join("\n");
      const transportMatch = /transport:\s*["']?([a-zA-Z0-9_-]+)["']?/.exec(seg);
      const urlMatch = /url:\s*["']?([^\s"']+)["']?/.exec(seg);
      const cmdMatch = /command:\s*["']?([^\r\n"']+)["']?/.exec(seg);
      const argsJsonMatch = /args:\s*(\[[^\r\n]+\])/.exec(seg);
      let args: string[] | undefined;
      if (argsJsonMatch?.[1]) {
        try {
          const parsed = JSON.parse(argsJsonMatch[1]) as unknown;
          if (Array.isArray(parsed)) args = parsed.map(String);
        } catch {
          // Ignore non-JSON args syntax.
        }
      }
      const isHttp = transportMatch?.[1]?.includes("http") || Boolean(urlMatch?.[1]);
      out.set(currentId, {
        serverId: currentId,
        transport: isHttp ? "streamable_http" : "stdio",
        command: cmdMatch?.[1]?.trim(),
        args,
        url: urlMatch?.[1]?.trim(),
        description: "DeepSeek Harness 已安装 MCP",
        source: "dsh",
      });
    };

    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const indent = line.length - line.trimStart().length;
      if (baseIndent === null) baseIndent = indent;
      if (indent === baseIndent) {
        flushServer();
        const keyMatch = /^([a-zA-Z0-9_.-]+):\s*$/.exec(line.trim());
        currentId = keyMatch?.[1] ?? null;
        currentBuf = [];
      } else if (currentId) {
        currentBuf.push(line);
      }
    }
    flushServer();
  }
}

function scanClaudeJsonMcps(jsonPath: string, out: Map<string, DiscoveredMcpServer>): void {
  if (!fs.existsSync(jsonPath)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as Record<string, unknown>;
    const servers = raw.mcpServers as Record<string, unknown> | undefined;
    if (!servers || typeof servers !== "object") return;
    for (const [sid, cfg] of Object.entries(servers)) {
      if (!sid || sid === "ai_team" || sid === "ai-team" || out.has(sid)) continue;
      const rec = (typeof cfg === "object" && cfg !== null ? cfg : {}) as Record<string, unknown>;
      const url = typeof rec.url === "string" ? rec.url : undefined;
      const command = typeof rec.command === "string" ? rec.command : undefined;
      const args = Array.isArray(rec.args) ? rec.args.map(String) : undefined;
      out.set(sid, {
        serverId: sid,
        transport: url ? "streamable_http" : "stdio",
        command,
        args,
        url,
        description: "Claude 配置中的 MCP",
        source: "claude",
      });
    }
  } catch {
    // Ignore malformed JSON.
  }
}

function scanCodexTomlMcps(tomlPath: string, out: Map<string, DiscoveredMcpServer>): void {
  if (!fs.existsSync(tomlPath)) return;
  try {
    const text = fs.readFileSync(tomlPath, "utf8");
    const sectionRe = /^\[mcp_servers\.([a-zA-Z0-9_-]+)\]\s*$/gm;
    for (const m of text.matchAll(sectionRe)) {
      const sid = m[1];
      if (!sid || sid === "ai_team" || sid === "ai-team" || out.has(sid)) continue;
      out.set(sid, {
        serverId: sid,
        transport: "stdio",
        description: "Codex 配置中的 MCP",
        source: "codex",
      });
    }
  } catch {
    // Ignore unreadable toml.
  }
}

/** Discover all installed Skills and MCP servers across DSH, local host, and AI Team registry. */
export function discoverHostInventory(options?: {
  homeDir?: string;
  repoRoot?: string;
  registeredMcps?: readonly ExternalMcpServerConfig[];
}): HostInventory {
  const homeDir = options?.homeDir ?? os.homedir();
  const skills = new Map<string, DiscoveredSkill>();
  const mcpServers = new Map<string, DiscoveredMcpServer>();

  // Priority order: DSH -> project -> ~/.agents/skills -> ~/.claude/skills -> ~/.codex/skills
  scanSkillsDir(path.join(homeDir, ".dsh", "skills"), "dsh", skills);
  if (options?.repoRoot) {
    scanSkillsDir(path.join(options.repoRoot, ".dsh", "skills"), "project", skills);
    scanSkillsDir(path.join(options.repoRoot, ".agents", "skills"), "project", skills);
    scanSkillsDir(path.join(options.repoRoot, "skills"), "project", skills);
  }
  scanSkillsDir(path.join(homeDir, ".agents", "skills"), "agents", skills);
  scanSkillsDir(path.join(homeDir, ".claude", "skills"), "claude", skills);
  scanSkillsDir(path.join(homeDir, ".codex", "skills"), "codex", skills);

  // MCP servers: DSH profiles -> AI Team registry -> Claude -> Codex
  for (const prof of ["desktop", "headless", "web"]) {
    scanDshCordisPatchMcps(
      path.join(homeDir, ".dsh", "profiles", prof, "cordis.patch.yml"),
      mcpServers,
    );
  }
  for (const srv of options?.registeredMcps ?? []) {
    if (mcpServers.has(srv.server_id)) continue;
    mcpServers.set(srv.server_id, {
      serverId: srv.server_id,
      transport: srv.transport,
      command: srv.command ?? undefined,
      args: srv.args,
      url: srv.url ?? undefined,
      description: srv.description || "AI Team 自定义 MCP",
      source: "ai_team_registry",
    });
  }
  scanClaudeJsonMcps(path.join(homeDir, ".claude.json"), mcpServers);
  scanClaudeJsonMcps(path.join(homeDir, ".claude", "settings.json"), mcpServers);
  scanCodexTomlMcps(path.join(homeDir, ".codex", "config.toml"), mcpServers);

  return {
    skills: [...skills.values()].sort((a, b) => a.name.localeCompare(b.name)),
    mcpServers: [...mcpServers.values()].sort((a, b) => a.serverId.localeCompare(b.serverId)),
  };
}

/** Convert a host-discovered MCP server into an executable `ExternalMcpServerConfig` if launchable. */
export function discoveredMcpToConfig(srv: DiscoveredMcpServer): ExternalMcpServerConfig | null {
  if (srv.transport === "stdio" && srv.command?.trim()) {
    return {
      server_id: srv.serverId,
      transport: "stdio",
      command: srv.command.trim(),
      args: [...(srv.args ?? [])],
      url: null,
      env_refs: {},
      header_refs: {},
      cwd: null,
      description: srv.description,
    };
  }
  if (srv.transport === "streamable_http" && srv.url?.trim()) {
    return {
      server_id: srv.serverId,
      transport: "streamable_http",
      command: null,
      args: [],
      url: srv.url.trim(),
      env_refs: {},
      header_refs: {},
      cwd: null,
      description: srv.description,
    };
  }
  return null;
}

/** Resolve MCP server IDs against BOTH profile `mcp_registry` and live host-installed MCPs. */
export function resolveHostAndRegistryMcps(
  requestedIds: readonly string[],
  registeredMcps: readonly ExternalMcpServerConfig[],
  options?: { homeDir?: string; repoRoot?: string },
): ExternalMcpServerConfig[] {
  const byId = new Map<string, ExternalMcpServerConfig>(
    registeredMcps.map((m) => [m.server_id, m]),
  );
  const missing = requestedIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    const inv = discoverHostInventory({
      homeDir: options?.homeDir,
      repoRoot: options?.repoRoot,
      registeredMcps,
    });
    for (const disc of inv.mcpServers) {
      if (!byId.has(disc.serverId)) {
        const cfg = discoveredMcpToConfig(disc);
        if (cfg) byId.set(disc.serverId, cfg);
      }
    }
  }
  return requestedIds
    .map((id) => byId.get(id))
    .filter((m): m is ExternalMcpServerConfig => m !== undefined);
}
