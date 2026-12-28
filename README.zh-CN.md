# Harness Team（AI Team 协作室）

[English](./README.md) | **简体中文**

**有编程基础开发者的 AI Coding 得力助手 · Claude Code / OpenAI Codex App / DeepSeek Harness / 通用 MCP 多智能体工程编排插件**

> 真实 `git worktree` 物理隔离 · 隐藏测试防作弊 · 工作进度对话群 · 单个 Agent 自由操控与独立装备 · KV 缓存与费用预算可控 · PR 级按文件 Diff 审阅与一键打回返工，绝不私自污染 `main`。

---

## 10 秒零成本体验（不花 1 分钱 API、不碰你的仓库）

想先亲眼看看协作工作台、工作进度群聊、单 Agent 操控抽屉和 PR 按文件 Diff / 打回返工长什么样？运行一条命令即可在临时 Git 仓库完整跑通一遍多智能体演练：

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
npm install && npm run build
node dist/cli/ai-team.js demo
```

执行后会自动拉起本地工作台并打开浏览器：你可以真实点开每个成员的操控抽屉、查看分成员 Token/KV 缓存命中率与 Worktree 路径、按文件审阅 PR 净改动，甚至直接点击 **「打回返工修改」** 体验完整的返工重验闭环。

---

## 为什么做 Harness Team？

如果你有编程和 Git 基础，日常已经习惯用 AI 写代码，大概率遇到过这些痛点：
- 项目稍微大一点，单个 AI 聊着聊着上下文就脏了，改东坏西；
- 同时开几个子智能体并行开发，结果互相踩文件、把仓库改得一团糟；
- AI 为了“让测试通过”，顺手把测试用例改了，或者直接弄脏你的 `main` 分支；
- 整个过程像黑盒：不知道谁干了什么、交给了谁，也没法单独暂停/纠偏某一个成员，Token 还像纸一样烧。

**Harness Team** 把 AI 组织成一支**有边界、守纪律、随时可介入的小型研发团队**：
- **先看方案再开工，架构掌控权在你手里**：架构师先梳理模块边界、依赖关系与验收命令并提交方案，你可以直接批准（同时微调各模块人数与验收命令），也可以写修改意见打回重画。
- **独立 Worktree 隔离 + 事前/事后双重防越界**：每个模块开发者在独立 `git worktree` 中并行干活，只允许改动自己负责的目录；Codex 模式下通过原生审批钩子**落盘前拦截越界与危险 Git 命令**，并保留底层 `ScopeGuard` 事后 `git diff` 物理回滚双重兜底。
- **隐藏测试 + 独立 QA 替你把第一道关**：开发阶段隐藏 `tests/` 防作弊；合入前在隐藏全量环境自动跑通真实项目测试（Node/pnpm、Python/pytest、Go、Rust 等），合入后自动唤醒独立 QA 验收并过滤已修复的过期 Bug。
- **研发工作进度对话群 + 单个 Agent 自由操控**：按时间线清晰呈现「谁完成了什么 → 提交给谁 → 审查点评 / Bug 讨论 → 验收合入」；右侧吸顶成员栏点击任意成员即可展开独立操控抽屉——查看实时轨迹、分成员 Token/KV 缓存/费用归因、一键复制 Worktree 路径，随时单独暂停/恢复/打断本轮、`@单独发话`（不污染其他成员上下文）或热切换该成员专属插件 / MCP / Skills。
- **PR 级按文件 Diff 审阅 + 一键打回返工**：所有通过验证的改动只串行合入 `team/integration`，支持像 GitHub PR 一样按文件折叠审阅净改动（带 5 格 Diffstat 色块）；发现瑕疵可直接写意见**一键打回对应开发者返工并重新验收**；**只有你亲手确认交付才会合并到 `main`**。
- **KV 前缀缓存友好与成本可控**：静态系统提示词前置固定、增量上下文去重、复用会话 Token 与原生线程句柄、自动观测折叠（Observation Masking），并实时监控 KV 缓存命中率与单次任务美元预算上限。

---

## 环境要求

- **Node.js `>= 22.13.0`（LTS 长期支持版）或 `24+`**（基于内置 `node:sqlite`，零原生编译、零 Docker/Redis 依赖）
- **pnpm**（可通过 `corepack enable` 启用）
- **Git `>= 2.38`**
- **OpenAI Codex App**、**DeepSeek Harness Desktop** 或任意支持 MCP / OpenAI 兼容接口的客户端

---

## 快速安装

### 方式一：安装到 Claude Code（官方插件市场 + PreToolUse 钩子）

**从 GitHub 插件市场直接安装（终端或 Claude Code 内执行）：**

```bash
claude plugin marketplace add RYZCfate/harness-team
claude plugin install harness-team@harness-team
```

- 完全基于 Claude Code 官方能力：`.claude-plugin/marketplace.json` + `.claude-plugin/plugin.json` + `${CLAUDE_PLUGIN_ROOT}` `.mcp.json` + `/harness-team` 原生技能；子智能体通过官方 `claude -p --output-format stream-json`、`--resume`（完整命中 Anthropic Prompt Cache）、`--effort`、`--strict-mcp-config` 独立加载 MCP，并通过官方 **`PreToolUse` Hook**（`permissionDecision: "deny"`）在落盘前实时拦截越界编辑与危险 Git 命令。
- **从源码本地安装**（`npm` 或 `pnpm` 均可）：
```bash
npm install && npm run build && npm run build:claude-plugin
node dist/cli/ai-team.js install-claude
```

### 方式二：安装到 OpenAI Codex App

> 安装或升级前，请先完全退出 Codex / ChatGPT 桌面端，避免插件缓存目录被占用。

#### 方法 A：从 GitHub 插件市场直接安装（最简单）

```bash
codex plugin marketplace add RYZCfate/harness-team
codex plugin add harness-team@harness-team
```

- 也可直接在 Codex App **「设置 → 插件 → 添加市场」** 中输入 `RYZCfate/harness-team`，安装 **AI Team 协作室**；
- 建议在 `~/.codex/config.toml` 的 `[features]` 下开启 `enable_mcp_apps = true`（未开启时自动提供 `http://127.0.0.1:47892` 实时工作台）。

