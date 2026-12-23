# harness-team

**Single-Process Multi-Agent Engineering Control Plane Plugin for DeepSeek Harness**

专为 **DeepSeek Harness** 打造的工程级多智能体编排与隔离插件（同时支持接入自定义 OpenAI 兼容 API 与标准 `stdio` MCP）。

它不重复造 Agent 轮子，而是直接复用 DeepSeek Harness 本身的模型与单 Agent 能力，补齐多智能体协作开发时的关键工程纪律：**角色明确分工、专属 MCP / Skills 装备、Git 物理隔离与越界回滚、隐藏全量测试、独立 QA 验收、串行单版本合入，以及宿主内原生实时协作室**。

---

## 核心特性

- **三层 Git 物理隔离与零信任守卫**：每个子智能体运行在独立 `git worktree` 中；默认标准隔离（`write_guard`）允许跨模块只读参考，同时物理隐藏 `tests/` 目录防止开发针对测试硬编码（可选严格目录隔离 `strict_sparse`）；零信任 `ScopeGuard` 以真实 `git diff` 拦截并自动回滚越界修改。
- **隐藏全量 Shadow 验证 + 自动 QA 闭环**：合入前在隐藏全量工作区自动探测并运行项目真实测试（Node/pnpm、Python/pytest、Go、Rust 等）；合入后自动唤醒独立 QA 验收与 Bug 新鲜度复现过滤（已在新版本修复的过期 Bug 自动关闭），QA 签字通过后才进入交付确认。
- **全局单版本一致性**：所有变更串行合入唯一权威集成分支 `team/integration`（`--no-ff` + 乐观锁 CAS），**绝不私自改动 `main` 分支**，仅在你显式确认交付后合并。
- **DeepSeek Harness 原生体验**：
  - 原生插件设置页：自动读取 DeepSeek Harness 已登录账号下的可用模型，支持按角色（架构师 / 开发 / QA / 审查员 / 自定义角色）分配不同模型，并一键开关本机已安装的 MCP 与 Skills。
  - 原生左侧边栏「AI 团队实时协作室」：实时观看多智能体讨论串、工单进度与代码 Diff，支持随时插话、暂停/恢复/停止、拍板和确认交付。
- **轻量零负担**：基于 TypeScript + Node.js 24 内置 `node:sqlite`，单进程运行，零原生 C++ 编译依赖，零外部数据库或 Docker 依赖，支持 Windows / macOS / Linux。

---

## 环境要求

- **Node.js `>= 24.0.0`**
- **pnpm**（可通过 `corepack enable` 启用）
- **Git `>= 2.38`**
- **DeepSeek Harness Desktop**（或配置自定义 OpenAI 兼容 API）

---

## 快速安装

```bash
git clone https://github.com/RYZCfate/harness-team.git
cd harness-team
pnpm install
pnpm run build
pnpm run build:dsh-plugin
```

运行环境自检：

```bash
node dist/cli/ai-team.js doctor
```

### 安装到 DeepSeek Harness Desktop

- **Windows**：直接双击根目录的 [`安装到_DeepSeek_Harness.bat`](./安装到_DeepSeek_Harness.bat)
  - 若 DeepSeek Harness 安装在非默认目录，可设置环境变量 `DSH_BIN`，或将 `dsh.cmd` 路径作为参数传入：
    ```bat
    安装到_DeepSeek_Harness.bat "你的安装目录\resources\runtime\cli\bin\dsh.cmd"
    ```
- **macOS / Linux**：
  ```bash
  bash scripts/install-dsh.sh
  # 非默认安装路径可显式传入：
  # bash scripts/install-dsh.sh /path/to/dsh
  ```
- **或直接使用 CLI**：
  ```bash
  node dist/cli/ai-team.js install-dsh
  ```

安装完成后，**完全退出并重新打开 DeepSeek Harness 桌面端**：
1. 在「插件」页中配置各角色使用的模型、MCP 与 Skills；
2. 在任意 Git 工作区对话中直接提需求（例如：“用 AI Team 帮我规划并实现登录与订单模块，先给我看方案再并行开发”）；
3. 在左侧边栏打开「AI 团队实时协作室」实时观察成员讨论、查看 Diff、插话或确认交付。

