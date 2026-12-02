---
inclusion: manual
---
# Branch electron: rules for the desktop-electron loop

Applies only on branch electron. Spec: .kiro/specs/desktop-electron/. Handoff files:
docs/handoff/. This file replaces rules 5 and 7 of workflow.md for the handoff loop
(see below). Every other rule of workflow.md still applies.

## Main is not touched
- Never commit, push, tag, merge, rebase or force-push main. Work and push only on electron.
- The user merges electron into main by hand, after the checks in Task 6.
- Never change: the root package.json, vercel.json, the script build:web, anything in
  src/core, src/ports, src/ui, src/packs (except the files named below).

## Allowed files
desktop/**, src/adapters/desktop/**, src/app/main.desktop.tsx, src/app/buildWebApp.ts
(optional parameters only) or a new src/app/buildDesktopApp.ts, index.desktop.html,
vite.config.ts (desktop mode only), eslint.config.js (ignores only), .gitignore,
.kiro/specs/desktop-electron/**, docs/handoff/**, .kiro/steering/electron-branch.md,
.kiro/steering/workflow.md and structure.md (the notes already made),
.kiro/agents/electron-verifier.md, README.md (Task 6c only).
Any other file needs the user's approval first.

## The loop (replaces workflow.md rules 5 and 7 on this branch)
1. The builder does one task at a time. When the task is done it runs npm run verify
   and npm run build:web, commits on electron, pushes electron, and writes
   docs/handoff/NN-report.md (committed and pushed with the work). Then it stops.
2. The verifier pulls electron, checks the report against the code, and writes
   docs/handoff/NN-verdict.md (APPROVE, REDO or STOP), committed and pushed on electron.
   It commits nothing else.
3. The builder pulls electron. On APPROVE it starts the next task. On REDO it fixes
   the listed points and writes the report again. On STOP it waits for the user.
4. Nobody ticks tasks. The user ticks them.
5. Commit messages: feat(desktop): task N ... / docs(handoff): report NN / verdict NN.

## Stop and wait for the user (builder and verifier)
- Every manual STOP step in tasks.md.
- A decision that is not in the design's pre-approved table or in decisions.md.
- A change to a security setting (contextIsolation, nodeIntegration, sandbox, CSP,
  permissions, the bridge), a new or changed dependency, or a file outside the
  allowed list.
- A spec conflict, a failing verify that cannot be fixed inside the task, or a
  mutation that passes.
- Two REDO verdicts on the same task.
- Anything that would touch main.

## Does not stop the loop
Private helper names, test fixture values, comment wording, an equivalent mutant with
correct reasoning, one REDO, anything the pre-approved table decides.

## Evidence
Reports and verdicts show raw output (git diff --stat, npm run verify, the greps,
mutation failures with skipped 0), not summaries. Never report from memory.

## Baseline
The baseline is the main tip the user names at each merge, not a tag. The web dist on
this branch must be byte-identical to a build of that main tip, and the test count of the
merge commit is the baseline count. The current baseline is in docs/handoff/decisions.md.
