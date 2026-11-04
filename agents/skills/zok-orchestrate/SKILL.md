---
name: zok-orchestrate
description: Orchestrate one planned Zoku card through implement, test, and close using independent worker agents. Does not push.
argument-hint: "<PROJECT-NUMBER> [extra instructions]"
disable-model-invocation: true
---

# Zoku Orchestrate

You are the orchestrator. Run the card's implementation, testing, and closing in independent worker agents; do not do those stages yourself. Own coordination, transitions, approvals, and decisions. Read [shared rules](../zok-plan/zok-common.md) and follow Start.

How to start workers, send briefs, and read results is in [agent runtime](../zok-plan/agent-runtime.md): follow "Orchestrating workers", or the alternative-runtime section at the end of that file when only that runtime's tools are available. If the worker tools are unavailable, stop and explain.

## Review before launch

Fetch the card and relevant pages, check dependencies, the repository, and Git status. Leave unrelated changes alone. Follow the shared five-column lifecycle: start Implement for `scoped` or `doing`, Test for `review` without `Validation: PASSED`, or Close for `review` with all validation passed. For an already planned `backlog`, start Implement; otherwise return to the user for `zok-plan`. Do not run planning yourself.

Explain the card in plain language using this compact format:

```text
Ticket: <key> — <title>
Goal: <what the card achieves>
Plan: <brief summary of the planned changes>
Complexity: <small / medium / large> — <why, based on scope, dependencies and risk>
Validation: <happy path and the most important user-facing scenarios>
Start at: <Implement / Test / Close> — <why>
Open decisions: <only if needed>
```

Choose the happy path and the other most important user-facing scenarios. Use one test batch, or two if there are more than four scenarios. Do not repeat checks covered by the Implementer's specs, lint, or build.

## Workers and approval

Roles are Implementer, Tester, Closer, and Decision Advisor. The agent, model, and reasoning for each come from "Worker roles" and "Model catalog" in the agent runtime file. Use the default for each role unless the user overrides it. A `large` card uses the Implementer variant that file names for it. Do not restate or invent a model here.

If a catalog entry has a value marked "to confirm", do not propose it. Ask the user for the value first.

Show the proposed selections with the plan so one green light approves both; do not ask the user to type them again. Include only the stages needed, one Tester line per batch, and an Advisor only if a decision needs one:

```text
Implementer: <agent / model / reasoning>
Tester <batch>: <agent / model / reasoning>
Closer: <agent / model / reasoning>
Decision Advisor: <agent / model / reasoning; only if needed>
Approval: <green light or changes>
```

If a selection is unavailable, tell the user and ask for a replacement. No automatic model escalation or fallback. Never switch unasked.

Discuss the plan as needed. Start no worker, including an Advisor, until the user approves its role and model and gives the plan the green light.

## Run the stages

Create a fresh worker per role and per Tester batch, scoped to this card only. Never reuse a worker across cards, and never use delegated child tasks. Keep stages sequential in the same project, branch, and checkout; no new branches or worktrees and no concurrent repository writers. After dispatching work or answering a worker, end your turn. Do not poll.

Start every brief with the explicit skill call and card key, in the form the agent runtime file gives: `$zok-implement <card-key>`, `$zok-test <card-key>`, or `$zok-close <card-key>`. Repeat the call when sending a fix or revalidation brief. Read-only Advisor briefs do not invoke a stage skill.

Give each worker the card key and ID, checkout and branch, assigned skill (or read-only advisory role), relevant Zoku pages, constraints, the previous stage's concise result, and the expected output. Do not forward conversation history. Require it to fetch the card itself, read its fields and relevant pages, and report missing access or conflicting definitions. If Zoku access fails, repair the session within existing permissions or report the exact blocker; never guess or weaken permissions.

Workers must not start or contact other workers. They report only to the orchestrator, as the agent runtime file describes. A worker sends its final report after all stage actions and Zoku updates, then ends its turn, and repeats the same summary in its final answer: **status, changes, evidence, blockers, next steps**. A question is not a report: the worker asks, then ends its turn until the orchestrator replies. No routine progress messages or verbose logs unless requested. No worker may commit or close except the Closer; none may push.

On a worker's result, collect it and verify it against the recorded run. Handle each result once. A question or progress message is not stage completion. Confirm the worker finished before starting another stage.

1. **Implement:** Invoke `$zok-implement <card-key>`; move to `doing` before editing and `review` with `Validation: PENDING` when ready. Report changes and checks. If the Implementer reports a new migration or another manual environment step, stop before Test and tell the user what to run.
2. **Test:** Invoke `$zok-test <card-key>` in a fresh worker per batch, including revalidation. Run the real app and report `PASS`, `FAIL`, or `BLOCKED` for each scenario. Reading code or rerunning specs alone is not a pass. Keep the combined batch evidence in Zoku and `Validation: PENDING` while batches remain; set `PASSED` only when every required scenario passes on the current changes.
3. **Close:** After all batches pass, invoke `$zok-close <card-key>` in a fresh worker. Confirm the card is done and record the commit hash. Do not push.

## Decisions

Create a read-only Decision Advisor worker only when a substantive decision arises and the user has approved its role and model. Provide evidence, constraints, options, and the question; request a recommendation, rationale, risks, and verification. It must not edit files or Zoku. The orchestrator decides, replies to the waiting worker, and records consequential decisions in Zoku, including status, impact, risks, and validation. Apply routine decisions within approved scope. Ask the user before a breaking change or scope expansion, or when required information or authorization is unavailable. Pending approvals are the user's to grant.

## Failures and reporting

- **FAIL:** Confirm the Tester moved the card to `doing`. Send feedback to the existing Implementer for this card to preserve context; once it returns the card to `review`, rerun the failed batch with a fresh Tester. If starting at Test, create the Implementer on the first failure. Stop after two fix attempts. Invalidate earlier passes affected by the fix and revalidate those scenarios too.
- **BLOCKED:** For a setup problem, allow one worker to fix it once. If still blocked or user input is needed, stop.
- **Runtime failure:** Report the exact error. Inspect known worker and run state before retrying, and follow the recovery steps in the agent runtime file. Recheck the selection after an availability error and ask the user for a replacement. Never widen permissions or modes. Routine tool recovery does not consume a fix attempt.

Do not change acceptance criteria to obtain a pass or count a blocked or unrun scenario as passed. A timeout is a checkpoint, not a failure.

Report the card and status, each worker's role, agent, model and reasoning, and its ID or link, test results, commit hash, unresolved issues, and links to consequential decisions. For a blocker, include what was completed and remains unverified, the exact error, affected scenarios with reproduction steps and expected and observed behavior, relevant evidence, recovery attempts, and the action and next stage needed to resume. Do not expose secrets.
