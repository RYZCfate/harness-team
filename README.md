# harness-team

**有编程基础开发者的 AI Coding 得力助手 · DeepSeek Harness 多智能体工程编排插件**

*An AI Coding Sidekick for Developers with Engineering Fundamentals — Built for DeepSeek Harness.*

如果你有一定编程与 Git 基础，日常已经习惯用 AI 辅助写代码，大概也遇到过这些让人头疼的时刻：
- 项目稍微大一点，单个 AI 聊着聊着上下文就脏了，改东坏西；
- 同时开几个子智能体并行开发，结果互相踩文件、把仓库改得一团糟；
- AI 为了“让测试通过”，顺手把测试用例改了，或者干脆偷偷改乱了你的 `main` 分支；
- 整个开发过程像黑盒，出了问题不知道是谁改的、为什么这么改。

**`harness-team` 就是为有基础的 Coder 打造的 AI Coding 工程助手**：它不替你瞎做主，而是帮你把 DeepSeek Harness 里的 AI 组织成一支**有边界、守纪律、可随时介入的小型研发团队**——**把重复繁琐的模块实现交给 AI 并行推进，把架构拍板、Diff 审阅和主分支交付权牢牢留在你自己手里。**

---

## 为什么适合有基础的开发者？

- **先看方案再开工，架构掌控权在你手里**：架构师先梳理模块边界和目录职责并提交方案，你可以直接**批准开工**，也可以写上几句修改意见**打回重画**。
- **独立 Worktree 隔离 + 越界自动回滚**：每个模块开发者在独立的 `git worktree` 中并行干活，只允许改动自己负责的目录；一旦越界修改，底层零信任 `ScopeGuard` 会以真实 `git diff` 物理拦截并回滚，绝不互相踩代码。
- **隐藏测试 + 独立 QA 替你把第一道关**：开发阶段物理隐藏 `tests/` 目录防止“面向测试作弊”；合入前自动在隐藏全量环境跑通项目测试（支持 Node/pnpm、Python/pytest、Go、Rust 等），合入后自动唤醒独立 QA 验收并过滤已修复的过期 Bug。
- **只动 `team/integration`，绝不私自污染 `main`**：所有通过验证的改动按串行版本（`v1, v2...`）以 `--no-ff` 合入集成分支；你可以随时在界面里一键展开每个版本的完整 Git Diff，**只有你亲手点击「确认交付至主分支」才会合并到 `main`**。
- **DeepSeek Harness 原生体验，零心智负担**：
  - 原生设置页：直接读取宿主已登录的可用模型，按角色（架构师 / 开发 / 测试 / 审查 / 自定义角色）自由搭配模型，一键开关本机已安装的 MCP 工具与 Skills；
  - 原生左侧边栏 **「AI 团队协作室」**：实时看成员动态、讨论记录与代码 Diff，随时插话、暂停、继续、停止或确认交付；
  - 单进程零外部依赖：基于 TypeScript + Node.js 24 内置 `node:sqlite`，无需 Docker / Redis / 额外数据库，支持 Windows / macOS / Linux。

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
- **或直接使用内置 CLI**：
  ```bash
  node dist/cli/ai-team.js install-dsh
  ```

安装完成后，**完全退出并重新打开 DeepSeek Harness 桌面端**：
1. 在左侧 **「插件」→「AI Team 多智能体编排」** 中，按喜好给各角色分配模型并一键勾选已安装的 MCP / Skills；
2. 既可以在任意 Git 工作区对话中用自然语言发起任务，也可以直接点左侧边栏 **「AI 团队协作室」** 填入项目目录和目标一键启动；
3. 在协作室里审核方案、实时围观并行开发与 QA 验收、查看每个版本的 Git Diff，满意后一键交付到 `main`。

---

## 标准 MCP 与命令行配置（可选）

除 DeepSeek Harness 原生插件外，也提供：

- **标准 `stdio` MCP 服务端**（暴露 8 项编排工具，可挂载到任意支持 MCP 的客户端，底层执行器支持 DeepSeek Harness CLI 或自定义 OpenAI 兼容 API）：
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
  dsh-client/   # 原生插件设置页与左侧边栏「AI 团队协作室」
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