#### 方法 B：从源码本地安装

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
npm install && npm run build && npm run build:codex-plugin
node dist/cli/ai-team.js install-codex --enable-mcp-apps
```

- Windows 也可直接运行 [`安装到_Codex_App.bat`](./安装到_Codex_App.bat)，macOS / Linux 可运行 `bash scripts/install-codex.sh`。

### 方式三：安装到 DeepSeek Harness Desktop

#### 方法 A：从插件商店 / npm 安装（推荐）

在 DeepSeek Harness 桌面端 **「插件商店 / Discover」** 搜索 `dsh-plugin-ai-team`，或命令行执行：

```bash
dsh plugin --profile desktop add dsh-plugin-ai-team
```

#### 方法 B：从源码本地安装

```bash
pnpm run build && pnpm run build:dsh-plugin
node dist/cli/ai-team.js install-dsh
```

### 方式四：通用 `stdio` MCP 与命令行

```json
{
  "mcpServers": {
    "harness-team": {
      "command": "node",
      "args": ["/absolute/path/to/harness-team/dist/cli/stdio-mcp.js"]
    }
  }
}
```

常用 CLI 命令：

```bash
node dist/cli/ai-team.js demo                   # 10 秒零成本交互演练（临时 Git 仓库）
node dist/cli/ai-team.js console --port 47892   # 启动独立可视化配置与协作工作台
node dist/cli/ai-team.js doctor                 # 检查 Node 22.13+、node:sqlite、Git 与宿主环境
node dist/cli/ai-team.js config show --repo .   # 查看全局与项目合并后的生效配置
```

---

## 暴露的编排工具

| 工具名 | 说明 |
| :--- | :--- |
| `ai_team_open_room` | 打开可视化团队配置与协作工作台（支持 Codex MCP App 与本机 SSE 控制台） |
| `ai_team_list_models` | 列出 Codex、DeepSeek Harness、已配置槽位与兼容接口的可用模型 |
| `ai_team_inventory` | 自动发现宿主已安装的插件、Skills 与 MCP 服务 |
| `ai_team_get_config` / `ai_team_configure` | 查看或更新角色人数、模块覆盖、推理强度、装备与护栏（严格拒收明文 API Key，仅允许 `env:VAR`） |
| `ai_team_start` | 在目标 Git 仓库启动隔离多智能体编排（默认前台实时简报 + 弹窗拍板） |
| `ai_team_status` | 查看研发进度、分成员用量与 Worktree 状态、工作群与待拍板项 |
| `ai_team_decide` | 提交人类拍板裁决（支持同步调整模块人数 `module_overrides` 与 `verification_command`） |
| `ai_team_interject` | 向工作群全队或通过 `target_agent` 定向对单个成员实时插话（不污染其他成员上下文） |
| `ai_team_agent_control` | 单独操控指定 Agent：暂停 / 恢复 / 毫秒级打断本轮 / 唤醒 / 热更新独立插件、MCP 与 Skills |
| `ai_team_diff` | 展开查看合并主分支前的 PR 净改动（`summary`）或任意已验收版本（`v2...`）的完整 Diff |
| `ai_team_request_rework` | 交付审阅发现问题时一键打回返工：自动建单、工作群播报、唤醒开发者修改并重新验收 |
| `ai_team_control` | 暂停、继续或停止当前编排任务 |
| `ai_team_deliver` | 显式确认将已验收的 `team/integration` 合并交付至目标主分支 |

---

## 开发与测试

```bash
pnpm run typecheck
pnpm run build
pnpm run build:dsh-plugin
pnpm run build:codex-plugin
pnpm run pack:codex-zip
pnpm test
```

全部测试在真实本地临时 Git 仓库中零成本离线运行，无需外部 API Key。

## 文档与协议

- 开源协议：[MIT](./LICENSE) · 隐私政策：[PRIVACY.md](./PRIVACY.md) · 使用条款：[TERMS.md](./TERMS.md)
