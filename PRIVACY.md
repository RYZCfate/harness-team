# Privacy Policy — harness-team (AI Team 协作室)

**Last updated:** 2026-12-25

`harness-team` is a **100% local-first, open-source** multi-agent orchestration plugin for OpenAI Codex App and DeepSeek Harness.

## Data Collection & Storage
- **Zero telemetry or analytics:** `harness-team` does not collect, transmit, or sell personal data, usage analytics, source code, or prompts to the plugin author or any third-party backend operated by the author.
- **Local storage only:** Run state, SQLite databases (`<repo>/.ai_team/state.db`), and configuration (`~/.ai_team/config.json`, `<repo>/.ai_team/profile.json`) remain strictly on your local machine.
- **No plaintext secrets:** Configuration validation rejects plaintext API keys and tokens; only environment variable references (`env:VAR_NAME`) or OS keychain references (`keyring:...`) are accepted.

## Third-Party Model Providers
- When you initiate a coding run, your prompts and repository files are sent only to the AI provider/runtime you explicitly configure (e.g., your signed-in Codex / ChatGPT runtime, DeepSeek Harness, or your chosen OpenAI-compatible API endpoint). Their respective privacy policies govern those model requests.

## Local Permissions
- The plugin operates exclusively inside user-specified local Git repositories (creating isolated Git worktrees under `<repo>/.ai_team/` and writing to `team/integration`) and binds its optional visual console strictly to loopback (`127.0.0.1`).
- It never modifies your `main` branch unless you explicitly approve delivery.

## Contact
Questions or privacy reports: https://github.com/RYZCfate/harness-team/issues
