/** Bundle ready-to-install OpenAI Codex App Plugin marketplace into `ts/dist/codex-plugin/`. */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const outIdx = process.argv.indexOf("--out");
const MARKET_ROOT =
  outIdx >= 0 && process.argv[outIdx + 1]
    ? path.resolve(process.argv[outIdx + 1])
    : path.join(PROJECT_ROOT, "dist", "codex-marketplace");
const PLUGIN_ROOT = path.join(MARKET_ROOT, "plugins", "harness-team");
const isCustomOut = outIdx >= 0;

if (!isCustomOut) {
  fs.rmSync(MARKET_ROOT, { recursive: true, force: true });
} else {
  fs.rmSync(PLUGIN_ROOT, { recursive: true, force: true });
}
fs.mkdirSync(path.join(MARKET_ROOT, ".agents", "plugins"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, ".codex-plugin"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, "skills", "harness-team"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, "server"), { recursive: true });
fs.mkdirSync(path.join(PLUGIN_ROOT, "assets"), { recursive: true });

// 1. Single-file Node 24 esbuild bundle for the Codex App Plugin MCP + MCP Apps server
await esbuild.build({
  entryPoints: [path.join(PROJECT_ROOT, "src", "codex-plugin", "server.ts")],
  outfile: path.join(PLUGIN_ROOT, "server", "codex-mcp.mjs"),
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  external: ["node:*"],
});

// 2. Marketplace catalog (`.agents/plugins/marketplace.json`)
const marketplace = {
  name: "harness-team",
  interface: {
    displayName: "Harness Team",
  },
  plugins: [
    {
      name: "harness-team",
      source: {
        source: "local",
        path: "./plugins/harness-team",
      },
      policy: {
        installation: "AVAILABLE",
        authentication: "ON_USE",
        products: ["CODEX"],
      },
      category: "Developer Tools",
    },
  ],
};
fs.writeFileSync(
  path.join(MARKET_ROOT, ".agents", "plugins", "marketplace.json"),
  `${JSON.stringify(marketplace, null, 2)}\n`,
  "utf8",
);

// 3. Copy brand icon (falls back to built-in SVG if assets/ absent)
const iconSrc = path.join(PROJECT_ROOT, "assets", "dsh-plugin", "icon.svg");
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(PLUGIN_ROOT, "assets", "icon.svg"));
} else {
  fs.writeFileSync(
    path.join(PLUGIN_ROOT, "assets", "icon.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0F766E" stroke-width="2"><circle cx="12" cy="6" r="2.5"/><circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M10.8 8.2L7.2 14.8M13.2 8.2L16.8 14.8M8.5 17h7"/></svg>\n',
    "utf8",
  );
}

// 4. Dual Codex Plugin manifests: portable root `plugin.json` (OpenAI Directory) + `.codex-plugin/plugin.json`
const interfaceBlock = {
  displayName: "AI Team 协作室",
  shortDescription: "隔离多智能体工程编排与验收",
  longDescription:
    "为有工程基础的开发者打造的 Codex 多智能体协作插件：架构师先出方案人类拍板、独立 Git Worktree 物理隔离与事前/事后双重防越界、隐藏全量测试防止作弊、独立 QA 闭环验收、串行合入 team/integration 并保护 main 分支。",
  developerName: "RYZCfate",
  category: "Developer Tools",
  capabilities: ["Interactive", "Read", "Write"],
  websiteURL: "https://github.com/RYZCfate/harness-team",
  supportURL: "https://github.com/RYZCfate/harness-team/issues",
  privacyPolicyURL: "https://github.com/RYZCfate/harness-team/blob/main/PRIVACY.md",
  termsOfServiceURL: "https://github.com/RYZCfate/harness-team/blob/main/TERMS.md",
  defaultPrompt: [
    "打开 AI Team 协作室并查看当前团队配置与可用模型",
    "用 AI 团队在当前 Git 仓库拆分模块并行开发一个新功能",
    "查看当前 AI 团队进度、待拍板方案与最新集成 Diff",
  ],
  brandColor: "#0F766E",
  composerIcon: "./assets/icon.svg",
  composerIconDark: "./assets/icon.svg",
  logo: "./assets/icon.svg",
  logoDark: "./assets/icon.svg",
  screenshots: [],
};

const sharedManifest = {
  name: "harness-team",
  version: "2.3.1",
  description:
    "Isolated multi-agent engineering orchestration for Codex: Git Worktree ScopeGuard rollback, hidden Shadow Verification, independent QA sign-off, serialized merge gating, and clean main delivery.",
  author: {
    name: "RYZCfate",
    url: "https://github.com/RYZCfate/harness-team",
  },
  homepage: "https://github.com/RYZCfate/harness-team",
  repository: "https://github.com/RYZCfate/harness-team",
  license: "MIT",
  keywords: [
    "multi-agent",
    "ai-team",
    "codex-plugin",
    "worktree",
    "git-isolation",
    "qa",
    "code-review",
    "orchestrator",
  ],
  skills: "./skills/",
  mcpServers: "./.mcp.json",
};

const rootPluginManifest = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  ...sharedManifest,
  extensions: {
    "com.openai": {
      interface: interfaceBlock,
    },
  },
};

const legacyCodexManifest = {
  ...sharedManifest,
  interface: interfaceBlock,
};

