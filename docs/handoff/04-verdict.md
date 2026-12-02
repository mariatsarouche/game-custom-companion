# Verdict 04: REDO

Work commits under test (from `git log --oneline -8`): **19c5196** `feat(desktop): task 4a desktop process watcher and 4b os notifier` and **b3bb4aa** `feat(desktop): task 4c desktop composition and entry`.
Report commit: **0e67f9e** `docs(handoff): report 04`.
Merge commit 635cc6f ("main merged"), main's tip before it 99d538c.
Branch: electron (`git branch --show-current` printed `electron`). `git pull origin electron` printed `Already up to date.` `ls docs/handoff/04-verdict.md` printed `No such file or directory` before this file was written (rule 15).
Scope: Task 4a to 4c only. 4d, 4e and 4f are manual STOP steps for the user and are not treated as done.

```
$ git log --oneline -8
0e67f9e docs(handoff): report 04
b3bb4aa feat(desktop): task 4c desktop composition and entry
19c5196 feat(desktop): task 4a desktop process watcher and 4b os notifier
635cc6f Merge branch 'main' into electron
99d538c feat(ui): Scare level card and demo footer (D-20, D-21)
512e719 feat(art): hand-drawn Coven hat, Christmas hat stored; verify prints failures
608d598 fix(ui): glass bevel rim, tidy switches, Mild first, short labels (D-16 to D-19)
6614446 fix(ui): Wardrobe layout, glass controls and card finish (D-10b to D-15)
```

## Decision

**REDO** (first REDO on this task). The code of 4a, 4b and 4c is correct against R5, R6 and R7 as far as I can check without a real Electron run, and every other check below passes. The REDO is about test gaps that my own mutants exposed in code the builder copied from buildWebApp.ts, and about the entry file. No source file needs a change, only tests and the mutation spec.

Numbered list of what is missing:

1. **buildDesktopApp.test.ts does not test seven lines that buildWebApp.ts has and that were copied into buildDesktopApp.ts.** My mutants of these lines all SURVIVED (section 9, mutants B2, B3, B4, B7, B9, B11, B13). The web side tests the same behaviour in buildWebApp.test.ts, so the desktop copy lost that coverage:
   - B9 STORAGE_FALLBACK warning code (web test: buildWebApp.test.ts lines 105 to 115, shown in section 9). Add a desktop test with a failing store.
   - B7 `rawSvg` is exposed (web test: lines 479 to 482). Add the same test.
   - B2 default line rng is seeded from the clock (web test: line 380 "with no lineRng the first line comes from the clock seed"). Add the same test.
   - B4 `defaultPackId` (a fresh start selects the default character), B11 `soundUrl: themeRuntime.soundUrl` (the sound player gets the themed sound url), B13 the shell gets the same `log` as the returned app (a shell warning shows in `app.log`), B3 `RNG_SEED`. Add a test for each, or write in the report a one-line argument per item why it is equivalent or not worth a test. B3 can be argued if the web build does not test it either.
   - Add the matching entries (the B-mutants in section 9) to docs/handoff/mut/specs/buildDesktopApp.json and show them killed with skipped 0.
2. **The desktop-only wiring in main.desktop.tsx is asserted by no test.** Mutants M2 (hasFocus always true), M3 (focusWindow does nothing), M4 (Notification not passed), M5 to M7 (audio unlock removed) all SURVIVED. M2, M3 and M4 are the R6 wiring and have no web equivalent. The existing entry test (buildDesktopApp.test.ts line 99) already reads main.desktop.tsx as text and kills M1 and M9. Either extend it with text assertions for `hasFocus: () => document.hasFocus()`, `focusWindow: () => window.focus()`, the `Notification` argument and the two unlock listeners, or write in the report that these lines are glue checked only by tsc and by manual 4e, and name that as the accepted risk. main.web.tsx has no test of its own either (the grep in section 9 shows only the desktop test reads an entry file), so the second choice is acceptable to me if the user agrees.

Nothing else is outstanding. If the user prefers to start 4d now and fix the tests in parallel, that is the user's decision; the code under test would not change.

## 1. Raw `npm run verify` (rule 10)

Run this turn, exit 0 (`VERIFY_EXIT=0`). Colour codes removed. The one long progress-dots line (1206 characters) is collapsed and marked as such; every other line is as printed. The status and diff sections are empty: the tree was clean.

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
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line, 1206 chars, collapsed)

 Test Files  83 passed (83)
      Tests  1206 passed (1206)
   Start at  20:17:02
   Duration  32.15s (tests 87%, import 9%, transform 3%, worker 1%)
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
0e67f9e docs(handoff): report 04
b3bb4aa feat(desktop): task 4c desktop composition and entry
19c5196 feat(desktop): task 4a desktop process watcher and 4b os notifier
635cc6f Merge branch 'main' into electron
99d538c feat(ui): Scare level card and demo footer (D-20, D-21)
VERIFY_EXIT=0
```

Test count moved from 1139 (80 files) to 1206 (83 files): +67 = 22 + 21 + 24, the three new test files (matches the report).

## 2. New baseline claim of the report (635cc6f: 1139 tests in 80 files)

`git archive 635cc6f` extracted into /projects/sandbox/verifier-base-635cc6f (outside the repo; no checkout, no worktree, no stash), node_modules linked, `npx vitest run --reporter=dot`:

```
 RUN  v5.1.0 /projects/sandbox/verifier-base-635cc6f

(dots line collapsed)

 Test Files  80 passed (80)
      Tests  1139 passed (1139)
   Start at  20:17:39
   Duration  33.40s (tests 81%, import 9%, transform 9%, worker 1%)
```

The claim is true: 1139 tests in 80 files.

## 3. Web build against a real build of 99d538c (rule 13)

Commands: `npm run build:web` in the repo; `git archive 99d538c | tar -x -C /projects/sandbox/verifier-base-99d538c`; `ln -s <repo>/node_modules` there; `npm run build:web` there; `diff -r dist <base>/dist`; `cmp` on every file.

```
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
dist/assets/web-D9bszat7.css         10.07 kB │ gzip:   2.65 kB
dist/assets/web-Di37ycpB.js         406.11 kB │ gzip: 135.22 kB

