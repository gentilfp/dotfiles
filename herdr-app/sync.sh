#!/usr/bin/env bash
# Compares this machine's Herdr app (~/.config/herdr-app) with dotfiles/herdr-app.
#
#   herdr-app/sync.sh          report what differs (exit 1 when something needs doing)
#   herdr-app/sync.sh --link   create/refresh ONLY the Herdr app symlinks (backs up real files)
#
# It reports:
#   - versioned files that are not linked into the Herdr home (fix: just herdr-link);
#   - third-party packages from third-party.json that are missing here (an agent installs them);
#   - mods and layouts here that nobody tracks: a new third-party mod to add to third-party.json,
#     or a mod or layout of your own to move into dotfiles.
# Without --link, it changes nothing.
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOME_APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
MANIFEST="$REPO/third-party.json"
LINK_ONLY=0
problems=0

for arg in "$@"; do
  case "$arg" in
    --link) LINK_ONLY=1 ;;
    -h|--help) sed -n '2,12p' "$0" | sed 's/^#//'; exit 0 ;;
    *) echo "herdr-app/sync.sh: unknown argument: $arg" >&2; exit 2 ;;
  esac
done

say()  { printf '  %s\n' "$*"; }
bad()  { printf '  ! %s\n' "$*"; problems=$((problems+1)); }

shopt -s nullglob

link_one() {
  local src="$1" dst="$2"
  mkdir -p "$(dirname "$dst")" || { bad "failed to create dir for ${dst/#$HOME/~}"; return 1; }
  if [[ -L "$dst" ]]; then
    if [[ "$(readlink "$dst")" == "$src" ]]; then
      say "ok ${dst/#$HOME/~} (already linked)"
      return 0
    fi
    command rm -f "$dst" || { bad "failed to replace symlink ${dst/#$HOME/~}"; return 1; }
  elif [[ -e "$dst" ]]; then
    local bak="$dst.bak-$(date +%Y%m%d%H%M%S)"
    command mv "$dst" "$bak" || { bad "failed to back up ${dst/#$HOME/~}"; return 1; }
    say "backed up ${dst/#$HOME/~} -> ${bak/#$HOME/~}"
  fi
  ln -s "$src" "$dst" || { bad "failed to link ${dst/#$HOME/~}"; return 1; }
  say "linked ${dst/#$HOME/~} -> ${src/#$HOME/~}"
}

if (( LINK_ONLY )); then
  echo "Linking Herdr app files"
  for f in keys.json settings.json; do link_one "$REPO/$f" "$HOME_APP/$f"; done
  for f in "$REPO"/layouts/*.json; do link_one "$f" "$HOME_APP/layouts/$(basename "$f")"; done
  for d in "$REPO"/mods/*/; do d="${d%/}"; link_one "$d" "$HOME_APP/mods/$(basename "$d")"; done
  (( problems == 0 ))
  exit $?
fi

command -v jq >/dev/null || { echo "herdr-app/sync.sh: jq is needed" >&2; exit 2; }
[[ -d "$HOME_APP" ]] || { echo "herdr-app/sync.sh: no Herdr app home at $HOME_APP (open the app once)"; exit 1; }
[[ -f "$HOME_APP/installed.json" ]] || { echo "herdr-app/sync.sh: no installed.json (open the app once)"; exit 1; }

shipped() { jq -e --arg k "$1" 'has($k)' "$HOME_APP/installed.json" >/dev/null; }
tracked_mod() { jq -e --arg m "$1" '[.packages[].mods[]] + .ignore | index($m) != null' "$MANIFEST" >/dev/null; }

echo "Versioned files"
check_link() {
  local src="$1" dst="$2"
  if [[ -L "$dst" && "$(readlink "$dst")" == "$src" ]]; then say "ok ${dst/#$HOME/~}"
  elif [[ -e "$dst" ]]; then bad "${dst/#$HOME/~} is not linked to dotfiles (run: just herdr-link)"
  else bad "${dst/#$HOME/~} missing (run: just herdr-link)"; fi
}
for f in keys.json settings.json; do check_link "$REPO/$f" "$HOME_APP/$f"; done
for f in "$REPO"/layouts/*.json; do check_link "$f" "$HOME_APP/layouts/$(basename "$f")"; done
for d in "$REPO"/mods/*/; do d="${d%/}"; check_link "$d" "$HOME_APP/mods/$(basename "$d")"; done

echo "Third-party packages"
while IFS= read -r id; do
  missing=$(jq -r --arg id "$id" '.packages[] | select(.id == $id) | .mods[]' "$MANIFEST" |
    while IFS= read -r m; do [[ -e "$HOME_APP/mods/$m" ]] || printf '%s ' "$m"; done)
  if [[ -z "$missing" ]]; then say "ok $id"
  else bad "$id is missing here (mods: $missing) - install: $(jq -r --arg id "$id" '.packages[] | select(.id == $id) | .install' "$MANIFEST")"; fi
done < <(jq -r '.packages[].id' "$MANIFEST")

echo "Untracked on this machine"
found=0
for d in "$HOME_APP"/mods/*; do
  [[ -e "$d" ]] || continue
  m=$(basename "$d")
  shipped "$m" && continue
  [[ -e "$REPO/mods/$m" ]] && continue
  tracked_mod "$m" && continue
  hint=""
  if [[ -L "$d" ]]; then
    origin=$(git -C "$(readlink "$d")" remote get-url origin 2>/dev/null || true)
    [[ -n "$origin" ]] && hint=" (a link into a clone of $origin)"
  fi
  bad "mod $m$hint: add it to third-party.json, move it into dotfiles/herdr-app/mods, or list it in \"ignore\""
  found=1
done
for f in "$HOME_APP"/layouts/*.json; do
  [[ -e "$f" ]] || continue
  n=$(basename "$f" .json)
  shipped "layout:$n" && continue
  [[ -e "$REPO/layouts/$n.json" ]] && continue
  jq -e --arg n "layout:$n" '.ignore | index($n) != null' "$MANIFEST" >/dev/null && continue
  bad "layout $n: move it into dotfiles/herdr-app/layouts, or list \"layout:$n\" in \"ignore\""
  found=1
done
(( found )) || say "nothing"

echo
if (( problems )); then echo "$problems thing(s) to do. See dotfiles/herdr-app/README.md."; exit 1; fi
echo "Herdr app in sync."
