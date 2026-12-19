#!/usr/bin/env bash
# Acceptance checks for sync.sh.
#
# Runs a temporary copy of the script against fixture skills and a throwaway
# HOME, so it never reads or writes a real harness config. It makes no network
# or provider calls.
#
# Usage: agents/test-sync.sh
set -uo pipefail

script_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

fail=0
ok() { printf 'ok   %s\n' "$*"; }
bad() { printf 'FAIL %s\n' "$*"; fail=1; }
expect() { if eval "$2"; then ok "$1"; else bad "$1"; fi; }

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export HOME="$tmp/home"
unset XDG_CONFIG_HOME
mkdir -p "$HOME"

# Fixture repository: the real script, fixture skills, one non-skill directory.
sync_dir="$HOME/agents"
sync="$sync_dir/sync.sh"
src="$sync_dir/skills"
mkdir -p "$src"
cp "$script_root/sync.sh" "$sync"
chmod +x "$sync"
for name in alpha beta gamma; do
  mkdir -p "$src/$name"
  printf '# %s\n' "$name" >"$src/$name/SKILL.md"
done
mkdir -p "$src/not-a-skill"
printf 'not a skill\n' >"$src/not-a-skill/README.md"

run() { "$sync" "$@"; }

targets=(.agents/skills .claude/skills .pi/agent/skills .config/opencode/skills)

# 1. Preview writes nothing.
run >"$tmp/preview"
expect "preview reports 12 pending links" 'grep -q "12 change(s) pending" "$tmp/preview"'
expect "preview writes nothing" '[[ ! -e "$HOME/.agents" ]]'

# 2. Apply links every skill into every harness.
run --apply >"$tmp/apply"
for target in "${targets[@]}"; do
  expect "links created in $target" \
    '[[ -L "$HOME/'"$target"'/alpha" && -L "$HOME/'"$target"'/beta" && -L "$HOME/'"$target"'/gamma" ]]'
done
expect "non-skill directory ignored" '[[ ! -e "$HOME/.agents/skills/not-a-skill" ]]'

# 3. Idempotence and drift detection.
expect "repeat run is a no-op" 'run | grep -q "already in sync"'
expect "--check passes when in sync" 'run --check >/dev/null'
rm "$HOME/.pi/agent/skills/beta"
expect "--check fails on drift" '! run --check >/dev/null'
run --apply >/dev/null
expect "apply repairs drift" '[[ -L "$HOME/.pi/agent/skills/beta" ]]'

# 4. --exclude unlinks the matched skills and can be reverted.
run --apply --exclude 'gam*' >/dev/null
expect "excluded skill unlinked everywhere" '[[ ! -L "$HOME/.agents/skills/gamma" && ! -L "$HOME/.config/opencode/skills/gamma" ]]'
expect "exclusion counts as drift" '! run --check >/dev/null'
expect "exclusion keeps other skills" '[[ -L "$HOME/.agents/skills/alpha" ]]'
run --apply >/dev/null
expect "unexcluded skill relinked" '[[ -L "$HOME/.agents/skills/gamma" ]]'

# 5. Links this repository owns are pruned; foreign links are not.
ln -s "$src/delta" "$HOME/.claude/skills/delta"
ln -s "../../.agents/skills/foreign-skill" "$HOME/.pi/agent/skills/foreign-skill"
ln -s "$tmp/elsewhere" "$HOME/.agents/skills/mine"
run --apply >"$tmp/prune"
expect "stale owned link pruned" '[[ ! -L "$HOME/.claude/skills/delta" ]]'
expect "prune is reported" 'grep -q "unlink: $HOME/.claude/skills/delta" "$tmp/prune"'
expect "foreign relative link kept" '[[ -L "$HOME/.pi/agent/skills/foreign-skill" ]]'
expect "foreign absolute link kept" '[[ -L "$HOME/.agents/skills/mine" ]]'

# 6. A relative link into this repository resolves as ours and is normalized.
rm "$HOME/.agents/skills/alpha"
ln -s "../../agents/skills/alpha" "$HOME/.agents/skills/alpha"
expect "relative owned link is drift" '! run --check >/dev/null'
run --apply >/dev/null
expect "relative owned link normalized" '[[ "$(readlink "$HOME/.agents/skills/alpha")" == "$src/alpha" ]]'

# 7. Real files and directories are never replaced.
rm "$HOME/.claude/skills/alpha"
mkdir "$HOME/.claude/skills/alpha"
expect "real directory with a skill name fails" '! run --apply 2>/dev/null'
expect "real directory left alone" '[[ -d "$HOME/.claude/skills/alpha" && ! -L "$HOME/.claude/skills/alpha" ]]'
expect "refusal leaves other links alone" '[[ -L "$HOME/.agents/skills/alpha" ]]'
rmdir "$HOME/.claude/skills/alpha"
run --apply >/dev/null
expect "recovers after the directory is removed" 'run --check >/dev/null'

# 8. The retired typo directory is emptied and removed.
mkdir -p "$HOME/.claude/skills,"
ln -s "$src/alpha" "$HOME/.claude/skills,/alpha"
run --apply >/dev/null
expect "legacy links unlinked" '[[ ! -L "$HOME/.claude/skills,/alpha" ]]'
expect "empty legacy directory removed" '[[ ! -d "$HOME/.claude/skills," ]]'
mkdir -p "$HOME/.claude/skills,"
: >"$HOME/.claude/skills,/notes"
run --apply >/dev/null
expect "legacy directory with foreign content kept" '[[ -f "$HOME/.claude/skills,/notes" ]]'