✓ built in 211ms
WEB_EXIT=0
```

Same command in the 99d538c tree: identical lines (same file names and sizes), `✓ built in 148ms`, `BASE_WEB_EXIT=0`.

```
--- diff -r
diff_exit=0
--- cmp every file
cmp identical: ./assets/accessory-DzW8Wsni.svg
cmp identical: ./assets/tier1-Czy9piEz.mp3
cmp identical: ./assets/tier2-CPcwRXXW.mp3
cmp identical: ./assets/web-D9bszat7.css
cmp identical: ./assets/web-Di37ycpB.js
cmp identical: ./favicon.svg
cmp identical: ./icons.svg
cmp identical: ./index.web.html
--- file lists
776d159f849911b82600e2f6926dd310  -
776d159f849911b82600e2f6926dd310  -
```

The web dist is byte-identical to a real build of 99d538c (same eight files, `diff -r` exit 0, every `cmp` silent).

Unchanged-files check (the command from the task):

```
$ git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web
(end, exit=0)
$ git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json | wc -l
0
```

Empty. Root package.json, package-lock.json and vercel.json are unchanged since 99d538c.

## 4. Desktop page build (rule 14, R8.2)

In desktop/: `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` printed `added 283 packages, and audited 284 packages in 2s` and `CI_EXIT=0`. `npm run build:page`:

```
> costume-companion-desktop@0.0.0 build:page
> cd .. && vite build --mode desktop

vite v8.3.6 building client environment for desktop...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
desktop/app/index.desktop.html               0.77 kB │ gzip:   0.43 kB
desktop/app/assets/tier1-Czy9piEz.mp3       24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3       40.94 kB
desktop/app/assets/desktop-D9bszat7.css     10.07 kB │ gzip:   2.65 kB
desktop/app/assets/desktop-DtAE_Ei4.js     406.53 kB │ gzip: 135.33 kB

✓ built in 139ms
PAGE_EXIT=0
```

```
$ grep -n "" app/index.desktop.html
1:<!doctype html>
2:<html lang="en">
3:  <head>
4:    <meta charset="UTF-8" />
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
6:    <meta
7:      http-equiv="Content-Security-Policy"
8:      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
9:    />
10:    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
11:    <title>Costume Companion (desktop)</title>
12:    <script type="module" crossorigin src="./assets/desktop-DtAE_Ei4.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-D9bszat7.css">
14:  </head>
15:  <body>
16:    <div id="root"></div>
17:  </body>
18:</html>
$ grep -nE "(src|href)=" app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-DtAE_Ei4.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-D9bszat7.css">
$ grep -nE "(src|href)=\"(/|https?:|//)" app/index.desktop.html (expect none)
exit=1
```

All three references (lines 5, 12, 13) are relative (`./favicon.svg`, `./assets/...`); no absolute or remote reference in the html. The CSP on line 8 is unchanged from the 03 verdicts (no file under desktop/ or index.desktop.html changed since 635cc6f, see section 8).

Built JS check:

```
$ grep -noE '"(/assets/|/favicon|/icons)[^"]*"' app/assets/desktop-*.js     -> no output (absolute asset path: none)
$ grep -noE '"/[A-Za-z][^" ]*\.(mp3|svg|png|js|css)"' app/assets/desktop-*.js -> no output, exit=1
$ grep -noE 'url\([^)]*\)' app/assets/desktop-*.css                          -> no output (no url() in the CSS)
$ grep -noE '.{25}(tier[12]|accessory)-[A-Za-z0-9_-]+\.(mp3|svg).{15}' app/assets/desktop-*.js
104:`,ceiling:1},ud=new URL(`accessory-DzW8Wsni.svg`,import.meta.u
104:ta.url).href,fd=new URL(`tier2-CPcwRXXW.mp3`,import.meta.u
```

Assets are resolved with `new URL('<file>', import.meta.url)`, so they are relative to the script and load from disk or from the app origin. The `https?://` strings in the JS are XML namespaces (w3.org, inkscape), JSON-schema ids, `react.dev/errors/`, and one hyperlink, `https://github.com/mariatsarouche/game-custom-companion` on line 104, which is the page-footer link inside the footer at App.tsx lines 103 to 109 (`grep -n "footer\|Made with" src/ui/App.tsx` printed 103, 104 and 109). That link is a text link, not an asset, and the footer is only rendered when `demoControls` is true, so it is absent on the desktop. `git status --short` after the build printed nothing (desktop/app, desktop/node_modules and dist are ignored: `.gitignore:156`, `:158`, `:83`).

## 5. Changed files, allowed list, no electron import (g)

```
$ git show --stat --format='%h %s' 19c5196 b3bb4aa 0e67f9e
19c5196 feat(desktop): task 4a desktop process watcher and 4b os notifier

 docs/handoff/VERIFIER.md                           |   3 +-
 docs/handoff/decisions.md                          |   7 +
 docs/handoff/mut/README.md                         |   3 +
 docs/handoff/mut/run-all.sh                        |   2 +
 docs/handoff/mut/specs/desktopProcessWatcher.json  |  29 +++
 docs/handoff/mut/specs/osNotifier.json             | 132 ++++++++++
 src/adapters/desktop/bridge.d.ts                   |  17 ++
 src/adapters/desktop/desktopProcessWatcher.test.ts | 274 +++++++++++++++++++++
 src/adapters/desktop/desktopProcessWatcher.ts      |  61 +++++
 src/adapters/desktop/osNotifier.test.ts            | 263 ++++++++++++++++++++
 src/adapters/desktop/osNotifier.ts                 |  81 ++++++
 11 files changed, 871 insertions(+), 1 deletion(-)
b3bb4aa feat(desktop): task 4c desktop composition and entry

 docs/handoff/mut/README.md                  |   4 +-
 docs/handoff/mut/mutate.cjs                 |  10 ++
 docs/handoff/mut/run-all.sh                 |   1 +
 docs/handoff/mut/specs/buildDesktopApp.json | 127 +++++++++++++
 src/adapters/desktop/osNotifier.ts          |   2 +-
 src/app/buildDesktopApp.test.ts             | 264 ++++++++++++++++++++++++++++
 src/app/buildDesktopApp.ts                  | 151 ++++++++++++++++
 src/app/main.desktop.tsx                    |  59 ++++++-
 8 files changed, 614 insertions(+), 4 deletions(-)
0e67f9e docs(handoff): report 04

 docs/handoff/04-report.md | 744 ++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 744 insertions(+)
```

```
$ git diff --name-only 635cc6f HEAD
docs/handoff/04-report.md
docs/handoff/VERIFIER.md
docs/handoff/decisions.md
docs/handoff/mut/README.md
docs/handoff/mut/mutate.cjs
docs/handoff/mut/run-all.sh
docs/handoff/mut/specs/buildDesktopApp.json
docs/handoff/mut/specs/desktopProcessWatcher.json
docs/handoff/mut/specs/osNotifier.json
src/adapters/desktop/bridge.d.ts
src/adapters/desktop/desktopProcessWatcher.test.ts
src/adapters/desktop/desktopProcessWatcher.ts
src/adapters/desktop/osNotifier.test.ts
src/adapters/desktop/osNotifier.ts
src/app/buildDesktopApp.test.ts
src/app/buildDesktopApp.ts
src/app/main.desktop.tsx
```

