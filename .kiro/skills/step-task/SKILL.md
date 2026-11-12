---
name: step-task
description: Execute a multi-step coding task one step at a time with evidence-based verification between steps. Use when breaking down a task, task group, or spec task into sub-steps for the agent to build and verify, stopping after each step for user review before continuing.
---

## When to use this

Use this skill whenever a task has more than one sub-step and I say something like "break this
down" or "do this step by step" or hand you a numbered list of sub-steps to execute.

## Rules for every step

1. Start by running `git status --short`, `git log --oneline -3` and `npm run verify`. Base
   everything you say about the current state on that output from THIS turn, not on anything read
   earlier in the session or on your own prior reasoning.
2. Edit only the files listed for the current step. Create nothing. If a file you need does not
   exist, stop and tell me its path; I create files myself with `mkdir`/`touch`.
3. Write the code yourself; do not delegate to a sub-agent.
4. Code and its tests go together in the same step.
5. After finishing a step: run `npm run verify` and paste the raw output. Run `git diff --stat`
   and list every changed file. Check the step's own acceptance criteria one by one and name the
   test that covers each. Do not claim a step is done from memory or a summary.
6. Never commit. Never tick a checkbox in `tasks.md` yourself. At the end of a step, say whether
   you believe it is complete and which checkbox (if any) should be ticked, and WAIT for me to say so.
7. Do ONLY the next step. Stop after it and wait for my "continue" before starting the next one,
   even if everything passed.
8. If something is not in the spec or the task list I gave you, say so and ask. Do not add extras.

## Final step of a task

Cross-check every requirement in the task's range against the tests written across all steps.
List any requirement with no test as MISSING. Report the final test count and whether you
recommend ticking the task's checkbox and any sub-checkboxes.
