#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DSH_BIN_ARG="${1:-${DSH_BIN:-}}"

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

echo "Building harness-team (DeepSeek Harness single-process plugin)..."
"$PKG_MGR" run build
"$PKG_MGR" run build:dsh-plugin

if [ -n "$DSH_BIN_ARG" ]; then
  node "$ROOT_DIR/dist/cli/ai-team.js" install-dsh --dsh "$DSH_BIN_ARG"
else
  node "$ROOT_DIR/dist/cli/ai-team.js" install-dsh
fi

echo
echo "Done! Fully quit and reopen DeepSeek Harness Desktop to activate harness-team."
