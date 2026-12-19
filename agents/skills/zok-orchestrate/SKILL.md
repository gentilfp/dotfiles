---
name: zok-orchestrate
description: Orchestrate one planned Zoku card through implement, independent testing, and close with sequential workers. Does not push.
argument-hint: "<PROJECT-NUMBER> [extra instructions]"
disable-model-invocation: true
---
# Zoku Orchestrate

Own coordination and evidence, not implementation, testing, or closing. Invoking this skill authorizes sequential stage workers and the bounded checks below. The default worker uses the orchestrator's agent with that agent's host default model; explicit user overrides win.

Read [shared rules](../zok-plan/zok-common.md) and follow Start. Read [agent runtime](../zok-plan/agent-runtime.md), especially "Stage workers". Higher-priority host instructions govern tool use. If worker tools are unavailable, use the bounded recovery there, then stop and explain; do not do worker stages yourself.

## Analyze

Send a short status line before long analysis. Keep this proportional to the card; do not redo the plan or read every source the workers will need.

1. Fetch the card and relevant pages. Confirm dependencies are done. Record checkout, branch, starting HEAD, working-tree/index state, and unrelated changes. For external pages, record identifiers and revisions or save snapshots when available. Leave unrelated changes alone. If a coordinator launched you, confirm now that its report-back tool works; if not, stop before Implement.
2. Pick the start stage: Implement for `scoped` or `doing`; Test for `review` without current complete validation; Close for `review` with all required validation passed on the current artifacts. A planned `backlog` starts at Implement. Otherwise return to `zok-plan`; never plan yourself.
3. Classify the deliverable as **code/app**, **content-only**, or **mixed**. Check the riskiest planned assumption against the actual source. Cite `file:line` for code, or page ID/heading, PDF page/exercise, or a source quote for content. If the plan's premise is wrong, return to `zok-plan`.
4. Check migration, deploy, and manual-command claims against real entrypoints, scripts, or config. Mark unchecked claims unverified; never pass them on as established facts. User-only environment changes still require the user.
5. Resolve the test contract **before launch**:
   - App deliverables: exercise the real app in at least one appropriate simulator/emulator for mobile, or its actual browser/CLI surface. Verify the exact target route, prerequisites, lock state, and test account now—not just app launch. For visual work, take one real screenshot now, and tell the user upfront which checks may need them. For a screen the card creates, verify the existing entry path and state the new segment is pending implementation; confirm it before Test.
   - Content-only with no app representation: review the saved artifact against authoritative sources using a page/source checklist. No simulator is required by default. Reading the Implementer's claims is not validation.
   - Mixed: validate both. An unrelated app regression check never substitutes for missing target coverage.
   - Explicit user requirements override these defaults. If a named simulator target does not exist or a required method cannot run, disclose the conflict and ask once, together with the analysis. Do not silently substitute or waive it. Separate optional exploratory checks from required scenarios; user-required extras remain required.
6. Set the **commit policy** using shared rules: content-only with no repository changes defaults to `no-commit`; repository changes default to `commit-required`; explicit user restrictions win. State the approved file scope before Close. A clean tree does not prove there were no commits.

Report briefly:

```text
Ticket: <key> — <title>
Goal / Plan: <short summary>
Start at: <Implement / Test / Close> — <why>
Type / Risk: <code/app / content-only / mixed> / <low / normal / high, trigger and source evidence>
Tests: <required scenarios, exact routes or artifact/source checklist; any unavailable route>
Commit policy: <no-commit / commit-allowed / commit-required; file scope>
Open decisions: <only if needed>
```

Use one primary test batch. Split only for different tools or more than four scenarios. Do not rerun the Implementer's passing specs, lint, or build, or the Tester's suite, without a stated reason such as stale evidence.

## Worker choice and second opinion

Use the agent and model rule in the runtime. State any explicit override once before launching; never silently substitute an unavailable provider, model, or effort. A launch receipt is evidence of what Orca accepted, not proof of every runtime setting.

One optional read-only second opinion is authorized for a high-risk acceptance claim, uncertain or contradictory evidence, a substantive in-scope decision, or a blocker after one bounded setup repair. Do not duplicate a high-risk review already performed by the Tester. Give checked sources, criteria and the question, without the primary Tester's proposed answer. It may not edit files or Zoku, change acceptance criteria, waive tests, grant permissions, or expand scope. Use at most one second opinion per artifact revision or distinct blocker. A confirmed failure remains a failure until fixed and retested.

## Run

Use fresh workers per role and Tester batch, scoped to this card. Stages run sequentially in the same checkout with no new branches/worktrees and no simultaneous writers. Workers never delegate. The runtime specifies host-native task/thread mechanisms and fix handoffs.

