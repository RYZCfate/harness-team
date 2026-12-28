# harness-team

**有编程基础开发者的 AI Coding 得力助手 · Codex App & DeepSeek Harness 多智能体工程编排插件**

*An AI Coding Sidekick for Developers with Engineering Fundamentals — Native Plugin for OpenAI Codex App & DeepSeek Harness.*

如果你有一定编程与 Git 基础，日常已经习惯用 AI 辅助写代码，大概也遇到过这些让人头疼的时刻：
- 项目稍微大一点，单个 AI 聊着聊着上下文就脏了，改东坏西；
- 同时开几个子智能体并行开发，结果互相踩文件、把仓库改得一团糟；
- AI 为了“让测试通过”，顺手把测试用例改了，或者干脆偷偷改乱了你的 `main` 分支；
- 整个开发过程像黑盒，要么沉默无声，要么刷出一堆看不懂的原始日志。

**`harness-team` 就是为有基础的 Coder 打造的 AI Coding 工程助手**：它不替你瞎做主，而是帮你把 **Codex App** 或 **DeepSeek Harness** 里的 AI 组织成一支**有边界、守纪律、可随时介入的小型研发团队**——**把重复繁琐的模块实现交给 AI 并行推进，把架构拍板、Diff 审阅和主分支交付权牢牢留在你自己手里。**

> 独立开源仓库（纯 TypeScript / Node 24 版本）：https://github.com/RYZCfate/harness-team

---

## 为什么适合有基础的开发者？

- **先看方案再开工，架构掌控权在你手里**：架构师先梳理模块边界和目录职责并提交方案，你可以直接**批准开工**，也可以写上几句修改意见**打回重画**。
- **独立 Worktree 隔离 + 事前/事后双重防越界**：每个模块开发者在独立的 `git worktree` 中并行干活，只允许改动自己负责的目录；在 Codex App 模式下通过原生 `item/fileChange/requestApproval` 与 `item/commandExecution/requestApproval` **落盘前直接拦截越界修改与危险 Git 命令**，同时保留底层零信任 `ScopeGuard` 事后 `git diff` 物理回滚双重兜底。
- **隐藏测试 + 独立 QA 替你把第一道关**：开发阶段物理隐藏 `tests/` 目录防止“面向测试作弊”；合入前自动在隐藏全量环境跑通项目测试（支持 Node/pnpm、Python/pytest、Go、Rust 等），合入后自动唤醒独立 QA 验收并过滤已修复的过期 Bug。
- **研发工作进度对话群 + 单个 Agent 自由操控**：像群聊一样按时间顺序呈现“谁完成了什么 → 提交给了谁 → 审查意见 / Bug 讨论 → 验收合入”的全过程，同时点击任意成员即可展开独立操控抽屉——查看实时轨迹、分成员 Token/缓存/费用归因、一键复制独立 Worktree 路径，随时单独暂停/打断/唤醒、`@单独发话`（不污染其他成员上下文）或实时热切换该成员专属的插件 / MCP / Skills。
- **PR 式按文件 Diff 审阅 + 一键打回返工，只动 `team/integration` 绝不污染 `main`**：所有通过验证的改动按串行版本（`v1, v2...`）以 `--no-ff` 合入集成分支；支持像 GitHub PR 一样按文件折叠审阅合并主分支前的全部净改动，发现瑕疵可直接写意见**一键打回对应开发者返工并重新验收**；**只有你亲手确认交付才会合并到 `main`**。
- **KV 前缀缓存友好与成本可控**：静态系统提示词前置固定 + 增量上下文去重 + 复用会话 Token 与原生线程句柄 + 自动观测折叠（Observation Masking），实时展示全局与单成员的 KV 缓存命中率及预算上限保护。
- **双宿主原生体验，零冗余基建**：
  - **OpenAI Codex App 原生插件**：标准本地插件市场包（`.codex-plugin/plugin.json` + `.mcp.json` + `SKILL.md`），常驻 `codex app-server` 多线程调度（支持轮次中 `turn/steer` 实时插话、毫秒级 `turn/interrupt`、按角色配置 Codex 推理强度 `low`–`max`、子线程原生命名进入 Codex 会话体系）；内置现代可视化 **「团队与模块配置页 & 协作简报室」**（自定义分组模型下拉器、按阶段人数步进器、按模块覆盖人数与专属插件/MCP/Skills，支持原生 MCP App 与 `127.0.0.1` 控制台双通道）；
  - **DeepSeek Harness 原生插件**：原生插件设置页 + 左侧边栏 **「AI 团队协作室」**，直接读取宿主已登录模型与 MCP/Skills；
  - **单进程零外部依赖**：基于 TypeScript + Node.js 24 内置 `node:sqlite`，无需 Docker / Redis / 额外数据库，支持 Windows / macOS / Linux，支持 Codex / DeepSeek / OpenAI 兼容模型跨平台混编。

