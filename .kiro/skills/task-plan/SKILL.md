---
name: task-plan
description: Read-only planning of one spec task into small numbered sub-steps for the step-task skill. Use when asked to plan, break down, or prepare a task from tasks.md before any code is written.
---

## Rules

1. READ-ONLY. Edit nothing, create nothing, delete nothing, commit nothing, tick nothing. No sub-agents.
2. Current state: if you have a shell, run `git status --short` and `git log --oneline -3` and paste the raw output. If you have NO shell, say so in the first line and ask me to paste both. Do not describe repo state from memory.
3. Reading files: use the file-read tool with line numbers, or `cat -n` with `sed -n` if you have a shell. Paste the relevant lines RAW. Never cite a line number you did not see in this turn's output. If the tool shows no line numbers, quote the text without a number and say "unnumbered". Never count lines by hand.
4. Read, in this order:
   - The task and its sub-checkboxes in `.kiro/specs/core-engine/tasks.md`.
   - The "Execution order" decision note in `tasks.md`, pasted raw.
   - Every requirement in the task's requirement range in `requirements.md`.
   - The design.md sections and Property entries for the task.
   - The existing `src/core` exports the task will use, so the plan names real functions and types.
5. Cross-requirement check: pick 3 to 5 key terms from the task (for example "continuous", "break", "running", "tier"). Search ALL of `requirements.md` and `design.md` for them. List every hit OUTSIDE the task's own range with its quoted line. For each, say whether it agrees with or contradicts the task's requirements. Do not skip this even if the task's own range looks consistent.
6. Do not resolve ambiguities or contradictions. List each under OPEN QUESTIONS with the quoted lines on both sides, and stop for my decision. Do not plan around an unresolved question as if it were settled.
7. Do not add scope. Anything not in the task or requirements goes under SUGGESTIONS, separate from the plan.
8. Units: for every numeric parameter and return value, state the unit (ms, minutes, count) and say where any conversion happens. If the spec does not say, put it in OPEN QUESTIONS.

## Sub-step sizing (hard limits)

- At most 3 acceptance criteria per sub-step. If you need a 4th, split.
- At most 2 files touched per sub-step: one source file and its test file.
- At most one new exported function per sub-step. A private helper counts as its own sub-step if it has its own tests.
- Every criterion names exactly one test (name and file). A criterion with no test is not allowed.
- Order: first the simplest case and the function skeleton, then the main behaviour, then edge and safety cases, then property tests (separate sub-step, and a separate task if tasks.md separates them), then the final cross-check.
- Each sub-step must leave `npm run verify` green on its own.
- After drafting, run a sizing check: print a table with sub-step number, criteria count, files, new exports. If any row breaks a limit, split it and print the table again.

## Output format

PLAN: numbered sub-steps. Each has:
- Files to edit (existing paths).
- Files I must create myself (exact paths and the `touch` command). Never ask the agent to create them.
- Requirement IDs covered.
- Acceptance criteria (max 3), each with its test.
- Units, where relevant.

Then: the sizing-check table, CROSS-REQUIREMENT HITS, OPEN QUESTIONS (quoted lines, no recommendation unless I ask), SUGGESTIONS (out of scope), and the final line: "Plan not approved. Waiting for the user."

The last sub-step is always the cross-check: every requirement in the range against the tests, with MISSING listed.

Stop after the output. Do not start step-task.

## Label format (exact)

Every sub-step label matches ^[0-9]+(\.[0-9]+)?[a-z]$: the task number first, then one lowercase letter. Start at `a`, use consecutive letters with no gaps, in execution order. The last letter is the read-only cross-check. Never put a dot before the letter and never use a bare number like 10.1 for a sub-step. Before printing the plan, list the labels in one line and check them against these rules.
The word "Step" is reserved for the Execution order in tasks.md, so never call sub-steps "steps".

## Vacuity line (hard rule)

For every test or property, name one trivially wrong implementation (always 0, never emits, returns its input) and say which test or control would catch it. If none would, add one to the plan.