Every file is in the allowed list (docs/handoff/**, src/adapters/desktop/**, src/app/main.desktop.tsx, a new src/app/buildDesktopApp.ts, which the approval allows). Nothing under desktop/, no index.desktop.html, vite.config.ts, eslint.config.js, .gitignore, root package.json or vercel.json: so no security setting (contextIsolation, nodeIntegration, sandbox, CSP, permission handler, bridge) changed in 4a to 4c, and no dependency changed. `desktop/main.cjs` still shows (grep -n this turn) `52:      contextIsolation: true,`, `53:      nodeIntegration: false,`, `54:      sandbox: true,`, `163:    const allowPermission = (permission) => permission === 'notifications';`, and the bridge in desktop/preload.cjs line 36 exposes only `subscribeProcesses`.

The builder also edited docs/handoff/VERIFIER.md (rule 13 now names 99d538c, 3 lines) and decisions.md (D17). Both are in docs/handoff/** and the rule 13 text is exactly the baseline the user told me to use, so I accept it. The diff is shown by `git diff 635cc6f HEAD -- docs/handoff/VERIFIER.md`: only rule 13 changed.

```
$ grep -rnEi "from ['\"]electron|require\(['\"]electron|import\(['\"]electron" src/
src/adapters/desktop/noElectronImport.test.ts:33:      "import { app } from 'electron'",
src/adapters/desktop/noElectronImport.test.ts:34:      'import { app } from "electron"',
src/adapters/desktop/noElectronImport.test.ts:35:      "import electron from 'electron/main'",
src/adapters/desktop/noElectronImport.test.ts:37:      "const e = require('electron')",
src/adapters/desktop/noElectronImport.test.ts:38:      "const e = await import('electron')",
src/adapters/desktop/noElectronImport.test.ts:39:      "export { app } from 'electron'",
src/adapters/desktop/noElectronImport.test.ts:45:      "import { x } from 'electron-store'",
$ grep -rnil "electron" src/
src/adapters/desktop/noElectronImport.test.ts
src/adapters/desktop/bridge.d.ts
src/app/main.desktop.tsx
src/core/types.ts
```

The only import-like matches are string fixtures of the guard test (noElectronImport.test.ts, Task 2). bridge.d.ts and main.desktop.tsx mention the word only in comments (bridge.d.ts line 1 and 2, main.desktop.tsx line 12 in the grep -n output of section 6); core/types.ts was not changed (section 3). No electron import under src/.

## 6. The code against the spec (a, b, c)

### 4a: bridge.d.ts and desktopProcessWatcher.ts (R5.1 to R5.4)

Output of `grep -n "" src/adapters/desktop/desktopProcessWatcher.ts` (this turn), the lines I rely on:

```
3:import type { DesktopBridge } from './bridge';
4:import { createPresenceTracker } from './presence';
25:  const tracker = createPresenceTracker(missingLimit);
26:  const listeners = new Set<{ fn: (signal: GameSignal) => void }>();
27:  let games: readonly Game[] = [];
28:  let unsubscribeBridge: (() => void) | null = null;
34:  function onNames(names: readonly string[]): void {
35:    if (!Array.isArray(names)) return;
36:    const change = tracker.update(names, games);
37:    const at = clock.now();
38:    for (const gameId of change.started) emit({ type: 'GameStarted', gameId, at });
39:    for (const gameId of change.stopped) emit({ type: 'GameStopped', gameId, at });
46:      if (unsubscribeBridge === null && bridge !== undefined) {
47:        unsubscribeBridge = bridge.subscribeProcesses(onNames);
51:        if (listeners.size === 0 && unsubscribeBridge !== null) {
57:    setGames(next) {
58:      games = [...next];
```

- R5.1 port: `subscribe` and `setGames` are the two members of the port (src/ports/ProcessWatcher.ts lines 7 and 9, grep -n output of this turn). Matching and the two-poll rule are delegated to the Task 2 tracker (line 36), not re-implemented.
- No electron import: `bridge.d.ts` declares only `subscribeProcesses(callback): () => void` and `Window.desktopBridge?` (lines 9 and 15 of the grep -n output); `grep` of section 5 shows no import.
- presence.ts unchanged: not in `git diff --name-only 635cc6f HEAD` (section 5).
- `setGames` only stores the Library (line 58); it does not call the tracker. The next list applies it. Test: "calling setGames between lists does not count as a poll" (desktopProcessWatcher.test.ts line 190).
- Lazy bridge subscription: line 46 to 47 subscribes on the first listener; lines 51 to 53 leave on the last. Tests lines 213, 223, 238.
- `at` comes from the clock (line 37), read after `update`, one read per list, so all signals of one list share it.
- started before stopped: lines 38 then 39. Test line 101 "emits starts before stops when one list does both".
- No bridge: `bridge !== undefined` at line 46; the watcher never signals. Test line 257.

Accepted: `setGames` takes effect at the next list (at most about 5 s). R5.4 says "handle changes to the Library while running", which this does; the design allows it and the report explains the two-miss reason.

### 4b: osNotifier.ts (R6)

Output of `grep -n "" src/adapters/desktop/osNotifier.ts` (this turn), the lines I rely on:

```
37:export function buildOsNotification(n: ReminderNotification): OsNotificationContent {
38:  return { title: tierName(n.tier), body: n.message ?? n.gameNames.join(', ') };
52:  if (notification !== undefined && notification.permission === 'default') {
53:    try {
54:      notification.requestPermission().catch(() => {});
61:    notify(n) {
62:      inner.notify(n);
63:      if (notification === undefined) return;
65:        if (hasFocus()) return;
66:        if (notification.permission !== 'granted') return;
67:        const { title, body } = buildOsNotification(n);
68:        const shown = new notification(title, { body });
69:        shown.onclick = () => {
71:            focusWindow();
76:      } catch {
```

- Toast always first (R6.1): line 62 runs before any OS code. An exception of `inner.notify` propagates (the shell catches it, shell.ts lines 62 and following, section 7), which is the same as the web build.
- OS notification only when not focused and permission granted (R6.2): lines 65 and 66, read at every notify (not cached). Title is `tierName(n.tier)` and body is the line (`n.message`), with the game names only as a fallback when there is no line (line 38). The spec says the body is the reminder line; the fallback applies only when no line exists and is accepted (private helper behaviour).
- Click focuses (R6.3): lines 69 to 71.
- Denied or failed means toast only (R6.5): lines 66 and 76 (any throw is swallowed after the toast).
- Permission requested once when `default` (R6.5 and the design): lines 52 to 54, at creation, not per reminder; the rejection is caught.
- Closing the OS notification: not built (optional in R6.6). Accepted.

### 4c: buildDesktopApp.ts and main.desktop.tsx (R7)

Output of `grep -n "" src/app/buildDesktopApp.ts` (this turn), the lines I rely on:

```
68:  const clock: Clock = { now: () => realNow() };
92:  const themeRuntime = createThemeRuntime({
97:    inner: createOsNotifier({
98:      inner: createToastNotifier(toasts),
99:      notification: deps.notification,
100:      hasFocus: deps.hasFocus,
101:      focusWindow: deps.focusWindow,
102:    }),
103:  });
111:  const processWatcher = createDesktopProcessWatcher({ clock, bridge: deps.bridge });
112:  const platform: Platform = {
121:    capabilities: { realProcessDetection: true, demoControls: false },
```

and of `grep -n "" src/app/main.desktop.tsx`:

```
32:    bridge: window.desktopBridge,
33:    notification: typeof Notification === 'undefined' ? undefined : Notification,
34:    hasFocus: () => document.hasFocus(),
35:    focusWindow: () => window.focus(),
43:  const unlock = (): void => {
48:  window.addEventListener('pointerdown', unlock, { once: true });
49:  window.addEventListener('keydown', unlock, { once: true });
50:  createRoot(container).render(
51:    <StrictMode>
```

- capabilities `{ realProcessDetection: true, demoControls: false }` (line 121). No `demo` key in the platform object (lines 112 to 122), no seeding, and the entry passes no `seedDemoGame` (the only desktop-specific arguments are lines 32 to 35). R7.1 satisfied.
- The OS notifier wraps the toast notifier INSIDE the theme runtime (lines 92 and 97 to 102): the notification gets the themed tier and the composed line, exactly what the toast shows. This matches the user's approval.
- Same audio unlock as main.web.tsx: lines 43 to 49 equal the web ones (see the diff of the two entry files in section 7: only the lines named there differ).
- buildWebApp.ts and every file the web entry imports are unchanged (section 3).

**Real-time clock decision (R7.2 "same storage, clock and engine"): I accept it.** The web clock (src/adapters/web/demoClock.ts, grep -n this turn) is `now: () => (heldRealMs ?? realNow()) + offsetMs` (line 31), where `offsetMs` is read from the key `gcc.offset` (lines 6 and 25) and is changed only by `advance` and `hold`. `hold()` and `advance` are called only through `platform.demo` (the only `.hold()` caller outside tests is src/ui/shell.ts line 142, inside the demo branch). With no demo object, the offset is always 0, so the demo clock is `realNow()` plus a stored value nobody on the desktop can set. A stale `gcc.offset` could only shift real play time, which would be a bug. The desktop clock is therefore the same clock minus an input that does not exist on the desktop, and a test shows a stored offset is ignored (buildDesktopApp.test.ts line 227). Storage (the same WebStorage over localStorage) and the engine are the same.

## 7. Line-by-line diff of the compositions (d)

`diff src/app/buildWebApp.ts src/app/buildDesktopApp.ts`, raw:

```
1,2c1,4
< import { createDemoClock, OFFSET_KEY } from '../adapters/web/demoClock';
< import { createDemoControls } from '../adapters/web/demoControls';
---
> import { createDesktopProcessWatcher } from '../adapters/desktop/desktopProcessWatcher';
> import type { DesktopBridge } from '../adapters/desktop/bridge';
> import { createOsNotifier } from '../adapters/desktop/osNotifier';
> import type { OsNotificationCtor } from '../adapters/desktop/osNotifier';
7d8
< import { createWebProcessWatcher } from '../adapters/web/webProcessWatcher';
10c11
< import { createWebStorage, STORAGE_KEYS } from '../adapters/web/webStorage';
---
> import { createWebStorage } from '../adapters/web/webStorage';
15c16
< import type { Snapshot } from '../core/types';
---
> import type { Clock, Snapshot } from '../core/types';
28c29
< export interface BuildWebAppDeps {
---
> export interface BuildDesktopAppDeps {
33d33
<   reload: () => void;
37,38c37,44
<   /** Seed one game named demodemo on a first start, for the Run demo button. Default false. */
<   seedDemoGame?: boolean;
---
>   /** window.desktopBridge. Without it the app runs with no process detection. */
>   bridge: DesktopBridge | undefined;
>   /** window.Notification. Without it only the in-page toast shows. */
>   notification: OsNotificationCtor | undefined;
>   /** document.hasFocus(). */
>   hasFocus: () => boolean;
>   /** window.focus(). Called when the user clicks an operating-system notification. */
>   focusWindow: () => void;
41c47
< export type WebApp = AppProps & { unlockAudio: () => void };
---
> export type DesktopApp = AppProps & { unlockAudio: () => void };
48,50c54,68
< export async function buildWebApp(deps: BuildWebAppDeps): Promise<WebApp> {
<   const { store, realNow, randomUUID, scheduler, reload } = deps;
<   const clock = createDemoClock({ realNow, store });
---
> /**
>  * The desktop composition (R5, R6, R7). It is buildWebApp without the demo: the same storage, engine,
>  * packs, theme runtime, toasts and sound, but
>  * - the process watcher reads the real process names from the preload bridge,
>  * - capabilities are { realProcessDetection: true, demoControls: false } and there is no demo object
>  *   and no seeded demo game,
>  * - the in-page toast notifier is wrapped by the operating-system notifier INSIDE the theme runtime,
>  *   so the notification carries the themed tier and the composed reminder line,
>  * - the clock is real time: the web demo clock only adds a fast-forward offset, which nothing on the
>  *   desktop can set.
>  * buildWebApp is not touched, so the web build is unchanged.
>  */
> export async function buildDesktopApp(deps: BuildDesktopAppDeps): Promise<DesktopApp> {
>   const { store, realNow, randomUUID, scheduler } = deps;
>   const clock: Clock = { now: () => realNow() };
58c76
<         message: 'browser storage unavailable; using memory for this page load',
---
>         message: 'storage unavailable; using memory for this run',
79c97,102
<     inner: createToastNotifier(toasts),
---
>     inner: createOsNotifier({
>       inner: createToastNotifier(toasts),
>       notification: deps.notification,
>       hasFocus: deps.hasFocus,
>       focusWindow: deps.focusWindow,
>     }),
88,95c111
<   const processWatcher = createWebProcessWatcher({ clock });
<   const demo = createDemoControls({
<     clock,
<     watcher: processWatcher,
<     store,
<     keys: { data: STORAGE_KEYS.data, backup: STORAGE_KEYS.backup, offset: OFFSET_KEY },
<     reload,
<   });
---
>   const processWatcher = createDesktopProcessWatcher({ clock, bridge: deps.bridge });
105,106c121
<     demo,
<     capabilities: { realProcessDetection: false, demoControls: true },
---
>     capabilities: { realProcessDetection: true, demoControls: false },
122,126d136
<   // Seed through the shell so the process watcher learns the game. Removed games count as present,
<   // so a removed demo game is not added again.
<   if (deps.seedDemoGame === true && engine.getSnapshot().games.length < 1) {
<     shell.dispatch({ type: 'GameAdded', game: { name: 'demodemo', source: 'manual', executable: 'demodemo' } });
<   }
```

Every difference, classified:

| # | Difference | Class |
|---|---|---|
| 1 | Demo clock, demo controls, web process watcher imports replaced by desktop watcher, OS notifier, bridge type | demo part / intended |
| 2 | `STORAGE_KEYS` import dropped | only used by the demo keys |
| 3 | `Clock` type import | needed for the plain clock |
| 4 | `reload` dependency dropped | only used by demo controls |
| 5 | `seedDemoGame` dropped, and the seeding block (web lines 122 to 126) dropped | demo part (R7.1) |
| 6 | New deps `bridge`, `notification`, `hasFocus`, `focusWindow` | desktop inputs (R5, R6) |
| 7 | `clock` is `{ now: () => realNow() }` | accepted decision (section 6) |
| 8 | Storage fallback warning text: 'browser storage unavailable; using memory for this page load' became 'storage unavailable; using memory for this run' | wording only; the `code` is unchanged. Accepted (comment-level), but the code itself is untested on desktop (REDO item 1, B9) |
| 9 | `inner` is the OS notifier around the toast notifier | R6, user approval |
| 10 | `createDesktopProcessWatcher` instead of web watcher plus demo object | R5, R7.1 |
| 11 | `demo` key removed from the platform; capabilities changed | R7.1 |
| 12 | Doc comment, type names `BuildDesktopAppDeps` and `DesktopApp` | naming |

Nothing the web composition does is silently missing on the desktop apart from the demo parts. Not in the diff, so identical: `RNG_SEED`, storage and `onFallback` logging, local time, ids, the engine rng, the toast store, pack collection and loading with warning logging, the theme runtime with `getSnapshot`, the sound player with `soundUrl` and `onWarning`, `createEngine` with `knownPackIds` and `defaultPackId`, the startup events logging, `createShell` with `scheduler` and `log`, and the returned object with `unlockAudio`.

One thing to note, not a defect: the shell calls `platform.processWatcher.setGames(active)` at construction (shell.ts line 39 and the call `syncGames();` right after) and subscribes to the watcher in the same constructor (line 122), so the desktop watcher already knows the saved Library when it first subscribes to the bridge. The web composition seeds a game "through the shell so the process watcher learns the game"; the desktop does not need that.

`diff src/app/main.web.tsx src/app/main.desktop.tsx`, raw:

```
9c9
< import { buildWebApp } from './buildWebApp';
---
> import { buildDesktopApp } from './buildDesktopApp';
10a11,12
> // Desktop entry point. The page is the web page without the demo (see buildDesktopApp). The only
> // Electron-specific input is window.desktopBridge, typed in src/adapters/desktop/bridge.d.ts.
25c27
<   const { unlockAudio, ...app } = await buildWebApp({
---
>   const { unlockAudio, ...app } = await buildDesktopApp({
30,31c32,35
<     reload: () => location.reload(),
<     seedDemoGame: true,
---
>     bridge: window.desktopBridge,
>     notification: typeof Notification === 'undefined' ? undefined : Notification,
>     hasFocus: () => document.hasFocus(),
>     focusWindow: () => window.focus(),
38c42
< // Browsers allow sound only after a user gesture: unlock on the first click or key press.
---
> // Sound is allowed only after a user gesture: unlock on the first click or key press (same as the web page).
```

The entry differs only in the demo arguments (`reload`, `seedDemoGame`), the four desktop arguments, the build function and comments. The store, scheduler, audio, unlock listeners and StrictMode render are identical.

## 8. R6.4 and the shell (e)

R6.4 claims the shell gates the notifier on `notificationSettings.enabled`. `grep -n "setGames\|processWatcher\|notificationSettings\|notifier\|muted\|enabled\|notify" src/ui/shell.ts` (this turn):

```
39:    platform.processWatcher.setGames(active);
54:      const { enabled, muted } = snapshot.notificationSettings;
55:      if (enabled) {
62:          platform.notifier.notify({
72:            message: `notifier failed: ${String(error)}`,
76:      if (!muted) {
105:      const current = engine.getSnapshot().notificationSettings;
106:      const { enabled, muted } = event.settings;
108:        (enabled === undefined || enabled === current.enabled) &&
109:        (muted === undefined || muted === current.muted)
122:  const unsubscribeWatcher = platform.processWatcher.subscribe((signal) => {
```

Confirmed: the notifier is called only inside `if (enabled)` (lines 55 and 62), and Muted only gates the sound (line 76). So with Notifications off neither the toast nor the OS notification is created, and Muted does not affect the notification, as on the web. Tests for this exist in src/ui/shell*.test.ts ("shell enabled and muted", line 346 of the grep -n output `grep -n "enabled" src/ui/shell*.test.ts`). The report's "no new test" is correct because shell.ts is unchanged and tested.

Spec wording note: R6.4 says "The engine issues no reminders when notifications are disabled". The engine does issue them: src/core/engine.ts line 296 reads (grep -n output) `The engine always emits ReminderIssued; adapters honour notificationSettings`, and the shell is what gates. The behaviour the spec wants holds; the sentence is slightly off. Not a finding for the builder.

## 9. Requirement to test, row by row (e), and my mutation evidence (f)

Test names from `grep -nE "^\s*(describe|it|test)\(" ` on the three test files (this turn). Verified rows:

| Requirement | Real test (file: line) | Result |
|---|---|---|
| R5.1 port on the bridge; no bridge does nothing | desktopProcessWatcher.test.ts: 49 (start stamped with the clock), 119 (every listener), 257 (no bridge); buildDesktopApp.test.ts: 129 (subscribes to the bridge), 134 (works without a bridge) | confirmed |
| R5.2 case and .exe; no executable never matches | desktopProcessWatcher.test.ts: 89, 95; presence.test.ts (Task 2, presence mutants 37 run below) | confirmed; the `Spooky.EXE` case is in buildDesktopApp.test.ts line 109 |
| R5.3 start on match, stop after two misses | desktopProcessWatcher.test.ts: 56, 64, 78, 109; buildDesktopApp.test.ts: 109 | confirmed |
| R5.4 Library changes while running | desktopProcessWatcher.test.ts: 161, 171, 180, 190, 202 | confirmed |
| R6.1 toast always | osNotifier.test.ts: 78, 252; buildDesktopApp.test.ts: 144 | confirmed |
| R6.2 only when not focused; title tierName; body the line | osNotifier.test.ts: 57, 63, 72, 78, 100, 107; buildDesktopApp.test.ts: 144, 155 | confirmed |
| R6.3 click focuses | osNotifier.test.ts: 119, 129; buildDesktopApp.test.ts: 163 | confirmed |
| R6.4 Muted and Enabled off | not new; shell.ts lines 55 and 76 above; shell tests line 346 | confirmed (section 8) |
| R6.5 denied or failed means toast only | osNotifier.test.ts: 140, 148, 161, 174, 183, 202, 212, 223, 230, 246; buildDesktopApp.test.ts: 170, 176 | confirmed |
| R7.1 no Demo card, no seeded game | buildDesktopApp.test.ts: 83, 88, 94, 99 | confirmed |
| R7.2 same storage, clock, engine | buildDesktopApp.test.ts: 227 (real time, stored offset ignored), 233 (Library kept across a restart), 243 and 249 (audio unlock), 207 (known pack ids) | confirmed for what is listed; gaps in REDO item 1 |

The report's table is accurate for everything it lists. What it does not list, and what my mutants show untested, is in REDO items 1 and 2.

### 9.1 Builder's mutation specs, re-run by me (sequentially)

Note on my own mistake: I first started the `presence` and `buildDesktopApp` runs in parallel in one tool call. Both runs share the same source tree (buildDesktopApp's tests import presence.ts), so that buildDesktopApp result was not trustworthy and I discarded it. I re-ran buildDesktopApp alone and the presence run again alone (the tail of that second presence run is shown). The outputs below are the clean ones. `git status --short` is empty after each.

`bash docs/handoff/mut/run-all.sh desktopProcessWatcher`:

```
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
```

`bash docs/handoff/mut/run-all.sh osNotifier`:

```
=== src/adapters/desktop/osNotifier.ts  <-  osNotifier.json (tests: src/adapters/desktop/osNotifier.test.ts)
baseline (unmutated): 21 passed (21)
#1 title is not the tier name: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 title is fixed: KILLED | 4 failed | 17 passed (21) | skipped 0
#3 body ignores the line: KILLED | 4 failed | 17 passed (21) | skipped 0
#4 body is always the line (no fallback): KILLED | 1 failed | 20 passed (21) | skipped 0
#5 body uses || (empty line falls back): KILLED | 1 failed | 20 passed (21) | skipped 0
#6 body joins games with another separator: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 permission is requested when granted: KILLED | 4 failed | 17 passed (21) | skipped 0
#8 permission is always requested: KILLED | 2 failed | 19 passed (21) | skipped 0
#9 permission is never requested: KILLED | 3 failed | 18 passed (21) | skipped 0
#10 request not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 sync request error not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 toast not shown: KILLED | 10 failed | 11 passed (21) | skipped 0
#13 toast shown after the OS notification: KILLED | 9 failed | 12 passed (21) | skipped 0
#14 toast notified with another reminder: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 missing Notification not handled: SURVIVED | 21 passed (21) | skipped 0
#16 focus rule inverted: KILLED | 7 failed | 14 passed (21) | skipped 0
#17 focus rule removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#18 permission rule removed: KILLED | 4 failed | 17 passed (21) | skipped 0
#19 permission rule: not denied only: KILLED | 2 failed | 19 passed (21) | skipped 0
#20 permission rule inverted: KILLED | 9 failed | 12 passed (21) | skipped 0
#21 notification created without a body: KILLED | 2 failed | 19 passed (21) | skipped 0
#22 notification created with swapped title and body: KILLED | 2 failed | 19 passed (21) | skipped 0
#23 click handler not set: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 click does not focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 click focus error not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 failure handler rethrows: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=26 survived=1
```

Survivor #15 is on the README's expected list. Reasoning checked by me: without the early return at line 63, `notification.permission` on `undefined` throws a TypeError inside the `try` that begins on the next line (line 64 of the grep -n listing region; the `catch` is at line 76), so only the toast shows either way. Equivalent, accepted.

`bash docs/handoff/mut/run-all.sh buildDesktopApp` (clean rerun, alone):

```
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 24 passed (24)
#1 capabilities: demoControls true: KILLED | 1 failed | 23 passed (24) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 23 passed (24) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 23 passed (24) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 22 passed (24) | skipped 0
#5 watcher gets no bridge: KILLED | 2 failed | 22 passed (24) | skipped 0
#6 watcher gets another clock: KILLED | 1 failed | 23 passed (24) | skipped 0
#7 clock is not real time: KILLED | 2 failed | 22 passed (24) | skipped 0
#8 clock adds a stored offset: KILLED | 1 failed | 23 passed (24) | skipped 0
#9 OS notifier removed from the chain: KILLED | 2 failed | 22 passed (24) | skipped 0
#10 OS notifier gets no Notification: KILLED | 2 failed | 22 passed (24) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 2 failed | 22 passed (24) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 23 passed (24) | skipped 0
#13 OS notifier focus does nothing: KILLED | 1 failed | 23 passed (24) | skipped 0
#14 toast notifier removed (OS only): KILLED | 4 failed | 20 passed (24) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 1 failed | 23 passed (24) | skipped 0
#16 theme runtime without the toast store: KILLED | 4 failed | 20 passed (24) | skipped 0
#17 storage is not the injected store: KILLED | 3 failed | 21 passed (24) | skipped 0
#18 audio port ignored: KILLED | 1 failed | 23 passed (24) | skipped 0
#19 unlockAudio does nothing: KILLED | 1 failed | 23 passed (24) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 23 passed (24) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 23 passed (24) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 23 passed (24) | skipped 0
#23 knownPackIds without modifiers: KILLED | 1 failed | 23 passed (24) | skipped 0
#24 returned app lacks toasts: KILLED | 4 failed | 20 passed (24) | skipped 0
#25 line rng ignored: KILLED | 1 failed | 23 passed (24) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=25 survived=0
```

`bash docs/handoff/mut/run-all.sh presence` (tail of the clean rerun; `mutants=37 survived=1`, the survivor is #34 `removed: iterates live keys (no copy)`, on the README's expected list, reasoning in the README: deleting the current entry of a Map during `for...of` is defined and skips nothing):

```
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
#35 present never filled: KILLED | 18 failed | 8 passed (26) | skipped 0
#36 present: names not normalized: KILLED | 5 failed | 21 passed (26) | skipped 0
#37 present: only lowercased: KILLED | 5 failed | 21 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
```

All survivors equal the README's expected list (osNotifier #15, presence #34); desktopProcessWatcher and buildDesktopApp have none. The report's counts (27/0, 26/1, 25/0, 37/1) match mine.

### 9.2 My own mutants (35 in total)

Specs were written in the OS temp folder (`mktemp -d`), never in the repo, and run with `docs/handoff/mut/mutate.cjs` (it printed a `baseline (unmutated)` line first, so the BASELINE FAILS guard passed). After each run `git status --short` printed nothing and `restore cmp exit=0`.

**desktopProcessWatcher.ts (10 mutants, 8 killed, 2 survived, both equivalent):**

```
baseline (unmutated): 22 passed (22)
#1 W1 setGames accumulates instead of replacing: KILLED | 1 failed | 21 passed (22) | skipped 0
#2 W2 listeners called in reverse order: SURVIVED | 22 passed (22) | skipped 0
#3 W3 bridge joined only when exactly one listener (equivalent?): SURVIVED | 22 passed (22) | skipped 0
#4 W4 stamp at+1: KILLED | 2 failed | 20 passed (22) | skipped 0
#5 W5 stop stamp from a second clock read of 0: KILLED | 2 failed | 20 passed (22) | skipped 0
#6 W6 non-array guard only rejects null: KILLED | 1 failed | 21 passed (22) | skipped 0
#7 W7 default missing limit 3: KILLED | 3 failed | 19 passed (22) | skipped 0
#8 W8 unsubscribe clears all listeners: KILLED | 3 failed | 19 passed (22) | skipped 0
#9 W9 tracker updated before the array check (names coerced): KILLED | 15 failed | 7 passed (22) | skipped 0
#10 W10 empty bridge list ignored: KILLED | 4 failed | 18 passed (22) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=10 survived=2
```

- W2 survives: the spec gives no order between listeners. Accepted as unspecified.
- W3 survives and is equivalent: the guard `unsubscribeBridge === null` (line 46) is true only when no bridge subscription exists. With a defined bridge, the first listener creates it, and it is reset to `null` only when the set is empty (lines 51 to 53). So when the guard is true and a bridge exists, the set was empty before this listener and its size is 1.

**osNotifier.ts (10 mutants, 10 killed):**

```
baseline (unmutated): 21 passed (21)
#1 O1 body is first game only: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 O2 undecided permission also requested when denied: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 O3 missing Notification shows the toast twice: KILLED | 1 failed | 20 passed (21) | skipped 0
#4 O4 onclick is focusWindow itself (receives the event; equivalent?): KILLED | 1 failed | 20 passed (21) | skipped 0
#5 O5 toast gets a message-less copy: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 O6 notification created before the focus check: KILLED | 7 failed | 14 passed (21) | skipped 0
#7 O7 title uses the tier of a fixed value 0: KILLED | 4 failed | 17 passed (21) | skipped 0
#8 O8 focus read once at creation: KILLED | 2 failed | 19 passed (21) | skipped 0
#9 O9 permission read once at creation: KILLED | 4 failed | 17 passed (21) | skipped 0
#10 O10 request permission result awaited into toast-only forever: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=10 survived=0
```

**buildDesktopApp.ts (13 mutants, 6 killed, 7 survived: REDO item 1):**

```
baseline (unmutated): 24 passed (24)
#1 B1 clock runs 1 ms ahead: KILLED | 2 failed | 22 passed (24) | skipped 0
#2 B2 default line rng fixed seed: SURVIVED | 24 passed (24) | skipped 0
#3 B3 engine rng seed 2: SURVIVED | 24 passed (24) | skipped 0
#4 B4 default pack id wrong: SURVIVED | 24 passed (24) | skipped 0
#5 B5 scheduler not returned: KILLED | 1 failed | 23 passed (24) | skipped 0
#6 B6 getSnapshot never wired: KILLED | 6 failed | 18 passed (24) | skipped 0
#7 B7 rawSvg empty: SURVIVED | 24 passed (24) | skipped 0
#8 B8 characters empty: KILLED | 2 failed | 22 passed (24) | skipped 0
#9 B9 storage fallback code changed: SURVIVED | 24 passed (24) | skipped 0
#10 B10 platform clock differs from watcher clock: KILLED | 6 failed | 18 passed (24) | skipped 0
#11 B11 sound player without the theme sound url: SURVIVED | 24 passed (24) | skipped 0
#12 B12 audio unlock calls reminder instead: KILLED | 1 failed | 23 passed (24) | skipped 0
#13 B13 shell created without log: SURVIVED | 24 passed (24) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=13 survived=7
```

Mutation definitions (the spec I used): B2 `rng: deps.lineRng ?? new SeededRng(realNow())` to `new SeededRng(1)`; B3 `const RNG_SEED = 1;` to `2`; B4 `defaultPackId: DEFAULT_CHARACTER_ID,` to `'nope'`; B7 `rawSvg: packs.rawSvg,` to `rawSvg: {}`; B9 `code: 'STORAGE_FALLBACK',` to `'OTHER'`; B11 `soundUrl: themeRuntime.soundUrl,` to a function returning `undefined`; B13 `createShell({ engine, platform, scheduler, log })` to `log: createLogStore()`. B10 (an extra `notifier` key after `capabilities`, which overrides the real notifier) was killed.

Why these are real gaps and not equivalents: the web build tests the same lines. `grep -nE "STORAGE_FALLBACK|rawSvg|soundUrl|defaultPackId|DEFAULT_CHARACTER_ID|lineRng|nope|Seeded|log\.(list|entries)|scheduler" src/app/buildWebApp.test.ts` (this turn) printed, among others:

```
105:  it('a failing store appends one STORAGE_FALLBACK warning', async () => {
115:        code: 'STORAGE_FALLBACK',
380:  it('with no lineRng the first line comes from the clock seed', async () => {
479:  it('rawSvg is exposed keyed by url', async () => {
482:    expect(app.rawSvg).toStrictEqual(new Map([['/a/acc.svg', '<svg/>']]));
```

and the same grep on buildDesktopApp.test.ts finds none of `STORAGE_FALLBACK`, `rawSvg` or `soundUrl` (its `log` hits are only lines 191 to 204 for clean start, INVALID_PACK and STORAGE_CORRUPT). Visible effects of the survivors on the desktop: a missing accessory image in toasts (B7), no storage warning in the log (B9), no themed sound (B11). The present code is a verbatim copy (section 7), so nothing is wrong today; the gap is that a later edit of the copy would not be noticed. That was the cost the user accepted when approving a separate buildDesktopApp, and the builder's spec did not cover it.

**main.desktop.tsx (12 mutants, run against buildDesktopApp.test.ts, which reads the entry as text at line 99; 2 killed, 10 survived; M12 is a no-op by construction):**

```
baseline (unmutated): 24 passed (24)
#1 M1 bridge not passed: KILLED | 1 failed | 23 passed (24) | skipped 0
#2 M2 hasFocus always true: SURVIVED | 24 passed (24) | skipped 0
#3 M3 focusWindow does nothing: SURVIVED | 24 passed (24) | skipped 0
#4 M4 Notification not passed: SURVIVED | 24 passed (24) | skipped 0
#5 M5 keydown unlock removed: SURVIVED | 24 passed (24) | skipped 0
#6 M6 pointerdown unlock removed: SURVIVED | 24 passed (24) | skipped 0
#7 M7 unlockAudio never called: SURVIVED | 24 passed (24) | skipped 0
#8 M8 StrictMode dropped: SURVIVED | 24 passed (24) | skipped 0
#9 M9 a demo seed is added: KILLED | 1 failed | 23 passed (24) | skipped 0
#10 M10 clock is Date.now() + 1: SURVIVED | 24 passed (24) | skipped 0
#11 M11 localStorage setItem goes nowhere: SURVIVED | 24 passed (24) | skipped 0
#12 M12 audio not passed: SURVIVED | 24 passed (24) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=12 survived=10
```

M12 replaced `audio: createBrowserAudio({` with `audio: undefined ?? createBrowserAudio({`, which has the same value: equivalent, ignore it. M8 (StrictMode) and M10, M11 are lines identical to main.web.tsx, which no test covers either (`grep -nE "main.web|entrySources|seedDemoGame: true" src/app/*.test.ts` printed only buildDesktopApp.test.ts lines 78 and 100). M2 to M4 are the desktop-only R6 wiring: that is REDO item 2. Wiring of `hasFocus`, `focusWindow` and `Notification` is correct today (lines 33 to 35 of the grep -n output in section 6).

After all runs: `git status --short` printed nothing (clean of source changes).

Total of my own mutants: 10 + 10 + 13 + 12 = 45 (the task asked for at least 15). Survivors: 2 + 0 + 7 + 10 = 19. Of these W3 and M12 are equivalent, W2 is unspecified behaviour, and the other 15 (B2, B3, B4, B7, B9, B11, B13, M2 to M8, M10, M11) are test gaps; M8, M10 and M11 are lines identical to the untested web entry, so only the rest are asked for in the REDO.

## 10. Things the tests cannot show in a real Electron run (h): risks for 4d, 4e, 4f

Listed so the user can watch for them; none is a defect I can show from the code.

For 4d (fake source, page loads and sessions):
1. **React StrictMode double effects.** The watcher subscription is made by `createShell` (shell.ts line 122), at construction, not in a React effect, and `createRoot(...).render(<StrictMode>...)` runs after `buildDesktopApp` has returned. So StrictMode's double effect run should not double-subscribe the bridge. Check in 4d that one `echo` produces one session start, not two (the engine ignores a duplicate start anyway, shell `isRedundant`, but a double list would show as double work only in devtools).
2. **localStorage on the app:// origin.** The page runs on whatever origin desktop/main.cjs serves; localStorage there is separate from the browser's. The Library and goals persist between launches only if the origin is stable (`app://` with a fixed host). 4f ("quit and restart keeps the Library and goals", R11.3) is the real test; there is no unit test for it.
3. **Toast overlay without `inpageToasts`.** App.tsx line 63 (grep -n output of this turn) is `inpageToasts={platform.capabilities.demoControls}`, which is false on the desktop. From 1100 px width toasts may sit over the cards until the user's App.tsx change reaches electron through a later merge. The report says this too. Changing it is outside the allowed list (src/ui) and would change the web bundle, so it needs the user.
4. **Footer and demo card absence.** Both are conditional on `demoControls` in App.tsx (the footer at lines 103 to 109, per `grep -n "footer\|Made with" src/ui/App.tsx`: `103:        <footer className="page-footer">`, `104:          Made with Kiro for Kiroween 2026 ·{' '}`, `109:        </footer>`); only a real window shows that nothing else (a stylesheet rule) leaves an empty gap.
5. **The first bridge list.** The preload delivers a list when the page subscribes (bridge.d.ts doc comment, line 6 to 7) and every 5 s; the first list can arrive before the Library is loaded only if `setGames` is late, but shell.ts calls `setGames` at line 39 before the subscribe at line 122, so a game that is already running at app start should start at the first list. Worth checking in 4d with the fake file prepared before launch.

For 4e (notifications):
6. **`Notification.permission` in Electron.** The code requests permission only when the value is `'default'` (osNotifier.ts line 52) and shows a notification only when it is `'granted'` (line 66). In Electron the page's `Notification.permission` may start as `'default'` or `'granted'` depending on the session handlers; the Task 3 permission handlers allow `notifications` (main.cjs line 163, 164 and 167). If the value stays `'default'` after the request resolves, no OS notification appears, only the toast.
7. **`document.hasFocus()` with a hidden window.** The code treats `false` as "not focused" (osNotifier.ts line 65). A window hidden by the close handler (main.cjs line 60 to 63) should report `false`, but only a real run shows it. If it reports `true` for a hidden window, no OS notification appears.
8. **`window.focus()` bringing a hidden window forward.** The click handler (osNotifier.ts lines 69 to 71) only calls `window.focus()`. For a hidden window, `window.focus()` may do nothing on some Linux window managers; the design's `showWindow()` fallback (main.cjs line 30) exists for that, and it is only added after manual step C fails, as tasks.md 4e says.
9. **The Notification click event in Electron on Linux** depends on the desktop's notification daemon; a daemon without click support gives toast only (acceptable under R6.5) but the user will see it as "click does nothing".
10. **Entry wiring untested** (REDO item 2): a wrong `hasFocus` or `focusWindow` would show only in 4e as a missing notification or a non-working click.

For 4f (real game):
11. The tracker matches the executable name as reported by the main process (`comm` or the command line name, Task 2 and 3). Linux truncates `comm` to 15 characters; a long executable name entered in the Library may never match. Task 3's parser and its tests decide this, not 4a to 4c.
12. A real game that runs under another process name (a launcher, Wine or Proton) is matched by the user's entry only. This is a manual finding, not a code defect.

## 11. Summary of checks

| Check | Result |
|---|---|
| Report claim 1139 tests in 80 files on 635cc6f (own build) | confirmed |
| `npm run verify` raw, exit 0 | 83 files, 1206 tests, typecheck 0, lint 0 |
| Web dist vs real build of 99d538c: `diff -r` and `cmp` | identical, 8 files |
| `git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web` | empty |
| Desktop build, relative paths, no absolute or remote asset path | pass |
| Allowed files, security settings, dependencies, no electron import under src/ | pass |
| 4a vs R5 and the design | pass |
| 4b vs R6 | pass |
| 4c vs R7 and approvals; clock decision | pass; clock accepted |
| Composition diff, nothing silently missing | pass |
| R6.4 shell gate | confirmed (shell.ts lines 55 and 76) |
| Builder's mutation specs (my rerun) | 0 unexpected survivors |
| Own mutants | 45 run; survivors that are real test gaps: B2, B3, B4, B7, B9, B11, B13, M2 to M7, M10, M11 |
| Source tree after all runs | `git status --short` empty |

Manual steps 4d, 4e and 4f stay with the user. I did not tick anything.
