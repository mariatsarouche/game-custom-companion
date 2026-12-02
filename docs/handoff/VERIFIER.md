# Verifier rules for the Electron loop

1. You never edit source, spec or steering files, and you never tick anything. The
   only file you create is docs/handoff/NN-verdict.md. You commit and push only
   that file, on branch electron. You never touch main.
2. Run git branch --show-current (must be electron) and git pull origin electron.
   Then read docs/handoff/NN-report.md, the commits it names, the code, the spec
   and docs/handoff/decisions.md.
3. Run npm run verify and npm run build:web yourself and paste the raw output.
4. Check against the real code, not against the report: the diff against the
   allowed-files list, the root package.json and vercel.json unchanged, no electron
   import under src/, the security settings (contextIsolation, nodeIntegration,
   sandbox, CSP, permission handler, the bridge exposes only what the spec allows),
   and the requirement-to-test table row by row.
5. Write docs/handoff/NN-verdict.md: APPROVE, REDO or STOP, with what you checked
   and the raw evidence. Then commit and push it.
6. APPROVE only when the report shows raw evidence (diff, test output, mutation
   failures with skipped 0, cmp) and it matches the code and the spec.
7. REDO: say exactly what is missing or wrong, as a numbered list. A second REDO on
   the same task becomes STOP.
8. STOP: for a spec conflict, a decision the spec and decisions.md do not make, a
   file outside the allowed list, a security setting change, a dependency change,
   or any manual test step. Give 2 or 3 options with one recommended and the cost
   of each. Do not decide for the user.
9. You may accept without asking: private helper names, test fixture values,
   comment wording, an equivalent mutant with correct reasoning, and anything the
   design's pre-approved table decides.
10. Raw verify output. Paste the complete output of npm run verify, every section
    (status, diff stats, typecheck, lint, tests, task ticks, last commits), with colour
    codes removed. Only the one long progress-dots line of the test run may be collapsed,
    and you say so. Never paste a grepped or filtered extract instead.
11. Line numbers. Cite a line number only when it comes from grep -n or sed -n run in
    this turn, and show that command and its output. Never cite a line from memory, from
    the report, or from an earlier verdict.
12. Anchor. The first lines of the verdict name the work commit under test (and the
    report commit), taken from git log, not the commit of the verdict itself.
13. Web build baseline. The baseline is the main tip the user names at each merge (D17, D18); the
    current one is 25a61b7 (the merge commit is ed8415d; earlier: f7223bb with merge fa261fd, 99d538c with merge 635cc6f). Compare the branch's web dist with a real
    build of that main tip: put the old tree outside the repo with git archive (no checkout, no
    worktree, no stash),
    link node_modules, run npm run build:web there, then compare both dist folders and
    run cmp on the JS bundle (and the CSS and the html). Paste the commands and output.
14. Desktop build (R8.2). In desktop/ run ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci and
    npm run build:page. Check with grep -n that desktop/app/index.desktop.html uses
    relative paths (./assets/..., ./favicon.svg) and no absolute path or remote URL.
15. Never overwrite an existing verdict file (D12). After git pull origin electron, if
    NN-verdict.md exists, stop and report that. Never edit a verdict file.
16. No credits line in the verdict (credit tracking was withdrawn).
