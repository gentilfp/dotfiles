#!/usr/bin/env bash
# Installs herdr-chat from my fork (github.com/gentilfp/herdr-chat, branch main) into the Herdr app.
#
#   herdr-app/chat.sh           install it, or update it when the fork's main moved
#   herdr-app/chat.sh --force   build and install it again, even with nothing new
#
# 'just sync' runs it. It builds from its own clone (~/.local/share/herdr-chat-fork), so a working
# copy in ~/code is never touched: only what is pushed to the fork's main is installed.
# --no-layout: layouts/fpg-herdr.json is versioned here. --no-subagents: CLAUDE.md and AGENTS.md stay as they are.
set -euo pipefail

FORK="https://github.com/gentilfp/herdr-chat.git"
APP_HOME="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
SHARE="${XDG_DATA_HOME:-$HOME/.local/share}"
SRC="$SHARE/herdr-chat-fork"
STAMP="$SHARE/herdr-chat/.fork-rev" # the fork's commit that is installed

force=0
case "${1:-}" in
  "") ;;
  --force) force=1 ;;
  -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "herdr-app/chat.sh: unknown argument: $1" >&2; exit 2 ;;
esac

[[ -d "$APP_HOME" ]] || { echo "  herdr-chat: no Herdr app here, skipped"; exit 0; }
for t in git node npm hc; do
  command -v "$t" >/dev/null || { echo "  ! herdr-chat: $t is not on PATH" >&2; exit 1; }
done
# The installer writes down the node and the agents it finds on PATH. The real folder first, not mise's
# shims: a shim would run each project's own node version.
PATH="$(dirname "$(node -p process.execPath)"):$PATH"

if [[ -d "$SRC/.git" ]]; then git -C "$SRC" fetch --quiet origin main
else git clone --quiet --branch main "$FORK" "$SRC"; fi
rev="$(git -C "$SRC" rev-parse origin/main)"

if (( ! force )) && [[ -f "$APP_HOME/mods/chat/main.js" && "$(cat "$STAMP" 2>/dev/null)" == "$rev" ]]; then
  echo "  ok herdr-chat (fork, ${rev:0:7})"
  exit 0
fi

echo "  herdr-chat: installing ${rev:0:7} from the fork"
git -C "$SRC" checkout --quiet --force --detach "$rev"
out="$(mktemp -d)"
trap 'command rm -rf "$out"' EXIT
(cd "$SRC" && npm ci --ignore-scripts --no-audit --no-fund --loglevel=error && node scripts/build.mjs --out "$out")
sh "$SRC/install.sh" --from "$out" --app --no-layout --no-subagents
echo "$rev" >"$STAMP"
echo "  ok herdr-chat (fork, ${rev:0:7})"
