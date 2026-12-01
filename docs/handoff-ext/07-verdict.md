VERDICT: PASS

Note: at the first check, Task 7 was not yet committed (README untracked, git status dirty). Commit de6f96f
"feat(extension): README and packaged .vsix (task 7)" landed during verification. All results below are against
de6f96f with a clean tree (`git status --short` empty).

| Criterion | Result | Evidence |
| --- | --- | --- |
| README install, settings, limits | met | `extension/README.md`: "Extensions: Install from VSIX...", six settings with names and defaults identical to package.json (coven, 240, 120, 10, intense, empty), limits: up to 2 min overcount (+15 s poll), no sound, no ghost art. |
| README vs code | met | tier1Ratio 0.75, tier2Ratio 1.0, ignoreBumpAt 2 in `src/core/escalation.ts`; `POLL_MS = 15_000` in `extension/src/extension.ts:13`. |
| vsix committed, one commit | met | `git ls-files extension` lists it; `git log --oneline -- extension/costume-companion-0.0.1.vsix` = only de6f96f; `*.vsix` at `.gitignore:156`. Working file equals `HEAD:` blob (cmp). |
| vsix contents | met | 7 entries: manifest, content types, extension/LICENSE.txt, readme.md, icon.png, package.json, dist/extension.js. No src or node_modules. engines.vscode ^1.90.0. |
| vsix dist equals build | met | `npm run build` output `extension/dist/extension.js` is byte-identical to the one unzipped from the vsix. |
| Whole spec R1-R10 | met | R2: `activity.ts` takes `clock: Clock`. R3-R5, R7: status view, reminders, six settings plus `chooseCostume` command, icon.test, settings.test all pass in the 54 extension tests. R6: grep in extension/src finds no http/fetch/XMLHttpRequest/process.env/writeFile/child_process; `fs` only in test files; `.update(` only in `extension.ts:57` (costume setting, Global) and `globalStateStorage.ts:20,23` (globalState). R9: `npx vitest run extension` = 6 files, 54 tests pass. R10: below. |
| Out of scope absent | met | No webview, sound (only a comment in packs.ts saying none), colour themes. Only settings write is the costume command. |
| Core untouched | met | `git diff f7223bb --stat -- src desktop .kiro/steering vite.config.ts index.web.html index.desktop.html` empty. `git ls-remote origin`: main = f7223bb, electron = 464c68a (unchanged, not ours). No local main branch; `origin/main` ref is not in the local clone, so ls-remote was used. |
| Root verify | met | `npm run verify` exit=0 three times; 77 files, 1029 tests (baseline 71/975 + 6/54). |
| Extension typecheck and build | met | `npm run typecheck` and `npm run build` succeed. |
| Web dist hash | met | `npm run build:web` then hash = `f80b1c8d94eb140da14cc46e73c134bdcd9e8b744ad20a55e876cf97d2ac3e36`, equals baseline. Tree still clean afterwards. |
| Verdicts 01-06 | met | All six begin `VERDICT: PASS`. |
| Smoke test | met | `/tmp/smoke7.cjs` with a stubbed `vscode`: status bar text `👻 0 min`, no background at start. |

No fixes required.
