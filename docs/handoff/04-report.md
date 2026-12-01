# Report 04: Task 4a to 4c (the page side), with the new baseline

Branch: electron. Work commits: 19c5196 (4a and 4b), b3bb4aa (4c). Previous verdict: 03e-verdict.md, APPROVE (1d85a1e).
Merge commit 635cc6f ("main merged"); main's tip before the merge: 99d538c.
Stops after 4c. 4d, 4e and 4f are manual STOP steps for you.

## 1. New baseline (before any Task 4 change), on 635cc6f

`git pull origin electron` brought in the merge. Commands run in the repo root on 635cc6f: `npm ci`, `npm run verify`, `npm run build:web`.
`npm ci` exit 0. The root package.json, package-lock.json and vercel.json are identical in 99d538c and 635cc6f (`git diff --stat 99d538c 635cc6f -- package.json package-lock.json vercel.json | wc -l` printed 0).

`npm run verify`, `VERIFY_EXIT=0` (the progress-dots line is collapsed, as marked; every other line is as printed, colour codes removed).
The test count is **1139 tests in 80 files** (you guessed about 1128). The status sections were empty (clean tree at 635cc6f).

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

(progress dots line omitted)

 Test Files  80 passed (80)
      Tests  1139 passed (1139)
   Start at  19:52:35
   Duration  32.34s (tests 82%, import 9%, transform 8%, worker 1%)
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
635cc6f Merge branch 'main' into electron
99d538c feat(ui): Scare level card and demo footer (D-20, D-21)
512e719 feat(art): hand-drawn Coven hat, Christmas hat stored; verify prints failures
608d598 fix(ui): glass bevel rim, tidy switches, Mild first, short labels (D-16 to D-19)
6614446 fix(ui): Wardrobe layout, glass controls and card finish (D-10b to D-15)
```

`npm run build:web`, `WEB_EXIT=0`:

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

✓ built in 146ms
```

