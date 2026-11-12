---
inclusion: manual
---
# Review (run with /review)

Read-only check of the step I name after the command. Do not edit files, create files, commit, or
tick tasks. Report raw output, not summaries, and never from memory.

This is the per-step check, run in the same session that built the work, right after each step. For a skeptical end-of-task audit in a fresh session with no memory of how the work was built, use the task-audit skill instead.

1. Run `npm run verify` and paste the raw output.
2. List every changed file from `git diff --stat`. For each one, say whether the step should have
   changed it. Flag anything outside the step's scope.
3. Build a requirement-to-test table for the requirements named in the step. One row per acceptance
   criterion: test name and file, and whether it asserts the behavior or only that nothing throws.
   Mark a criterion with no test as MISSING.
4. Compare the test count with the previous count. Confirm the task checkboxes in `tasks.md` are
   unchanged unless I said otherwise.
5. For property tests: show the arbitraries, say whether they include out-of-order timestamps,
   hostile values (NaN, negatives, floats, huge numbers) and unknown ids, and say how many runs.
6. List behavior in the code that the spec does not describe, and spec text that no test covers.
7. Rank the gaps by how likely each is to hide a wrong result.
8. If anything an earlier report said does not match the files, say so plainly.

Then stop and wait for me.
