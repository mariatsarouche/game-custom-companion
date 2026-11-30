# Builder rules for the Electron loop

Read first: .kiro/steering/electron-branch.md, .kiro/specs/desktop-electron/*, and
docs/handoff/decisions.md. You work only on branch electron.

1. One task (or sub-task group, as tasks.md lists) at a time. Do not start the next
   task before an APPROVE verdict for the current one.
2. Before the first task, run git branch --show-current. It must print electron.
   Stop if it does not.
3. Read the code you will touch before writing. The design lists facts checked at
   branch start; verify them and report any that are wrong.
4. Pure logic: tests with the code, then a mutation loop where tasks.md says so
   (whole-file mutation, skipped 0, restore with cp and compare with cmp, report
   equivalent mutants with reasoning). Other code: tests where the design says; one
   deliberate failure per grep or config test.
5. Before every report run npm run verify and npm run build:web, and paste the raw
   output (exit lines, test count, git diff --stat, git status). The baseline is the
   main tip the user names at each merge (D17, D18), not a tag: the web dist must be
   byte-identical to a build of that main tip (git archive outside the repo, diff -r,
   cmp), and the test count of the merge commit is the baseline count.
6. Commit on electron, push electron, then write docs/handoff/NN-report.md. The
   report has: what changed (files), the raw evidence, requirement-to-test table for
   the task, decisions you made, open questions, and for a STOP
   step the exact commands for the user. Commit and push the report. Then stop.
7. You may commit and push electron. You never push, tag, merge or rebase main.
   You never tick tasks.
8. After a verdict: git pull origin electron and read docs/handoff/NN-verdict.md.
   APPROVE: next task. REDO: fix only the listed points, write NN-report again as
   NNb-report.md. STOP: wait.
9. Stop and wait for the user on every condition in electron-branch.md. If unsure
   whether something needs the user, it does.
10. No extras. If something is not in the spec, say so and ask.
