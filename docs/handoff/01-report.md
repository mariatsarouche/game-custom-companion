# Report 01: Task 1 (isolation and build, 1a to 1c)

Branch: electron. Work commit: f49ec0e (feat(desktop): task 1 isolation and build).
Credits used so far: unknown (the session does not show them).

## Preconditions

- get_sandbox_info: network_mode COMMON_DEPENDENCIES (allowed).
- git branch --show-current: `electron`. git pull origin electron: Already up to date (HEAD bf35e94).
- Read in order: electron-branch.md, BUILDER.md, the three spec files, decisions.md.
- ELECTRON_SKIP_BINARY_DOWNLOAD was not set in the sandbox, so desktop/ was installed with
  `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install`.

## Baseline (before any change, commit bf35e94, after `npm ci`, exit 0)

npm run verify: `VERIFY_EXIT=0`; typecheck exit=0, lint exit=0, tests exit=0.

```
 Test Files  71 passed (71)
      Tests  951 passed (951)
exit=0
```

npm run build:web: `WEB_EXIT=0`

```
vite v8.3.6 building client environment for web...
✓ 175 modules transformed.
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 155ms
```

Baseline test count for this run: 951 tests in 71 files (until "main merged").
Web dist file list and byte sizes at baseline:

```
./assets/tier1-Czy9piEz.mp3 24638
./assets/tier2-CPcwRXXW.mp3 40941
./assets/web-CStHyHbD.css 5313
./assets/web-Dw7wzvZG.js 369656
./favicon.svg 357
./icons.svg 5031
./index.web.html 469
```

## What changed

| File | Change |
|---|---|
| desktop/package.json | new: main main.cjs, scripts build:page, start, dev, dist; devDependencies electron ^45.5.0 and electron-builder ^26.18.0 only |
| desktop/package-lock.json | new, committed (283 packages) |
| .gitignore | +4 lines: desktop/app, desktop/release, desktop/node_modules |
| eslint.config.js | globalIgnores gets 'desktop/app' and 'desktop/release' (ignores only) |
| vite.config.ts | new `mode === 'desktop'` branch (base './', outDir desktop/app, emptyOutDir, input index.desktop.html); web and default modes unchanged |
| src/adapters/desktop/noElectronImport.test.ts | new: guard test, 2 tests |

Version check: `npm view` gave electron 45.5.0 and electron-builder 26.18.0 on 2026-11-29. Both were pinned with caret.

## Raw evidence (after the change)

npm run verify: `VERIFY_EXIT=0`

```
== git diff --stat ==
 eslint.config.js |  2 +-
 vite.config.ts   | 15 ++++++++++++++-
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  72 passed (72)
      Tests  953 passed (953)
exit=0
```

(953 = baseline 951 + the 2 new guard tests.)

npm run build:web: `WEB_EXIT=0`, output identical to baseline (same hashed file names, same sizes):

```
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
```

dist file list and sizes after: identical to the baseline list above (compared by eye; the
/tmp copies of the lists were lost between commands, so no `diff` output exists).

Root files unchanged: `git diff -- package.json vercel.json | wc -l` printed 0. package-lock.json
at the root is also unchanged (git diff --stat listed nothing for it).

Desktop page build, `cd desktop && npm run build:page`, exit 0:

```
vite v8.3.6 building client environment for desktop...
✓ 4 modules transformed.
desktop/app/index.desktop.html          0.40 kB │ gzip: 0.28 kB
desktop/app/assets/desktop-P2Xu9kJm.js  0.67 kB │ gzip: 0.38 kB
✓ built in 34ms
```

Files: desktop/app/index.desktop.html, assets/desktop-P2Xu9kJm.js, favicon.svg, icons.svg.
Relative paths in the output html:

```
<link rel="icon" type="image/svg+xml" href="./favicon.svg" />
<script type="module" crossorigin src="./assets/desktop-P2Xu9kJm.js"></script>
```

Ignored by git (`git status --short --ignored`): `!! desktop/app/`, `!! desktop/node_modules/`, `!! dist/`.

Grep, no electron import under src/ (excluding the guard test itself):

```
grep -rnE "(from|import|require)\s*\(?\s*['\"]electron" src --include=*.ts --include=*.tsx | grep -v noElectronImport.test.ts
(no output) grep exit=1
```

Deliberate failure of the guard: with `src/adapters/desktop/zzBad.ts` containing
`import { app } from 'electron'; export const x = app`:

```
FAIL src/adapters/desktop/noElectronImport.test.ts > no electron import under src/ > no source file imports electron
AssertionError: ./zzBad.ts: expected true to be false
Tests  1 failed | 1 passed (2)
```

The file was removed afterwards; git status shows no zzBad.ts.

Commit stat (git show --stat f49ec0e):

```
 .gitignore                                    |    5 +
 desktop/package-lock.json                     | 3587 +++++
 desktop/package.json                          |   18 +
 eslint.config.js                              |    2 +-
 src/adapters/desktop/noElectronImport.test.ts |   51 +
 vite.config.ts                                |   15 +-
 6 files changed, 3676 insertions(+), 2 deletions(-)
```

## Requirement to test

| Requirement | Check |
|---|---|
| R1.1 Electron deps and files only in desktop/ | root package.json, vercel.json unchanged (0 diff lines); electron only in desktop/package.json |
| R1.2 no electron import under src/ | noElectronImport.test.ts (scans every .ts/.tsx under src/, detector tested on good and bad forms); grep above; deliberate failure shown |
| R1.3 verify and build:web pass, same web result | verify exit 0; build:web exit 0; dist names and sizes identical |
| R1.4 root edits limited to the named ones | diff: .gitignore, eslint.config.js ignores, vite.config.ts desktop mode |
| R8.1 scripts in desktop/package.json | build:page, start, dev (only dev has --no-sandbox), dist |
| R8.2 relative paths | built html uses ./favicon.svg and ./assets/... |

## Decisions I made

- The electron-builder `build` config block was left out of desktop/package.json. Task 5a
  owns it; adding it now would be an extra. The `dist` script exists as listed in 1a.
- The desktop mode in vite.config.ts is a separate early-return branch, so the web and default
  branches are untouched code. It sets `build.outDir`, `emptyOutDir` and `base` and keeps the
  same react plugin and test block.
- The guard test is placed in src/adapters/desktop/ (allowed list) and uses
  `import.meta.glob` with `?raw`, like cssScan.test.ts, so it needs no Node types. It asserts
  at least 100 files scanned so an empty glob cannot pass silently.
- The ignores in eslint.config.js are in the global ignore list, not a new config block.

## Findings

- Design facts checked at the start: index.desktop.html loads /src/app/main.desktop.tsx;
  main.desktop.tsx is an empty `export {}`; vite.config.ts had web-only and both-entries
  modes. All match the design. The design says baseline commit 372d181; the branch HEAD at
  start was bf35e94 (spec files added on top). No conflict.
- The built desktop page loads a `type="module" crossorigin` script. Under the custom
  `app://` scheme in Task 3a the scheme must be registered as standard and secure for this to
  load. The design already says so.
- npm reports 9 moderate vulnerabilities at the root and 6 in desktop/ (existing and
  transitive). Not touched; `npm audit fix` would change dependencies.
- `/tmp` files written in one command were gone in the next one, so I kept no baseline file
  for the dist `diff`. The comparison above was done against the baseline list printed in
  the same session.

## Open questions

None.

## Credits

Credits used so far: unknown.

## Next

Stopped after Task 1. Waiting for the verifier's verdict (docs/handoff/01-verdict.md) and
your word that it is APPROVE before Task 2.