---

## 环境要求

- **Node.js `>= 24.0.0`**
- **pnpm**（可通过 `corepack enable` 启用）
- **Git `>= 2.38`**
- **OpenAI Codex App（ChatGPT 桌面端 Codex 模式）** 或 **DeepSeek Harness Desktop**（或配置自定义 OpenAI 兼容 API）

---

## 快速安装

### 方式一：安装到 OpenAI Codex App（推荐）

> 环境要求：本机需安装 **Node.js `>= 24.0.0`** 与 **Git `>= 2.38`**。安装或更新插件前，请先完全退出正在运行的 Codex / ChatGPT 桌面端，避免插件缓存目录被占用。

#### 方法 A：从 GitHub 插件市场直接安装（最简单，无需克隆源码）

```bash
codex plugin marketplace add RYZCfate/harness-team
codex plugin add harness-team@harness-team
```

- 也可直接在 Codex App 的 **「设置 → 插件 → 添加市场」** 中输入 `RYZCfate/harness-team`，找到 **AI Team 协作室** 点击安装；
- 建议在 `~/.codex/config.toml` 中开启 `[features]` 下的 `enable_mcp_apps = true`，以启用原生内嵌配置与简报面板（未开启时也会自动提供本地控制台）。

#### 方法 B：从源码本地安装

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
pnpm install
pnpm run build
node dist/cli/ai-team.js doctor
```

- **Windows**：直接双击根目录的 [`安装到_Codex_App.bat`](./安装到_Codex_App.bat)
  - 如需指定自定义 `codex.exe` 路径，可作为参数传入：
    ```bat
    安装到_Codex_App.bat "你的路径\codex.exe"
    ```
- **macOS / Linux**：
  ```bash
  bash scripts/install-codex.sh
  # 非默认路径可显式传入：
  # bash scripts/install-codex.sh /path/to/codex
  ```
- **或直接使用内置 CLI**：
  ```bash
  pnpm run build:codex-plugin
  node dist/cli/ai-team.js install-codex --enable-mcp-apps
  ```

安装完成后，**重新打开 Codex App**：
1. 在 **「设置 → 插件」** 中可以看到已启用的 **「AI Team 协作室」**；
2. 在对话里直接说 **“打开 AI Team 配置面板”**（本地源码安装也可随时双击 [`打开_AI_Team_配置面板.bat`](./打开_AI_Team_配置面板.bat) / 运行 `node dist/cli/ai-team.js console`），即可在现代可视化面板中配置：
   - 架构 / 开发 / QA / 审查人数、模型与 Codex 推理强度（`low` / `medium` / `high` / `xhigh` / `max`）；
   - **按模块精细覆盖**：指定某个模块的开发人数，并为其勾选专属 Codex 插件、MCP 工具与 Skills；
   - 自定义角色与外部 OpenAI 兼容 API 槽位（仅允许 `env:VAR_NAME`，严格拒收明文密钥）；
3. 在任意 Git 项目对话中直接下达开发目标，插件会以**前台实时简报**推送团队沟通与验收进度，并在需要你拍板方案或确认交付 `main` 时主动弹窗并发送桌面提醒。

---

### 方式二：安装到 DeepSeek Harness Desktop

#### 方法 A：通过插件商店 / npm 安装（推荐）

在 DeepSeek Harness 桌面端的 **「插件商店 / Discover」** 中搜索 `dsh-plugin-ai-team` 安装，或在命令行执行：

```bash
dsh plugin --profile desktop add dsh-plugin-ai-team
```

#### 方法 B：从源码本地安装

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
pnpm install
pnpm run build
```

- **Windows**：直接双击根目录的 [`安装到_DeepSeek_Harness.bat`](./安装到_DeepSeek_Harness.bat)
  - 若安装在非默认目录，可设置 `DSH_BIN` 或直接传入 `dsh.cmd` 路径：
    ```bat
    安装到_DeepSeek_Harness.bat "你的安装目录\resources\runtime\cli\bin\dsh.cmd"
    ```
- **macOS / Linux**：
  ```bash
  bash scripts/install-dsh.sh
  ```
- **或直接使用内置 CLI**：
  ```bash
  pnpm run build:dsh-plugin
  node dist/cli/ai-team.js install-dsh
  ```

安装完成后完全退出并重新打开 DeepSeek Harness 桌面端，在左侧 **「插件 → AI Team 多智能体编排」** 中配置各角色模型与装备，通过左侧边栏 **「AI 团队协作室」** 或对话发起协作任务。

---

## 标准 MCP 与命令行配置（可选）

除 Codex App 与 DeepSeek Harness 原生插件外，也提供通用 `stdio` MCP 服务端与 CLI：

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

分层 JSON 配置（全局 `~/.ai_team/config.json` + 项目级 `<repo>/.ai_team/profile.json`，严禁明文密钥）：

