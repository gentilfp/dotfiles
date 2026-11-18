# Shared Zoku rules

Skills are installed together. Resolve links relative to the skill directory.

## Start

- Require a `PREFIX-NUMBER` card identifier; ask if missing.
- Use the prefix as `project` and fetch the card with Zoku MCP `get_card`. Stop on failure. Never guess a project or create a new card.
- Stop on a `done` card unless asked to continue.
- Read repository instructions and Git state. Keep unrelated changes untouched.

## Board lifecycle

| Column | API status | Move here when |
|---|---|---|
| Backlog | `backlog` | A card is created, before planning |
| Scoped | `scoped` | `zok-plan` saves a complete plan |
| In Progress | `doing` | Implementation starts or validation fails |
| Review | `review` | Implementation and its checks are ready for `zok-test`; stay here after validation passes |
| Done | `done` | `zok-close` verifies current validation and the commit policy, then closes (a commit is not always required) |

Use Zoku MCP `update_card` for transitions. Pass `expectedStatus` with the status just read; on a mismatch, reread and stop rather than overwrite another worker's move. Save the summary and status together when handing off. A blocked stage stays in its current column with the blocker recorded; it never advances on an unrun check. Diagnosis and retros do not move cards.

## Card fields

- `description`: the business side. A one-line goal plus acceptance criteria.
- `prompt`: a focused implementation brief with grounded code pointers, ordered changes, boundaries, and concrete verification. Follow `zok-plan` for its structure and sizing.
- `summary`: a short result. First line is `Validation: PENDING`, `PASSED`, or `FAILED`.

Keep fields concise, but do not sacrifice execution-critical detail for brevity. Descriptions and summaries stay short; prompts must be detailed enough for an agent without the planning conversation. No transcripts, no file dumps, no repeated context. Aim for summaries under 2,000 characters, check the actual field limit before saving, and link detailed evidence instead of copying reports. Preserve still-current batch results and decisions when updating a summary; cache unchanged prompts/pages and refresh after mutations.

## Pages and notes

- `<PROJECT-NUMBER> diagnosis`: a page from `zok-diagnose`, read by `zok-plan`.
- `Spec: <idea>`: a page from `zok-decompose`.
- Retro reports are notes from `zok-retro`.

Keep this state in Zoku, not in project repositories.

## Commit policy

Resolve and state the policy before Close; explicit user restrictions always win:

- `no-commit`: no Git writes, including staging/amending. Default for content/page-only cards with no repository changes. Verify the saved artifact and record a no-commit reason. An explicit no-commit request also permits leaving approved repository changes uncommitted.
- `commit-allowed`: a local commit of approved card files is permitted, not required when there is nothing appropriate to commit.
- `commit-required`: default for cards that change repository files. Require a verified commit containing the tested card changes; never create empty commits or include unrelated files.

Record starting HEAD and index/worktree state, plus approved file scope. Compare final HEAD, all new commits and paths, and index/worktree; `git log -1` or a clean tree alone is insufficient. Unexpected commits are incidents, not permission to undo user work. No policy authorizes a push.

## Working rules

- These are personal projects with few users. Good enough means the happy path works and nothing obvious broke; it never permits acceptance-criterion violations or material contradictions to pass. Blocked, waived, unrun, or unsupported checks are not passed.
- Never push, start a new branch or worktree, or run destructive Git (`reset --hard`, `clean`, `checkout .`) on changes you did not make. Only `zok-close` commits, and only the card's files. Workers do not start other workers.
- Back every claim with evidence: `file:line`, command output, a test result, or a user decision. "No issue found" is a valid result.
- How to run other agents, drive a browser, and report back lives in [agent runtime](agent-runtime.md). Skills name a model tier (judgment, checklist, or mechanical), never a runtime or a model ID.
