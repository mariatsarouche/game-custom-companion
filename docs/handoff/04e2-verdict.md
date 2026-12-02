# Verdict 04e2: APPROVE

Work commit under test: b282bad (feat(desktop): task 4e2 showWindow bridge for the notification click, stricter icon test).
Report commit: 6bbce92 (docs(handoff): report 04e2). Both taken from `git log --oneline` (section E1 below).
Branch electron, pulled with `git pull origin electron` ("Already up to date"); docs/handoff/04e2-verdict.md did not exist before this file (rule 15).
Baseline: merge fa261fd, main tip f7223bb (D19, rule 13). Files read: VERIFIER.md (rules 10 to 16), electron-branch.md, 04e2-report.md, 04z2-verdict.md was not edited, decisions.md D21 and D22, the design row "Notification click", requirements R3.1 and R3.2.

Verdict: **APPROVE.** The user's manual retest of 4e item 4 (and items 2 and 5) is next. A verifier cannot see whether a real Mint window comes back to the front; only the user's click on a real OS notification shows that.

Not blocking, recorded for the user (details in the sections below):
- Mutant O7 (icon replaced by the literal `'/src/adapters/desktop/ghost-icon-256.png'`) survives. In vitest that literal is the same string Vite returns, so no test run under vitest can tell them apart.
- Mutant B2 (bridge's showWindow read once at build time instead of at click time) survives. In the real app the bridge object is fixed when the page loads, so the behaviour is the same.
- O2 and B4 survive and are equivalent (the outer try in osNotifier.ts swallows the TypeError, and focusWindow has already run).

---

## 1. Files and scope

E2, E3, E4 and E5 below are the raw commands. Result:

- b282bad touches 19 files: desktop/main.cjs, desktop/preload.cjs, three desktop/lib tests, src/adapters/desktop (bridge.d.ts, osNotifier.ts, osNotifier.test.ts), src/app (buildDesktopApp.ts, buildDesktopApp.test.ts), .kiro/specs/desktop-electron (design.md, tasks.md), docs/handoff (decisions.md, mut/README.md, five mut specs). All are on the allowed list in electron-branch.md.
- 6bbce92 touches only docs/handoff/04e2-report.md.
- `git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web` is empty (E4).
- No package.json, package-lock.json, desktop/package.json or vercel.json change in the work commit (E5 is empty).
- No electron import under src/: the only matches are the strings inside noElectronImport.test.ts (E6).
- tasks.md: the work commit changed one line (the "(tierName)" wording in 4b, which the user allowed). No tick was added by the builder; the verify output below shows only the core-engine ticks.

## 2. Security: the bridge change

**Is it covered?** electron-branch.md says a change to the bridge stops the loop unless the design's pre-approved table decides it. The table row "Notification click" says: window.focus(); if manual step C shows the hidden window does not come forward, the builder adds showWindow() (empty message, main shows and focuses) without asking, and says so in the report. R3.1 allows a second function showWindow() under that condition, and R3.2 allows the page to send "an empty showWindow message, if it exists". The condition is met: the user reported 4e item 4 as failed (D22, report table, and the user's instruction for this round). The user's instruction also names the change explicitly, including "restore if minimised". So the change is covered twice and does not need a STOP. The report says so in its table.

**What the code does** (E16, E17, E18, E19, all from grep -n or sed -n this turn):

- Exactly two exposed functions: `preload.cjs` line 42 is `contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow });`. One call to exposeInMainWorld.
- `showWindow` in the preload (lines 38 to 40) takes no parameter and runs `ipcRenderer.send('window:show')` with one argument, the channel. Nothing from the page is forwarded. It returns nothing.
- The handler in main.cjs (lines 144 to 149) is `ipcMain.on(CHANNEL_SHOW, (event, ...args) => {...})`. It reads `event.senderFrame ? event.senderFrame.url : ''` (line 145), returns unless `isAppUrl(frameUrl)` (line 146), so a missing frame gives `''` and is ignored (fails closed), returns when `args.length !== 0` (line 147), and then calls `showWindow()` (line 148).
- `showWindow()` in main.cjs (lines 31 to 36) is the existing function, also used by the second launch: it returns if the window is null or destroyed, restores if minimised, shows, focuses. Unchanged by this commit (the diff in E19 does not touch it).
- `git diff 84ecf7b b282bad -- desktop/main.cjs desktop/preload.cjs` (E19): in main.cjs only the `CHANNEL_SHOW` constant and the new handler were added; in preload.cjs only a comment line, the new function and the exposed object. Nothing else.
- Security settings unchanged: contextIsolation true (line 53), nodeIntegration false (line 54), sandbox true (line 55), backgroundThrottling false (line 56), autoplayPolicy (line 58, from 04z2), will-navigate (85), will-redirect (91), will-frame-navigate (92), window open handler (97), permission request and check handlers (176, 179). `git diff --stat 84ecf7b HEAD -- index.desktop.html ...` (E20) shows only main.cjs and preload.cjs changed, so the CSP in index.desktop.html, appPath.cjs, validate.cjs and source.cjs are unchanged. The mutation spec main-config.json (46 of 46 killed) pins these settings again.

**Residual risk: can an app-origin page abuse window:show?** Yes in principle: any script running in a frame of app://companion can call `desktopBridge.showWindow()` in a loop, and the main process will show and focus the window each time, which would steal focus from whatever the user is doing. There is no rate limit. What limits it:

- The only code that can run at that origin is the app's own bundle: script-src 'self' (CSP in index.desktop.html), no remote scripts, navigation away from the app origin is blocked, and every other origin is rejected by the handler (the behaviour test sends https://example.com/, app://companion.evil/, app://other/, an empty URL, an undefined URL, a null frame and an undefined frame; all ignored).
- The message carries no data, so it cannot leak anything, run a command, open a URL or change a setting. The worst effect is a nuisance (focus stealing, a hidden window reappearing) caused by a bug in the app's own code.
- A rate limit would be a new behaviour that nothing in the spec asks for; I do not require it. If the user wants it, it is a small later change.

