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

export interface DiscoveredPlugin {
  readonly pluginId: string;
  readonly name: string;
  readonly displayName: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly source: "codex" | "dsh" | "claude";
}

export interface HostInventory {
  readonly skills: readonly DiscoveredSkill[];
  readonly mcpServers: readonly DiscoveredMcpServer[];
  readonly plugins: readonly DiscoveredPlugin[];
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

const IGNORED_MCP_IDS = new Set(["ai_team", "ai-team"]);

function parseDshYamlMcpBlock(sid: string, seg: string): DiscoveredMcpServer {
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
  return {
    serverId: sid,
    transport: isHttp ? "streamable_http" : "stdio",
    command: cmdMatch?.[1]?.trim(),
    args,
    url: urlMatch?.[1]?.trim(),
    description: "DeepSeek Harness 已安装 MCP",
    source: "dsh",
  };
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
    const sid = /serverName:\s*["']?([a-zA-Z0-9_.-]+)["']?/.exec(seg)?.[1]?.trim();
    if (!sid || IGNORED_MCP_IDS.has(sid) || out.has(sid)) continue;
    out.set(sid, parseDshYamlMcpBlock(sid, seg));
  }

  // 2. `@deepseek-ai/dsh-mcp-manager` `servers:` map entries
  const mgrMatch = /servers:\s*\r?\n((?:[ \t]+.+\r?\n?)*)/.exec(text);
  if (mgrMatch?.[1]) {
    let baseIndent: number | null = null;
    let currentId: string | null = null;
    let currentBuf: string[] = [];

    const flushServer = (): void => {
      if (!currentId || IGNORED_MCP_IDS.has(currentId) || out.has(currentId)) return;
      out.set(currentId, parseDshYamlMcpBlock(currentId, currentBuf.join("\n")));
    };

    for (const line of mgrMatch[1].split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const indent = line.length - line.trimStart().length;
      if (baseIndent === null) baseIndent = indent;
      if (indent === baseIndent) {
        flushServer();
        currentId = /^([a-zA-Z0-9_.-]+):\s*$/.exec(line.trim())?.[1] ?? null;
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
      if (!sid || IGNORED_MCP_IDS.has(sid) || out.has(sid)) continue;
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
    const matches = [...text.matchAll(sectionRe)];
    const skipIds = new Set(["ai_team", "ai-team", "harness-team", "node_repl", "cua_repl"]);
    for (let i = 0; i < matches.length; i += 1) {
      const m = matches[i]!;
      const sid = m[1];
      if (!sid || skipIds.has(sid) || out.has(sid)) continue;
      const start = (m.index ?? 0) + m[0].length;
      const nextHeader = text.slice(start).search(/^\[/m);
      const body = nextHeader >= 0 ? text.slice(start, start + nextHeader) : text.slice(start);
      if (/^\s*enabled\s*=\s*false\b/m.test(body)) continue;
      const urlMatch = /^\s*url\s*=\s*['"]([^'"]+)['"]/m.exec(body);
      const cmdMatch = /^\s*command\s*=\s*['"]([^'"]+)['"]/m.exec(body);
      const argsMatch = /^\s*args\s*=\s*\[([^\]]*)\]/m.exec(body);
      const args = argsMatch?.[1]
        ? [...argsMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]!).filter(Boolean)
        : [];
      const isHttp = Boolean(urlMatch?.[1]);
      out.set(sid, {
        serverId: sid,
        transport: isHttp ? "streamable_http" : "stdio",
        command: cmdMatch?.[1]?.trim(),
        args,
        url: urlMatch?.[1]?.trim(),
        description: "Codex 配置中的 MCP",
        source: "codex",
      });
    }
  } catch {
    // Ignore unreadable toml.
  }
}

function scanCodexPlugins(homeDir: string, out: Map<string, DiscoveredPlugin>): void {
  const codexDir = path.join(homeDir, ".codex");
  const cfgPath = path.join(codexDir, "config.toml");
  const enabledMap = new Map<string, boolean>();
  if (fs.existsSync(cfgPath)) {
    try {
      const text = fs.readFileSync(cfgPath, "utf8");
      const re = /^\[plugins\."([^"]+)"\]\s*\r?\n(?:[^[]*?)enabled\s*=\s*(true|false)/gm;
      for (const m of text.matchAll(re)) {
        if (m[1]) enabledMap.set(m[1], m[2] === "true");
      }
    } catch {
      // Ignore unreadable config.toml.
    }
  }

  const cacheRoot = path.join(codexDir, "plugins", "cache");
  if (fs.existsSync(cacheRoot)) {
    try {
      for (const mkt of fs.readdirSync(cacheRoot, { withFileTypes: true })) {
        if (!mkt.isDirectory()) continue;
        const mktDir = path.join(cacheRoot, mkt.name);
        for (const plug of fs.readdirSync(mktDir, { withFileTypes: true })) {
          if (!plug.isDirectory() || plug.name === "harness-team") continue;
          const plugDir = path.join(mktDir, plug.name);
          const pluginId = `${plug.name}@${mkt.name}`;
          let displayName = plug.name;
          let description = "";
          try {
            const versions = fs
              .readdirSync(plugDir, { withFileTypes: true })
              .filter((d) => d.isDirectory())
              .map((d) => d.name)
              .sort()
              .reverse();
            for (const ver of versions) {
              const manifestPath = path.join(plugDir, ver, ".codex-plugin", "plugin.json");
              if (fs.existsSync(manifestPath)) {
                const mf = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
                  description?: string;
                  interface?: { displayName?: string; shortDescription?: string };
                };
                displayName = mf.interface?.displayName?.trim() || plug.name;
                description = (mf.interface?.shortDescription || mf.description || "").slice(0, 140);
                break;
              }
            }
          } catch {
            // Best effort metadata read.
          }
          out.set(pluginId, {
            pluginId,
            name: plug.name,
            displayName,
            description,
            enabled: enabledMap.get(pluginId) ?? true,
            source: "codex",
          });
        }
      }
    } catch {
      // Ignore restricted cache directory.
    }
  }

