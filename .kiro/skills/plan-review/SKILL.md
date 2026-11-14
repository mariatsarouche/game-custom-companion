---
name: plan-review
description: Independent read-only review of a plan produced by task-plan, before anything is built. Use when asked to review, check, or approve a task plan. The plan is pasted by the user.
---

## Rules

1. READ-ONLY. Edit nothing, create nothing, commit nothing, tick nothing. Never change repo state (no checkout, switch, stash, reset, clean, restore). No sub-agents.
2. Start with `git status --short` and `git log --oneline -3`, pasted raw.
3. Do not trust the plan's quotes. Re-read every quoted requirement, design line and decision yourself (`cat -n` with `sed -n`) and compare. Cite only line numbers you saw this turn.
4. Do not rewrite the plan. Report findings; the user decides.

## Checklist (give PASS or FAIL with evidence for each)

1. Quotes: every quoted line matches the file. List mismatches.
2. Coverage: every requirement ID in the task's range maps to at least one criterion with a named test. List unmapped IDs.
3. Sizing: at most 3 criteria, 2 files and 1 new exported function per sub-step; every criterion names exactly one test; the final sub-step is a cross-check.
4. Decisions: compare the plan with every "decisions", "findings" and "must test" note in tasks.md. List conflicts and notes the plan ignores.
5. Cross-requirement search: run your own search of requirements.md and design.md for the task's key terms. List hits the plan missed.
6. Vacuity: for each test or property, name a trivially wrong implementation (always 0, never emits, returns its input) and say whether the plan would catch it. A property without a liveness check or control FAILS.
7. Oracle independence: expected values must not be computed with the code under test or copy its logic.
8. Mutations: each sub-step lists mutations that must fail, including boundary comparisons (>= versus >) and unit conversions. Property tests need guards proving the hostile and boundary cases are generated, and a detection target of at least 18 of 20 runs.
9. Generators: valid-input rules stated; boundary-heavy or ordered-pair draws; not tuned to specific mutants.
10. Units: every number has a unit and exactly one conversion point.
11. Files: files the user must create are listed with `touch`; no sub-step asks the agent to create files.
12. Scope: nothing outside the task and its requirements; extras are under SUGGESTIONS.
13. Open questions: each is quoted on both sides and none is silently resolved in the plan.
14. Counts: the expected test count after each sub-step is stated and the arithmetic is consistent.

## Output

A table of the 14 items (PASS or FAIL, one line of evidence each), then REQUIRED CHANGES (numbered, each tied to a failed item), then OPTIONAL IMPROVEMENTS. End with one line: "Plan review: APPROVE" or "Plan review: CHANGES NEEDED". Stop. Do not start building.

## Extra check 15: labels

Sub-step labels must match ^[0-9]+(\.[0-9]+)?[a-z]$, start at `a`, be consecutive and in execution order, and end with the cross-check. Report PASS or FAIL with the label list as evidence.
