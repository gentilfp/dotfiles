---
name: zok-close
description: Final evidence and Git-policy check, optional local commit, and close for one named Zoku card after validation passes. Does not push.
argument-hint: "<PROJECT-NUMBER> [extra instructions]"
disable-model-invocation: true
---

# Zoku Close

Invoking this skill authorizes closing after validation and, only when the commit policy permits it, a local commit of the card's files. An explicit no-commit instruction always wins. It never authorizes a push.

Read [shared rules](../zok-plan/zok-common.md) and follow Start, including Commit policy.

1. Require `review`, first summary line `Validation: PASSED`, and evidence that all required scenarios passed on the current artifacts. Unresolved acceptance failures, missing/blocked/waived checks, or edits after testing stop closure; name the stage needed next. Do not rewrite the deliverable or repair defects yourself.
2. Read the supplied run baseline (starting HEAD, index/worktree, approved file scope, external revisions). Also capture HEAD and index/worktree immediately before your own actions. If no run baseline was supplied, establish the current state without claiming attribution for earlier commits. Recompute the Tester's repository fingerprint with its recorded method when present, and inspect diffs and external-artifact revisions against tested evidence. Leave unrelated changes untouched and unstaged. A combined commit is fine when every file is in the approved scope; ask only about unrelated files or secrets. Do not rerun tests unless the tested revision is stale or the tree changed since testing.
3. Apply the explicit policy, or the shared default:
   - **`no-commit`:** no Git writes—no stage, commit, amend, or index cleanup. For a page-only card, confirm the saved external artifact and test evidence. If repository changes are required but uncommitted, leave them as instructed and record their paths; do not invent a commit requirement.
   - **`commit-allowed`:** commit only approved card-related changes if present; otherwise record why no new commit was needed.
   - **`commit-required`:** commit only approved card-related changes. Require a verified card commit; if an appropriate already-existing commit contains the tested changes, inspect and record it instead of making an empty commit. If no card changes or appropriate commit exist, stop on the discrepancy.
   Under `commit-allowed` or `commit-required`, every commit you create must start its message with the card identifier exactly as written in step 1—for example `ZOK-42: fix parser drift`—followed by a short imperative summary. Never omit or respell the identifier. When you inspect an existing commit instead of creating one, record whether its message carries the identifier.
   Never use blanket staging or include unrelated files. Never make an empty commit to satisfy a workflow rule.
4. Verify your actions: inspect new commits and their paths, that each new commit message starts with the card identifier, final HEAD and index/worktree, and external artifacts. Under `no-commit`, HEAD and index must match your pre-close baseline; compare the run baseline too when supplied. A clean tree alone does not prove no commit occurred. Unexpected changes stop closure; report them without reverting user work.
5. In one guarded `update_card` call, preserve a short result and evidence pointers, add commit hash(es) or `No commit: <policy and reason>`, and move to `done`. Do not copy the full Tester report. If this fails after a commit, report the commit and failed transition; do not recommit blindly.
6. Send your terminal report: identifier, status, policy, hash(es) with their identifier-prefixed messages or the no-commit reason, evidence checked, and unresolved non-blocking notes. Stop.

Do not push, open a pull request, change acceptance criteria, or count waived/unrun checks as passed. On failure, say what succeeded and what remains.
