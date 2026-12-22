#!/bin/bash
# Claude Code statusLine in the MOSS palette. Reads the statusLine JSON on stdin; needs jq and truecolor.
#
#   line 1, where:   ticket (a link to Jira) · repo · branch · +added -removed · new files · unpushed commits
#   line 2, engine:  model and effort · context bar · 5h limit and its reset · 7d limit (from 50%) · Herdr terminal id
#
# Also runs as /bin/sh on macOS (bash in POSIX mode), so no process substitution.
# Quiet by default: ochre means look soon, red means look now.
input=$(cat)

# Orca reads the same JSON (its usage panel).
orca_hook="$HOME/.orca/agent-hooks/claude-statusline.sh"
[ -f "$orca_hook" ] && printf '%s\n' "$input" | /bin/sh "$orca_hook" >/dev/null 2>&1

eval "$(printf '%s' "$input" | jq -r '
  def pct: if . == null then "" else floor end;
  @sh "DIR=\(.workspace.current_dir // .cwd // "")",
  @sh "MODEL=\(.model.display_name // .model.id // "?")",
  @sh "EFFORT=\(.effort.level // "")",
  @sh "CTX=\(.context_window.used_percentage // 0 | floor)",
  @sh "H5=\(.rate_limits.five_hour.used_percentage | pct)",
  @sh "H5_AT=\(.rate_limits.five_hour.resets_at // "")",
  @sh "D7=\(.rate_limits.seven_day.used_percentage | pct)"')"
[ -n "$DIR" ] || DIR=$PWD

JIRA="https://storyblok.atlassian.net/browse"
R=$'\033[0m' B=$'\033[1m'
fg() { printf '\033[38;2;%d;%d;%dm' "0x${1:0:2}" "0x${1:2:2}" "0x${1:4:2}"; }
bg() { printf '\033[48;2;%d;%d;%dm' "0x${1:0:2}" "0x${1:2:2}" "0x${1:4:2}"; }
TEXT=$(fg D7D9D2) MUTED=$(fg 868883) FAINT=$(fg 4B5147) MOSS=$(fg 7E9273) OCHRE=$(fg B69A64) RED=$(fg C06B63) BLUE=$(fg 6C8D94)
PILL=$(bg 2A3527)
# level <percent> <ochre from> <red from>
level() { if [ "$1" -ge "$3" ]; then printf %s "$RED"; elif [ "$1" -ge "$2" ]; then printf %s "$OCHRE"; else printf %s "$MOSS"; fi; }

# ── Line 1 ──
branch="" ahead=0 new=0 added=0 removed=0 repo=""
if common=$(git -C "$DIR" rev-parse --path-format=absolute --git-common-dir 2>/dev/null); then
  repo=$(basename "${common%/.git}") # a worktree's main repository
  while IFS= read -r l; do
    case "$l" in
      "# branch.head "*) branch=${l#"# branch.head "} ;;
      "# branch.oid "*) oid=${l#"# branch.oid "} ;;
      "# branch.ab "*) ahead=${l#*+}; ahead=${ahead%% *} ;;
      "? "*) new=$((new + 1)) ;;
    esac
  done <<EOF
$(git --no-optional-locks -C "$DIR" status --porcelain=v2 --branch 2>/dev/null)
EOF
  [ "$branch" = "(detached)" ] && branch=${oid:0:8}
  stat=$(git --no-optional-locks -C "$DIR" diff --shortstat HEAD 2>/dev/null)
  [[ $stat =~ ([0-9]+)\ insertion ]] && added=${BASH_REMATCH[1]}
  [[ $stat =~ ([0-9]+)\ deletion ]] && removed=${BASH_REMATCH[1]}
fi

ticket=""
for s in "$branch" "${DIR##*/}"; do
  if [[ $s =~ (SHAPE|MNT|SBD|shape|mnt|sbd)-[0-9]+ ]]; then
    ticket=$(printf %s "${BASH_REMATCH[0]}" | tr a-z A-Z); break
  fi
done

case "$DIR" in "$HOME") place="~" ;; *) place=${DIR##*/} ;; esac
if [ -n "$ticket" ]; then
  one="$PILL$B$TEXT "$'\033]8;;'"$JIRA/$ticket"$'\033\\'"$ticket"$'\033]8;;\033\\'" $R"
else
  one="$PILL$B$TEXT ${repo:-$place} $R"
fi
if [ -n "$repo" ]; then
  [ -n "$ticket" ] && one+="  $MUTED$repo$R"
  [ ${#branch} -gt 44 ] && branch="${branch:0:43}…"
  one+="  $MOSS$branch$R"
  [ $((added + removed)) -gt 0 ] && one+="  ${MOSS}+$added $RED-$removed$R"
  [ "$new" -gt 0 ] && one+="  $OCHRE$new new$R"
  [ "$ahead" -gt 0 ] && one+="  $OCHRE↑$ahead to push$R"
fi

# ── Line 2 ──
two="$TEXT$MODEL$R"
[ -n "$EFFORT" ] && two+=" $MUTED$EFFORT$R"

c=$(level "$CTX" 60 80) full=$(((CTX + 5) / 10)) bar="" rest=""
[ "$full" -gt 10 ] && full=10
for ((i = 0; i < 10; i++)); do [ $i -lt $full ] && bar+="━" || rest+="━"; done
two+="  $c$bar$FAINT$rest $c$CTX%$R ${MUTED}ctx$R"

if [ -n "$H5" ]; then
  two+="  $(level "$H5" 70 90)$H5%$R ${MUTED}5h$R"
  [ -n "$H5_AT" ] && two+=" ${MUTED}until $(date -r "$H5_AT" +%H:%M 2>/dev/null || date -d "@$H5_AT" +%H:%M)$R"
fi
[ -n "$D7" ] && [ "$D7" -ge 50 ] && two+="  $(level "$D7" 70 90)$D7%$R ${MUTED}7d$R"
[ -n "$HC_TERMINAL_ID" ] && two+="  $BLUE$HC_TERMINAL_ID$R"

printf '%s\n%s\n' "$one" "$two"
