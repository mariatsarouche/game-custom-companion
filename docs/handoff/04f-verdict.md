# Verdict 04f: APPROVE (Task 4 final, 4a to 4f)

**Commits under test (from `git log`, this turn).** Task 4 work commits named in docs/handoff/04f-report.md: 19c5196 (4a, 4b), b3bb4aa (4c), 52ad1ab (04b redo), c2e4c61 (04x), e97ece9 and d80132c (04y), 8888b80 (04z), 75f8833 (04z2), b282bad (04e2), 99f41a0 (README line, D23), 5940207 (D24); the user's merges 635cc6f and fa261fd. **HEAD under test: 17c4a1c.** **Report commit: 17c4a1c** `docs(handoff): report 04f, Task 4 final` (HEAD is the report commit; no code after b282bad). Baseline: merge fa261fd, main tip f7223bb (D19, rule 13). Branch electron; `git pull origin electron` printed "Already up to date"; docs/handoff/04f-verdict.md did not exist (rule 15).

Verdict: **APPROVE. Task 4 is complete. Task 5 (packaging, optional, one hour) may start.** I edited nothing except this file. The mutation run and the verify run happened in the real repo or in a throw-away copy made by in-copy.sh; the real tree stayed clean (git status empty before and after).

## Summary of the checks

| Check | Result |
|---|---|
| (a) commits since b282bad are docs only; README is one line | OK (section 2) |
| (b) Task 4 diff: every path on the allowed list or from the merges; package.json, vercel.json unchanged; no electron import under src/ | OK (section 3) |
| (c) security settings at HEAD | unchanged and as specified (section 4) |
| (d) manual steps 4d, 4e, 4f | all recorded PASS by the user; one optional item not built (section 5) |
| (e) full mutation run | 451 mutants, 443 killed, 8 survivors = the README's expected 8, skipped 0 everywhere, fingerprint equal (section 7) |
| verify | typecheck 0, lint 0, 86 files, 1255 tests pass (section 1) |
| web dist vs real build of f7223bb | diff -r identical, cmp on all 8 files (section 6) |
| desktop build, relative paths | OK (section 6) |

## 1. npm run verify (rule 10), complete, colour codes removed

The test section of this repo's verify script prints no long progress-dots line, so nothing was collapsed. Everything below is the raw output.

```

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

 Test Files  86 passed (86)
      Tests  1255 passed (1255)
   Start at  22:04:19
   Duration  34.00s (tests 84%, import 12%, transform 3%, worker 1%)

    Isolate  86 workers spawned · ~195ms startup each (spawn + environment, per file)
             at least ~2.20s faster with isolate: false — reuses workers across files instead of one per file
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
17c4a1c docs(handoff): report 04f, Task 4 final
5940207 docs(handoff): D24, manual results of 4d to 4f
99f41a0 docs: README line for the Show button on Linux Mint notifications; D23
464c68a verdict 04e2
6bbce92 docs(handoff): report 04e2
```

## 2. Check (a): commits since b282bad

`git log --format='%h %s' b282bad..HEAD` and `git log b282bad..HEAD --stat --format='== %h %s'` (run this turn):

