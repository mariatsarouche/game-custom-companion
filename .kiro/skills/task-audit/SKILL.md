---
name: task-audit
description: Independent read-only audit of a completed task or spec section, run in a fresh session with no prior memory of how the work was built. Use when a task is reported done and I want a second, skeptical check before trusting it — verifying requirement coverage, scope creep, purity, and task-tracking consistency directly from files and git, not from any summary given.
---

## When to use this

Invoke this at the end of a task, before moving on, especially for tasks with several sub-steps
built across a session (or across multiple sessions). Treat it as read-only: never edit, create,
commit, or tick anything during this skill.

## Rules

1. Start from the files and git history only. Run `git status --short`, `git log --oneline -10`,
   and `npm run verify`, and base every claim on that output plus what you read in files this
   turn — not on any summary I give you in the prompt, and not on anything from earlier in this
   session if it predates the task being audited.
2. Read the relevant requirements section, the design doc, and the task's entry (including its
   note and requirements line) in the task list, plus every source and test file the task touched.
3. Build a fresh requirement-to-test table, one row per acceptance criterion. For each: name the
   covering test(s) and say whether each asserts the real outcome or only that nothing throws.
   Mark anything with no test as MISSING.
4. Compare the current test count against the count before this task started (find it from git
   log or the prior task's audit/log entry if available). Report the delta and whether it
   matches what the commits claim.
5. For any property-based tests touched by this task: show the arbitraries used, state whether
   they include out-of-order timestamps, hostile values (NaN, negatives, floats, huge numbers),
   and unknown/edge-case ids where relevant, and report the number of runs configured.
6. Check for scope creep: list every export added by the task and say whether the spec actually
   requires it, or whether it exists for an unstated reason.
7. Check purity/consistency rules that apply to the codebase (e.g. no imports leaving a restricted
   folder, no banned APIs) by running the actual check command, not by inferring the answer.
8. Check task tracking: does the checkbox state match what the code contains? Is the task's
   requirements range accurate? Are sibling/sub tasks correctly still unticked if not done?
9. Look specifically for the kind of bug that hides inside a passing test: boundary values tested
   on only one side, magic numbers duplicating a constant elsewhere, or a test whose expected value
   was computed the same (possibly wrong) way as the code.
10. Give a final verdict and a ranked list of every doubt, even minor ones, ordered by how likely
   each is to cause a real wrong answer later. Do not soften findings to be agreeable — state
   plainly when something looks fine, and plainly when it doesn't.

## Never change repo state
Read-only means read-only. Never run git checkout, git switch, git stash, git reset, git clean or git restore. To read an older state use `git show <hash>:<path>` or `git log -p`. Baseline test counts come from docs/kiro-log.md or from the user, never from running old commits. If you think you need to change repo state, stop and ask.
