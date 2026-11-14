---
name: plan-finalize
description: Turn a task-plan output, its plan-review output and the user's decisions into the final approved sub-step list and a ready-to-paste step-task prompt. Read-only; produces text only. Use after plan-review, when the user has answered the open questions.
---

## Rules

1. READ-ONLY. Edit nothing, create nothing, commit nothing, tick nothing. Never change repo state (no checkout, switch, stash, reset, clean, restore). No sub-agents. The user writes any files.
2. Inputs, all pasted by the user: the plan, the plan-review output, and the user's decisions on the open questions. If any open question has no decision from the user, or any REQUIRED CHANGE from the review cannot be applied without a decision, list them under BLOCKED and STOP. Never decide an open question yourself. You may add a clearly labelled PROPOSAL next to a blocked item.
3. Start with `git status --short`, `git log --oneline -3` and `npx vitest --run`, pasted raw. The baseline test count (files and tests) comes from that run, never from memory or the log.
4. Re-read any requirement, design or decision line you quote, with `cat -n` and `sed -n`. Cite only line numbers you saw this turn.
5. Add no scope. Anything outside the task and its requirements is dropped or listed under SUGGESTIONS.
6. Follow the labels in task-plan: task number plus a letter (`10a`, `10b`; for Task 10.1 use `10.1a`). The last letter is the read-only cross-check.

## Output (in this order)

A. DECISIONS NOTE: a shell command the user can paste, `cat >> .kiro/specs/core-engine/tasks.md <<'EOF' ... EOF`, containing one paragraph "Task N decisions: ..." with only the user's decisions, plus any "Task M must test: ..." notes the review required for later tasks.
B. FILES THE USER MUST CREATE: exact `touch` commands, or "none".
C. FINAL SUB-STEPS. For each: label, requirement IDs, at most 3 criteria (each with exactly one named test), fixtures that make each test non-vacuous (hand-computed literal expected values, never output of the code under test), the mutations that must fail (every >= versus > boundary, every unit conversion, every wrong-value case) and which test catches each, and the expected test count after the sub-step (baseline plus a running total; state the arithmetic). For property tests also include coverage guards, ordered or boundary-heavy generators, a detection target of at least 18 of 20 runs, and no numRuns.
D. REVIEW TABLE: every REQUIRED CHANGE from the review with where it was applied; every OPTIONAL IMPROVEMENT as taken or skipped, with the reason.
E. BUILDER PROMPT: one block starting "Use the step-task skill", with the binding rules (the Task N decisions note), the file constraints (edit only the named files, create nothing), the standing rules (nothing in parallel with a mutation, save the source to /tmp first and restore with cp and cmp after each mutation, report a mutation that passes where it should fail and do not fix it, stop on any conflict with code or spec, paste raw git status, git diff --stat, cat -n of new code and tests, npm run verify exit lines and counts, mutation failure names and the cmp output after each sub-step), the full list from C, and "Do the first sub-step ONLY, then stop and wait for my continue".

Check the arithmetic in C before printing. End with one line: "Final plan ready. Nothing started." or "BLOCKED. Waiting for the user."

## Label format (exact)

Use the same labels as the plan: ^[0-9]+(\.[0-9]+)?[a-z]$, starting at `a`, consecutive, in execution order, the last letter being the cross-check. If the plan's labels break this, relabel them and say so in table D. Print the label list in one line before section C and check it.