```
17c4a1c docs(handoff): report 04f, Task 4 final
5940207 docs(handoff): D24, manual results of 4d to 4f
99f41a0 docs: README line for the Show button on Linux Mint notifications; D23
464c68a verdict 04e2
6bbce92 docs(handoff): report 04e2
---
== 17c4a1c docs(handoff): report 04f, Task 4 final

 docs/handoff/04f-report.md | 55 ++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 55 insertions(+)
== 5940207 docs(handoff): D24, manual results of 4d to 4f

 docs/handoff/decisions.md | 8 ++++++++
 1 file changed, 8 insertions(+)
== 99f41a0 docs: README line for the Show button on Linux Mint notifications; D23

 README.md                 | 1 +
 docs/handoff/decisions.md | 6 ++++++
 2 files changed, 7 insertions(+)
== 464c68a verdict 04e2

 docs/handoff/04e2-verdict.md | 1339 ++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 1339 insertions(+)
== 6bbce92 docs(handoff): report 04e2

 docs/handoff/04e2-report.md | 729 ++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 729 insertions(+)
---
$ git diff 464c68a HEAD -- README.md
diff --git a/README.md b/README.md
index de52a3a..0b6fa12 100644
--- a/README.md
+++ b/README.md
@@ -8,6 +8,7 @@ A customizable ghost companion that wears the costume you choose, tracks your ga
 and nudges you toward healthy play. As you approach your goal, the ghost escalates its
 notifications in character, from a gentle start to a full nightmare.
 
+On Linux Mint, press Show on the notification to bring the window back.
 
 ## Credits
 
$ git diff --stat b282bad HEAD -- . :!docs :!README.md   (code outside docs and README)
(empty: no code or other file changed)
```

Five commits, all under docs/handoff/ except 99f41a0, which also adds one README.md line. The README diff from 464c68a is that single added line and nothing else. D23 records that the user asked for this line explicitly, so the "README.md for Task 6c only" rule is covered by the user's instruction. No code changed after b282bad.

## 3. Check (b): the whole Task 4 diff

