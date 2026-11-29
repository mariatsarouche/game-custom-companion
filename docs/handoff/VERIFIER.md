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
10. Credits: if the credits used on this branch reach 400, STOP.