Web dist against a real build of 99d538c (main's tip before the merge): `git archive 99d538c` into /projects/sandbox/.baseline-99d538c (outside the repo),
node_modules linked, `npm run build:web` there (exit 0), then `diff -r` and `cmp` on every file:

```
DIST_IDENTICAL (diff -r exit 0)
cmp on every file: no output (all identical)
files: index.web.html, favicon.svg, icons.svg, assets/tier1-Czy9piEz.mp3, assets/tier2-CPcwRXXW.mp3, assets/accessory-DzW8Wsni.svg,
       assets/web-D9bszat7.css, assets/web-Di37ycpB.js
```

This is the baseline for the rest of Task 4: 1139 tests, web dist identical to 99d538c. D17 and VERIFIER.md rule 13 record it.

## 2. What changed in Task 4

| File | Change |
|---|---|
| src/adapters/desktop/bridge.d.ts | 4a: the shape of window.desktopBridge (types only, no electron import) |
| src/adapters/desktop/desktopProcessWatcher.ts | 4a: the ProcessWatcher port on top of the presence tracker |
| src/adapters/desktop/desktopProcessWatcher.test.ts | 22 tests, fake bridge |
| src/adapters/desktop/osNotifier.ts | 4b: title and body builder, focus rule, permission handling, click focuses the window |
| src/adapters/desktop/osNotifier.test.ts | 21 tests, fake Notification |
| src/app/buildDesktopApp.ts | 4c: the desktop composition (new file; buildWebApp is not touched) |
| src/app/buildDesktopApp.test.ts | 24 tests (capabilities, no demo, watcher, reminders, storage, clock, audio, logging) |
| src/app/main.desktop.tsx | 4c: the desktop entry (was an empty stub) |
| docs/handoff/mut/** | mutate.cjs now runs the unmutated tests first (see section 6); 3 new specs; README and run-all.sh updated |
| docs/handoff/VERIFIER.md, decisions.md | rule 13 baseline 99d538c; D17 |

No file outside the allowed list. No file the web entry imports was changed: `git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0.

## 3. Choices I made (from the approvals in your message)

- **buildDesktopApp.ts, not optional parameters on buildWebApp** (your approval). buildWebApp.ts is unchanged. Reason, apart from the approval: any edit to a file the web entry imports changes the web bundle bytes, and the web dist must stay byte-identical to 99d538c. The cost is about 100 duplicated lines.
- **The OS notifier wraps the toast notifier inside the theme runtime** (your approval): the theme runtime's `inner` is `createOsNotifier({ inner: createToastNotifier(toasts), ... })`. The OS notification therefore gets the themed tier and the composed reminder line, the same ones the toast shows. A test checks that the notification title equals `tierName(toast.tier)` of the toast and the body equals the toast's line.
- **No demo object, no seeded game, capabilities `{ realProcessDetection: true, demoControls: false }`** (tests: `toStrictEqual`, `'demo' in platform` false, empty Library on a first start, the entry file has no `seedDemoGame` or `buildWebApp`). With `demoControls` false, App.tsx already hides the Demo controls card, the Library Start and Stop buttons and the page footer.
- **No toast space** (your approval, 4c without it): App.tsx line 63 still sets `inpageToasts` from `demoControls`, so on the desktop the toast host can cover the cards from 1100 px until your App.tsx change reaches electron through the next merge. I did not touch src/ui or src/ports.
- **Clock: real time** (`{ now: () => realNow() }`), not the web demo clock. The demo clock only adds a fast-forward offset that is kept in storage under `gcc.offset`; the desktop has nothing that sets it, and a stale offset would shift real play time. A test shows a stored offset is ignored. R7.2 says "same storage, clock and engine"; storage (the same WebStorage over localStorage) and engine are shared, the clock is real time. Tell me if you want the demo clock after all.
- **setGames takes effect at the next list** (4a): it only stores the Library; the next list from the main process (at most 5 s later) applies a removal or a new game. Re-running the tracker on setGames would count one poll twice for the two-miss rule. Tested.
- **The watcher subscribes to the bridge when its first listener subscribes** and leaves when the last one leaves, so no list is processed while nobody listens.
- **OS notification body**: the reminder line; with no line (no character pack) the names of the running games.
- **Permission** is requested once, when the notifier is created, only when the permission is still `default`. Electron's permission handlers (Task 3) grant `notifications`.
- **Not built (optional in R6.6 and 4b)**: closing the OS notification when its toast is resolved.
- **main.desktop.tsx** passes `window.desktopBridge`, `Notification` (or undefined), `document.hasFocus()`, `window.focus()` and the same audio unlock on the first click or key press as main.web.tsx.
- `OsNotificationHandle.onclick` is typed `((...args: never[]) => unknown) | null` so the DOM `Notification` is assignable to the injected interface without a cast.

## 4. Raw evidence after Task 4c

`npm run verify` (colour codes removed; the progress-dots line is collapsed, as marked). It ran before the commit, so the status section lists the uncommitted work. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M docs/handoff/mut/README.md
 M docs/handoff/mut/mutate.cjs
 M docs/handoff/mut/run-all.sh
 M src/adapters/desktop/osNotifier.ts
 M src/app/main.desktop.tsx
?? docs/handoff/mut/specs/buildDesktopApp.json
?? src/app/buildDesktopApp.test.ts
?? src/app/buildDesktopApp.ts
== git diff --stat ==
 docs/handoff/mut/README.md         |  4 ++-
 docs/handoff/mut/mutate.cjs        | 10 +++++++
 docs/handoff/mut/run-all.sh        |  1 +
 src/adapters/desktop/osNotifier.ts |  2 +-
 src/app/main.desktop.tsx           | 59 ++++++++++++++++++++++++++++++++++++--
 5 files changed, 72 insertions(+), 4 deletions(-)
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line omitted)

 Test Files  83 passed (83)
      Tests  1206 passed (1206)
   Start at  20:13:33
   Duration  32.95s (tests 87%, import 9%, transform 3%, worker 1%)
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
19c5196 feat(desktop): task 4a desktop process watcher and 4b os notifier
635cc6f Merge branch 'main' into electron
99d538c feat(ui): Scare level card and demo footer (D-20, D-21)
512e719 feat(art): hand-drawn Coven hat, Christmas hat stored; verify prints failures
608d598 fix(ui): glass bevel rim, tidy switches, Mild first, short labels (D-16 to D-19)
```

Test count: 1139 (baseline) to 1206 (+67 = 22 + 21 + 24).

`npm run build:web`, `WEB_EXIT=0`:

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

✓ built in 147ms
```

```
diff -r /projects/sandbox/.baseline-99d538c/dist dist   -> DIST_IDENTICAL (exit 0); cmp on every file: no output
```

Desktop build (R8.2), `cd desktop && npm run build:page`, exit 0:

```
desktop/app/index.desktop.html               0.77 kB
desktop/app/assets/tier1-Czy9piEz.mp3       24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg   36.92 kB
desktop/app/assets/tier2-CPcwRXXW.mp3       40.94 kB
desktop/app/assets/desktop-D9bszat7.css     10.07 kB
desktop/app/assets/desktop-DtAE_Ei4.js     406.53 kB
$ grep -n 'href=\|src=' app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-DtAE_Ei4.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-D9bszat7.css">
$ grep -nE '(href|src)="(/|https?:)' app/index.desktop.html
(no output) exit=1
```

The built script builds its asset URLs with `new URL(...tier1-Czy9piEz.mp3..., import.meta.url)`, so they resolve against app://companion/assets/ (same origin, allowed by the CSP and by the app protocol handler). The only `http://` string in the bundle is the SVG namespace `http://www.w3.org/2000/svg` (not a request).

`git show --stat`: 19c5196 is 11 files (+871), b3bb4aa is 8 files (+614, -4).

## 5. Requirement to test

| Requirement | Test |
|---|---|
| R5.1 ProcessWatcher on the bridge; no bridge does nothing | desktopProcessWatcher.test.ts (signals, `at` from the clock, no bridge, subscription lifecycle); buildDesktopApp.test.ts "works without a bridge", "subscribes to the bridge" |
| R5.2 match ignoring case and .exe; no executable never matches | presence.test.ts (Task 2); desktopProcessWatcher.test.ts; buildDesktopApp.test.ts ("Spooky.EXE" starts "spooky") |
| R5.3 start on a match, stop after two misses | desktopProcessWatcher.test.ts; buildDesktopApp.test.ts: openSessions 0, 1, 1, 0 and the session start equals the clock |
| R5.4 Library changes while running | desktopProcessWatcher.test.ts "Library changes" (removed game stops at the next list, added game starts at the next list, setGames is not a poll) |
| R6.1 toast always | osNotifier.test.ts (inner first; inner failure propagates); buildDesktopApp.test.ts |
| R6.2 OS notification only when not focused; title tier name; body the line | osNotifier.test.ts (buildOsNotification, focus rule read at every notify); buildDesktopApp.test.ts (title equals tierName of the toast, body equals its line) |
| R6.3 click focuses the window | osNotifier.test.ts; buildDesktopApp.test.ts |
| R6.4 Muted and Enabled off | Not changed: the shell does not call the notifier when notifications are disabled (src/ui/shell.ts, unchanged); no new test |
| R6.5 denied permission or failure: only the toast | osNotifier.test.ts (denied, undecided, request rejected, constructor throws, hasFocus throws, no Notification); buildDesktopApp.test.ts (denied, none) |
| R7.1 no Demo controls card, no seeded demo game | buildDesktopApp.test.ts (capabilities, no demo object, empty Library, entry text) |
| R7.2 same storage, clock, engine | buildDesktopApp.test.ts (Library kept across a rebuild with the same store, stored offset ignored, same unlockAudio hook, pack warnings and startup events logged, ids, known pack ids) |

## 6. Mutation runs

`docs/handoff/mut/mutate.cjs` now runs the unmutated tests once and stops with `BASELINE FAILS` (exit 3) if they fail. I added this because my
first run of the buildDesktopApp spec happened while one of my own new tests was failing, so every mutant looked "killed". I noticed it,
fixed the test and ran again. All runs below are against passing suites (the "baseline (unmutated)" line).

Full run of `bash docs/handoff/mut/run-all.sh` on the committed scripts: 13 specs, 360 mutants. Survivors: 8, all in the README's list of expected
equivalent mutants: parseProcesses #29, presence #34, osNotifier #15 (new: without the early return, reading `notification.permission` throws a
TypeError that the next try block swallows, so only the toast shows either way), source #10 #12 #13, appPath #7, main-behaviour #15.
The new specs: desktopProcessWatcher 27 mutants, 0 survived (one survivor in the first run, the live Set iteration in emit, was killed by two new
"listener changes during a signal" tests); osNotifier 26 mutants, 1 equivalent survivor; buildDesktopApp 25 mutants, 0 survived (first-run
survivors: the watcher clock, randomUUID, startup events, pack warnings, known pack ids, the line rng; each got a test).

```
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
baseline (unmutated): 143 passed (143)
#1 V-M22 host check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#2 protocol check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#3 V-M23 rel empty allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 V-M24 startsWith ..: KILLED | 1 failed | 142 passed (143) | skipped 0
#5 V-M25 ../ prefix check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#6 rel === '..' removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
#8 username check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 password check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 V-M28 no decode: KILLED | 4 failed | 139 passed (143) | skipped 0
#11 decode error not caught: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 NUL check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#13 V-M29 no dot prefix: KILLED | 11 failed | 132 passed (143) | skipped 0
#14 empty path not mapped to page: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 root path not mapped to page: KILLED | 2 failed | 141 passed (143) | skipped 0
#16 page name changed: KILLED | 2 failed | 141 passed (143) | skipped 0
#17 URL parse error not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
=== desktop/preload.cjs  <-  preload.json (tests: desktop/lib/preload.test.mjs)
baseline (unmutated): 13 passed (13)
#1 parity: max names 2001 in function: KILLED | 3 failed | 10 passed (13) | skipped 0
#2 parity: copy removed: KILLED | 2 failed | 11 passed (13) | skipped 0
#3 parity: comment added in function: KILLED | 1 failed | 12 passed (13) | skipped 0
#4 limit const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#5 limit len const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#6 validation not applied: KILLED | 3 failed | 10 passed (13) | skipped 0
#7 null check dropped: KILLED | 2 failed | 11 passed (13) | skipped 0
#8 subscribe not sent: KILLED | 2 failed | 11 passed (13) | skipped 0
#9 subscribe sent with data: KILLED | 2 failed | 11 passed (13) | skipped 0
#10 listener not registered: KILLED | 6 failed | 7 passed (13) | skipped 0
#11 wrong channel: KILLED | 6 failed | 7 passed (13) | skipped 0
#12 unsubscribe does nothing: KILLED | 2 failed | 11 passed (13) | skipped 0
#13 callback type check removed: KILLED | 1 failed | 12 passed (13) | skipped 0
#14 second exposed function: KILLED | 1 failed | 12 passed (13) | skipped 0
#15 second expose call: KILLED | 2 failed | 11 passed (13) | skipped 0
#16 object renamed: KILLED | 1 failed | 12 passed (13) | skipped 0
#17 extra require: KILLED | 9 failed | 4 passed (13) | skipped 0
#18 ipc invoke added: KILLED | 7 failed | 6 passed (13) | skipped 0
#19 validation function renamed: KILLED | 7 failed | 6 passed (13) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=19 survived=0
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
restore cmp exit=0 (0 = identical)
mutants=38 survived=0
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 V-M2 isAppUrl prefix without slash: KILLED | 4 failed | 139 passed (143) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 140 passed (143) | skipped 0
#3 isAppUrl type check removed: KILLED | 5 failed | 138 passed (143) | skipped 0
#4 isAppUrl always true: KILLED | 20 failed | 123 passed (143) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 sender check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 140 passed (143) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 showWindow no show: KILLED | 3 failed | 140 passed (143) | skipped 0
#11 showWindow no focus: KILLED | 2 failed | 141 passed (143) | skipped 0
#12 showWindow null guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 V-M10 closed handler removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 143 passed (143) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 138 passed (143) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 3 failed | 140 passed (143) | skipped 0
#18 fetch failure not caught: KILLED | 3 failed | 140 passed (143) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 142 passed (143) | skipped 0
#20 lock check inverted: KILLED | 50 failed | 93 passed (143) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 141 passed (143) | skipped 0
#22 close never hides: KILLED | 2 failed | 141 passed (143) | skipped 0
#23 V-M7 permission deny only geolocation: KILLED | 2 failed | 141 passed (143) | skipped 0
#24 V-M8 request handler also allows media: KILLED | 2 failed | 141 passed (143) | skipped 0
#25 check handler allows all: KILLED | 2 failed | 141 passed (143) | skipped 0
#26 poll interval 1000: KILLED | 2 failed | 141 passed (143) | skipped 0
#27 latest list not sent on subscribe: KILLED | 2 failed | 141 passed (143) | skipped 0
#28 latest null check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#29 message filter: length: KILLED | 2 failed | 141 passed (143) | skipped 0
#30 message filter: type: KILLED | 2 failed | 141 passed (143) | skipped 0
#31 message slice removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#32 scheme registered after whenReady: KILLED | 2 failed | 141 passed (143) | skipped 0
#33 404 for outside removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#34 second-instance not handled: KILLED | 5 failed | 138 passed (143) | skipped 0
#35 sandbox false: KILLED | 3 failed | 140 passed (143) | skipped 0
#36 width: KILLED | 2 failed | 141 passed (143) | skipped 0
#37 dir: stat removed: KILLED | 4 failed | 139 passed (143) | skipped 0
#38 dir: isFile check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#39 dir: isFile inverted: KILLED | 5 failed | 138 passed (143) | skipped 0
#40 dir: directory answers 200: KILLED | 2 failed | 141 passed (143) | skipped 0
#41 dir: stat on wrong path: KILLED | 5 failed | 138 passed (143) | skipped 0
#42 N20 showWindow isDestroyed guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#43 nav: target ignores event.url: KILLED | 10 failed | 133 passed (143) | skipped 0
#44 nav: target ignores legacy url: KILLED | 5 failed | 138 passed (143) | skipped 0
#45 nav: target prefers legacy: KILLED | 5 failed | 138 passed (143) | skipped 0
#46 nav: target || instead of ??: KILLED | 4 failed | 139 passed (143) | skipped 0
#47 nav: block handler never prevents: KILLED | 12 failed | 131 passed (143) | skipped 0
#48 nav: block handler inverted: KILLED | 14 failed | 129 passed (143) | skipped 0
#49 nav: will-navigate does not allow app urls: KILLED | 3 failed | 140 passed (143) | skipped 0
#50 nav: will-navigate does not prevent: KILLED | 8 failed | 135 passed (143) | skipped 0
#51 nav: will-navigate prevents only non-web: KILLED | 5 failed | 138 passed (143) | skipped 0
#52 nav: will-navigate does not open web links: KILLED | 4 failed | 139 passed (143) | skipped 0
#53 nav: will-navigate opens any string: KILLED | 3 failed | 140 passed (143) | skipped 0
#54 nav: will-navigate opens the event, not the target: KILLED | 2 failed | 141 passed (143) | skipped 0
#55 nav: will-navigate openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#56 nav: will-navigate opens twice: KILLED | 6 failed | 137 passed (143) | skipped 0
#57 nav: will-navigate not registered: KILLED | 11 failed | 132 passed (143) | skipped 0
#58 nav: will-redirect not registered: KILLED | 8 failed | 135 passed (143) | skipped 0
#59 nav: will-redirect opens the browser: KILLED | 5 failed | 138 passed (143) | skipped 0
#60 nav: will-redirect allows all: KILLED | 6 failed | 137 passed (143) | skipped 0
#61 nav: will-frame-navigate not registered: KILLED | 10 failed | 133 passed (143) | skipped 0
#62 nav: will-frame-navigate blocks main frame too: KILLED | 2 failed | 141 passed (143) | skipped 0
#63 nav: will-frame-navigate skip inverted: KILLED | 8 failed | 135 passed (143) | skipped 0
#64 nav: will-frame-navigate skip when not false: KILLED | 2 failed | 141 passed (143) | skipped 0
#65 nav: will-frame-navigate truthy skip: KILLED | 2 failed | 141 passed (143) | skipped 0
#66 nav: will-frame-navigate allows all: KILLED | 7 failed | 136 passed (143) | skipped 0
#67 web: isWebUrl type check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#68 web: isWebUrl case sensitive: KILLED | 3 failed | 140 passed (143) | skipped 0
#69 web: isWebUrl not anchored: KILLED | 3 failed | 140 passed (143) | skipped 0
#70 web: isWebUrl https only: KILLED | 3 failed | 140 passed (143) | skipped 0
#71 web: isWebUrl any scheme: KILLED | 4 failed | 139 passed (143) | skipped 0
#72 window open: any url opened: KILLED | 2 failed | 141 passed (143) | skipped 0
#73 window open: openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#74 window open: nothing opened: KILLED | 3 failed | 140 passed (143) | skipped 0
#75 window open: allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=75 survived=1
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src remote: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src remote: KILLED | 2 failed | 141 passed (143) | skipped 0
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
 M docs/handoff/mut/README.md
 M docs/handoff/mut/mutate.cjs
 M docs/handoff/mut/run-all.sh
 M src/adapters/desktop/osNotifier.ts
 M src/app/main.desktop.tsx
?? docs/handoff/mut/specs/buildDesktopApp.json
?? src/app/buildDesktopApp.test.ts
?? src/app/buildDesktopApp.ts
```

## 7. Findings

- On a fresh desktop start the Library is empty (no demodemo). The Run demo script and its card are absent, as intended.
- App.tsx still passes `inpageToasts` from `demoControls` (see section 3).
- `shell.syncGames` only calls `setGames` when the list of game ids changes; the app has no event to edit a game's executable, so this does not matter now.
- Nothing in 4a to 4c could run in a real Electron. That is 4d.

## 8. Step 4d (STOP), manual B with the fake source: for you, Linux, on branch electron

*Updated after the second "main merged" (merge commit fa261fd, main tip f7223bb): the Library form labels are now "Name" and "Process name" (with the
placeholders "Game name" and "game.exe"), the Demo game seed is called "Demo game" (web only), and the toast space (`inpageToasts`) is now on for every
target, so the desktop page leaves room for the toasts. The commands are unchanged except where marked.*

Run in a terminal, from the repository root, on branch electron:

```
git pull origin electron
npm install
cd desktop && npm install && npm run build:page
: > /tmp/fake.txt
COMPANION_FAKE_PROCESSES=/tmp/fake.txt npm run dev
```

(The last two lines run in `desktop/`, where the `cd` left you. Keep this terminal for the app; open a second terminal for the `echo` commands below.)

In the window:

1. The page renders: the room, the companion, Library, Goals, Costume, Notifications and the Scare level cards.
   The **Demo controls card is not there**, there is **no footer** ("Made with Kiro..."), and the Library rows have **no Start or Stop buttons**.
   From 1100 px wide the page content leaves room on the right for the toasts.
2. Open the devtools (Ctrl+Shift+I): no errors, no CSP messages.
3. In the Library card fill the form: **Name** `Fake Game`, **Process name** `fakegame`, then press **Add game**. The row reads `Fake Game: 0 min today`.
4. In the second terminal: `echo fakegame >> /tmp/fake.txt`. Within about 5 seconds the Companion card's line `Continuous:` changes from `idle` to `0 min` (then `1 min`, ...)
   and the Library row's minutes start to count.
5. Remove the name: `: > /tmp/fake.txt`. The session stays for one more poll and ends about 10 seconds later (two polls in a row): `Continuous:` goes back to `idle`.
6. Optional: `echo FAKEGAME.exe >> /tmp/fake.txt` starts it again (case and .exe are ignored).
7. Optional (from report 03e): in the devtools console run `location.href = 'https://example.com/'`; the default browser should open and the window should stay on the app.

Tell me the result of each item, with any console text. I continue with 4e (notifications) only after you say so.

## 9. Open questions

1. Clock: keep real time (my choice) or the web demo clock?
2. 4e needs Max continuous set to 2 minutes and a hidden window: the steps will be in the 4e report if 4d passes.

## Next

The verifier is called for 04. After that I stop. 4d, 4e and 4f are yours.