```
$ git diff --stat 1d85a1e HEAD -- desktop src index.desktop.html vite.config.ts eslint.config.js .gitignore
 desktop/build/icon.png                             | Bin 0 -> 22046 bytes
 desktop/lib/main.behaviour.test.mjs                |  77 ++-
 desktop/lib/preload.test.mjs                       |  31 +-
 desktop/lib/window.config.test.mjs                 |   9 +-
 desktop/main.cjs                                   |  12 +
 desktop/preload.cjs                                |  10 +-
 src/adapters/desktop/bridge.d.ts                   |  22 +
 src/adapters/desktop/consoleWarnings.test.ts       |  57 ++
 src/adapters/desktop/consoleWarnings.ts            |  26 +
 src/adapters/desktop/desktopProcessWatcher.test.ts | 274 +++++++++
 src/adapters/desktop/desktopProcessWatcher.ts      |  61 ++
 src/adapters/desktop/ghost-icon-256.png            | Bin 0 -> 10465 bytes
 src/adapters/desktop/osNotifier.test.ts            | 336 +++++++++++
 src/adapters/desktop/osNotifier.ts                 |  97 ++++
 src/adapters/desktop/zodEvalProbe.test.ts          |  38 ++
 src/adapters/desktop/zodJitless.test.ts            |  67 +++
 src/adapters/desktop/zodJitless.ts                 |   9 +
 src/app/buildDesktopApp.test.ts                    | 645 +++++++++++++++++++++
 src/app/buildDesktopApp.ts                         | 164 ++++++
 src/app/buildWebApp.test.ts                        |   4 +-
 src/app/buildWebApp.ts                             |   4 +-
 src/app/ghostAsset.test.ts                         |   4 +-
 src/app/glassCss.test.ts                           | 312 +++++++++-
 src/app/main.desktop.tsx                           |  63 +-
 src/app/tierContrast.test.ts                       | 144 ++++-
 src/packs/character/coven/accessory.svg            |  39 +-
 src/ui/App.tsx                                     |  62 +-
 src/ui/Stage.tsx                                   |   6 +-
 src/ui/cards/CostumeCard.tsx                       |  39 +-
 src/ui/cards/DemoCard.tsx                          |  26 +-
 src/ui/cards/GoalsCard.tsx                         |  14 +-
 src/ui/cards/LibraryCard.tsx                       |  66 ++-
 src/ui/cards/NotificationsCard.tsx                 |  44 +-
 src/ui/cards/costumeView.test.ts                   |  28 +-
 src/ui/cards/costumeView.ts                        |   9 +-
 src/ui/forms.test.ts                               |  25 +-
 src/ui/forms.ts                                    |   6 +-
 src/ui/ghost/ghostStates.ts                        |   4 +-
 src/ui/glass.css                                   | 249 +++++++-
 src/ui/runDemo.test.ts                             |  15 +-
 src/ui/runDemo.ts                                  |   4 +-
 src/ui/tokens.css                                  |  29 +-
 42 files changed, 2918 insertions(+), 213 deletions(-)

$ git diff --stat f7223bb HEAD | grep -v " docs/handoff/"
 .gitignore                                         |    5 +
 .kiro/agents/electron-verifier.md                  |   15 +
 .kiro/specs/desktop-electron/design.md             |  216 ++
 .kiro/specs/desktop-electron/requirements.md       |  186 +
 .kiro/specs/desktop-electron/tasks.md              |  147 +
 .kiro/steering/electron-branch.md                  |   59 +
 .kiro/steering/structure.md                        |    8 +-
 .kiro/steering/workflow.md                         |    2 +
 README.md                                          |    1 +
 desktop/build/icon.png                             |  Bin 0 -> 22046 bytes
 desktop/lib/appPath.cjs                            |   37 +
 desktop/lib/appPath.test.mjs                       |   85 +
 desktop/lib/main.behaviour.test.mjs                |  759 +++++
 desktop/lib/parseProcesses.cjs                     |   54 +
 desktop/lib/parseProcesses.test.mjs                |  144 +
 desktop/lib/preload.test.mjs                       |  217 ++
 desktop/lib/source.cjs                             |   89 +
 desktop/lib/source.test.mjs                        |  201 ++
 desktop/lib/validate.cjs                           |   22 +
 desktop/lib/validate.test.mjs                      |   65 +
 desktop/lib/window.config.test.mjs                 |  187 +
 desktop/main.cjs                                   |  184 +
 desktop/package-lock.json                          | 3587 ++++++++++++++++++++
 desktop/package.json                               |   18 +
 desktop/preload.cjs                                |   42 +
 docs/asset-licenses.md                             |    2 +
 eslint.config.js                                   |    2 +-
 index.desktop.html                                 |    4 +
 src/adapters/desktop/bridge.d.ts                   |   22 +
 src/adapters/desktop/consoleWarnings.test.ts       |   57 +
 src/adapters/desktop/consoleWarnings.ts            |   26 +
 src/adapters/desktop/desktopProcessWatcher.test.ts |  274 ++
 src/adapters/desktop/desktopProcessWatcher.ts      |   61 +
 src/adapters/desktop/ghost-icon-256.png            |  Bin 0 -> 10465 bytes
 src/adapters/desktop/noElectronImport.test.ts      |   51 +
 src/adapters/desktop/osNotifier.test.ts            |  336 ++
 src/adapters/desktop/osNotifier.ts                 |   97 +
 src/adapters/desktop/presence.test.ts              |  204 ++
 src/adapters/desktop/presence.ts                   |   72 +
 src/adapters/desktop/zodEvalProbe.test.ts          |   38 +
 src/adapters/desktop/zodJitless.test.ts            |   67 +
 src/adapters/desktop/zodJitless.ts                 |    9 +
 src/app/buildDesktopApp.test.ts                    |  645 ++++
 src/app/buildDesktopApp.ts                         |  164 +
 src/app/main.desktop.tsx                           |   63 +-
 vite.config.ts                                     |   15 +-
 103 files changed, 27196 insertions(+), 8 deletions(-)

$ git diff --stat f7223bb HEAD -- src/ui src/core src/ports src/packs src/adapters/web src/app/buildWebApp.ts src/app/buildWebApp.test.ts package.json package-lock.json vercel.json tsconfig.json tsconfig.app.json scripts
(empty: unchanged since f7223bb)

$ paths in the 1d85a1e list that are not in the f7223bb list and not in git diff 1d85a1e f7223bb (empty = all come from main via the merges):
(end)

$ grep -rn "from .electron\|require(.electron" src   (any electron import under src/)
(no match outside the guard test noElectronImport.test.ts, which only holds the pattern and fixtures)

$ git diff f7223bb HEAD -- docs/asset-licenses.md (not on the allowed list)
 docs/asset-licenses.md | 2 ++
 1 file changed, 2 insertions(+)
```