# 9. Option handling.
expect "unknown option rejected" '! run --bogus 2>/dev/null'
expect "--exclude without a value rejected" '! run --exclude 2>/dev/null'
expect "--apply with --check rejected" '! run --apply --check 2>/dev/null'
expect "--help exits zero" 'run --help >/dev/null'

# 10. A repository without skills says so and goes on with the external roots only.
mv "$src" "$sync_dir/skills.off"
expect "empty skills directory warns and goes on" 'run 2>&1 >/dev/null | grep -q "external roots only"'
expect "preview without skills exits zero" 'run >/dev/null 2>&1'
expect "preview changes nothing" '[[ -L "$HOME/.agents/skills/alpha" ]]'
mv "$sync_dir/skills.off" "$src"
expect "recovers once skills return" 'run --check >/dev/null'

# 11. External skill roots listed in external-skills.txt.
ext="$HOME/drive/skills"
mkdir -p "$ext/my-one" "$ext/my-two" "$ext/notes"
printf '# my-one\n' >"$ext/my-one/SKILL.md"
printf '# my-two\n' >"$ext/my-two/SKILL.md"
printf 'not a skill\n' >"$ext/notes/README.md"
printf '# external roots\n\n~/drive/skills\n' >"$sync_dir/external-skills.txt"
run --apply >"$tmp/ext"
expect "external skill linked in every target" \
  '[[ -L "$HOME/.agents/skills/my-one" && -L "$HOME/.claude/skills/my-one" && -L "$HOME/.pi/agent/skills/my-one" && -L "$HOME/.config/opencode/skills/my-one" ]]'
expect "external link points at the root" '[[ "$(readlink "$HOME/.claude/skills/my-one")" == "$ext/my-one" ]]'
expect "external link reported with its source" \
  'grep -q "link:   $HOME/.pi/agent/skills/my-two -> $ext/my-two" "$tmp/ext"'
expect "external non-skill directory ignored" '[[ ! -e "$HOME/.agents/skills/notes" ]]'
expect "external links count as in sync" 'run --check >/dev/null'
expect "repeat run is a no-op with externals" 'run | grep -q "already in sync"'

mkdir -p "$ext/my-three"
printf '# my-three\n' >"$ext/my-three/SKILL.md"
expect "skill added to a root is drift" '! run --check >/dev/null'
run --apply >/dev/null
expect "skill added to a root is linked" '[[ -L "$HOME/.agents/skills/my-three" ]]'
rm -rf "$ext/my-three"
run --apply >"$tmp/ext-prune"
expect "skill removed from a root is unlinked" \
  '[[ ! -L "$HOME/.agents/skills/my-three" && ! -L "$HOME/.claude/skills/my-three" ]]'
expect "external prune is reported" 'grep -q "unlink: $HOME/.claude/skills/my-three" "$tmp/ext-prune"'

ln -s "$ext/ghost" "$HOME/.agents/skills/ghost"
run --apply >/dev/null
expect "stale link into a root pruned" '[[ ! -L "$HOME/.agents/skills/ghost" ]]'

run --apply --exclude 'my-*' >/dev/null
expect "external exclude unlinks" '[[ ! -L "$HOME/.agents/skills/my-one" ]]'
expect "external exclusion is drift" '! run --check >/dev/null'
run --apply >/dev/null
expect "external skills return after exclude" '[[ -L "$HOME/.agents/skills/my-one" ]]'

mkdir -p "$ext/alpha"
printf '# alpha\n' >"$ext/alpha/SKILL.md"
expect "duplicate skill name fails loudly" '! run --apply 2>/dev/null'
expect "duplicate name changes nothing" '[[ "$(readlink "$HOME/.agents/skills/alpha")" == "$src/alpha" ]]'
rm -rf "$ext/alpha"

printf 'drive/skills\n' >"$sync_dir/external-skills.txt"
run >"$tmp/ext-rel" 2>"$tmp/ext-rel-err"
expect "relative root rejected" 'grep -q "relative external root" "$tmp/ext-rel-err"'
expect "relative root changes nothing" '[[ -L "$HOME/.agents/skills/my-one" ]]'

printf '~/drive/gone\n' >"$sync_dir/external-skills.txt"
run --apply >"$tmp/ext-gone" 2>"$tmp/ext-gone-err"
expect "missing root warns" 'grep -q "not available" "$tmp/ext-gone-err"'
expect "missing root is not fatal" 'run --check >/dev/null'
expect "missing root prunes nothing" '[[ -L "$HOME/.agents/skills/my-one" ]]'
rm "$sync_dir/external-skills.txt"
expect "links from an unlisted root are left behind" '[[ -L "$HOME/.agents/skills/my-one" ]]'
expect "unlisted root links do not fail --check" 'run --check >/dev/null'

# 12. Excluding every skill is a valid machine profile, not an error.
run --apply --exclude 'a*' --exclude 'b*' --exclude 'g*' >"$tmp/all-excluded"
expect "excluding every skill succeeds" '[[ $? -eq 0 ]]'
expect "excluding every skill unlinks all of them" '[[ ! -L "$HOME/.agents/skills/alpha" && ! -L "$HOME/.agents/skills/beta" ]]'
expect "exclude-all profile settles" 'run --exclude "a*" --exclude "b*" --exclude "g*" | grep -q "already in sync"'
run --apply >/dev/null
expect "skills return after full exclusion" '[[ -L "$HOME/.agents/skills/alpha" && -L "$HOME/.agents/skills/gamma" ]]'

printf '\n'
if ((fail)); then
  echo "RESULT: failures"
  exit 1
fi
echo "RESULT: all checks passed"