```bash
node dist/cli/ai-team.js config show --repo /path/to/repo
node dist/cli/ai-team.js config apply --scope global --json '{"policy":{"max_debate_rounds":4}}'
node dist/cli/ai-team.js console --port 47892
```

### 暴露的编排工具

| 工具名 | 说明 |
| :--- | :--- |
| `ai_team_open_room` | 打开可视化团队配置与协作简报室（支持 Codex MCP App 与本机控制台） |
| `ai_team_list_models` | 列出 Codex、DeepSeek Harness、已配置槽位与兼容接口的可用模型 |
| `ai_team_inventory` | 自动发现宿主已安装的 Codex 插件、Skills 与 MCP 服务 |
| `ai_team_get_config` | 查看全局与项目合并后的生效配置 |
| `ai_team_configure` | 结构化更新角色人数、模块覆盖、推理强度、装备与护栏配置 |
| `ai_team_start` | 在目标 Git 仓库启动隔离多智能体编排（默认前台实时简报 + 弹窗拍板） |
| `ai_team_status` | 查看研发进度简报、关键讨论要点、工单与待拍板项 |
| `ai_team_decide` | 提交人类拍板裁决（支持同步调整模块人数 `module_overrides` 与 `verification_command`） |
| `ai_team_interject` | 向工作群全队或通过 `target_agent` 定向对单个成员实时插话（不污染其他成员上下文） |
| `ai_team_agent_control` | 单独操控指定 Agent：暂停 / 恢复 / 毫秒级打断本轮 / 唤醒 / 热更新独立插件、MCP 与 Skills |
| `ai_team_diff` | 展开查看合并主分支前的 PR 净改动（`summary`）或任意已验收版本（`v2...`）的完整 Diff |
| `ai_team_request_rework` | 交付审阅发现问题时一键打回返工：自动建单、工作群播报、唤醒开发者修改并重新验收 |
| `ai_team_control` | 暂停、继续或停止当前编排任务 |
| `ai_team_deliver` | 显式确认将已验收的 `team/integration` 合并交付至目标主分支 |

---

## 目录结构

```text
src/
  domain/       # 零内部依赖的 Zod 契约、路径守卫、密钥脱敏、DSH/Codex 进程发现
  storage/      # Node 24 内置 node:sqlite（WAL + BEGIN IMMEDIATE + 单实例锁）
  git-plane/    # 唯一 Git 写边界：Worktree、ScopeGuard、MergeGate CAS、6 步崩溃恢复
  verifier/     # 隐藏全量 Shadow 验证沙箱与 Bug 新鲜度门禁
  bus/          # 集中状态机、死锁检测、辩论/重试/预算熔断、QA 签字门禁
  adapters/     # Codex App Server / Codex CLI / DeepSeek Harness / OpenAI 兼容 / Mock 适配器
  mcp/          # 内部 13 项协作工具与 127.0.0.1 Streamable HTTP 服务
  scheduler/    # 零成本唤醒调度器、Skill 注入、推理强度传递与强制工具调用审计
  runtime/      # 分层配置存储、宿主插件/MCP/Skills 发现、单进程编排器
  codex-plugin/ # Codex App 原生插件服务端、简报播报器、Elicitation 弹窗、现代可视化配置与协作 UI
  dsh-host/     # DeepSeek Harness 单进程 Cordis 宿主插件与本地 SSE 实时协作服务
  dsh-client/   # DeepSeek Harness 原生设置页与左侧边栏「AI 团队协作室」
  cli/          # 统一 CLI（doctor / config / install-codex / install-dsh / console）与 stdio MCP
assets/         # 插件图标与中英文 locale 资源
scripts/        # esbuild 双端插件打包脚本与 macOS/Linux 安装脚本
tests/          # 真实临时 Git 仓库下的单元测试与全链路集成测试
```

---

## Roadmap

- [x] DeepSeek Harness 原生单进程插件（设置页 + 实时协作室 + `dsh` 适配器）
- [x] OpenAI Codex App 原生插件（常驻 `codex app-server` 多线程调度、事前越界/命令拦截、`turn/steer` 实时插话、按角色推理强度、按模块插件/MCP/Skills 分配、研发简报与 Elicitation 拍板）
- [x] Git 物理隔离（`write_guard` / `strict_sparse`）、隐藏全量测试、自动 QA 闭环、串行 CAS 合入与崩溃恢复
- [x] 自定义 OpenAI 兼容 API 槽位与通用 `stdio` MCP 服务端
- [ ] Claude Code CLI 子智能体适配器（`claude_code`）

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

---

## 文档与协议

- 开源协议：[MIT](./LICENSE)
- 隐私政策：[PRIVACY.md](./PRIVACY.md)
- 使用条款：[TERMS.md](./TERMS.md)
