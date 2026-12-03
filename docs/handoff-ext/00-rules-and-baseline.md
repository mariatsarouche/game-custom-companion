# Extension builder: rules and baseline

## Rules (this branch only; no steering file)
- Branch `extension`. Commit and push there only. Never touch `main` or `electron`. Never merge.
- Do not change `src/core`, `src/ui`, `src/app`, `desktop/`, `.kiro/steering/*`.
- Hard cut: Wed Dec 2, 18:00 EET. Stop and report then.
- After each task a read-only sub-agent writes `NN-verdict.md` (PASS or REDO). Never overwrite;
  a second verdict for the same task is `NN-verdict-2.md`. Two REDOs on one task: stop, report.
- After every task: root `npm run verify` green, web dist hash equal to the baseline below.
- `*.vsix` is gitignored; it is force-added once, in Task 7.

## Baseline (main f7223bb, `npm ci`, node v22.23.4)
- Root `npm run verify`: typecheck exit 0, lint exit 0, tests 71 files / 975 tests passed.
- Web dist content hash (`npm run build:web`, then in `dist/`:
  `find . -type f | sort | xargs sha256sum | sha256sum`):
  `f80b1c8d94eb140da14cc46e73c134bdcd9e8b744ad20a55e876cf97d2ac3e36` (identical on two builds).
- `git diff f7223bb --stat -- src desktop vite.config.ts index.web.html index.desktop.html` is empty.
