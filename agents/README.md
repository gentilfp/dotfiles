# Shared agent setup

`agents/` is the source of truth for personal skills. One Bash script,
`sync.sh`, links every skill in `skills/`, and every skill inside each root
listed in `external-skills.txt`, into the skill directory of each harness, so
adding a skill is a one-step operation.

## Daily use

```sh
just agents-setup         # install missing tools and sync skills
just agents-sync          # apply skill links; no tool changes
just agents-sync-no-zoku  # same, with --exclude 'zok-*' (no zok-* skills are left; kept for old links)
just agents-check         # exit nonzero if skill links have drifted
```

## Skills

| | |
|---|---|
| Source | `skills/<name>/SKILL.md` |
| Installed into | `~/.agents/skills` (Codex), `~/.claude/skills` (Claude Code), `~/.pi/agent/skills` (Pi), `${XDG_CONFIG_HOME:-~/.config}/opencode/skills` (OpenCode) |

Claude Code does not read the shared `~/.agents` directory, so its own
directory receives the same links. Every installed skill is a symlink back
into this repository, so harnesses always read the current file.

```sh
./agents/sync.sh                                           # preview
./agents/sync.sh --apply                                   # create and refresh links
./agents/sync.sh --check                                   # exit 1 when links drifted
./agents/sync.sh --apply --exclude 'zok-*'  # per-machine skill set
```

Behaviour:

- Add a skill: create `skills/<name>/SKILL.md`, run `--apply`.
- Remove or rename one: the next `--apply` unlinks it from every harness.
- Only symlinks that resolve into this repository's `skills/` directory or into
  a listed external root are replaced or removed. A real file or directory with
  a skill's name is an error, never an overwrite; unrelated files, directories,
  and links are left alone.
- A skill name must be unique across `skills/` and every external root; a clash
  fails before anything is written.
- `--exclude` applies to external skills too, and excluding every skill is a
  valid profile: it unlinks them instead of failing.
- The script is idempotent and needs no Python, `uv`, or network access.

## External skills

Skills that live outside this repository are listed by *root* in
`agents/external-skills.txt`, one absolute or `~/` path per line. Every
immediate subdirectory of a root with a `SKILL.md` is linked by name, so adding
or renaming a skill inside the root needs no edit to the list.

```sh
# agents/external-skills.txt
~/Library/CloudStorage/GoogleDrive-.../personal-workspace/ai-skills
```

- Links into a listed root belong to `sync.sh`: when a skill disappears from the
  root, the next `--apply` unlinks it everywhere.
- Removing a root from the list leaves its links behind, because they are no
  longer owned. Delete those by hand.
- A root that is not mounted (for example Google Drive before login) is reported
  on stderr and skipped; `--apply` and `--check` still succeed.
- Relative paths in the list are rejected with a warning; the working directory
  of the caller is never used.

Current external roots: the personal workspace skills in `ai-skills/` on Google
Drive, and `~/labs-atlas/_system/ai-skills`, where every skill of mine now lives
with the `fpg-` prefix (`fpg-plan`, `fpg-wrap-up`, `fpg-learn` and the rest; index
in its `README.md`). Those links are absolute, so they break while Drive is not
mounted. `skills/` in this repository holds no skill today; `sync.sh` says so
and goes on with the external roots only.

## Shared instructions

`sync.sh` manages skill links only. `AGENTS.md` holds the instruction block
shared by the global harness instruction files (`~/.codex/AGENTS.md`,
`~/.claude/CLAUDE.md`, `~/.pi/agent/AGENTS.md`,
`~/.config/opencode/AGENTS.md`) and is applied to them by hand on each machine.

## Ticket workflow (fpg skills)

The staged ticket skills that used to live in `skills/` (plan, implement, test,
close, orchestrate, diagnose, decompose, retro) moved to
`~/labs-atlas/_system/ai-skills` as `fpg-*` skills, merged with the work ones. The
same skills run in every environment; an environment file holds the tracker,
repos, delivery and remote-write rules. For Zoku projects that is
`~/labs-atlas/_system/kitchen/environments/labs/environment.md`. The kitchen bots
that run the skills in Orca groups are described in `~/labs-atlas/_system/kitchen/README.md`.

Existing skill symlinks pick up edits without relinking. Start a fresh session
for the next card (or reload skills where supported); an already-loaded skill
may remain in an active session's context. Run `just agents-sync` only when
installing or repairing links.

## First machine / another computer

```sh
git clone <your-dotfiles-remote> ~/Developer/dotfiles
cd ~/Developer/dotfiles
./install.sh
```

For an existing machine with the harnesses and Node.js installed:

```sh
git pull --ff-only
just agents-setup
```

For subsequent changes, edit files here, review and commit them, push, then
run `git pull --ff-only && just agents-sync` on the other computer.
`just update` also refreshes Homebrew packages and reapplies the links.
Git is the synchronization mechanism; no background process auto-commits or
overwrites unpushed work. Machine-specific models, projects, permissions,
credentials, and MCP settings stay in their current local files.

Setup installs missing CodeGraph 1.6.0 via npm; it preserves existing
installations. OpenCode comes from Homebrew. These are tested
baselines, not an enforced cross-machine binary lock. Upgrade deliberately and
re-run setup/check. Skill contents are pinned in Git.

## Authentication and projects

Authenticate Zoku separately in each harness after restart:

- Codex: `codex mcp login zoku` (or the desktop MCP settings).
- Claude Code: `/mcp`, select Zoku and authenticate.
- Pi: `/mcp`, select Zoku and authenticate through the adapter.
- OpenCode: `opencode mcp auth zoku`.

Never commit tokens or copy OAuth databases between computers. Configure the
servers in each harness and leave machine-local settings as they are: Zoku is
the HTTP server `https://zoku-app.com/api/mcp`, CodeGraph is the stdio command
`codegraph serve --mcp`.

Run `codegraph init` once inside each code repository you want indexed. Leave
the default daemon enabled so simultaneous harnesses share an index writer.
Do not synchronize `.codegraph/` indexes through Git or a cloud drive.

## Verification

```sh
bash -n agents/sync.sh agents/setup.sh
./agents/test-sync.sh
./agents/sync.sh --check
just agents-check
```

`test-sync.sh` runs the real script against fixture skills and a throwaway
`HOME`: preview, apply, idempotence, drift, `--exclude`, pruning, relative
links, refusals, the retired typo directory, and option handling. It makes no
network calls and never touches a real harness config.

`--check` is dry: it prints the pending links and exits 1 when a skill is
missing from a harness or a link drifted. It creates nothing.
