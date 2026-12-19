#!/usr/bin/env bash
# Link every skill in skills/, and every skill inside each external root listed
# in external-skills.txt, into each harness skill directory.
#
#   sync.sh                             preview changes
#   sync.sh --apply                     create and refresh links
#   sync.sh --check                     preview; exit 1 when links have drifted
#   sync.sh --apply --exclude 'zok-*'   skip skills matching GLOB; repeatable
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source_dir="$root/skills"
external_file="$root/external-skills.txt"
config_home="${XDG_CONFIG_HOME:-$HOME/.config}"

targets=(
  "$HOME/.agents/skills"
  "$HOME/.claude/skills"
  "$HOME/.pi/agent/skills"
  "$config_home/opencode/skills"
)
# Typo directory created by the retired linker; removed when it only holds our links.
legacy_dir="$HOME/.claude/skills,"

usage() {
  cat <<'EOF'
Usage: sync.sh [--apply] [--check] [--exclude GLOB]...

  --apply          create and refresh skill links; without it nothing is written
  --check          exit nonzero when the links have drifted from this repository
  --exclude GLOB   skip skills matching GLOB and unlink them if linked; repeatable
EOF
}

apply=0
check=0
excludes=()

while (($#)); do
  case "$1" in
    --apply) apply=1 ;;
    --check) check=1 ;;
    --exclude)
      shift
      if (($# == 0)); then
        echo "sync.sh: --exclude needs a GLOB" >&2
        exit 2
      fi
      excludes+=("$1")
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "sync.sh: unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
  shift
done

if ((apply && check)); then
  echo "sync.sh: use either --apply or --check, not both" >&2
  exit 2
fi

shopt -s nullglob

# Desired skills, as parallel arrays: names[i] is linked from sources[i].
names=()
sources=()

source_for() {
  local wanted="$1" index
  for ((index = 0; index < ${#names[@]}; index++)); do
    if [[ "${names[index]}" == "$wanted" ]]; then
      printf '%s\n' "${sources[index]}"
      return 0
    fi
  done
  return 1
}

is_desired() { source_for "$1" >/dev/null; }

add_skill() {
  local name="$1" path="$2" pattern
  for pattern in ${excludes[@]+"${excludes[@]}"}; do
    if [[ "$name" == $pattern ]]; then
      return 0
    fi
  done
  if is_desired "$name"; then
    printf 'sync.sh: skill name "%s" is provided by both %s and %s\n' \
      "$name" "$(source_for "$name")" "$path" >&2
    exit 1
  fi
  names+=("$name")
  sources+=("$path")
}

repo_skills=0
for dir in "$source_dir"/*/; do
  name="${dir%/}"
  name="${name##*/}"
  [[ -f "$dir/SKILL.md" ]] || continue
  repo_skills=$((repo_skills + 1))
  add_skill "$name" "$source_dir/$name"
done

if ((repo_skills == 0)); then
  echo "sync.sh: no skills under $source_dir; external roots only" >&2
fi

# External roots: one absolute or ~/ path per line in external-skills.txt.
# Blank lines and # comments are ignored. Every immediate subdirectory of a
# root that has a SKILL.md is linked, and links pointing into a listed root
# belong to this script, so adding, renaming or removing a skill inside the
# root is picked up by the next --apply.
external_roots=()

if [[ -f "$external_file" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%%#*}"
    line="${line#"${line%%[![:space:]]*}"}"
    line="${line%"${line##*[![:space:]]}"}"
    [[ -n "$line" ]] || continue
    case "$line" in
      "~") line="$HOME" ;;
      "~/"*) line="$HOME/${line#\~/}" ;;
    esac
    if [[ "$line" != /* ]]; then
      printf 'sync.sh: %s: ignoring relative external root "%s"; use an absolute or ~/ path\n' \
        "${external_file##*/}" "$line" >&2
      continue
    fi
    line="${line%/}"
    duplicate=0
    for existing in ${external_roots[@]+"${external_roots[@]}"}; do
      if [[ "$existing" == "$line" ]]; then
        duplicate=1
        break
      fi
    done
    if ((duplicate == 0)); then
      external_roots+=("$line")
    fi
  done <"$external_file"
fi

for ext_root in ${external_roots[@]+"${external_roots[@]}"}; do
  if [[ ! -d "$ext_root" ]]; then
    printf 'sync.sh: external skill root not available, skipped: %s\n' "$ext_root" >&2
    continue
  fi
  for dir in "$ext_root"/*/; do
    name="${dir%/}"
    name="${name##*/}"
    [[ -f "$dir/SKILL.md" ]] || continue
    add_skill "$name" "$ext_root/$name"
  done
done

# Print the absolute path a symlink points at, resolving relative targets
# against the link's own directory.
resolved_link() {
  local link="$1" raw dir
  raw="$(readlink "$link")" || return 1
  if [[ "$raw" == /* ]]; then
    printf '%s\n' "$raw"
    return 0
  fi
  dir="$(cd "$(dirname "$link")" 2>/dev/null && cd "$(dirname "$raw")" 2>/dev/null && pwd)" || return 1
  printf '%s\n' "$dir/$(basename "$raw")"
}

# True when a resolved link points into this repository's skills directory or
# into an available external root, which means sync.sh created it and may
# remove it again.
owned_link() {
  local resolved="$1" ext
  if [[ "$resolved" == "$source_dir"/* ]]; then
    return 0
  fi
  for ext in ${external_roots[@]+"${external_roots[@]}"}; do
    if [[ -d "$ext" && "$resolved" == "$ext"/* ]]; then
      return 0
    fi
  done
  return 1
}

kinds=()
paths=()
link_sources=()

plan() {
  kinds+=("$1")
  paths+=("$2")
  link_sources+=("$3")
}

for target in "${targets[@]}"; do
  if [[ -d "$target" ]]; then
    for entry in "$target"/*; do
      [[ -L "$entry" ]] || continue
      resolved="$(resolved_link "$entry")" || continue
      owned_link "$resolved" || continue
      name="${entry##*/}"
      if is_desired "$name" && [[ "$(readlink "$entry")" == "$(source_for "$name")" ]]; then
        continue
      fi
      plan unlink "$entry" ""
    done
  fi

  for ((index = 0; index < ${#names[@]}; index++)); do
    name="${names[index]}"
    dest="$target/$name"
    if [[ -L "$dest" && "$(readlink "$dest")" == "${sources[index]}" ]]; then
      continue
    fi
    if [[ -e "$dest" && ! -L "$dest" ]]; then
      echo "sync.sh: $dest exists and is not a symlink; move it aside and re-run" >&2
      exit 1
    fi
    plan link "$dest" "${sources[index]}"
  done
done

if [[ -d "$legacy_dir" ]]; then
  leftovers=0
  for entry in "$legacy_dir"/*; do
    if [[ -L "$entry" ]] && resolved="$(resolved_link "$entry")" && owned_link "$resolved"; then
      plan unlink "$entry" ""
    else
      leftovers=1
    fi
  done
  if ((leftovers == 0)); then
    plan rmdir "$legacy_dir" ""
  fi
fi

count=${#kinds[@]}
index=0
while ((index < count)); do
  kind="${kinds[index]}"
  path="${paths[index]}"
  case "$kind" in
    link)
      printf 'link:   %s -> %s\n' "$path" "${link_sources[index]}"
      if ((apply)); then
        mkdir -p -- "${path%/*}"
        rm -f -- "$path"
        ln -s "${link_sources[index]}" "$path"
      fi
      ;;
    unlink)
      printf 'unlink: %s\n' "$path"
      if ((apply)); then
        rm -f -- "$path"
      fi
      ;;
    rmdir)
      printf 'rmdir:  %s\n' "$path"
      if ((apply)); then
        rmdir -- "$path" 2>/dev/null || true
      fi
      ;;
  esac
  index=$((index + 1))
done

if ((count == 0)); then
  echo "Skills already in sync."
  exit 0
fi
if ((apply)); then
  echo "$count change(s) applied"
  exit 0
fi
echo "$count change(s) pending; re-run with --apply"
if ((check)); then
  exit 1
fi
