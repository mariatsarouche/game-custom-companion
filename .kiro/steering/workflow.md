# Working Agreement: step by step, validate, stop

This is the web and UI workflow. On branch electron, .kiro/steering/electron-branch.md replaces rules 5 and 7 for the docs/handoff loop only.

Applies to every task, spec or not.

1. Break the work into small steps before writing code. List the steps and wait for my OK.
2. Do ONE step at a time. Each step = code + its tests together.
3. After each step: run npm run verify (typecheck, lint and tests). Report the result and the
   test count. List every file changed (git diff --stat).
4. Verify the step against its acceptance criteria one by one. A passing command alone is not
   proof. Say which criteria are covered by which tests.
5. STOP after each step and wait for my "continue". Never start the next step on your own.
6. Surface design decisions before implementing and wait for my answer. Offer a default.
7. Never commit. I commit after reviewing. One commit per reviewed step or task.
8. Never tick tasks in tasks.md unless I say the task is verified.
9. If something is not in the spec or the request, say so and ask. Do not add extras.
10. Never report a step as done from memory or from a subagent's summary. Verify on disk first and paste the raw output: git status, git diff --stat, a grep for the new names, and the npm test
summary. If the files do not match the report, say so plainly.
11. Write code steps yourself in the main session. Do not delegate them to a subagent, unless I ask. If you do delegate, check the result on disk before reporting it.
12. Do not create files or folders. I create them with mkdir and touch. If a file you need does not exist, tell me its path and stop. Editing existing files is fine.


## Task pipeline
For each spec task: `/task-plan`, then `/plan-review` (fresh session, `verifier` agent), then `/plan-finalize` with my decisions, then `step-task` in a builder session, then `/task-audit` (fresh session, `verifier` agent). I commit, tick and push.
Sub-step labels are the task number plus a letter (`10a`, `10b`; `10.1a` for Task 10.1). A dot followed by a digit always means a spec task.

## Verification rules
- Every sub-step names mutations that must fail (each `>=` versus `>` boundary, each unit conversion, each wrong value). A mutation that passes where it should fail is reported, not fixed.
- Property tests need coverage guards proving hostile and boundary cases are generated, a liveness check so a function that never acts cannot pass, and detection of at least 18 of 20 runs. Fix a weak generator before raising `numRuns`.
- Never run `npm run verify` or other checks in parallel with a mutation, because the file under test is changed at that moment.
- Audits and plan reviews never change repo state (no checkout, switch, stash, reset, clean, restore). Baseline counts for an earlier state come from the log or from me, never from checking out old commits. The current count comes from running the suite.
- A mutation is a temporary edit to the file under test. Save it first with cp, restore with cp and confirm with cmp after each mutation, and leave no mutation in the file.
- In every repeated mutation loop, test names passed to -t are regex: escape them or avoid regex characters. A run in which any unexpected test was skipped is invalid and is redone. Print the skipped count with each run.