fs.writeFileSync(
  path.join(PLUGIN_ROOT, "plugin.json"),
  `${JSON.stringify(rootPluginManifest, null, 2)}\n`,
  "utf8",
);
fs.writeFileSync(
  path.join(PLUGIN_ROOT, ".codex-plugin", "plugin.json"),
  `${JSON.stringify(legacyCodexManifest, null, 2)}\n`,
  "utf8",
);

// 5. Portable `.mcp.json` (`cwd: "."` resolves directly to Codex's installed plugin cache directory)
const mcpConfig = {
  mcpServers: {
    "harness-team": {
      command: "node",
      args: ["./server/codex-mcp.mjs"],
      cwd: ".",
    },
  },
};
fs.writeFileSync(
  path.join(PLUGIN_ROOT, ".mcp.json"),
  `${JSON.stringify(mcpConfig, null, 2)}\n`,
  "utf8",
);

// 6. Native Codex workflow Skill (`skills/harness-team/SKILL.md`)
const skillMd = `---
name: harness-team
description: Orchestrate an isolated multi-agent engineering team (Architect, parallel module Developers in Git Worktrees, hidden Shadow Verification, independent QA, Reviewer, and human-approved main delivery).
---

# AI Team 多智能体工程编排 (Harness Team)

Use this skill whenever the user wants multi-agent parallel coding, module-scoped Git isolation, hidden test verification, QA sign-off, or wants to configure/inspect the AI Team.

## Core Workflow

1. **打开可视化配置页 / 协作室**：
   - 当用户要查看或配置“多少个 Agent、按模块分配人数、给角色或模块分配插件 / MCP / Skills、模型与推理强度”时，优先调用 \`ai_team_open_room\`；
   - 工具会返回本机可视化配置页地址 \`settings_url\`（如 \`http://127.0.0.1:47892/?tab=settings\`）与实时协作室地址 \`room_url\`；
   - 若 Codex App 内置浏览器（In-App Browser）工具可用，可直接用内置浏览器打开 \`settings_url\` 展示给用户，并同时在回复中给出可点击链接；
   - 也可以通过 \`ai_team_list_models\`、\`ai_team_inventory\`、\`ai_team_get_config\`、\`ai_team_configure\` 在对话中直接修改配置（严禁写入明文 API Key，仅允许 \`env:VAR_NAME\`）。
2. **启动隔离多智能体开发（默认前台流式直播）**：
   - 确认目标 Git 仓库路径后直接调用 \`ai_team_start\`（保持默认 \`background: false\`，实时向用户推送成员沟通、越界拦截、隐藏验收与 QA 进度；遇到方案审批或主分支交付会自动触发弹窗确认或在决断点停下）；
   - 若返回了 \`openDecisions\`，**绝不代人类批准**，必须清晰呈现模块边界、依赖关系与选项；用户批准方案时可在 \`ai_team_decide\` 中一并传入 \`module_overrides\`（按模块调整开发人数）与 \`verification_command\`（补充或覆盖隐藏验收测试命令）。
3. **自由操控单个 Agent、工作进度群插话与按文件 PR 审阅/打回返工**：
   - 通过 \`ai_team_status\` 展示成员实时状态、分成员用量归因（tokens / KV 缓存命中率 / 费用）、工单、工作进度对话群与待拍板项；
   - 用户要自由暂停、恢复、毫秒级打断本轮、唤醒或实时增删单个 Agent 的独立插件 / MCP / Skills 装备时，调用 \`ai_team_agent_control\`；
   - 用户提出指导时调 \`ai_team_interject\`：传入 \`target_agent\` 可定向发送给单个成员并保持其余成员上下文干净，省略 \`target_agent\` 则发给全队；
   - 用户想审查代码改动时调 \`ai_team_diff\`：传入 \`revision_id="summary"\` 可查看合并主分支前的完整 PR 净改动，传入 \`v2\` 等可查看单次版本 Diff；
   - 用户审阅 Diff 发现瑕疵想打回修改时，调 \`ai_team_request_rework\` 指定 \`feedback\`（及可选 \`module_id\` / \`target_agent\`），自动建立返工工单、在工作群播报并唤醒对应开发者修复后重新走隐藏验收与审查；
   - 支持通过 \`ai_team_control\` 随时暂停、继续或停止整个任务。
4. **人类显式确认交付 \`main\`**：
   - 所有通过验证的改动只合入 \`team/integration\`，**仅当用户明确要求交付主分支时**才调用 \`ai_team_deliver\`。

## 汇报与呈现风格（重要）

- 向用户转述团队开发进度、成员内部沟通或技术讨论时，请使用**清晰、克制、可读性高的中文研发简报**，不要直接粘贴原始日志流、内部状态枚举或机械的工具调用记录；
- **突出关键抉择**：涉及技术选型、架构/接口调整、方案权衡、分歧焦点或越界/风险拦截时，保留关键依据与结论；
- **概括常规细节**：常规代码实现、例行同步与重复检查用简明概括语带过即可，让用户一眼把握主线进度。
`;
fs.writeFileSync(
  path.join(PLUGIN_ROOT, "skills", "harness-team", "SKILL.md"),
  skillMd,
  "utf8",
);

console.log(`Built Codex App plugin marketplace -> ${MARKET_ROOT}`);
