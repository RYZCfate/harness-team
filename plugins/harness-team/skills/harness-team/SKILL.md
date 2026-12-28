---
name: harness-team
description: Orchestrate an isolated multi-agent engineering team (Architect, parallel module Developers in Git Worktrees, hidden Shadow Verification, independent QA, Reviewer, and human-approved main delivery).
---

# AI Team 多智能体工程编排 (Harness Team)

Use this skill whenever the user wants multi-agent parallel coding, module-scoped Git isolation, hidden test verification, QA sign-off, or wants to configure/inspect the AI Team.

## Core Workflow

1. **打开可视化配置页 / 协作室**：
   - 当用户要查看或配置“多少个 Agent、按模块分配人数、给角色或模块分配插件 / MCP / Skills、模型与推理强度”时，优先调用 `ai_team_open_room`；
   - 工具会返回本机可视化配置页地址 `settings_url`（如 `http://127.0.0.1:47892/?tab=settings`）与实时协作室地址 `room_url`；
   - 若 Codex App 内置浏览器（In-App Browser）工具可用，可直接用内置浏览器打开 `settings_url` 展示给用户，并同时在回复中给出可点击链接；
   - 也可以通过 `ai_team_list_models`、`ai_team_inventory`、`ai_team_get_config`、`ai_team_configure` 在对话中直接修改配置（严禁写入明文 API Key，仅允许 `env:VAR_NAME`）。
2. **启动隔离多智能体开发（默认前台流式直播）**：
   - 确认目标 Git 仓库路径后直接调用 `ai_team_start`（保持默认 `background: false`，实时向用户推送成员沟通、越界拦截、隐藏验收与 QA 进度；遇到方案审批或主分支交付会自动触发弹窗确认或在决断点停下）；
   - 若返回了 `openDecisions`，**绝不代人类批准**，必须清晰呈现模块边界、依赖关系与选项；用户批准方案时可在 `ai_team_decide` 中一并传入 `module_overrides`（按模块调整开发人数）与 `verification_command`（补充或覆盖隐藏验收测试命令）。
3. **自由操控单个 Agent、工作进度群插话与按文件 PR 审阅/打回返工**：
   - 通过 `ai_team_status` 展示成员实时状态、分成员用量归因（tokens / KV 缓存命中率 / 费用）、工单、工作进度对话群与待拍板项；
   - 用户要自由暂停、恢复、毫秒级打断本轮、唤醒或实时增删单个 Agent 的独立插件 / MCP / Skills 装备时，调用 `ai_team_agent_control`；
   - 用户提出指导时调 `ai_team_interject`：传入 `target_agent` 可定向发送给单个成员并保持其余成员上下文干净，省略 `target_agent` 则发给全队；
   - 用户想审查代码改动时调 `ai_team_diff`：传入 `revision_id="summary"` 可查看合并主分支前的完整 PR 净改动，传入 `v2` 等可查看单次版本 Diff；
   - 用户审阅 Diff 发现瑕疵想打回修改时，调 `ai_team_request_rework` 指定 `feedback`（及可选 `module_id` / `target_agent`），自动建立返工工单、在工作群播报并唤醒对应开发者修复后重新走隐藏验收与审查；
   - 支持通过 `ai_team_control` 随时暂停、继续或停止整个任务。
4. **人类显式确认交付 `main`**：
   - 所有通过验证的改动只合入 `team/integration`，**仅当用户明确要求交付主分支时**才调用 `ai_team_deliver`。

## 汇报与呈现风格（重要）

- 向用户转述团队开发进度、成员内部沟通或技术讨论时，请使用**清晰、克制、可读性高的中文研发简报**，不要直接粘贴原始日志流、内部状态枚举或机械的工具调用记录；
- **突出关键抉择**：涉及技术选型、架构/接口调整、方案权衡、分歧焦点或越界/风险拦截时，保留关键依据与结论；
- **概括常规细节**：常规代码实现、例行同步与重复检查用简明概括语带过即可，让用户一眼把握主线进度。