---

## 标准 MCP 与无头命令行（可选）

除了 DeepSeek Harness 原生插件形态，本仓库也提供：

- **标准 `stdio` MCP 服务端**（暴露 8 项编排工具，可挂载到任意 MCP 客户端，底层子智能体执行器支持 DeepSeek Harness CLI 或自定义 OpenAI 兼容 API）：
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
- **分层 JSON 配置与 CLI**（全局 `~/.ai_team/config.json` + 项目级 `<repo>/.ai_team/profile.json`，严格拒收明文密钥，仅允许 `env:VAR_NAME` / `keyring:...`）：
  ```bash
  node dist/cli/ai-team.js config show --repo /path/to/repo
  node dist/cli/ai-team.js config apply --scope global --json '{"policy":{"max_debate_rounds":4}}'
  ```

### 暴露的 8 项编排工具

| 工具名 | 说明 |
| :--- | :--- |
| `ai_team_list_models` | 列出已配置槽位与 OpenAI 兼容接口的可用模型 |
| `ai_team_get_config` | 查看全局与项目合并后的生效配置 |
| `ai_team_configure` | 以结构化 JSON 更新角色、模型、装备与护栏配置 |
| `ai_team_start` | 在当前 Git 仓库启动隔离多智能体编排（支持前/后台运行） |
| `ai_team_status` | 查看实时成员状态、工单、讨论串与待拍板项 |
| `ai_team_decide` | 提交人类拍板裁决（批准/打回方案、分歧裁决等） |
| `ai_team_interject` | 向协作讨论串实时插话并唤醒相关成员 |
| `ai_team_deliver` | 显式确认将已验收的 `team/integration` 合并交付至目标主分支 |

---

## 目录结构

```text
src/
  domain/       # 零内部依赖的 Zod 契约、路径守卫、密钥脱敏与跨平台进程解析
  storage/      # Node 24 内置 node:sqlite（WAL + BEGIN IMMEDIATE + 单实例锁）
  git-plane/    # 唯一 Git 写边界：Worktree、ScopeGuard、MergeGate CAS、6 步崩溃恢复
  verifier/     # 隐藏全量 Shadow 验证沙箱与 Bug 新鲜度门禁
  bus/          # 集中状态机、死锁检测、辩论/重试/预算熔断、QA 签字门禁
  adapters/     # DeepSeek Harness / OpenAI 兼容 / Mock 适配器与模型目录采集
  mcp/          # 内部 13 项协作工具与 127.0.0.1 Streamable HTTP 服务
  scheduler/    # 零成本唤醒调度器、Skill 注入与强制工具调用审计
  runtime/      # 分层配置存储、宿主 MCP/Skills 发现、单进程编排器
  dsh-host/     # DeepSeek Harness 单进程 Cordis 宿主插件与本地 SSE 实时协作服务
  dsh-client/   # 原生插件设置页与左侧边栏「AI 团队实时协作室」
  cli/          # 统一 CLI（doctor / config / install-dsh）与标准 stdio MCP 入口
assets/         # 插件图标与中英文 locale 资源
scripts/        # esbuild 插件打包脚本与 macOS/Linux 安装脚本
tests/          # 真实临时 Git 仓库下的单元测试与全链路集成测试
```

---

## Roadmap

- [x] DeepSeek Harness 原生单进程插件（设置页 + 实时协作室 + `dsh` 适配器）
- [x] Git 物理隔离（`write_guard` / `strict_sparse`）、隐藏全量测试、自动 QA 闭环、串行 CAS 合入与崩溃恢复
- [x] 自定义 OpenAI 兼容 API 槽位与通用 `stdio` MCP 服务端
- [ ] Claude Code CLI 子智能体适配器（`claude_code`）
- [ ] Codex CLI 子智能体适配器（`codex_cli`）

---

## 开发与测试

```bash
pnpm run typecheck
pnpm run build
pnpm run build:dsh-plugin
pnpm test
```

全部测试在真实本地临时 Git 仓库中零成本离线运行，无需外部 API Key。

---

## License

[MIT](./LICENSE)
