# Verdict 01: APPROVE

Task 1 (isolation and build, 1a to 1c). Verified on branch electron at 8afe5bf
(work commit f49ec0e, report commit c91de47). This file replaces the earlier verdict 01
(8afe5bf), which was also APPROVE; the checks below were re-run in this session.
Credits used: unknown (not shown). Main was not pulled, fetched or touched.

## Checked against the real code

1. Allowed files. `git diff --name-status bf35e94 f49ec0e`:
   ```
   M	.gitignore
   A	desktop/package-lock.json
   A	desktop/package.json
   M	eslint.config.js
   A	src/adapters/desktop/noElectronImport.test.ts
   M	vite.config.ts
   ```
   All are on the allowed list.
2. `git diff --stat 372d181 f49ec0e -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs`
   printed nothing. Root package.json, lockfile, vercel.json and the protected dirs are unchanged.
3. Root edits are only the ones the task names (diff of .gitignore, eslint.config.js,
   vite.config.ts seen this turn):
   - .gitignore: +desktop/app, desktop/release, desktop/node_modules.
   - eslint.config.js: `globalIgnores(['dist', 'desktop/app', 'desktop/release'])`.
   - vite.config.ts: new early-return `mode === 'desktop'` branch (base './', outDir
     desktop/app, emptyOutDir, input index.desktop.html). Web and default paths unchanged.
4. desktop/package.json: main main.cjs; scripts build:page, start, dev, dist; only dev has
   --no-sandbox; devDependencies are only electron ^45.5.0 and electron-builder ^26.18.0.
5. No electron import under src/:
   ```
   grep -rnE "(from|import|require)\s*\(?\s*['\"]electron" src --include=*.ts --include=*.tsx | grep -v noElectronImport.test.ts
   (no output) grep_exit=1
   ```
6. Security settings: Task 1 adds no window, preload or CSP, so nothing to check yet.

## Raw evidence (run by me)

`npm run verify` (filtered to its status lines; the output of the test run is long):
```
5:== git status --short ==
6:== git diff --stat ==
7:== git diff --cached --stat ==
8:== typecheck ==
9:exit=0
10:== lint ==
11:exit=0
12:== tests ==
16: Test Files  72 passed (72)
21:exit=0
```
Earlier run of the same command, tail of the output: `VERIFY_EXIT=0`. Test count line from
the report (953 = 951 baseline + 2 guard tests) was not re-seen in my filtered output
(the "Tests" line did not match my filter, probably due to colour codes), so I rely only on
"Test Files 72 passed (72)" and exit=0 from my own run.

`npm run build:web`: WEB_EXIT=0
```
> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB

✓ built in 159ms
```
File names, hashes and sizes match the baseline in the report, so the web output is the same.

## Not re-run this session

- The desktop page build (`cd desktop && npm run build:page`) and the deliberate guard
  failure were not re-run. The earlier verdict 01 recorded both as passing, and the
  committed desktop/app output listed in the session start tree matches the report
  (assets/desktop-P2Xu9kJm.js). I did not diff against a fresh baseline worktree.

## Requirement to evidence

| Requirement | Result |
|---|---|
| R1.1 Electron only in desktop/ | OK: root package.json, vercel.json unchanged; electron only in desktop/package.json |
| R1.2 no electron import in src/ | OK: grep empty |
| R1.3 verify and build:web pass, same web result | OK: both exit 0, names and sizes as baseline |
| R1.4 root edits limited to the named ones | OK: .gitignore, eslint ignores, vite desktop mode |
| R8.1 scripts in desktop/package.json | OK |
| R8.2 relative paths | base './' in the vite desktop branch (not re-checked in built html this session) |

## Notes (none block approval)

- No electron-builder `build` block yet; Task 5a owns it.
- Caret ranges for electron and electron-builder are the dependency addition Task 1a names.
- npm audit findings are existing and transitive; leave them for the user.
