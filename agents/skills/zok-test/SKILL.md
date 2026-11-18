---
name: zok-test
description: Independently validate one named Zoku card against acceptance criteria using the real app or saved content artifact, and record evidence.
argument-hint: "<PROJECT-NUMBER> [scenarios or extra instructions]"
disable-model-invocation: true
---

# Zoku Test

Check the change the way a user would. Do not fix the implementation or treat the Implementer's conclusions as evidence.

Read [shared rules](../zok-plan/zok-common.md) and follow Start. Require `review` with an implementation summary; otherwise return to `zok-implement`. Follow [agent runtime](../zok-plan/agent-runtime.md) for tools, native routes, and process ownership.

1. Read acceptance criteria, the card's Verification section, relevant sources, and actual changes/saved artifacts. Record the revision tested (Git diff/HEAD and external page revision or snapshot as applicable). The summary is context, not proof.
2. Run assigned scenarios against all applicable acceptance criteria. If none are assigned, derive a short acceptance checklist including the happy path. A targeted independent round covers its assigned claims, not the whole card; preserve other current results. Report discrepancies rather than echoing expected answers supplied by another worker.
3. Do not rerun passing specs, lint, or builds unless they were not reported or relevant changes invalidate them. Those checks alone do not prove user-facing behavior.
4. Use the actual deliverable:
   - Web: drive the real app through each route with the host browser. Missing tools or human approval block affected scenarios; finish the rest.
   - Mobile: exercise at least one appropriate real simulator/emulator, following the preflighted route and prerequisites. Do not substitute an unrelated screen for missing target coverage.
   - Desktop/menu bar: follow the runtime's Native apps section and capture initial state.
   - CLI: run real inputs. Library: run the smallest script that calls it.
   - Content-only with no app representation: inspect the saved page/document against authoritative sources. Cite page/heading, PDF page/exercise, or exact quotes. Check traceability, internal consistency, answer correctness, and accessibility text where applicable. No simulator is required by default; explicit user requirements still apply.
   - Mixed: check content and the actual app. If a required route/method cannot run, report BLOCKED; do not waive it yourself.
   Capture screenshots for visual claims and UI changes, plus observed interactions/results. Keep evidence in the session evidence directory; report stable paths or Zoku links. Only test locally unless the user explicitly authorizes and confirms a remote target.
5. Classify every result:
   - **FAIL:** acceptance-criterion violation, material contradiction inside the deliverable, or incorrect intended behavior. Identify the criterion, expected/observed behavior, and evidence. Never downgrade these to non-blocking notes.
   - **BLOCKED:** a required check cannot run or required evidence cannot be obtained. Missing evidence is not PASS.
   - **PASS:** the criterion/scenario was exercised with supporting evidence on current artifacts. Notes are allowed only outside acceptance criteria and without impairing correctness or intended use. Give actionable notes an explicit disposition or existing follow-up link; do not create cards yourself.
6. Save a compact summary with `update_card`, preserving the change description and current earlier-batch results:
   - `Validation: PASSED` only when every required scenario/batch passes on current artifacts; keep `review` for `zok-close`.
   - `Validation: FAILED` if any required check fails; move to `doing` in the same call.
   - `Validation: PENDING` for blocked/unrun/waived checks or outstanding batches; keep `review` unless a failure requires `doing`. Never call a waiver a pass.
   Include scenario/criterion, result, revision, method, and evidence pointer. Keep logs and detailed reports in linked evidence pages/files, not copied into the summary. Any post-test edit invalidates affected passes and requires targeted revalidation.
7. Send a terminal report with `PASS`, `FAIL`, or `BLOCKED`, findings, evidence links/paths, and remaining batches. A targeted PASS alone does not certify the whole card. Stop.

Do not commit, push, edit the deliverable, add a test framework, or close the card. Only move `review` to `doing` on validation failure.
