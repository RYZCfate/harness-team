#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLAUDE_BIN_ARG="${1:-${CLAUDE_BIN:-}}"

cd "$ROOT_DIR"

if command -v pnpm >/dev/null 2>&1; then
  PKG_MGR="pnpm"
else
  PKG_MGR="npm"
fi

if [ ! -d "$ROOT_DIR/node_modules" ]; then
  echo "Installing dependencies with $PKG_MGR..."
  "$PKG_MGR" install
fi

echo "Building harness-team (Claude Code native plugin)..."
"$PKG_MGR" run build
"$PKG_MGR" run build:claude-plugin

if [ -n "$CLAUDE_BIN_ARG" ]; then
  node "$ROOT_DIR/dist/cli/ai-team.js" install-claude --claude "$CLAUDE_BIN_ARG"
else
  node "$ROOT_DIR/dist/cli/ai-team.js" install-claude
fi

echo
echo "Done! Restart Claude Code and invoke /harness-team to open the AI Team Workbench."