Reading of the listing:

- The first list (1d85a1e to HEAD) contains src/ui, src/packs, src/app/buildWebApp.ts and several tests that are not on the allowed list. They are absent from the f7223bb to HEAD list and every one is in `git diff 1d85a1e f7223bb`, so they come only from main through the merges 635cc6f and fa261fd. The comm command printed nothing for "not from main".
- The second list (f7223bb to HEAD) holds only allowed paths: desktop/**, src/adapters/desktop/**, src/app/buildDesktopApp(.test).ts, src/app/main.desktop.tsx, index.desktop.html, vite.config.ts, eslint.config.js, .gitignore, the spec, steering and verifier agent files, README.md (one line, D23), docs/handoff/** (filtered out of the listing), and **docs/asset-licenses.md**. The last is not on the list. It is two table rows for the ghost icon PNGs, which the user asked for in the 04z2 round; verdict 04z2 accepted it and D21 records it. I accept it on the same basis.
- src/app/buildWebApp.ts, src/ui, src/core, src/ports, src/packs, src/adapters/web, root package.json, package-lock.json, vercel.json: unchanged since f7223bb (empty stat above). Task 4 changed no dependency (desktop/package.json is not in the 1d85a1e list).
- No electron import under src/ (only the guard test's own pattern text appears).

## 4. Check (c): security settings at HEAD (line numbers from grep -n this turn)

```
$ grep -n "contextIsolation\|nodeIntegration\|sandbox\|backgroundThrottling\|autoplayPolicy\|preload:" desktop/main.cjs
52:      preload: path.join(__dirname, 'preload.cjs'),
53:      contextIsolation: true,
54:      nodeIntegration: false,
55:      sandbox: true,
56:      backgroundThrottling: false,
58:      autoplayPolicy: 'no-user-gesture-required',

$ grep -n "setPermission\|allowPermission\|setWindowOpenHandler\|will-navigate\|will-redirect\|will-frame-navigate\|action:\|openExternal\|CHANNEL_\|senderFrame\|args.length\|isAppUrl(" desktop/main.cjs
17:const CHANNEL_PROCESSES = 'processes';
18:const CHANNEL_SUBSCRIBE = 'processes:subscribe';
19:const CHANNEL_SHOW = 'window:show';
38:function isAppUrl(url) {
74:  // argument of will-navigate is deprecated and only a fallback. A missing target is
76:  // - will-navigate (main frame): an app URL is allowed; an http or https URL is
78:  // - will-redirect: anything that is not an app URL is prevented, nothing is opened.
79:  // - will-frame-navigate: subframes only (the main frame is handled by will-navigate,
83:    if (!isAppUrl(navigationTarget(event, legacyUrl))) event.preventDefault();
85:  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
87:    if (isAppUrl(target)) return;
89:    if (isWebUrl(target)) shell.openExternal(target).catch(() => {});
91:  mainWindow.webContents.on('will-redirect', blockForeignNavigation);
92:  mainWindow.webContents.on('will-frame-navigate', (event, legacyUrl) => {
97:  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
98:    if (isWebUrl(url)) shell.openExternal(url).catch(() => {});
99:    return { action: 'deny' };
113:  webContents.send(CHANNEL_PROCESSES, toMessage(names));
136:ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
137:  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
138:  if (!isAppUrl(frameUrl)) return;
144:ipcMain.on(CHANNEL_SHOW, (event, ...args) => {
145:  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
146:  if (!isAppUrl(frameUrl)) return;
147:  if (args.length !== 0) return;
175:    const allowPermission = (permission) => permission === 'notifications';
176:    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
177:      callback(allowPermission(permission));
179:    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => allowPermission(permission));

$ grep -n "exposeInMainWorld\|^function \|ipcRenderer" desktop/preload.cjs
7:const { contextBridge, ipcRenderer } = require('electron');
12:function validateProcessNames(value) {
23:function subscribeProcesses(callback) {
29:  ipcRenderer.on('processes', listener);
30:  ipcRenderer.send('processes:subscribe');
32:    ipcRenderer.removeListener('processes', listener);
38:function showWindow() {
39:  ipcRenderer.send('window:show');
42:contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow });

$ grep -n "Content-Security-Policy\|content=" index.desktop.html
7:      http-equiv="Content-Security-Policy"
8:      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
10:    <meta name="viewport" content="width=device-width, initial-scale=1.0" />

$ grep -n "unsafe-eval" index.desktop.html desktop/main.cjs desktop/preload.cjs   (exit 1 = none)
exit=1

$ the nine directives, counted from the content attribute
1:default-src 'self'
2:script-src 'self'
3:style-src 'self' 'unsafe-inline'
4:img-src 'self' data:
5:media-src 'self' data: blob:
6:connect-src 'self' data: blob:
7:base-uri 'none'
8:form-action 'none'
9:object-src 'none'
```

| Setting | Required | At HEAD |
|---|---|---|
| contextIsolation | true | true (main.cjs line shown above) |
| nodeIntegration | false | false |
| sandbox | true | true |
| backgroundThrottling | false | false |
| autoplayPolicy | 'no-user-gesture-required' (D21) | pinned; verdict 04z2 judged it not a listed security setting, and it came from the user's instruction (D21) |
| CSP | nine directives, no unsafe-eval | nine directives (listed above, numbered 1 to 9), no unsafe-eval; style-src has 'unsafe-inline' as the design allows (D13); the built desktop/app/index.desktop.html carries the same meta tag (section 6) |
| Permissions | notifications only | request handler and check handler both use allowPermission, which is `permission === 'notifications'` |
| Navigation | app origin only; http(s) goes to the browser; redirects and subframes blocked | will-navigate, will-redirect and will-frame-navigate handlers as listed |
| Window open | deny all; http(s) opened externally | setWindowOpenHandler returns `{ action: 'deny' }` |
| Bridge | exactly subscribeProcesses and showWindow (D22) | `exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow })`; showWindow sends an empty message; main accepts window:show only from an app-origin frame and only with zero extra arguments |

The mutation specs main-config, main-behaviour, preload and csp (section 7) cover these settings: 0 survivors in main-config, preload and csp.

## 5. Check (d): the manual steps against tasks.md 4a to 4f

I read tasks.md Task 4 (4a to 4f), R5, R6, R7 and R11, D17 to D24 and the earlier verdicts. The user's recorded results (report table, D21 to D24, reports 04z, 04z2, 04e2):

| tasks.md step | Recorded result | Where |
|---|---|---|
| 4a watcher | automatic: desktopProcessWatcher.test.ts, presence.test.ts (mutation: 0 survivors in the watcher spec; presence #34 equivalent) | verdicts 04z, section 7 here |
| 4b OS notifier | automatic: osNotifier.test.ts (35 mutants, only #15 equivalent) | section 7 |
| 4c composition and entry | automatic: buildDesktopApp.test.ts (50 mutants, 0 survivors; entry spec 24, 0 survivors) | section 7 |
| 4d fake source, page renders, Demo card and footer hidden, session in about 5 s, idle about 10 s | PASS (checks 1 and 2); real processes and permission, checks 3 and 4, PASS | D24, 04z report |
| 4d "no console or CSP errors" | CSP eval report fixed (8888b80); Issues panel "No issues detected" (4e item 5) | D24 |
| 4d no tier sound (item 6) | cause found by the user, fixed in 75f8833 and D21, retest PASS | 04e2 report |
| 4e not focused: OS notification, toast, sound, icon | PASS | 04e2 report |
| 4e focused: toast and sound only | PASS | D24 |
| 4e hidden (closed with X): OS notification | PASS | 04e2 report |
| 4e click shows the window | first FAIL; fixed with showWindow (D22, pre-approved by the design); PASS through the notification's Show button; body click only closes the popup on Cinnamon | D22, D23 |
| 4f real game "kiss": session, tier 1 and 2 with toast, sound, OS notification, idle after quit | PASS | D24 |
| 4f quit and restart keeps Library, goals (R11.3); Ctrl+Q leaves no process | PASS | D24 |
| Extra: midnight rollover; console without errors or warning lines | PASS | D24 |

Every manual step of 4d, 4e and 4f is recorded as passed by the user. I cannot run a real Mint window; I rely on the user's results as the loop's rules say.

Not covered:

- **R6.6, "close the OS notification when its toast is resolved"**: not built. R6.6 and the 4b text both call it optional, so leaving it out is acceptable. The first sentence of R6.6 (closing the OS notification does not remove the toast) holds, since the toast is page-side and independent.
- **R11.4** (web build unchanged, Vercel preview) is not a Task 4 step. The build half is shown in section 6; the Vercel preview belongs to Task 6.
- R6.2's title wording changed to "Costume Companion" (D21), and the requirement text was updated to match.

## 6. Web build baseline (rule 13) and desktop build (rule 14)

Real build of the main tip f7223bb outside the repo (git archive, no checkout, no worktree), then the branch build, then diff -r and cmp on every file. Colour codes removed.

```
$ git archive f7223bb | tar -x -C /projects/sandbox/v04f/base; ln -s node_modules; npm run build:web (both trees)
--- base (f7223bb) build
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

✓ built in 189ms
--- branch (HEAD) build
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

✓ built in 188ms

$ diff -r /projects/sandbox/v04f/base/dist dist
diff -r: no difference (exit 0)

$ cmp on every file
cmp identical: ./assets/accessory-DzW8Wsni.svg
cmp identical: ./assets/tier1-Czy9piEz.mp3
cmp identical: ./assets/tier2-CPcwRXXW.mp3
cmp identical: ./assets/web-B_NBT_ux.css
cmp identical: ./assets/web-NCNKVmGp.js
cmp identical: ./favicon.svg
cmp identical: ./icons.svg
cmp identical: ./index.web.html

$ git status --short (real repo)
(end)
```

The web dist is byte-identical to a real build of f7223bb: same 8 files, same names, same hashes, `diff -r` clean, `cmp` clean on the JS, CSS, html, svg and mp3 files.

Desktop build: `cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci && npm run build:page`:

```

7 vulnerabilities (6 moderate, 1 high)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.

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

✓ built in 199ms

$ ls app app/assets
app:
assets
favicon.svg
icons.svg
index.desktop.html

app/assets:
accessory-DzW8Wsni.svg
desktop-B_NBT_ux.css
desktop-CkHm0MEm.js
ghost-icon-256-DCccydEl.png
tier1-Czy9piEz.mp3
tier2-CPcwRXXW.mp3

$ grep -n "href=\|src=\|http" desktop/app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
7:      http-equiv="Content-Security-Policy"
12:    <script type="module" crossorigin src="./assets/desktop-CkHm0MEm.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-B_NBT_ux.css">

$ grep -nE "(href|src)=\"/|https?://(?!www.w3)" desktop/app/index.desktop.html  (absolute path or remote URL; no match expected)
(end, no match)
```

`npm ci` printed the usual npm audit notice (7 vulnerabilities in the desktop dev dependencies, pre-existing, no dependency changed in Task 4). The built page uses `./favicon.svg`, `./assets/desktop-CkHm0MEm.js` and `./assets/desktop-B_NBT_ux.css`: relative paths, no absolute path, no remote URL, and the CSP meta tag is kept.

## 7. Check (e): full mutation run (rule: foreground, once, not in parallel)

`git status --short` before the run: empty. Command: `bash docs/handoff/mut/run-all.sh` (foreground, once). Exit 0. `git status --short` after the run: empty. The last line of the run prints the fingerprint of the real tree (equal before and after, enforced by in-copy.sh): `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, the hash of empty status and diffs, the same value as in verdict 04e2.

Totals (computed this turn):

```
$ grep -c KILLED mut.txt
443
$ grep -c "skipped 0" mut.txt   (lines with a result: killed + survived)
451
$ grep -n "KILLED" mut.txt | grep -v "skipped 0"  (none)
(none)
$ grep " ? " mut.txt   (a ? in the Tests column marks an interrupted child, 04y; none)
(none)
$ grep -n "SURVIVED\|PATTERN\|BASELINE" mut.txt
32:#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
96:#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
149:#15 missing Notification not handled: SURVIVED | 27 passed (27) | skipped 0
283:#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
285:#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
286:#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
306:#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 151 passed (151) | skipped 0
413:#15 window destroyed guard in poll removed: SURVIVED | 151 passed (151) | skipped 0
$ grep -n "^mutants=" mut.txt
38:mutants=33 survived=1
60:mutants=18 survived=0
101:mutants=37 survived=1
132:mutants=27 survived=0
171:mutants=35 survived=1
225:mutants=50 survived=0
253:mutants=24 survived=0
260:mutants=3 survived=0
271:mutants=7 survived=0
297:mutants=22 survived=3
318:mutants=17 survived=1
346:mutants=24 survived=0
396:mutants=46 survived=0
485:mutants=85 survived=1
506:mutants=17 survived=0
516:mutants=6 survived=0
$ grep -n "restore cmp" mut.txt | grep -vc "exit=0"   (specs whose restore cmp is not 0)
0
```

451 mutants (the README table sums to 451), 443 killed, 8 survived, every line `skipped 0`, every `restore cmp exit=0`, no `?`, no PATTERN or BASELINE failure. The 8 survivors compared with the README's "Expected survivors" table:

| Survivor | In the README list | Reasoning in the README |
|---|---|---|
| parseProcesses #29 parseFake LF only split | yes | trim() removes the leftover \r |
| presence #34 iterates live keys | yes | deleting the current Map entry during for...of is defined |
| osNotifier #15 missing Notification not handled | yes | the TypeError is swallowed by the try block right after |
| source #10, #12, #13 | yes (3) | parseProcesses treats the missing fields as empty |
| appPath #7 isAbsolute removed | yes | absolute result only across Windows drives; Linux only |
| main-behaviour #15 destroyed-window guard in poll | yes | the throw is swallowed by the try in poll |

No survivor is outside the list. I accept the equivalence reasoning as in verdicts 04z to 04e2 (rule 9).

Full raw output of the run (colour codes removed):

```
copy: /tmp/mut-copy.TrCRx9 (no .git; the real tree is /projects/sandbox/game-custom-companion)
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

## 8. Decision

APPROVE (VERIFIER.md rule 6): the report shows the evidence and it matches the code and the spec. Verify passes (1255 tests, 86 files, typecheck and lint 0), the web dist is byte-identical to a real f7223bb build, the desktop page builds with relative paths, the security settings and the two-function bridge match the spec and D21 to D22, the only changes since the last code verdict (04e2) are docs plus the user's one README line, the full mutation run leaves only the 8 documented equivalent survivors, and every manual step of 4d, 4e and 4f is recorded as passed by the user. The one unbuilt item (R6.6 close of the OS notification) is optional by the spec text.

**Task 4 is complete. Task 5 (packaging, optional, one hour) may start.** The user ticks Task 4 in tasks.md; I tick nothing.