  for (const [pid, en] of enabledMap.entries()) {
    if (pid.startsWith("harness-team@") || out.has(pid)) continue;
    const name = pid.split("@")[0] || pid;
    out.set(pid, {
      pluginId: pid,
      name,
      displayName: name,
      description: "Codex 已安装插件",
      enabled: en,
      source: "codex",
    });
  }
}

function scanClaudePlugins(homeDir: string, out: Map<string, DiscoveredPlugin>): void {
  const settingsPath = path.join(homeDir, ".claude", "settings.json");
  const enabledMap = new Map<string, boolean>();
  if (fs.existsSync(settingsPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(settingsPath, "utf8")) as Record<string, unknown>;
      const ep = raw.enabledPlugins;
      if (ep && typeof ep === "object") {
        for (const [pid, val] of Object.entries(ep as Record<string, unknown>)) {
          if (pid && !pid.startsWith("harness-team@")) {
            enabledMap.set(pid, val !== false);
          }
        }
      }
    } catch {
      // Ignore malformed settings.json.
    }
  }
  const installedPath = path.join(homeDir, ".claude", "plugins", "installed_plugins.json");
  if (fs.existsSync(installedPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(installedPath, "utf8")) as Record<string, unknown>;
      const pluginsMap =
        raw.plugins && typeof raw.plugins === "object"
          ? (raw.plugins as Record<string, unknown>)
          : raw;
      for (const pid of Object.keys(pluginsMap)) {
        if (!pid || pid === "version" || pid.startsWith("harness-team@") || out.has(pid)) continue;
        const name = pid.split("@")[0] || pid;
        out.set(pid, {
          pluginId: pid,
          name,
          displayName: name,
          description: "Claude Code 已安装插件",
          enabled: enabledMap.get(pid) ?? true,
          source: "claude",
        });
      }
    } catch {
      // Ignore malformed installed_plugins.json.
    }
  }
  for (const [pid, en] of enabledMap.entries()) {
    if (out.has(pid)) continue;
    const name = pid.split("@")[0] || pid;
    out.set(pid, {
      pluginId: pid,
      name,
      displayName: name,
      description: "Claude Code 插件",
      enabled: en,
      source: "claude",
    });
  }
}

/** Discover all installed Skills, MCP servers, and Plugins across DSH, Codex, and local host. */
export function discoverHostInventory(options?: {
  homeDir?: string;
  repoRoot?: string;
  registeredMcps?: readonly ExternalMcpServerConfig[];
}): HostInventory {
  const homeDir = options?.homeDir ?? os.homedir();
  const skills = new Map<string, DiscoveredSkill>();
  const mcpServers = new Map<string, DiscoveredMcpServer>();
  const plugins = new Map<string, DiscoveredPlugin>();

  // Priority order: DSH -> project -> ~/.agents/skills -> ~/.claude/skills -> ~/.codex/skills
  scanSkillsDir(path.join(homeDir, ".dsh", "skills"), "dsh", skills);
  if (options?.repoRoot) {
    scanSkillsDir(path.join(options.repoRoot, ".dsh", "skills"), "project", skills);
    scanSkillsDir(path.join(options.repoRoot, ".claude", "skills"), "project", skills);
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
  scanCodexPlugins(homeDir, plugins);
  scanClaudePlugins(homeDir, plugins);

  return {
    skills: [...skills.values()].sort((a, b) => a.name.localeCompare(b.name)),
    mcpServers: [...mcpServers.values()].sort((a, b) => a.serverId.localeCompare(b.serverId)),
    plugins: [...plugins.values()].sort((a, b) => a.displayName.localeCompare(b.displayName)),
  };
}

/** Convert a host-discovered MCP server into an executable `ExternalMcpServerConfig` if launchable. */
export function discoveredMcpToConfig(srv: DiscoveredMcpServer): ExternalMcpServerConfig | null {
  const isStdio = srv.transport === "stdio" && Boolean(srv.command?.trim());
  const isHttp = srv.transport === "streamable_http" && Boolean(srv.url?.trim());
  if (!isStdio && !isHttp) return null;
  return {
    server_id: srv.serverId,
    transport: srv.transport,
    command: isStdio ? srv.command!.trim() : null,
    args: isStdio ? [...(srv.args ?? [])] : [],
    url: isHttp ? srv.url!.trim() : null,
    env_refs: {},
    header_refs: {},
    cwd: null,
    description: srv.description,
  };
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
