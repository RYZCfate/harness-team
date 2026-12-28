#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CODEX_BIN_ARG="${1:-${CODEX_BIN:-}}"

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

echo "Building harness-team (OpenAI Codex App native plugin)..."
"$PKG_MGR" run build
"$PKG_MGR" run build:codex-plugin

if [ -n "$CODEX_BIN_ARG" ]; then
  node "$ROOT_DIR/dist/cli/ai-team.js" install-codex --enable-mcp-apps --codex "$CODEX_BIN_ARG"
else
  node "$ROOT_DIR/dist/cli/ai-team.js" install-codex --enable-mcp-apps
fi

echo
echo "Done! Fully quit and reopen Codex App to activate AI Team."