The check on the sender is the same one the subscription uses (only the frame URL; it does not compare `event.sender` with the main window's webContents). There is one window, so this is equal in effect.

## 3. The click path

- osNotifier.ts (E22, lines 80 to 91): `shown.onclick` calls `focusWindow()` inside its own try (lines 81 to 85), then `showWindow?.()` inside its own try (lines 86 to 90). A throw in focus does not stop show; a throw in show does not escape.
- buildDesktopApp.ts line 107 (E23): `showWindow: () => deps.bridge?.showWindow?.()`. The arrow reads `deps.bridge` and `.showWindow` when the click happens, as the comment on line 106 says. The built bundle (E15) contains `showWindow:()=>e.bridge?.showWindow?.()`.
- bridge.d.ts line 14 (E23): `showWindow?(): void;`, optional.
- window.focus() is kept (`focusWindow: deps.focusWindow`, buildDesktopApp.ts line 105).

## 4. Tests, judged

- preload.test.mjs: checks exactly the two keys in order, that showWindow sends `[['window:show']]` and returns undefined, that arguments the page passes do not change the message, that it registers no listener, that subscribe and show are independent, and that the source has two `ipcRenderer.send(` calls. 10 of my 10 preload mutants were killed (channel renamed, payload added, args forwarded, not exposed, ipcRenderer exposed too, no-op, twice, extra subscribe, reply listener, sendSync).
- main.behaviour.test.mjs (main.cjs against a fake electron): two registered channels; a hidden and minimised window is restored, shown and focused; a hidden-only window is shown and focused but not restored; seven different foreign or missing frames are ignored; any data is ignored; no throw after destroy or close. My 14 main.cjs mutants were all killed (origin check removed, inverted, missing frame fails open, data check removed or loosened to one or to five arguments, show only, restore removed, focus removed, show removed, null guard removed, destroyed guard removed, channel renamed, `once` instead of `on`).
- window.config.test.mjs: the handler text and a count of exactly two frame checks that fail closed. I re-ran main-config alone: 46 of 46 killed, including #36 and #44 that the report says survived at first (section 7).
- osNotifier.test.ts and buildDesktopApp.test.ts: order focus then show; focus that throws still lets show run; show that throws does not escape; no showWindow means only focus; the same through the composition, with a bridge without showWindow and with no bridge. My mutants killed: show removed, order swapped, focus try removed, show try removed, onclick never set, bridge function wrong, show called twice, focus replaced, focus removed, showWindow not passed. Survivors: O2, B4 (equivalent), B2 (a gap in the test, no production effect). See section 5 and 6.

Total of my own mutants: preload 10, main 14, osNotifier 13, buildDesktopApp 8 = 45, in a copy via in-copy.sh with my own specs in /projects/sandbox/verifier-scratch-04e2/specs/. Survivors: O2, O7, B2, B4. Every run shows `skipped 0`, `restore cmp exit=0` and the same fingerprint of the real tree (e3b0c442..., the hash of an empty git status and empty diffs, equal before and after each run).

## 5. The icon test (04z2 survivor O6)

| Mutant | Result |
|---|---|
| O6 `OS_NOTIFICATION_ICON = '/ghost-icon-256.png'` | KILLED (1 failed, 26 passed, skipped 0) |
| O7 `'/src/adapters/desktop/ghost-icon-256.png'` | **SURVIVED** |
| O8 `'/assets/ghost-icon-256-DCccydEl.png'` (hashed build name) | KILLED |
| O9 `'/src/adapters/desktop/ghost-icon-512.png'` | KILLED |
| O10 `'/src/adapters/desktop/ghost-icon-256.png?v=1'` | KILLED |
| O13 `'./ghost-icon-256.png'` | KILLED |
| O11 icon option dropped from the Notification options | KILLED (2 failed) |

O6 is now killed. O7 survives because inside vitest the Vite URL of the file is exactly `/src/adapters/desktop/ghost-icon-256.png`, the same string as the literal, and the test compares the value with the Vite URL of the same file. A vitest test cannot tell them apart. This is not an equivalent mutant in production (a hard-coded `/src/...` path does not exist under app://companion), but it is outside what a unit test can see. The built bundle shows the real value: `new URL(\`ghost-icon-256-DCccydEl.png\`,import.meta.url).href` (E14), so the shipped code resolves the hashed asset, and `desktop/app/assets/ghost-icon-256-DCccydEl.png` is in the build output (E11). If the user wants this closed, a source-text test (the file osNotifier.ts must contain `import ghostIconUrl from './ghost-icon-256.png'` and `OS_NOTIFICATION_ICON: string = ghostIconUrl`) would do it. I do not require it.

The `?inline` import: grep in src and desktop shows it only in osNotifier.test.ts line 6 and a comment on line 8 (E14). The desktop bundle has 0 matches for `data:image/png` and 0 for the PNG base64 start `iVBORw0KGgo` (E14). So the inline import is in the test only.

## 6. Survivors of my own mutants, honest account

- O2 (`showWindow?.()` becomes `showWindow()`): with no showWindow the call throws a TypeError inside its own try, which swallows it; focus has run before. Equivalent.
- B4 (`deps.bridge?.showWindow?.()` becomes `deps.bridge?.showWindow()`): same reasoning. Equivalent.
- B2 (`showWindow: deps.bridge?.showWindow` read at build time): no test replaces the bridge's showWindow after the app is built, so the claim "read at click time" in the comment on line 106 is not pinned by a test. In the real app the contextBridge object is created before the page script runs and does not change, so the behaviour is the same. A gap in the test, no effect on the product.
- O7: above.

## 7. Mutation runs required by the instruction

`bash docs/handoff/mut/run-all.sh main-config` (E26): 46 mutants, 46 killed, skipped 0, including #36 "subscribe origin check removed" and #44 "show fails open on a null frame", the two the report says first survived. The report's explanation (the second handler made the frame check appear twice, so the grep needed a count) matches the new `toBe(2)` assertion seen in the test diff. The fixed test works.

The whole `bash docs/handoff/mut/run-all.sh` ran once in the foreground (E27): 451 mutants (the sum of the 16 specs), 443 KILLED, 8 SURVIVED, every line `skipped 0`, every spec `restore cmp exit=0`. The 8 survivors match the README's expected list one for one:

| Spec | Survivor | README list |
|---|---|---|
| parseProcesses.json | #29 | yes |
| presence.json | #34 | yes |
| osNotifier.json | #15 | yes |
| source.json | #10, #12, #13 | yes |
| appPath.json | #7 | yes |
| main-behaviour.json | #15 | yes |

No survivor outside the list. Fingerprint line (end of E27): `real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)`. git status --short before and after the full run was empty both times (E26 and E27 show the commands and output).

## 8. Builds

- npm run verify (E7): typecheck exit 0, lint exit 0, tests exit 0: 86 files, 1255 tests passed. The baseline of the merge commit is 1225 in 83 files (D19), so the branch adds 30 tests and 3 files. git status and both diff sections are empty.
- npm run build:web (E8) and the baseline (E9): `git archive f7223bb` into /projects/sandbox/verifier-scratch-04e2/base2 (outside the repo, no checkout, no worktree, no stash), node_modules linked, real `npm run build:web` there. `diff -r` of the two dist folders: no differences. `cmp` on all 8 files (web-NCNKVmGp.js, web-B_NBT_ux.css, index.web.html, favicon.svg, icons.svg, the svg and both mp3 files): identical. The web dist is byte-identical to a real build of f7223bb.
- Desktop (E10 to E13): `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` added 283 packages; `npm run build:page` built desktop/app. grep -n shows `./favicon.svg` (line 5), `./assets/desktop-CkHm0MEm.js` (line 12), `./assets/desktop-B_NBT_ux.css` (line 13); no http(s) URL and no absolute path.
- git status --short after all builds: empty (E24). Ignored build folders (dist, desktop/app, desktop/node_modules) are not tracked.

## 9. Other notes (no action needed)

- The comment above the subscription handler in main.cjs (line 135) still says "The only message the page can send: a subscription." That is now out of date. Comment wording is acceptable under rule 9.
- Manual steps that remain for the user: item 4 (click on the OS notification brings the window back, also when it was closed with X and when it is minimised), item 2 (focused: toast only) and item 5 (no "CSP blocks eval" in the Issues panel). I did not run any manual step.

## Decision

APPROVE. Next: the user's manual retest of 4e item 4, and items 2 and 5.

---

# Raw evidence

All commands were run in /projects/sandbox/game-custom-companion this turn. Colour codes removed. The only collapsed line is the progress-dots line of the test run in E7 (1255 characters), marked in the text.

### E1 git branch, status, log

```
$ git branch --show-current; git status --short; git log --oneline -n 5
electron
6bbce92 docs(handoff): report 04e2
b282bad feat(desktop): task 4e2 showWindow bridge for the notification click, stricter icon test
84ecf7b verdict 04z2
a0a53da docs(handoff): report 04z2
75f8833 feat(desktop): task 4z2 sound unlocked at start, autoplay pinned, warnings to console, notification title and ghost icon
```

### E2 allowed files, work commit

```
$ git show --stat --format='%h %s' b282bad
b282bad feat(desktop): task 4e2 showWindow bridge for the notification click, stricter icon test

 .kiro/specs/desktop-electron/design.md      |  5 ++-
 .kiro/specs/desktop-electron/tasks.md       |  2 +-
 desktop/lib/main.behaviour.test.mjs         | 64 ++++++++++++++++++++++++++++-
 desktop/lib/preload.test.mjs                | 31 ++++++++++++--
 desktop/lib/window.config.test.mjs          |  8 +++-
 desktop/main.cjs                            | 10 +++++
 desktop/preload.cjs                         | 10 ++++-
 docs/handoff/decisions.md                   | 10 +++++
 docs/handoff/mut/README.md                  | 10 ++---
 docs/handoff/mut/specs/buildDesktopApp.json | 19 ++++++++-
 docs/handoff/mut/specs/main-behaviour.json  | 38 +++++++++++++++--
 docs/handoff/mut/specs/main-config.json     | 34 ++++++++++++++-
 docs/handoff/mut/specs/osNotifier.json      | 36 ++++++++++++++--
 docs/handoff/mut/specs/preload.json         | 35 +++++++++++++---
 src/adapters/desktop/bridge.d.ts            |  5 +++
 src/adapters/desktop/osNotifier.test.ts     | 63 +++++++++++++++++++++++++++-
 src/adapters/desktop/osNotifier.ts          | 12 +++++-
 src/app/buildDesktopApp.test.ts             | 20 +++++++++
 src/app/buildDesktopApp.ts                  |  2 +
 19 files changed, 379 insertions(+), 35 deletions(-)
```

### E3 report commit

```
$ git show --stat --format='%h %s' 6bbce92
6bbce92 docs(handoff): report 04e2

 docs/handoff/04e2-report.md | 729 ++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 729 insertions(+)
```

### E4 forbidden paths against main tip

```
$ git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web
[exit=0; no output above means empty]
```

### E5 package files in the work commit

```
$ git diff --stat 84ecf7b b282bad -- package.json package-lock.json desktop/package.json desktop/package-lock.json vercel.json
[no output above means empty]
```

### E6 electron import under src

```
$ grep -rn "from 'electron'\|require('electron')" src
src/adapters/desktop/noElectronImport.test.ts:33:      "import { app } from 'electron'",
src/adapters/desktop/noElectronImport.test.ts:37:      "const e = require('electron')",
src/adapters/desktop/noElectronImport.test.ts:39:      "export { app } from 'electron'",
```

### E7 npm run verify (colour codes removed; only the dots line collapsed, it was 1255 characters)

```
$ npm run verify

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
== git diff --stat ==
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

[DOTS LINE COLLAPSED: 1255 chars of progress dots]

 Test Files  86 passed (86)
      Tests  1255 passed (1255)
   Start at  17:39:50
   Duration  32.24s (tests 86%, import 10%, transform 3%, worker 1%)
exit=0
== task ticks (core-engine) ==
29:- [x] 1. Project scaffolding
36:- [x] 2. Core types and ports
52:- [x] 4. Sessions
58:  - [x] 4.1 Property test P7: idempotence of duplicate events.
61:- [x] 5. Play totals
68:  - [x] 5.1 Property tests P4 (non-negative), P5 (union lower bound: overall >= largest per-game), P6 (midnight conservation).
71:- [x] 6. Goals
76:- [x] 7. Continuous play and breaks
79:  - [x] 7.1 Property test P3: break reset.
82:- [x] 8. Escalation
85:  - [x] 8.1 Property tests P1 (range 0..2) and P2 (monotonic within a run, no break).
88:- [x] 9. Reminders
91:  - [x] 9.1 Property test P10: at most one reminder per tier per continuous run.
94:- [x] 10. Suspend and crash recovery
97:  - [x] 10.1 Property test P9: suspend gaps never counted.
100:- [x] 11. Persistence
105:  - [x] 11.1 Property test P8: save/load round-trip.
108:- [x] 12. Engine
112:  - [x] 12.2 Engine part 2: tick, suspend, tier, reminders, outgoing events, advance (fast-forward). _Requirements: R2.2, R5.1-R5.4, R7, R8.5, R9.1-R9.5, R11.1, R11.3, R11.4_
113:  - [x] 12.3 Engine part 3: load and startup recovery, saves, subscribe, evening integration tests, final cross-check. _Requirements: R5.3, R5.4, R10.1-R10.4, R10.6, R11.1-R11.4_
114:  - [x] 12.1 Property test P11: determinism over random event sequences (same clock + seed).
119:- [x] 14. Checkpoint
== last commits ==
6bbce92 docs(handoff): report 04e2
b282bad feat(desktop): task 4e2 showWindow bridge for the notification click, stricter icon test
84ecf7b verdict 04z2
a0a53da docs(handoff): report 04z2
75f8833 feat(desktop): task 4z2 sound unlocked at start, autoplay pinned, warnings to console, notification title and ghost icon
```

### E8 npm run build:web

```
$ npm run build:web

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-B_NBT_ux.css         10.66 kB │ gzip:   2.79 kB
dist/assets/web-NCNKVmGp.js         406.12 kB │ gzip: 135.24 kB

✓ built in 142ms
```

### E9 baseline: git archive f7223bb outside the repo, real build, diff -r, cmp

```
$ git archive f7223bb | tar -x -C /projects/sandbox/verifier-scratch-04e2/base2 ; ln -s node_modules ; npm run build:web ; diff -r ; cmp

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-B_NBT_ux.css         10.66 kB │ gzip:   2.79 kB
dist/assets/web-NCNKVmGp.js         406.12 kB │ gzip: 135.24 kB

✓ built in 138ms
diff -r: no differences
cmp identical: ./assets/accessory-DzW8Wsni.svg
cmp identical: ./assets/tier1-Czy9piEz.mp3
cmp identical: ./assets/tier2-CPcwRXXW.mp3
cmp identical: ./assets/web-B_NBT_ux.css
cmp identical: ./assets/web-NCNKVmGp.js
cmp identical: ./favicon.svg
cmp identical: ./icons.svg
cmp identical: ./index.web.html
```

### E10 desktop: npm ci (no Electron binary)

```
$ cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci
npm warn deprecated rimraf@2.6.3: Rimraf versions prior to v4 are no longer supported
npm warn deprecated inflight@1.0.6: This module is not supported, and leaks memory. Do not use it. Check out lru-cache if you want a good and tested way to coalesce async requests by a key value, which is much more comprehensive and powerful.
npm warn deprecated glob@7.2.3: Old versions of glob are not supported, and contain widely publicized security vulnerabilities, which have been fixed in the current version. Please update. Support for old versions may be purchased (at exorbitant rates) by contacting i@izs.me
npm warn deprecated boolean@3.2.0: Package no longer supported. Contact Support at https://www.npmjs.com/support for more info.

added 283 packages, and audited 284 packages in 2s

47 packages are looking for funding
  run `npm fund` for details

6 moderate severity vulnerabilities

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
```

### E11 desktop: build:page

```
$ cd desktop && npm run build:page

> costume-companion-desktop@0.0.0 build:page
> cd .. && vite build --mode desktop

vite v8.3.6 building client environment for desktop...
transforming...
✓ 178 modules transformed.
rendering chunks...
computing gzip size...
desktop/app/index.desktop.html                    0.77 kB │ gzip:   0.43 kB
desktop/app/assets/ghost-icon-256-DCccydEl.png   10.46 kB
desktop/app/assets/tier1-Czy9piEz.mp3            24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg        36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3            40.94 kB
desktop/app/assets/desktop-B_NBT_ux.css          10.66 kB │ gzip:   2.79 kB
desktop/app/assets/desktop-CkHm0MEm.js          406.99 kB │ gzip: 135.54 kB

✓ built in 144ms
```

### E12 relative paths in the desktop page

```
$ grep -n 'src=\|href=' desktop/app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-CkHm0MEm.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-B_NBT_ux.css">
```

### E13 no remote URL and no absolute path

```
$ grep -n 'https\?://' desktop/app/index.desktop.html ; grep -n 'src="/\|href="/' desktop/app/index.desktop.html
no http(s) URL
no absolute path
```

### E14 icon in the built bundle: the ?inline import is in the test only

```
$ grep -c 'data:image/png' desktop/app/assets/desktop-*.js ; grep -c 'iVBORw0KGgo' ... ; grep -o 'ghost-icon-256.\{0,60\}' ... ; grep -rn '?inline' src desktop/lib
0
0
,setGames(e){a=[...e]}}}var ru=new URL(`ghost-icon-256-DCccydEl.png`,import.meta.url).href,iu=`Costume Companion`,
src/adapters/desktop/osNotifier.test.ts:6:import iconInline from './ghost-icon-256.png?inline';
src/adapters/desktop/osNotifier.test.ts:8:/** The PNG bytes, from the base64 data URL Vite makes with ?inline. */
```

### E15 bundle: showWindow in the click path

```
$ grep -o '.\{60\}showWindow.\{60\}' desktop/app/assets/desktop-*.js
function U({inner:e,notification:t,hasFocus:n,focusWindow:r,showWindow:i}){if(t!==void 0&&t.permission==="default")try{t.requestPe
.notification,hasFocus:e.hasFocus,focusWindow:e.focusWindow,showWindow:()=>e.bridge?.showWindow?.()})}),g=uu({audio:e.audio??Ld,so
```

### E16 desktop/preload.cjs (whole file)

```
$ sed -n '1,60p' desktop/preload.cjs | cat -n   [numbers are the file's line numbers: grep -n '' desktop/preload.cjs]
1:'use strict';
2:
3:// Preload bridge. It runs sandboxed, so the only module it can require is 'electron'
4:// (decision D9): the validation below is a copy of desktop/lib/validate.cjs, and
5:// desktop/lib/preload.test.mjs fails if the two function texts differ.
6:
7:const { contextBridge, ipcRenderer } = require('electron');
8:
9:const MAX_NAMES = 2000;
10:const MAX_NAME_LENGTH = 256;
11:
12:function validateProcessNames(value) {
13:  if (!Array.isArray(value)) return null;
14:  if (value.length > MAX_NAMES) return null;
15:  for (const item of value) {
16:    if (typeof item !== 'string') return null;
17:    if (item.length > MAX_NAME_LENGTH) return null;
18:  }
19:  return value.slice();
20:}
21:
22:// The first function of the bridge. The callback receives only arrays of strings.
23:function subscribeProcesses(callback) {
24:  if (typeof callback !== 'function') return () => {};
25:  const listener = (_event, payload) => {
26:    const names = validateProcessNames(payload);
27:    if (names !== null) callback(names);
28:  };
29:  ipcRenderer.on('processes', listener);
30:  ipcRenderer.send('processes:subscribe');
31:  return () => {
32:    ipcRenderer.removeListener('processes', listener);
33:  };
34:}
35:
36:// The second function (the design's pre-approved fallback, D22): ask the main process to show and focus the
37:// window, for a click on an OS notification. It sends an empty message; anything the page passes is ignored.
38:function showWindow() {
39:  ipcRenderer.send('window:show');
40:}
41:
42:contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow });
```

### E17 desktop/main.cjs (security settings, handlers)

```
$ grep -n 'contextIsolation\|nodeIntegration\|sandbox\|autoplayPolicy\|backgroundThrottling\|webSecurity\|setPermission\|setWindowOpenHandler\|will-navigate\|will-redirect\|will-frame-navigate\|ipcMain\|CHANNEL_\|isAppUrl\|Content-Security' desktop/main.cjs
9:const { app, BrowserWindow, ipcMain, net, protocol, session, shell } = require('electron');
17:const CHANNEL_PROCESSES = 'processes';
18:const CHANNEL_SUBSCRIBE = 'processes:subscribe';
19:const CHANNEL_SHOW = 'window:show';
38:function isAppUrl(url) {
53:      contextIsolation: true,
54:      nodeIntegration: false,
55:      sandbox: true,
56:      backgroundThrottling: false,
58:      autoplayPolicy: 'no-user-gesture-required',
74:  // argument of will-navigate is deprecated and only a fallback. A missing target is
76:  // - will-navigate (main frame): an app URL is allowed; an http or https URL is
78:  // - will-redirect: anything that is not an app URL is prevented, nothing is opened.
79:  // - will-frame-navigate: subframes only (the main frame is handled by will-navigate,
83:    if (!isAppUrl(navigationTarget(event, legacyUrl))) event.preventDefault();
85:  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
87:    if (isAppUrl(target)) return;
91:  mainWindow.webContents.on('will-redirect', blockForeignNavigation);
92:  mainWindow.webContents.on('will-frame-navigate', (event, legacyUrl) => {
97:  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
113:  webContents.send(CHANNEL_PROCESSES, toMessage(names));
136:ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
138:  if (!isAppUrl(frameUrl)) return;
144:ipcMain.on(CHANNEL_SHOW, (event, ...args) => {
146:  if (!isAppUrl(frameUrl)) return;
176:    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
179:    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => allowPermission(permission));
```

### E18 desktop/main.cjs, showWindow function and the two handlers

```
$ sed -n '31,36p;135,149p' desktop/main.cjs
function showWindow() {
  if (mainWindow === null || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}
// The only message the page can send: a subscription. Reply with the latest list.
ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
  if (!isAppUrl(frameUrl)) return;
  if (latestNames !== null) sendProcesses(event.sender, latestNames);
});

// The second message the page can send (D22): show, restore and focus the window, for a click on an OS
// notification. Same checks as the subscription: only a frame of the app origin, and the message carries no data.
ipcMain.on(CHANNEL_SHOW, (event, ...args) => {
  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
  if (!isAppUrl(frameUrl)) return;
  if (args.length !== 0) return;
  showWindow();
});
```

### E19 what changed in main.cjs and preload.cjs since the 04z2 verdict

```
$ git diff 84ecf7b b282bad -- desktop/main.cjs desktop/preload.cjs
diff --git a/desktop/main.cjs b/desktop/main.cjs
index 1567083..3f36b43 100644
--- a/desktop/main.cjs
+++ b/desktop/main.cjs
@@ -16,6 +16,7 @@ const START_URL = `${APP_ORIGIN}/index.desktop.html`;
 const POLL_INTERVAL_MS = 5000;
 const CHANNEL_PROCESSES = 'processes';
 const CHANNEL_SUBSCRIBE = 'processes:subscribe';
+const CHANNEL_SHOW = 'window:show';
 
 // The custom scheme must be registered before the app is ready.
 protocol.registerSchemesAsPrivileged([
@@ -138,6 +139,15 @@ ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
   if (latestNames !== null) sendProcesses(event.sender, latestNames);
 });
 
+// The second message the page can send (D22): show, restore and focus the window, for a click on an OS
+// notification. Same checks as the subscription: only a frame of the app origin, and the message carries no data.
+ipcMain.on(CHANNEL_SHOW, (event, ...args) => {
+  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
+  if (!isAppUrl(frameUrl)) return;
+  if (args.length !== 0) return;
+  showWindow();
+});
+
 // A second launch shows the hidden window (R2.7).
 if (!app.requestSingleInstanceLock()) {
   app.quit();
diff --git a/desktop/preload.cjs b/desktop/preload.cjs
index d7e4fd2..abbc112 100644
--- a/desktop/preload.cjs
+++ b/desktop/preload.cjs
@@ -19,7 +19,7 @@ function validateProcessNames(value) {
   return value.slice();
 }
 
-// The one function of the bridge. The callback receives only arrays of strings.
+// The first function of the bridge. The callback receives only arrays of strings.
 function subscribeProcesses(callback) {
   if (typeof callback !== 'function') return () => {};
   const listener = (_event, payload) => {
@@ -33,4 +33,10 @@ function subscribeProcesses(callback) {
   };
 }
 
-contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses });
+// The second function (the design's pre-approved fallback, D22): ask the main process to show and focus the
+// window, for a click on an OS notification. It sends an empty message; anything the page passes is ignored.
+function showWindow() {
+  ipcRenderer.send('window:show');
+}
+
+contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow });
```

### E20 index.desktop.html CSP unchanged since 84ecf7b

```
$ git diff --stat 84ecf7b HEAD -- index.desktop.html desktop/main.cjs desktop/preload.cjs desktop/lib/appPath.cjs desktop/lib/validate.cjs desktop/lib/source.cjs
 desktop/main.cjs    | 10 ++++++++++
 desktop/preload.cjs | 10 ++++++++--
 2 files changed, 18 insertions(+), 2 deletions(-)
```

### E21 osNotifier.ts click path

```
$ grep -n 'focusWindow\|showWindow\|onclick\|OS_NOTIFICATION_ICON\|ghostIconUrl' src/adapters/desktop/osNotifier.ts
3:import ghostIconUrl from './ghost-icon-256.png';
8:export const OS_NOTIFICATION_ICON: string = ghostIconUrl;
18:  onclick: ((...args: never[]) => unknown) | null;
36:  focusWindow: () => void;
38:   * desktopBridge.showWindow: the main process shows, restores and focuses the window (D22). window.focus()
39:   * alone does not bring a hidden window back. Called after focusWindow on a click. Optional.
41:  showWindow?: () => void;
62:export function createOsNotifier({ inner, notification, hasFocus, focusWindow, showWindow }: OsNotifierDeps): Notifier {
79:        const shown = new notification(title, { body, icon: OS_NOTIFICATION_ICON });
80:        shown.onclick = () => {
82:            focusWindow();
84:            // Go on: showWindow below can still bring the window back.
87:            showWindow?.();
```

### E22 osNotifier.ts lines 80 to 91

```
$ sed -n '80,91p' src/adapters/desktop/osNotifier.ts
        shown.onclick = () => {
          try {
            focusWindow();
          } catch {
            // Go on: showWindow below can still bring the window back.
          }
          try {
            showWindow?.();
          } catch {
            // Nothing else to do: the window stays as it is.
          }
        };
```

### E23 buildDesktopApp.ts and bridge.d.ts

```
$ grep -n 'showWindow\|focusWindow' src/app/buildDesktopApp.ts src/adapters/desktop/bridge.d.ts
src/app/buildDesktopApp.ts:45:  focusWindow: () => void;
src/app/buildDesktopApp.ts:105:      focusWindow: deps.focusWindow,
src/app/buildDesktopApp.ts:106:      // The bridge's showWindow, when the preload has it (D22). Read at click time, so it is always the current bridge.
src/app/buildDesktopApp.ts:107:      showWindow: () => deps.bridge?.showWindow?.(),
src/adapters/desktop/bridge.d.ts:14:  showWindow?(): void;
```

### E24 git status after the desktop build

```
$ git status --short
[end]
```

### E25 my own mutation specs and runs (in-copy.sh, one at a time, foreground)

```
--- specs/preload.json
[
 {"name": "P1 channel renamed", "from": "ipcRenderer.send('window:show');", "to": "ipcRenderer.send('window:shown');"},
 {"name": "P2 payload added", "from": "ipcRenderer.send('window:show');", "to": "ipcRenderer.send('window:show', 1);"},
 {"name": "P3 showWindow not exposed", "from": "{ subscribeProcesses, showWindow }", "to": "{ subscribeProcesses }"},
 {"name": "P4 ipcRenderer exposed too", "from": "{ subscribeProcesses, showWindow }", "to": "{ subscribeProcesses, showWindow, ipcRenderer }"},
 {"name": "P5 page arguments forwarded", "from": "function showWindow() {\n  ipcRenderer.send('window:show');", "to": "function showWindow(...a) {\n  ipcRenderer.send('window:show', ...a);"},
 {"name": "P6 show also subscribes", "from": "ipcRenderer.send('window:show');", "to": "ipcRenderer.send('window:show'); ipcRenderer.send('processes:subscribe');"},
 {"name": "P7 show sent twice", "from": "ipcRenderer.send('window:show');", "to": "ipcRenderer.send('window:show'); ipcRenderer.send('window:show');"},
 {"name": "P8 show is a no-op", "from": "ipcRenderer.send('window:show');", "to": ""},
 {"name": "P9 show listens for a reply", "from": "ipcRenderer.send('window:show');", "to": "ipcRenderer.on('window:show', () => {}); ipcRenderer.send('window:show');"},
 {"name": "P10 sendSync", "from": "ipcRenderer.send('window:show');", "to": "ipcRenderer.sendSync('window:show');"}
]
--- specs/main.json
[
 {"name": "M1 show handler: origin check removed", "from": "ipcMain.on(CHANNEL_SHOW, (event, ...args) => {\n  const frameUrl = event.senderFrame ? event.senderFrame.url : '';\n  if (!isAppUrl(frameUrl)) return;\n", "to": "ipcMain.on(CHANNEL_SHOW, (event, ...args) => {\n  const frameUrl = event.senderFrame ? event.senderFrame.url : '';\n"},
 {"name": "M2 show handler: missing frame fails open", "from": "ipcMain.on(CHANNEL_SHOW, (event, ...args) => {\n  const frameUrl = event.senderFrame ? event.senderFrame.url : '';", "to": "ipcMain.on(CHANNEL_SHOW, (event, ...args) => {\n  const frameUrl = event.senderFrame ? event.senderFrame.url : APP_ORIGIN;"},
 {"name": "M3 show handler: data check removed", "from": "if (args.length !== 0) return;", "to": ""},
 {"name": "M4 show handler: one argument allowed", "from": "if (args.length !== 0) return;", "to": "if (args.length > 1) return;"},
 {"name": "M5 show handler: show only", "from": "  showWindow();\n});\n\n// A second launch", "to": "  if (mainWindow) mainWindow.show();\n});\n\n// A second launch"},
 {"name": "M6 channel renamed", "from": "CHANNEL_SHOW = 'window:show'", "to": "CHANNEL_SHOW = 'window:hide'"},
 {"name": "M7 showWindow: restore removed", "from": "if (mainWindow.isMinimized()) mainWindow.restore();", "to": ""},
 {"name": "M8 showWindow: focus removed", "from": "  mainWindow.show();\n  mainWindow.focus();\n}", "to": "  mainWindow.show();\n}"},
 {"name": "M9 showWindow: show removed", "from": "  mainWindow.show();\n  mainWindow.focus();\n}", "to": "  mainWindow.focus();\n}"},
 {"name": "M10 showWindow: destroyed guard removed", "from": "if (mainWindow === null || mainWindow.isDestroyed()) return;\n  if (mainWindow.isMinimized())", "to": "if (mainWindow === null) return;\n  if (mainWindow.isMinimized())"},
 {"name": "M11 showWindow: null guard removed", "from": "if (mainWindow === null || mainWindow.isDestroyed()) return;\n  if (mainWindow.isMinimized())", "to": "if (mainWindow.isDestroyed()) return;\n  if (mainWindow.isMinimized())"},
 {"name": "M12 show handler: any args under 6", "from": "if (args.length !== 0) return;", "to": "if (args.length > 5) return;"},
 {"name": "M13 show handler: sender frame check inverted", "from": "ipcMain.on(CHANNEL_SHOW, (event, ...args) => {\n  const frameUrl = event.senderFrame ? event.senderFrame.url : '';\n  if (!isAppUrl(frameUrl)) return;", "to": "ipcMain.on(CHANNEL_SHOW, (event, ...args) => {\n  const frameUrl = event.senderFrame ? event.senderFrame.url : '';\n  if (isAppUrl(frameUrl)) return;"},
 {"name": "M14 show handler: once instead of on", "from": "ipcMain.on(CHANNEL_SHOW,", "to": "ipcMain.once(CHANNEL_SHOW,"}
]
--- specs/osNotifier.json
[
 {"name": "O1 showWindow call removed", "from": "showWindow?.();", "to": ""},
 {"name": "O2 showWindow called without ?. (throws when missing, caught by outer try)", "from": "showWindow?.();", "to": "showWindow();"},
 {"name": "O3 order swapped (show before focus)", "from": "try {\n            focusWindow();\n          } catch {\n            // Go on: showWindow below can still bring the window back.\n          }\n          try {\n            showWindow?.();\n          } catch {", "to": "try {\n            showWindow?.();\n          } catch {\n            // Go on: showWindow below can still bring the window back.\n          }\n          try {\n            focusWindow();\n          } catch {"},
 {"name": "O4 focus try removed", "from": "try {\n            focusWindow();\n          } catch {\n            // Go on: showWindow below can still bring the window back.\n          }", "to": "focusWindow();"},
 {"name": "O5 show try removed", "from": "try {\n            showWindow?.();\n          } catch {\n            // Nothing else to do: the window stays as it is.\n          }", "to": "showWindow?.();"},
 {"name": "O6 icon hard-coded '/ghost-icon-256.png'", "from": "export const OS_NOTIFICATION_ICON: string = ghostIconUrl;", "to": "export const OS_NOTIFICATION_ICON: string = '/ghost-icon-256.png';"},
 {"name": "O7 icon hard-coded '/src/adapters/desktop/ghost-icon-256.png'", "from": "export const OS_NOTIFICATION_ICON: string = ghostIconUrl;", "to": "export const OS_NOTIFICATION_ICON: string = '/src/adapters/desktop/ghost-icon-256.png';"},
 {"name": "O8 icon hard-coded hashed name", "from": "export const OS_NOTIFICATION_ICON: string = ghostIconUrl;", "to": "export const OS_NOTIFICATION_ICON: string = '/assets/ghost-icon-256-DCccydEl.png';"},
 {"name": "O9 icon hard-coded other file under src/adapters/desktop", "from": "export const OS_NOTIFICATION_ICON: string = ghostIconUrl;", "to": "export const OS_NOTIFICATION_ICON: string = '/src/adapters/desktop/ghost-icon-512.png';"},
 {"name": "O10 icon hard-coded with query string", "from": "export const OS_NOTIFICATION_ICON: string = ghostIconUrl;", "to": "export const OS_NOTIFICATION_ICON: string = '/src/adapters/desktop/ghost-icon-256.png?v=1';"},
 {"name": "O11 icon option dropped", "from": "{ body, icon: OS_NOTIFICATION_ICON }", "to": "{ body }"},
 {"name": "O12 onclick never set", "from": "shown.onclick = () => {", "to": "shown.onclick = null; const unused = () => {"},
 {"name": "O13 relative './ghost-icon-256.png' string", "from": "export const OS_NOTIFICATION_ICON: string = ghostIconUrl;", "to": "export const OS_NOTIFICATION_ICON: string = './ghost-icon-256.png';"}
]
--- specs/build.json
[
 {"name": "B1 showWindow not passed", "from": "showWindow: () => deps.bridge?.showWindow?.(),", "to": ""},
 {"name": "B2 showWindow read at build time", "from": "showWindow: () => deps.bridge?.showWindow?.(),", "to": "showWindow: deps.bridge?.showWindow,"},
 {"name": "B3 wrong bridge function", "from": "deps.bridge?.showWindow?.()", "to": "deps.bridge?.subscribeProcesses?.(() => {})"},
 {"name": "B4 no ?. before the call", "from": "deps.bridge?.showWindow?.()", "to": "deps.bridge?.showWindow()"},
 {"name": "B5 called twice", "from": "showWindow: () => deps.bridge?.showWindow?.(),", "to": "showWindow: () => { deps.bridge?.showWindow?.(); deps.bridge?.showWindow?.(); },"},
 {"name": "B6 focusWindow replaced by showWindow path", "from": "focusWindow: deps.focusWindow,", "to": "focusWindow: () => deps.bridge?.showWindow?.(),"},
 {"name": "B7 focusWindow removed", "from": "focusWindow: deps.focusWindow,", "to": "focusWindow: () => {},"},
 {"name": "B8 bridge showWindow only when subscribeProcesses exists", "from": "showWindow: () => deps.bridge?.showWindow?.(),", "to": "showWindow: () => (deps.bridge?.subscribeProcesses ? undefined : deps.bridge?.showWindow?.()),"}
]

$ bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs desktop/preload.cjs desktop/lib/preload.test.mjs <scratch>/specs/preload.json
copy: /tmp/mut-copy.gRQAEs (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 16 passed (16)
#1 P1 channel renamed: KILLED | 4 failed | 12 passed (16) | skipped 0
#2 P2 payload added: KILLED | 4 failed | 12 passed (16) | skipped 0
#3 P3 showWindow not exposed: KILLED | 4 failed | 12 passed (16) | skipped 0
#4 P4 ipcRenderer exposed too: KILLED | 1 failed | 15 passed (16) | skipped 0
#5 P5 page arguments forwarded: KILLED | 2 failed | 14 passed (16) | skipped 0
#6 P6 show also subscribes: KILLED | 4 failed | 12 passed (16) | skipped 0
#7 P7 show sent twice: KILLED | 4 failed | 12 passed (16) | skipped 0
#8 P8 show is a no-op: KILLED | 4 failed | 12 passed (16) | skipped 0
#9 P9 show listens for a reply: KILLED | 1 failed | 15 passed (16) | skipped 0
#10 P10 sendSync: KILLED | 4 failed | 12 passed (16) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=10 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

$ ... desktop/main.cjs desktop/lib <scratch>/specs/main.json
copy: /tmp/mut-copy.RzIERK (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 151 passed (151)
#1 M1 show handler: origin check removed: KILLED | 3 failed | 148 passed (151) | skipped 0
#2 M2 show handler: missing frame fails open: KILLED | 2 failed | 149 passed (151) | skipped 0
#3 M3 show handler: data check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#4 M4 show handler: one argument allowed: KILLED | 2 failed | 149 passed (151) | skipped 0
#5 M5 show handler: show only: KILLED | 4 failed | 147 passed (151) | skipped 0
#6 M6 channel renamed: KILLED | 7 failed | 144 passed (151) | skipped 0
#7 M7 showWindow: restore removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#8 M8 showWindow: focus removed: KILLED | 4 failed | 147 passed (151) | skipped 0
#9 M9 showWindow: show removed: KILLED | 5 failed | 146 passed (151) | skipped 0
#10 M10 showWindow: destroyed guard removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#11 M11 showWindow: null guard removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#12 M12 show handler: any args under 6: KILLED | 2 failed | 149 passed (151) | skipped 0
#13 M13 show handler: sender frame check inverted: KILLED | 5 failed | 146 passed (151) | skipped 0
#14 M14 show handler: once instead of on: KILLED | 58 failed | 93 passed (151) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=14 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

$ ... src/adapters/desktop/osNotifier.ts src/adapters/desktop/osNotifier.test.ts <scratch>/specs/osNotifier.json
copy: /tmp/mut-copy.goPtEL (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 27 passed (27)
#1 O1 showWindow call removed: KILLED | 2 failed | 25 passed (27) | skipped 0
#2 O2 showWindow called without ?. (throws when missing, caught by outer try): SURVIVED | 27 passed (27) | skipped 0
#3 O3 order swapped (show before focus): KILLED | 1 failed | 26 passed (27) | skipped 0
#4 O4 focus try removed: KILLED | 2 failed | 25 passed (27) | skipped 0
#5 O5 show try removed: KILLED | 1 failed | 26 passed (27) | skipped 0
#6 O6 icon hard-coded '/ghost-icon-256.png': KILLED | 1 failed | 26 passed (27) | skipped 0
#7 O7 icon hard-coded '/src/adapters/desktop/ghost-icon-256.png': SURVIVED | 27 passed (27) | skipped 0
#8 O8 icon hard-coded hashed name: KILLED | 1 failed | 26 passed (27) | skipped 0
#9 O9 icon hard-coded other file under src/adapters/desktop: KILLED | 1 failed | 26 passed (27) | skipped 0
#10 O10 icon hard-coded with query string: KILLED | 1 failed | 26 passed (27) | skipped 0
#11 O11 icon option dropped: KILLED | 2 failed | 25 passed (27) | skipped 0
#12 O12 onclick never set: KILLED | 4 failed | 23 passed (27) | skipped 0
#13 O13 relative './ghost-icon-256.png' string: KILLED | 1 failed | 26 passed (27) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=13 survived=2
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
(the buildDesktopApp run follows)
$ ... src/app/buildDesktopApp.ts src/app/buildDesktopApp.test.ts <scratch>/specs/build.json
copy: /tmp/mut-copy.SE95N5 (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 44 passed (44)
#1 B1 showWindow not passed: KILLED | 1 failed | 43 passed (44) | skipped 0
#2 B2 showWindow read at build time: SURVIVED | 44 passed (44) | skipped 0
#3 B3 wrong bridge function: KILLED | 1 failed | 43 passed (44) | skipped 0
#4 B4 no ?. before the call: SURVIVED | 44 passed (44) | skipped 0
#5 B5 called twice: KILLED | 1 failed | 43 passed (44) | skipped 0
#6 B6 focusWindow replaced by showWindow path: KILLED | 3 failed | 41 passed (44) | skipped 0
#7 B7 focusWindow removed: KILLED | 3 failed | 41 passed (44) | skipped 0
#8 B8 bridge showWindow only when subscribeProcesses exists: KILLED | 1 failed | 43 passed (44) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=8 survived=2
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

### E26 bash docs/handoff/mut/run-all.sh main-config (git status --short empty before and after, see the command output shown to the user: before "(end)", after "(end)")

```
copy: /tmp/mut-copy.F8LQxO (no .git; the real tree is /projects/sandbox/game-custom-companion)
=== desktop/main.cjs  <-  main-config.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 preload path removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 contextIsolation false: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 nodeIntegration true: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 sandbox false: KILLED | 2 failed | 19 passed (21) | skipped 0
#5 backgroundThrottling true: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 webSecurity false added: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 width 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#8 height 600: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 remote start url: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 second window: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 scheme not secure: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 scheme not fetch: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 scheme registered after ready (moved): KILLED | 1 failed | 20 passed (21) | skipped 0
#14 app dir wrong: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 404 removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 resolveAppPath bypassed: KILLED | 1 failed | 20 passed (21) | skipped 0
#17 will-navigate allows all: KILLED | 1 failed | 20 passed (21) | skipped 0
#18 window open allowed: KILLED | 1 failed | 20 passed (21) | skipped 0
#19 open external removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 permission: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 permission: wrong name: KILLED | 1 failed | 20 passed (21) | skipped 0
#22 permission check: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#23 close not intercepted: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 close: hide removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 close: quitting check inverted: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 before-quit flag removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 menu removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 single instance lock removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 second-instance does not show: KILLED | 1 failed | 20 passed (21) | skipped 0
#30 show without focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 poll 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 setInterval removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#33 channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
#34 extra send: KILLED | 1 failed | 20 passed (21) | skipped 0
#35 extra ipc handle: KILLED | 1 failed | 20 passed (21) | skipped 0
#36 subscribe origin check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#37 latest not sent: KILLED | 1 failed | 20 passed (21) | skipped 0
#38 message not filtered: KILLED | 1 failed | 20 passed (21) | skipped 0
#39 A1 autoplayPolicy removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#40 A2 autoplayPolicy needs a gesture: KILLED | 1 failed | 20 passed (21) | skipped 0
#41 M-S1 show handler not registered: KILLED | 1 failed | 20 passed (21) | skipped 0
#42 M-S2 show origin check removed: KILLED | 2 failed | 19 passed (21) | skipped 0
#43 M-S3 show data check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#44 M-S4 show fails open on a null frame: KILLED | 1 failed | 20 passed (21) | skipped 0
#45 M-S5 show does nothing: KILLED | 1 failed | 20 passed (21) | skipped 0
#46 M-S6 show channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=46 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

### E27 bash docs/handoff/mut/run-all.sh (whole, once, foreground; git status --short was empty before and after)

```
copy: /tmp/mut-copy.vBHG29 (no .git; the real tree is /projects/sandbox/game-custom-companion)
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json (tests: desktop/lib/parseProcesses.test.mjs)
baseline (unmutated): 21 passed (21)
#1 baseName split only on /: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 baseName split only on backslash: KILLED | 10 failed | 11 passed (21) | skipped 0
#3 baseName takes first part: KILLED | 7 failed | 14 passed (21) | skipped 0
#4 baseName no trim: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 add: empty check removed: KILLED | 2 failed | 19 passed (21) | skipped 0
#6 add: dedupe removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#7 entries not array returns names (non-array loop): KILLED | 1 failed | 20 passed (21) | skipped 0
#8 null entry check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 object check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 comm not trimmed: KILLED | 2 failed | 19 passed (21) | skipped 0
#11 comm not added: KILLED | 7 failed | 14 passed (21) | skipped 0
#12 comm type check always true: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 cmdline type check always true: KILLED | 2 failed | 19 passed (21) | skipped 0
#14 split on newline not NUL: KILLED | 10 failed | 11 passed (21) | skipped 0
#15 empty args kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 first arg not added: KILLED | 4 failed | 17 passed (21) | skipped 0
#17 first arg: wrong index: KILLED | 6 failed | 15 passed (21) | skipped 0
#18 first arg guard >= 0: KILLED | 5 failed | 16 passed (21) | skipped 0
#19 .exe: case sensitive: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 .exe: includes instead of endsWith: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 .exe: startsWith: KILLED | 4 failed | 17 passed (21) | skipped 0
#22 .exe: full arg added, not base name: KILLED | 4 failed | 17 passed (21) | skipped 0
#23 .exe loop removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#24 parseFake: no trim: KILLED | 2 failed | 19 passed (21) | skipped 0
#25 parseFake: blank kept: KILLED | 6 failed | 15 passed (21) | skipped 0
#26 parseFake: comments kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 parseFake: dedupe removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 parseFake: comment test includes: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
#30 parseFake: non-string guard removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 parseFake: seen.add removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 add: seen.add removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#33 verifier mutant: endsWith('exe') without dot: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=33 survived=1
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
baseline (unmutated): 9 passed (9)
#1 array check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#2 array check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#3 length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#4 length > to > +1: KILLED | 1 failed | 8 passed (9) | skipped 0
#5 length check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#6 MAX_NAMES 2000 to 1000: KILLED | 2 failed | 7 passed (9) | skipped 0
#7 MAX_NAMES 2000 to 2001: KILLED | 2 failed | 7 passed (9) | skipped 0
#8 type check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#9 type check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#10 type check: continue instead of return: KILLED | 2 failed | 7 passed (9) | skipped 0
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#13 MAX_NAME_LENGTH 256 to 255: KILLED | 2 failed | 7 passed (9) | skipped 0
#14 MAX_NAME_LENGTH 256 to 257: KILLED | 3 failed | 6 passed (9) | skipped 0
#15 item length check: continue: KILLED | 2 failed | 7 passed (9) | skipped 0
#16 returns same array, not a copy: KILLED | 1 failed | 8 passed (9) | skipped 0
#17 returns empty on success: KILLED | 4 failed | 5 passed (9) | skipped 0
#18 returns true on success: KILLED | 4 failed | 5 passed (9) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
=== src/adapters/desktop/presence.ts  <-  presence.json (tests: src/adapters/desktop/presence.test.ts)
baseline (unmutated): 26 passed (26)
#1 normalize: no lowercase: KILLED | 4 failed | 22 passed (26) | skipped 0
#2 normalize: .exe kept: KILLED | 15 failed | 11 passed (26) | skipped 0
#3 normalize: endsWith to includes: KILLED | 1 failed | 25 passed (26) | skipped 0
#4 normalize: slice -3: KILLED | 15 failed | 11 passed (26) | skipped 0
#5 normalize: slice -5: KILLED | 15 failed | 11 passed (26) | skipped 0
#6 normalize: always strip 4: KILLED | 14 failed | 12 passed (26) | skipped 0
#7 default limit 2 to 3: KILLED | 7 failed | 19 passed (26) | skipped 0
#8 default limit 2 to 1: KILLED | 5 failed | 21 passed (26) | skipped 0
#9 duplicate id check removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#10 inLibrary.add removed: KILLED | 16 failed | 10 passed (26) | skipped 0
#11 no-exe game uses 'undefined': KILLED | 1 failed | 25 passed (26) | skipped 0
#12 no-exe check inverted: KILLED | 19 failed | 7 passed (26) | skipped 0
#13 no normalization of executable: KILLED | 17 failed | 9 passed (26) | skipped 0
#14 matched: empty key allowed: KILLED | 2 failed | 24 passed (26) | skipped 0
#15 matched: always false: KILLED | 18 failed | 8 passed (26) | skipped 0
#16 matched: always key check dropped (or): KILLED | 11 failed | 15 passed (26) | skipped 0
#17 start: not started when matched: KILLED | 22 failed | 4 passed (26) | skipped 0
#18 start: running not set: KILLED | 12 failed | 14 passed (26) | skipped 0
#19 start: started not pushed: KILLED | 10 failed | 16 passed (26) | skipped 0
#20 start: initial miss count 1: KILLED | 6 failed | 20 passed (26) | skipped 0
#21 reset removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#22 reset to 1: KILLED | 2 failed | 24 passed (26) | skipped 0
#23 stop: >= to >: KILLED | 9 failed | 17 passed (26) | skipped 0
#24 stop: misses + 1 to misses: KILLED | 9 failed | 17 passed (26) | skipped 0
#25 stop: misses + 2: KILLED | 6 failed | 20 passed (26) | skipped 0
#26 stop: running not deleted: KILLED | 3 failed | 23 passed (26) | skipped 0
#27 stop: stopped not pushed: KILLED | 7 failed | 19 passed (26) | skipped 0
#28 miss count not incremented: KILLED | 7 failed | 19 passed (26) | skipped 0
#29 miss count incremented by 2: KILLED | 1 failed | 25 passed (26) | skipped 0
#30 removed: loop dropped: KILLED | 3 failed | 23 passed (26) | skipped 0
#31 removed: check inverted: KILLED | 16 failed | 10 passed (26) | skipped 0
#32 removed: not deleted: KILLED | 2 failed | 24 passed (26) | skipped 0
#33 removed: not pushed: KILLED | 2 failed | 24 passed (26) | skipped 0
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
#35 present never filled: KILLED | 18 failed | 8 passed (26) | skipped 0
#36 present: names not normalized: KILLED | 5 failed | 21 passed (26) | skipped 0
#37 present: only lowercased: KILLED | 5 failed | 21 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
=== src/adapters/desktop/desktopProcessWatcher.ts  <-  desktopProcessWatcher.json (tests: src/adapters/desktop/desktopProcessWatcher.test.ts)
baseline (unmutated): 22 passed (22)
#1 missingLimit not passed to the tracker: KILLED | 2 failed | 20 passed (22) | skipped 0
#2 array check removed: KILLED | 1 failed | 21 passed (22) | skipped 0
#3 array check inverted: KILLED | 16 failed | 6 passed (22) | skipped 0
#4 games not given to the tracker: KILLED | 16 failed | 6 passed (22) | skipped 0
#5 at is not clock now: KILLED | 3 failed | 19 passed (22) | skipped 0
#6 at read before update only once (constant): KILLED | 2 failed | 20 passed (22) | skipped 0
#7 started not emitted: KILLED | 15 failed | 7 passed (22) | skipped 0
#8 stopped not emitted: KILLED | 6 failed | 16 passed (22) | skipped 0
#9 stopped emitted before started: KILLED | 1 failed | 21 passed (22) | skipped 0
#10 started emitted as stopped: KILLED | 7 failed | 15 passed (22) | skipped 0
#11 stopped emitted as started: KILLED | 6 failed | 16 passed (22) | skipped 0
#12 emit iterates the live set (no copy): KILLED | 1 failed | 21 passed (22) | skipped 0
#13 only the first listener is called: KILLED | 3 failed | 19 passed (22) | skipped 0
#14 bridge subscribed on every listener: KILLED | 2 failed | 20 passed (22) | skipped 0
#15 bridge never subscribed: KILLED | 19 failed | 3 passed (22) | skipped 0
#16 bridge presence not checked: KILLED | 1 failed | 21 passed (22) | skipped 0
#17 bridge subscribed with another callback: KILLED | 16 failed | 6 passed (22) | skipped 0
#18 listener not added: KILLED | 18 failed | 4 passed (22) | skipped 0
#19 listener not removed: KILLED | 2 failed | 20 passed (22) | skipped 0
#20 leaves bridge at once (<= 1): KILLED | 2 failed | 20 passed (22) | skipped 0
#21 never leaves the bridge: KILLED | 1 failed | 21 passed (22) | skipped 0
#22 leaves the bridge without checking listeners: KILLED | 3 failed | 19 passed (22) | skipped 0
#23 unsubscribeBridge not reset: KILLED | 1 failed | 21 passed (22) | skipped 0
#24 bridge unsubscribe not called: KILLED | 1 failed | 21 passed (22) | skipped 0
#25 setGames keeps the caller's array: KILLED | 1 failed | 21 passed (22) | skipped 0
#26 setGames ignored: KILLED | 16 failed | 6 passed (22) | skipped 0
#27 setGames runs an update: KILLED | 2 failed | 20 passed (22) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=27 survived=0
=== src/adapters/desktop/osNotifier.ts  <-  osNotifier.json (tests: src/adapters/desktop/osNotifier.test.ts)
baseline (unmutated): 27 passed (27)
#1 title is the tier name again (D21 undone): KILLED | 5 failed | 22 passed (27) | skipped 0
#2 title constant changed: KILLED | 5 failed | 22 passed (27) | skipped 0
#3 body ignores the line: KILLED | 4 failed | 23 passed (27) | skipped 0
#4 body is always the line (no fallback): KILLED | 1 failed | 26 passed (27) | skipped 0
#5 body uses || (empty line falls back): KILLED | 1 failed | 26 passed (27) | skipped 0
#6 body joins games with another separator: KILLED | 1 failed | 26 passed (27) | skipped 0
#7 permission is requested when granted: KILLED | 4 failed | 23 passed (27) | skipped 0
#8 permission is always requested: KILLED | 2 failed | 25 passed (27) | skipped 0
#9 permission is never requested: KILLED | 3 failed | 24 passed (27) | skipped 0
#10 request not caught: KILLED | 1 failed | 26 passed (27) | skipped 0
#11 sync request error not caught: KILLED | 1 failed | 26 passed (27) | skipped 0
#12 toast not shown: KILLED | 10 failed | 17 passed (27) | skipped 0
#13 toast shown after the OS notification: KILLED | 9 failed | 18 passed (27) | skipped 0
#14 toast notified with another reminder: KILLED | 1 failed | 26 passed (27) | skipped 0
#15 missing Notification not handled: SURVIVED | 27 passed (27) | skipped 0
#16 focus rule inverted: KILLED | 10 failed | 17 passed (27) | skipped 0
#17 focus rule removed: KILLED | 3 failed | 24 passed (27) | skipped 0
#18 permission rule removed: KILLED | 4 failed | 23 passed (27) | skipped 0
#19 permission rule: not denied only: KILLED | 2 failed | 25 passed (27) | skipped 0
#20 permission rule inverted: KILLED | 12 failed | 15 passed (27) | skipped 0
#21 notification created without a body: KILLED | 2 failed | 25 passed (27) | skipped 0
#22 notification created with swapped title and body: KILLED | 2 failed | 25 passed (27) | skipped 0
#23 click handler not set: KILLED | no tests | skipped 0
#24 click does not focus: KILLED | 3 failed | 24 passed (27) | skipped 0
#25 click focus error not caught: KILLED | 2 failed | 25 passed (27) | skipped 0
#26 failure handler rethrows: KILLED | 2 failed | 25 passed (27) | skipped 0
#27 I1 icon not passed: KILLED | 2 failed | 25 passed (27) | skipped 0
#28 I2 icon is another url: KILLED | 1 failed | 26 passed (27) | skipped 0
#29 I3 icon passed as the title: KILLED | 2 failed | 25 passed (27) | skipped 0
#30 S1 showWindow not called on click: KILLED | 2 failed | 25 passed (27) | skipped 0
#31 S2 showWindow before focus: KILLED | 1 failed | 26 passed (27) | skipped 0
#32 S3 showWindow error not caught: KILLED | 1 failed | 26 passed (27) | skipped 0
#33 S4 showWindow called at notify time, not on click: KILLED | 1 failed | 26 passed (27) | skipped 0
#34 S5 focus no longer called (only showWindow): KILLED | 3 failed | 24 passed (27) | skipped 0
#35 O6 icon is a hard-coded path (verifier 04z2 survivor): KILLED | 1 failed | 26 passed (27) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=35 survived=1
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 44 passed (44)
#1 capabilities: demoControls true: KILLED | 1 failed | 43 passed (44) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 43 passed (44) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 43 passed (44) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 42 passed (44) | skipped 0
#5 watcher gets no bridge: KILLED | 11 failed | 33 passed (44) | skipped 0
#6 watcher gets another clock: KILLED | 8 failed | 36 passed (44) | skipped 0
#7 clock is not real time: KILLED | 11 failed | 33 passed (44) | skipped 0
#8 clock adds a stored offset: KILLED | 3 failed | 41 passed (44) | skipped 0
#9 OS notifier removed from the chain: KILLED | 16 failed | 28 passed (44) | skipped 0
#10 OS notifier gets no Notification: KILLED | 5 failed | 39 passed (44) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 5 failed | 39 passed (44) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 43 passed (44) | skipped 0
#13 OS notifier focus does nothing: KILLED | 3 failed | 41 passed (44) | skipped 0
#14 toast notifier removed (OS only): KILLED | 11 failed | 33 passed (44) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 2 failed | 42 passed (44) | skipped 0
#16 theme runtime without the toast store: KILLED | 11 failed | 33 passed (44) | skipped 0
#17 storage is not the injected store: KILLED | 5 failed | 39 passed (44) | skipped 0
#18 audio port ignored: KILLED | 6 failed | 38 passed (44) | skipped 0
#19 unlockAudio does nothing: KILLED | 2 failed | 42 passed (44) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 43 passed (44) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 43 passed (44) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 43 passed (44) | skipped 0
#23 knownPackIds without modifiers: KILLED | 2 failed | 42 passed (44) | skipped 0
#24 returned app lacks toasts: KILLED | 11 failed | 33 passed (44) | skipped 0
#25 line rng ignored: KILLED | 3 failed | 41 passed (44) | skipped 0
#26 B2 default line rng fixed seed: KILLED | 2 failed | 42 passed (44) | skipped 0
#27 B3 engine rng seed 2: KILLED | 1 failed | 43 passed (44) | skipped 0
#28 B4 default pack id wrong: KILLED | 1 failed | 43 passed (44) | skipped 0
#29 B7 rawSvg empty: KILLED | 1 failed | 43 passed (44) | skipped 0
#30 B9 storage fallback code changed: KILLED | 2 failed | 42 passed (44) | skipped 0
#31 B9b storage fallback message changed: KILLED | 2 failed | 42 passed (44) | skipped 0
#32 B11 sound player without the theme sound url: KILLED | 5 failed | 39 passed (44) | skipped 0
#33 B13 shell created without the shared log: KILLED | 1 failed | 43 passed (44) | skipped 0
#34 B14 sound warnings not logged: KILLED | 2 failed | 42 passed (44) | skipped 0
#35 B15 an extra notifier key overrides the real one: KILLED | 15 failed | 29 passed (44) | skipped 0
#36 B16 characters empty: KILLED | 2 failed | 42 passed (44) | skipped 0
#37 B17 modifiers empty: KILLED | 1 failed | 43 passed (44) | skipped 0
#38 N9 the snapshot is frozen once the engine exists: KILLED | 2 failed | 42 passed (44) | skipped 0
#39 N9b theme runtime snapshot is always empty: KILLED | 2 failed | 42 passed (44) | skipped 0
#40 N9c theme runtime ignores the active packs: KILLED | 1 failed | 43 passed (44) | skipped 0
#41 N9d getSnapshot never wired to the engine: KILLED | 17 failed | 27 passed (44) | skipped 0
#42 U1 no unlock at start: KILLED | 5 failed | 39 passed (44) | skipped 0
#43 U2 unlock at start only when a warn function is given: KILLED | 4 failed | 40 passed (44) | skipped 0
#44 W1 warnings not forwarded: KILLED | 2 failed | 42 passed (44) | skipped 0
#45 W2 warnings forwarded to a no-op: KILLED | 2 failed | 42 passed (44) | skipped 0
#46 W3 warnings forwarded from another log: KILLED | 2 failed | 42 passed (44) | skipped 0
#47 W4 warn presence not checked: KILLED | 7 failed | 37 passed (44) | skipped 0
#48 B-S1 showWindow not passed: KILLED | 1 failed | 43 passed (44) | skipped 0
#49 B-S2 showWindow is a no-op: KILLED | 1 failed | 43 passed (44) | skipped 0
#50 B-S3 showWindow calls focusWindow instead: KILLED | 3 failed | 41 passed (44) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=50 survived=0
=== src/app/main.desktop.tsx  <-  mainDesktopEntry.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 44 passed (44)
#1 M1 bridge not passed: KILLED | 1 failed | 43 passed (44) | skipped 0
#2 M2 hasFocus always true: KILLED | 1 failed | 43 passed (44) | skipped 0
#3 M2b hasFocus always false: KILLED | 1 failed | 43 passed (44) | skipped 0
#4 M3 focusWindow does nothing: KILLED | 1 failed | 43 passed (44) | skipped 0
#5 M4 Notification not passed: KILLED | 1 failed | 43 passed (44) | skipped 0
#6 M5 keydown unlock removed: KILLED | 1 failed | 43 passed (44) | skipped 0
#7 M6 pointerdown unlock removed: KILLED | 1 failed | 43 passed (44) | skipped 0
#8 M7 unlockAudio never called: KILLED | 1 failed | 43 passed (44) | skipped 0
#9 M7b unlock listeners not removed: KILLED | 1 failed | 43 passed (44) | skipped 0
#10 M8 StrictMode dropped: KILLED | 1 failed | 43 passed (44) | skipped 0
#11 M9 a demo seed is added: KILLED | 1 failed | 43 passed (44) | skipped 0
#12 M10 clock is Date.now() + 1: KILLED | 1 failed | 43 passed (44) | skipped 0
#13 M11 localStorage setItem goes nowhere: KILLED | 1 failed | 43 passed (44) | skipped 0
#14 M11b localStorage getItem returns null: KILLED | 1 failed | 43 passed (44) | skipped 0
#15 M12 audio port removed from the call: KILLED | 1 failed | 43 passed (44) | skipped 0
#16 M13 the AudioContext cast changed: KILLED | 1 failed | 43 passed (44) | skipped 0
#17 M14 buildWebApp used instead: KILLED | 1 failed | 43 passed (44) | skipped 0
#18 M15 randomUUID not passed: KILLED | 1 failed | 43 passed (44) | skipped 0
#19 Z1 jitless import removed: KILLED | 1 failed | 43 passed (44) | skipped 0
#20 Z2 jitless import after react: KILLED | 1 failed | 43 passed (44) | skipped 0
#21 Z3 jitless imported after buildDesktopApp: KILLED | 1 failed | 43 passed (44) | skipped 0
#22 E1 warn not passed: KILLED | 1 failed | 43 passed (44) | skipped 0
#23 E2 warn goes to console.log: KILLED | 1 failed | 43 passed (44) | skipped 0
#24 E3 warn is a no-op: KILLED | 1 failed | 43 passed (44) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=24 survived=0
=== src/adapters/desktop/zodJitless.ts  <-  zodJitless.json (tests: src/adapters/desktop/zodJitless.test.ts)
baseline (unmutated): 2 passed (2)
#1 J1 config call removed: KILLED | 2 failed (2) | skipped 0
#2 J2 jitless false: KILLED | 2 failed (2) | skipped 0
#3 J3 config without the option: KILLED | 2 failed (2) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=3 survived=0
=== src/adapters/desktop/consoleWarnings.ts  <-  consoleWarnings.json (tests: src/adapters/desktop/consoleWarnings.test.ts)
baseline (unmutated): 5 passed (5)
#1 C1 existing warnings not flushed at start: KILLED | 1 failed | 4 passed (5) | skipped 0
#2 C2 not subscribed: KILLED | 3 failed | 2 passed (5) | skipped 0
#3 C3 entries not marked as seen: KILLED | 3 failed | 2 passed (5) | skipped 0
#4 C4 seen check removed: KILLED | 3 failed | 2 passed (5) | skipped 0
#5 C5 every entry type forwarded: KILLED | 4 failed | 1 passed (5) | skipped 0
#6 C6 message format changed: KILLED | 2 failed | 3 passed (5) | skipped 0
#7 C7 message without the code: KILLED | 2 failed | 3 passed (5) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=7 survived=0
=== desktop/lib/source.cjs  <-  source.json (tests: desktop/lib/source.test.mjs)
baseline (unmutated): 18 passed (18)
#1 PID regex: no ^: KILLED | 1 failed | 17 passed (18) | skipped 0
#2 PID regex: no $: KILLED | 1 failed | 17 passed (18) | skipped 0
#3 PID regex: no ^ and no $ (audit mutant): KILLED | 1 failed | 17 passed (18) | skipped 0
#4 PID regex: \d to \w: KILLED | 2 failed | 16 passed (18) | skipped 0
#5 PID regex: + to *: KILLED | 1 failed | 17 passed (18) | skipped 0
#6 PID filter removed: KILLED | 2 failed | 16 passed (18) | skipped 0
#7 PID filter inverted: KILLED | 10 failed | 8 passed (18) | skipped 0
#8 fake env: empty allowed: KILLED | 1 failed | 17 passed (18) | skipped 0
#9 fake env: ignored: KILLED | 3 failed | 15 passed (18) | skipped 0
#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
#11 both-null skip uses ||: KILLED | 5 failed | 13 passed (18) | skipped 0
#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
#14 cap 64 to 128: KILLED | 1 failed | 17 passed (18) | skipped 0
#15 cap 64 to 32: KILLED | 1 failed | 17 passed (18) | skipped 0
#16 limiter: >= to >: KILLED | 2 failed | 16 passed (18) | skipped 0
#17 limiter: active not decremented: KILLED | 3 failed | 15 passed (18) | skipped 0
#18 readdir error not caught: KILLED | 1 failed | 17 passed (18) | skipped 0
#19 fake read error not caught: KILLED | 2 failed | 16 passed (18) | skipped 0
#20 readOrNull error not caught: KILLED | 6 failed | 12 passed (18) | skipped 0
#21 procDir ignored: KILLED | 1 failed | 17 passed (18) | skipped 0
#22 cmdline path wrong: KILLED | 2 failed | 16 passed (18) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=3
=== desktop/lib/appPath.cjs  <-  appPath.json (tests: desktop/lib)
baseline (unmutated): 151 passed (151)
#1 V-M22 host check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#2 protocol check removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#3 V-M23 rel empty allowed: KILLED | 2 failed | 149 passed (151) | skipped 0
#4 V-M24 startsWith ..: KILLED | 1 failed | 150 passed (151) | skipped 0
#5 V-M25 ../ prefix check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#6 rel === '..' removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 151 passed (151) | skipped 0
#8 username check removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#9 password check removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#10 V-M28 no decode: KILLED | 4 failed | 147 passed (151) | skipped 0
#11 decode error not caught: KILLED | 1 failed | 150 passed (151) | skipped 0
#12 NUL check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#13 V-M29 no dot prefix: KILLED | 11 failed | 140 passed (151) | skipped 0
#14 empty path not mapped to page: KILLED | 1 failed | 150 passed (151) | skipped 0
#15 root path not mapped to page: KILLED | 2 failed | 149 passed (151) | skipped 0
#16 page name changed: KILLED | 2 failed | 149 passed (151) | skipped 0
#17 URL parse error not caught: KILLED | 2 failed | 149 passed (151) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
=== desktop/preload.cjs  <-  preload.json (tests: desktop/lib/preload.test.mjs)
baseline (unmutated): 16 passed (16)
#1 parity: max names 2001 in function: KILLED | 3 failed | 13 passed (16) | skipped 0
#2 parity: copy removed: KILLED | 2 failed | 14 passed (16) | skipped 0
#3 parity: comment added in function: KILLED | 1 failed | 15 passed (16) | skipped 0
#4 limit const changed: KILLED | 3 failed | 13 passed (16) | skipped 0
#5 limit len const changed: KILLED | 3 failed | 13 passed (16) | skipped 0
#6 validation not applied: KILLED | 3 failed | 13 passed (16) | skipped 0
#7 null check dropped: KILLED | 2 failed | 14 passed (16) | skipped 0
#8 subscribe not sent: KILLED | 3 failed | 13 passed (16) | skipped 0
#9 subscribe sent with data: KILLED | 3 failed | 13 passed (16) | skipped 0
#10 listener not registered: KILLED | 6 failed | 10 passed (16) | skipped 0
#11 wrong channel: KILLED | 6 failed | 10 passed (16) | skipped 0
#12 unsubscribe does nothing: KILLED | 2 failed | 14 passed (16) | skipped 0
#13 callback type check removed: KILLED | 1 failed | 15 passed (16) | skipped 0
#14 third exposed function: KILLED | 1 failed | 15 passed (16) | skipped 0
#15 second expose call: KILLED | 2 failed | 14 passed (16) | skipped 0
#16 object renamed: KILLED | 1 failed | 15 passed (16) | skipped 0
#17 extra require: KILLED | 12 failed | 4 passed (16) | skipped 0
#18 ipc invoke added: KILLED | 8 failed | 8 passed (16) | skipped 0
#19 validation function renamed: KILLED | 7 failed | 9 passed (16) | skipped 0
#20 P-S1 showWindow not exposed: KILLED | 4 failed | 12 passed (16) | skipped 0
#21 P-S2 showWindow sends on another channel: KILLED | 4 failed | 12 passed (16) | skipped 0
#22 P-S3 showWindow forwards page data: KILLED | 2 failed | 14 passed (16) | skipped 0
#23 P-S4 showWindow sends nothing: KILLED | 4 failed | 12 passed (16) | skipped 0
#24 P-S5 showWindow returns something: KILLED | 1 failed | 15 passed (16) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=24 survived=0
=== desktop/main.cjs  <-  main-config.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 preload path removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 contextIsolation false: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 nodeIntegration true: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 sandbox false: KILLED | 2 failed | 19 passed (21) | skipped 0
#5 backgroundThrottling true: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 webSecurity false added: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 width 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#8 height 600: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 remote start url: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 second window: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 scheme not secure: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 scheme not fetch: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 scheme registered after ready (moved): KILLED | 1 failed | 20 passed (21) | skipped 0
#14 app dir wrong: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 404 removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 resolveAppPath bypassed: KILLED | 1 failed | 20 passed (21) | skipped 0
#17 will-navigate allows all: KILLED | 1 failed | 20 passed (21) | skipped 0
#18 window open allowed: KILLED | 1 failed | 20 passed (21) | skipped 0
#19 open external removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 permission: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 permission: wrong name: KILLED | 1 failed | 20 passed (21) | skipped 0
#22 permission check: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#23 close not intercepted: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 close: hide removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 close: quitting check inverted: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 before-quit flag removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 menu removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 single instance lock removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 second-instance does not show: KILLED | 1 failed | 20 passed (21) | skipped 0
#30 show without focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 poll 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 setInterval removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#33 channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
#34 extra send: KILLED | 1 failed | 20 passed (21) | skipped 0
#35 extra ipc handle: KILLED | 1 failed | 20 passed (21) | skipped 0
#36 subscribe origin check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#37 latest not sent: KILLED | 1 failed | 20 passed (21) | skipped 0
#38 message not filtered: KILLED | 1 failed | 20 passed (21) | skipped 0
#39 A1 autoplayPolicy removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#40 A2 autoplayPolicy needs a gesture: KILLED | 1 failed | 20 passed (21) | skipped 0
#41 M-S1 show handler not registered: KILLED | 1 failed | 20 passed (21) | skipped 0
#42 M-S2 show origin check removed: KILLED | 2 failed | 19 passed (21) | skipped 0
#43 M-S3 show data check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#44 M-S4 show fails open on a null frame: KILLED | 1 failed | 20 passed (21) | skipped 0
#45 M-S5 show does nothing: KILLED | 1 failed | 20 passed (21) | skipped 0
#46 M-S6 show channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=46 survived=0
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
baseline (unmutated): 151 passed (151)
#1 V-M2 isAppUrl prefix without slash: KILLED | 5 failed | 146 passed (151) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 148 passed (151) | skipped 0
#3 isAppUrl type check removed: KILLED | 6 failed | 145 passed (151) | skipped 0
#4 isAppUrl always true: KILLED | 21 failed | 130 passed (151) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 2 failed | 149 passed (151) | skipped 0
#6 sender check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 148 passed (151) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 2 failed | 149 passed (151) | skipped 0
#10 showWindow no show: KILLED | 5 failed | 146 passed (151) | skipped 0
#11 showWindow no focus: KILLED | 4 failed | 147 passed (151) | skipped 0
#12 showWindow null guard removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#13 V-M10 closed handler removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 151 passed (151) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 146 passed (151) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 3 failed | 148 passed (151) | skipped 0
#18 fetch failure not caught: KILLED | 3 failed | 148 passed (151) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 150 passed (151) | skipped 0
#20 lock check inverted: KILLED | 55 failed | 96 passed (151) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 149 passed (151) | skipped 0
#22 close never hides: KILLED | 2 failed | 149 passed (151) | skipped 0
#23 V-M7 permission deny only geolocation: KILLED | 2 failed | 149 passed (151) | skipped 0
#24 V-M8 request handler also allows media: KILLED | 2 failed | 149 passed (151) | skipped 0
#25 check handler allows all: KILLED | 2 failed | 149 passed (151) | skipped 0
#26 poll interval 1000: KILLED | 2 failed | 149 passed (151) | skipped 0
#27 latest list not sent on subscribe: KILLED | 2 failed | 149 passed (151) | skipped 0
#28 latest null check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#29 message filter: length: KILLED | 2 failed | 149 passed (151) | skipped 0
#30 message filter: type: KILLED | 2 failed | 149 passed (151) | skipped 0
#31 message slice removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#32 scheme registered after whenReady: KILLED | 2 failed | 149 passed (151) | skipped 0
#33 404 for outside removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#34 second-instance not handled: KILLED | 5 failed | 146 passed (151) | skipped 0
#35 sandbox false: KILLED | 3 failed | 148 passed (151) | skipped 0
#36 width: KILLED | 2 failed | 149 passed (151) | skipped 0
#37 dir: stat removed: KILLED | 4 failed | 147 passed (151) | skipped 0
#38 dir: isFile check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#39 dir: isFile inverted: KILLED | 5 failed | 146 passed (151) | skipped 0
#40 dir: directory answers 200: KILLED | 2 failed | 149 passed (151) | skipped 0
#41 dir: stat on wrong path: KILLED | 5 failed | 146 passed (151) | skipped 0
#42 N20 showWindow isDestroyed guard removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#43 nav: target ignores event.url: KILLED | 10 failed | 141 passed (151) | skipped 0
#44 nav: target ignores legacy url: KILLED | 5 failed | 146 passed (151) | skipped 0
#45 nav: target prefers legacy: KILLED | 5 failed | 146 passed (151) | skipped 0
#46 nav: target || instead of ??: KILLED | 4 failed | 147 passed (151) | skipped 0
#47 nav: block handler never prevents: KILLED | 12 failed | 139 passed (151) | skipped 0
#48 nav: block handler inverted: KILLED | 14 failed | 137 passed (151) | skipped 0
#49 nav: will-navigate does not allow app urls: KILLED | 3 failed | 148 passed (151) | skipped 0
#50 nav: will-navigate does not prevent: KILLED | 8 failed | 143 passed (151) | skipped 0
#51 nav: will-navigate prevents only non-web: KILLED | 5 failed | 146 passed (151) | skipped 0
#52 nav: will-navigate does not open web links: KILLED | 4 failed | 147 passed (151) | skipped 0
#53 nav: will-navigate opens any string: KILLED | 3 failed | 148 passed (151) | skipped 0
#54 nav: will-navigate opens the event, not the target: KILLED | 2 failed | 149 passed (151) | skipped 0
#55 nav: will-navigate openExternal not caught: KILLED | 2 failed | 149 passed (151) | skipped 0
#56 nav: will-navigate opens twice: KILLED | 6 failed | 145 passed (151) | skipped 0
#57 nav: will-navigate not registered: KILLED | 11 failed | 140 passed (151) | skipped 0
#58 nav: will-redirect not registered: KILLED | 8 failed | 143 passed (151) | skipped 0
#59 nav: will-redirect opens the browser: KILLED | 5 failed | 146 passed (151) | skipped 0
#60 nav: will-redirect allows all: KILLED | 6 failed | 145 passed (151) | skipped 0
#61 nav: will-frame-navigate not registered: KILLED | 10 failed | 141 passed (151) | skipped 0
#62 nav: will-frame-navigate blocks main frame too: KILLED | 2 failed | 149 passed (151) | skipped 0
#63 nav: will-frame-navigate skip inverted: KILLED | 8 failed | 143 passed (151) | skipped 0
#64 nav: will-frame-navigate skip when not false: KILLED | 2 failed | 149 passed (151) | skipped 0
#65 nav: will-frame-navigate truthy skip: KILLED | 2 failed | 149 passed (151) | skipped 0
#66 nav: will-frame-navigate allows all: KILLED | 7 failed | 144 passed (151) | skipped 0
#67 web: isWebUrl type check removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#68 web: isWebUrl case sensitive: KILLED | 3 failed | 148 passed (151) | skipped 0
#69 web: isWebUrl not anchored: KILLED | 3 failed | 148 passed (151) | skipped 0
#70 web: isWebUrl https only: KILLED | 3 failed | 148 passed (151) | skipped 0
#71 web: isWebUrl any scheme: KILLED | 4 failed | 147 passed (151) | skipped 0
#72 window open: any url opened: KILLED | 2 failed | 149 passed (151) | skipped 0
#73 window open: openExternal not caught: KILLED | 2 failed | 149 passed (151) | skipped 0
#74 window open: nothing opened: KILLED | 3 failed | 148 passed (151) | skipped 0
#75 window open: allowed: KILLED | 2 failed | 149 passed (151) | skipped 0
#76 web: isWebUrl slashes not required: KILLED | 4 failed | 147 passed (151) | skipped 0
#77 web: isWebUrl one slash is enough: KILLED | 3 failed | 148 passed (151) | skipped 0
#78 A1 autoplayPolicy removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#79 A2 autoplayPolicy needs a gesture: KILLED | 2 failed | 149 passed (151) | skipped 0
#80 M-S1 show handler not registered: KILLED | 7 failed | 144 passed (151) | skipped 0
#81 M-S2 show origin check removed: KILLED | 3 failed | 148 passed (151) | skipped 0
#82 M-S3 show data check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#83 M-S4 show fails open on a null frame: KILLED | 2 failed | 149 passed (151) | skipped 0
#84 M-S5 show does nothing: KILLED | 3 failed | 148 passed (151) | skipped 0
#85 M-S6 show channel renamed: KILLED | 7 failed | 144 passed (151) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=85 survived=1
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
baseline (unmutated): 151 passed (151)
#1 csp meta removed: KILLED | 3 failed | 148 passed (151) | skipped 0
#2 default-src any: KILLED | 2 failed | 149 passed (151) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 149 passed (151) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 149 passed (151) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 150 passed (151) | skipped 0
#6 img-src https: KILLED | 2 failed | 149 passed (151) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#9 connect-src adds a remote https host: KILLED | 2 failed | 149 passed (151) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#11 base-uri self: KILLED | 1 failed | 150 passed (151) | skipped 0
#12 form-action removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#13 form-action self: KILLED | 1 failed | 150 passed (151) | skipped 0
#14 object-src removed: KILLED | 1 failed | 150 passed (151) | skipped 0
#15 object-src self: KILLED | 1 failed | 150 passed (151) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 150 passed (151) | skipped 0
#17 connect-src adds a remote ws host: KILLED | 1 failed | 150 passed (151) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
=== desktop/package.json  <-  package-scripts.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 main changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 start has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 dev lacks no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 build:page changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 dist is not builder: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 build:page has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```