Use the runtime's brief format. Include `$zok-implement <key>`, `$zok-test <key>`, or `$zok-close <key>` on every stage/fix/revalidation brief. Workers fetch the card themselves. Reference the card's Verification section and record deviations rather than copying it. Include test method, permissions, commit policy, and artifact revision. Do not leak your proposed answers into Tester briefs. Record user overrides as deviations, without weakening required checks.

After launch, compare the receipt with the requested worker setting; stop on a confirmed mismatch. Missing runtime evidence is unverified, not a mismatch or proof of execution. Send a short status line before long waits and follow the host's wait/notification instructions. No polling or duplicate launches on timeout.

On completion, read the worker's terminal report once, check the card's short stage result, and inspect the relevant evidence. A question, progress message, or card transition alone is not completion. Cache unchanged prompts/pages; use lightweight status reads for status-only checks and refresh after mutations.

1. **Implement:** `doing` → `review`, `Validation: PENDING`. Check reported manual steps against actual scripts/config; stop for user-only actions before Test.
2. **Test:** required scenarios report `PASS`, `FAIL`, or `BLOCKED` with criterion, artifact revision, method, and evidence. An acceptance-criterion violation, material contradiction, or incorrect intended behavior is FAIL—not a non-blocking note. Missing required evidence cannot pass. Only outside-acceptance issues that do not impair correctness/use may be notes. Record actionable follow-ups without inventing new cards.
3. **Spot-check:** spot-check at least the highest-risk acceptance claim directly against the saved artifact/source or app evidence, not just the Tester summary. Inspect visual evidence for visual claims. Resolve blocking findings; use a second opinion when the trigger above applies. Any post-test edit invalidates affected passes and requires targeted revalidation with a fresh Tester, even for small fixes. Do not edit the deliverable yourself.
4. **Close:** only after all required checks pass on current artifacts. Require the Closer's terminal report; compare final HEAD, new commits and their paths, index/worktree, and external artifact state against the baseline and approved scope. Under `no-commit`, HEAD and index must be unchanged. Under `commit-required`, inspect the card's commit(s), not merely `git log -1`. Confirm the card is `done`; record hashes or an explicit no-commit reason. Unexpected Git writes stop closure/reporting as successful; do not undo them automatically.

## Failures and boundaries

- **FAIL:** send findings to the Implementer using the runtime's fix handoff; if starting at Test, create the Implementer on the first failure. After it returns to `review`, use a fresh Tester for failed and affected scenarios. Stop after two implementation fix attempts; escalation does not reset this budget.
- **BLOCKED:** confirm setup blockers a second way outside the repo's script. Allow one worker one in-scope setup repair, then request the optional read-only second opinion if useful. Apply only authorized advice; if still blocked, stop with evidence. Never widen permissions or kill processes you do not own.
- **Required method unavailable:** stop with reproduction steps, a manual checklist, and a verified clean-build command if applicable. User-reported checks can count as PASS/FAIL, attributed to the user. Record an explicit waiver as `WAIVED` with reason, never as passed; it cannot yield `Validation: PASSED` or normal closure under this workflow.
- **Decisions:** apply routine authorized choices. Ask before breaking changes, scope expansion, unavailable selections, missing necessary information, or human approvals. "Continue until closed" means persist within these boundaries, not force a pass.
- **Follow-ups:** note genuinely non-blocking findings with evidence and disposition. New cards require user approval; ask for title-only `backlog` cards or link existing ones. Planning uses a separately approved Planner, not an invented default.
- **Runtime errors:** preserve the exact error; follow bounded recovery, inspect known run state, and avoid duplicate mutations. Never fall back to doing the worker stage yourself.

Never change acceptance criteria to get a pass or count blocked, waived, or unrun checks as passed.

## Report

Give card/status, short change and test results, spot-check evidence, any second-opinion decision, and commit hashes or no-commit reason. Per worker give role, requested agent/model/effort, what the receipt confirms, and the host-provided link or ID. State unresolved notes and unverified claims. For blockers include the exact error, affected scenarios, recovery attempts, and what is needed to resume. Redact secrets. Keep the card summary compact and link detailed evidence instead of copying worker reports.

## Agents 

Use the following and be fully indepentent, unless told otherwise!

- Implementer and tester: DeepSeek 4.1 Flash on Pi with max
- If test fails: Alternate between GPT Terra on medium and Anthropic Sonnet on medium
- Closer: Anthropic Haiku or GPT Luna or Antigravity Hydrogen
- Advisor/unblocker (use it for blocked scenarios): Sol on medium or Antigravity Neon on medium or Opus on low
