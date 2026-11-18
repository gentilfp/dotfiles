# Shared agent setup

`agents/` is the source of truth for personal skills. One Bash script,
`sync.sh`, links every skill in `skills/` into the skill directory of each
harness, so adding a skill is a one-step operation.

## Daily use

```sh
just agents-setup         # install missing tools and sync skills
just agents-sync          # apply skill links; no tool changes
just agents-sync-no-zoku  # same, but skip and unlink the zok-* skills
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
- Only symlinks that resolve into this repository's `skills/` directory are
  replaced or removed. A real file or directory with a skill's name is an
  error, never an overwrite; unrelated files, directories, and links are left
  alone.
- The script is idempotent and needs no Python, `uv`, or network access.

## Shared instructions

`sync.sh` manages skill links only. `AGENTS.md` holds the instruction block
shared by the global harness instruction files (`~/.codex/AGENTS.md`,
`~/.claude/CLAUDE.md`, `~/.pi/agent/AGENTS.md`,
`~/.config/opencode/AGENTS.md`) and is applied to them by hand on each machine.

## Zoku staged workflow

These are personal skills for Zoku projects, separate from any work setup.
Manually invoke one skill at a time with the same card identifier (for example, `ABC-12`):

```mermaid
flowchart TD
    A[Idea or task] --> B{Large or vague?}
    B -- Yes --> C[/zok-decompose/]
    C --> E[/zok-plan/]
    B -- No --> E
    E --> F[/zok-implement/]
    F --> G[/zok-test/]
    G -- FAILED --> F
    G -- PASSED --> H[/zok-close/]
    H --> I{Anything to learn?}
    I -- Yes --> J[/zok-retro/]
    I -- No --> K[Done]
    J --> K
```

When a bug's root cause is unknown, diagnose before planning:

```mermaid
flowchart TD
    A[Bug card] --> B[/zok-diagnose/]
    B --> C[diagnosis page]
    C --> D[/zok-plan/]
```

Board: Backlog (`backlog`) → Scoped (`scoped`) → In Progress (`doing`) → Review (`review`) → Done (`done`).

1. `zok-plan`: save the goal and acceptance criteria in the card description, and a grounded implementation brief in its prompt: code pointers, ordered changes, boundaries, and concrete verification. Move `backlog` to `scoped`; preserve later stages when replanning.
2. `zok-implement`: move to `doing`, build it, run checks, and save a short summary. Leave changes uncommitted; move to `review` when ready for testing.
3. `zok-test`: in a fresh session, check each acceptance criterion. PASSED stays in `review`; FAILED returns to `doing`. Blocked or incomplete validation stays in `review` with PENDING.
4. `zok-close`: require `review` and all validation passed on current artifacts, check evidence and Git state, enforce the commit policy, then move to `done`. Record hashes or an explicit no-commit reason. No push.

Failures return to `zok-implement`. The other skills are optional:

| Skill | Use when | Does | Input | Output | Next |
|---|---|---|---|---|---|
| `zok-decompose` | Idea too big for one card | Writes a spec and 3 to 7 ordered cards after approval | Project and idea | `Spec:` page, backlog cards | `zok-plan` on the first card |
| `zok-diagnose` | Bug with unknown cause | Reproduces, tests hypotheses, does not fix | Bug card, logs | `<ID> diagnosis` page | `zok-plan` on the same card |
| `zok-retro` | A card taught something | Proposes up to five setup updates, applies approved ones | Card | Retro note, small edits | None |
| `zok-orchestrate` | A planned card should run without you switching sessions | Uses the standing model profile (unless overridden), sequential workers, evidence gates, and bounded escalation | Planned card | Card in `done`, verified commit or no-commit reason | None |

Shared rules live in `skills/zok-plan/zok-common.md`. Runtime-specific
instructions (sub-agents, browser, reporting back, model tiers) live in
`skills/zok-plan/agent-runtime.md`; it is the only file to edit when the agent
runtime changes. Specs, diagnoses, and retros live in Zoku, not in project
repositories. Individually invoked stages do not delegate by default;
`zok-orchestrate` explicitly authorizes sequential stage workers.

For everyday orchestration, use `$zok-orchestrate ABC-12`. The runtime's
**Default orchestration profile** selects Pi/DeepSeek Flash at max for implement
and primary test, Codex/Terra at high for conditional independent checks,
Codex/Sol at medium for conditional advice, and OpenCode/DeepSeek Flash free
at max for Close. The current orchestrator stays unchanged (normally Sonnet).
Override only what differs in the prompt; unavailable choices never fall back
silently. App cards use the actual app route; content-only cards use saved
artifacts and authoritative sources. Content-only cards without repo changes
close with `no-commit`; repo-changing cards default to `commit-required`.

Existing skill symlinks pick up edits without relinking. Start a fresh session
for the next card (or reload skills where supported); an already-loaded skill
may remain in an active session's context. Run `just agents-sync` only when
installing or repairing links.

Not built yet: `zok-arena` (compare approaches for an uncertain design) and
`zok-parallel` (run independent cards in separate worktrees, merge one at a time).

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
