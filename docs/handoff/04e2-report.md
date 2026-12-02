# Report 04e2: 4e item 4 (notification click) fixed with showWindow; stricter icon test

Branch: electron. Work commit: b282bad (feat(desktop): task 4e2 showWindow bridge for the notification click, stricter icon test).
Previous: 04z2-verdict.md, APPROVE (84ecf7b). Baseline: merge fa261fd, main tip f7223bb (D19).

## Your 4e results, recorded (D22)

| Item | Result |
|---|---|
| Check C retest (no click, sound) | Pass |
| 1. Not focused: toast + OS notification "Costume Companion", with sound and the ghost icon | Pass |
| 2. Focused: toast only | Not tested yet |
| 3. Hidden (closed with X): OS notification | Pass |
| 4. Click on the notification brings the window back | **Fail** (fixed in this round) |
| 5. Issues panel: no "CSP blocks eval" | Not tested yet |
| Icon on the popup | Fine, no white square; kept |

## The fix: the design's pre-approved showWindow()

| Where | Change |
|---|---|
| desktop/preload.cjs | A second bridge function, `showWindow()`, sends an empty `window:show` message. Anything the page passes is ignored; it returns nothing. The bridge now exposes exactly `subscribeProcesses` and `showWindow` (R3.1 allows this second function under the design's condition, which 4e item 4 met). |
| desktop/main.cjs | `ipcMain.on(CHANNEL_SHOW, (event, ...args) => ...)` with `CHANNEL_SHOW = 'window:show'`. Validated like the subscription: only a frame of the app origin (the same `isAppUrl(frameUrl)` check, failing closed when the frame is missing), and only an empty message (`args.length !== 0` means ignore). Then it calls the existing `showWindow()` (restore if minimised, show, focus), the one the second launch already uses. |
| src/adapters/desktop/bridge.d.ts | `showWindow?(): void` (optional, so the page also works with a bridge without it). |
| src/adapters/desktop/osNotifier.ts | New optional dep `showWindow`. The click calls `focusWindow()` (window.focus(), kept) first, then `showWindow()`, each in its own try, so a failing focus does not stop the show. |
| src/app/buildDesktopApp.ts | Passes `showWindow: () => deps.bridge?.showWindow?.()`, read at click time. |
| design.md, tasks.md, decisions.md | Design: showWindow is built (D22). tasks.md 4b: "(tierName)" became "(title "Costume Companion", D21)", as you allowed. D22 records all of this. |

No security setting changed: contextIsolation, nodeIntegration, sandbox, CSP, the permission handlers and the window-open and navigation handlers are as before. The new IPC message
carries no data and has the same sender check as the existing one.

## The icon test (the verifier's 04z2 survivor O6)

osNotifier.test.ts now compares `OS_NOTIFICATION_ICON` with the URL Vite gives for `./ghost-icon-256.png`, imported in the test, and checks that it is not `/ghost-icon-256.png` and
that it contains `/src/adapters/desktop/ghost-icon-256`. A second test reads the same file through Vite's `?inline` and checks the PNG signature and 256 x 256 in the header.
The mutant "icon is a hard-coded path" (`'/ghost-icon-256.png'`) is in osNotifier.json and is **killed**. The `?inline` import is in the test only; the desktop bundle does not contain it.

## Tests

- preload.test.mjs: exactly two functions; showWindow sends `['window:show']` once per call with no data, also when the page passes arguments; no listener registered; the subscription
  and the show message are independent; the source has two `ipcRenderer.send` calls.
- main.behaviour.test.mjs (main.cjs against a fake electron): two IPC channels; from the app page a hidden, minimised window is restored, shown and focused; a hidden window is shown and focused
  without restore; ignored from another origin, a look-alike origin and a missing frame; ignored with any data; no throw after the window is destroyed or closed.
- window.config.test.mjs: the handler text (sender check, data check, showWindow call); both handlers check the frame and fail closed (`toBe(2)`).
  This last check is new in this round: the first full mutation run had two survivors in the grep-only spec (main-config #36 and #44), because the second handler had made the
  frame check appear twice. The behaviour spec killed both already; with the count check the grep spec kills them too (46 of 46).
- osNotifier.test.ts: the click calls focus then show; a throwing focus still lets show run; a throwing show does not escape; without showWindow the click only focuses.
- buildDesktopApp.test.ts: the click in the composition calls focus then the bridge's showWindow; a bridge without showWindow, or no bridge, still lets the click focus.

## Raw evidence

`git show --stat b282bad`: 19 files, 379 insertions, 35 deletions (the files in the table, the four test files, the mutation specs and README, decisions.md).
`git diff --stat f7223bb -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0.

`npm run verify` (colour codes removed; the progress-dots line is collapsed, as marked). It ran before the commit, so the status section lists the uncommitted work. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M .kiro/specs/desktop-electron/design.md
 M .kiro/specs/desktop-electron/tasks.md
 M desktop/lib/main.behaviour.test.mjs
 M desktop/lib/preload.test.mjs
 M desktop/lib/window.config.test.mjs
 M desktop/main.cjs
 M desktop/preload.cjs
 M docs/handoff/decisions.md
 M docs/handoff/mut/README.md
 M docs/handoff/mut/specs/buildDesktopApp.json
 M docs/handoff/mut/specs/main-behaviour.json
 M docs/handoff/mut/specs/main-config.json
 M docs/handoff/mut/specs/osNotifier.json
 M docs/handoff/mut/specs/preload.json
 M src/adapters/desktop/bridge.d.ts
 M src/adapters/desktop/osNotifier.test.ts
 M src/adapters/desktop/osNotifier.ts
 M src/app/buildDesktopApp.test.ts
 M src/app/buildDesktopApp.ts
== git diff --stat ==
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
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line omitted)

 Test Files  86 passed (86)
      Tests  1255 passed (1255)
   Start at  17:35:47
   Duration  32.02s (tests 87%, import 9%, transform 3%, worker 1%)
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
84ecf7b verdict 04z2
a0a53da docs(handoff): report 04z2
75f8833 feat(desktop): task 4z2 sound unlocked at start, autoplay pinned, warnings to console, notification title and ghost icon
8690692 docs(handoff): report 04z, correction of the item 6 ranking after verdict 04z
347d48e verdict 04z
```

Test count: 1241 after 04z2, 1255 now.

`npm run build:web`: `WEB_EXIT=0`; `diff -r /projects/sandbox/.baseline-f7223bb/dist dist` printed nothing (DIST_IDENTICAL); `cmp` on every file printed nothing.
Desktop build: `npm run build:page` exit 0 (desktop-CkHm0MEm.js); no absolute or remote src or href (grep exit 1).

Mutation run of the committed scripts, in a copy. The full run below is from **before** the grep-test tightening, so it shows main-config #36 and #44 as SURVIVED; after the fix
`bash docs/handoff/mut/run-all.sh main-config` gave `mutants=46 survived=0` and `run-all.sh main-behaviour` gave `mutants=85 survived=1` (#15, the README's equivalent). With that,
all 16 specs have only the README's 8 expected equivalent survivors (443 mutants). New mutants: preload P-S1 to P-S5 and "third exposed function", main M-S1 to M-S6 (in both main
specs), osNotifier S1 to S5 and O6, buildDesktopApp B-S1 to B-S3: all killed.

```
copy: /tmp/mut-copy.IM4TGl (no .git; the real tree is /projects/sandbox/game-custom-companion)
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
#36 subscribe origin check removed: SURVIVED | 21 passed (21) | skipped 0
#37 latest not sent: KILLED | 1 failed | 20 passed (21) | skipped 0
#38 message not filtered: KILLED | 1 failed | 20 passed (21) | skipped 0
#39 A1 autoplayPolicy removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#40 A2 autoplayPolicy needs a gesture: KILLED | 1 failed | 20 passed (21) | skipped 0
#41 M-S1 show handler not registered: KILLED | 1 failed | 20 passed (21) | skipped 0
#42 M-S2 show origin check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#43 M-S3 show data check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#44 M-S4 show fails open on a null frame: SURVIVED | 21 passed (21) | skipped 0
#45 M-S5 show does nothing: KILLED | 1 failed | 20 passed (21) | skipped 0
#46 M-S6 show channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=46 survived=2
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
baseline (unmutated): 151 passed (151)
#1 V-M2 isAppUrl prefix without slash: KILLED | 5 failed | 146 passed (151) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 148 passed (151) | skipped 0
#3 isAppUrl type check removed: KILLED | 6 failed | 145 passed (151) | skipped 0
#4 isAppUrl always true: KILLED | 21 failed | 130 passed (151) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 150 passed (151) | skipped 0
#6 sender check removed: KILLED | 1 failed | 150 passed (151) | skipped 0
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
#81 M-S2 show origin check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#82 M-S3 show data check removed: KILLED | 2 failed | 149 passed (151) | skipped 0
#83 M-S4 show fails open on a null frame: KILLED | 1 failed | 150 passed (151) | skipped 0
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
real working tree unchanged (fingerprint 35be815e6f541a2080ae413e78d555a2b0baf519503f6dc238ce28521c3459f1)
```

```
$ bash docs/handoff/mut/run-all.sh main-config        (after the grep-test fix)
baseline (unmutated): 21 passed (21)
mutants=46 survived=0
real working tree unchanged (fingerprint 8fb41bcd...)
$ bash docs/handoff/mut/run-all.sh main-behaviour
#15 window destroyed guard in poll removed: SURVIVED | 151 passed (151) | skipped 0
mutants=85 survived=1
real working tree unchanged (fingerprint 8fb41bcd...)
```

## What tests cannot show

Whether Linux Mint's window manager lets the app raise its own window from a notification click. `BrowserWindow.show()` and `focus()` are the documented calls; some window managers only
mark the window "urgent" (it blinks in the panel) instead of raising it. If that happens, tell me what you see; the next step would be a stronger raise (for example `setAlwaysOnTop(true)`
then `false` around the focus), which is a new decision.

## How to retest item 4 (and the open items 2 and 5)

```
git pull origin electron
npm install
cd desktop && npm install && npm run build:page
npm run dev
```

(Real processes as before, or `COMPANION_FAKE_PROCESSES=/tmp/fake.txt npm run dev` with `echo <name> >> /tmp/fake.txt` in a second terminal.)

**Item 4, click on the notification:**

1. In the devtools console of the app window (Ctrl+Shift+I), check the bridge first:
   `Object.keys(window.desktopBridge)` must print `["subscribeProcesses", "showWindow"]`.
   Optional direct test: run `setTimeout(() => window.desktopBridge.showWindow(), 5000)`, then close the window with X within 5 seconds: the window must come back by itself.
2. Start a game session (Max continuous is 2 minutes, saved), then close the window with X (it hides; the app keeps running).
3. At the reminder an OS notification appears ("Costume Companion", ghost icon, sound).
4. Click the notification. **Expected: the window comes back, in front and focused, with the toast waiting in it.**
5. Also try it once with the window **minimised** instead of closed: the click must restore it.

**Item 2, focused:** quit and restart (one reminder per tier per session), keep the window focused through the next reminder: only the toast, no OS notification.

**Item 5, Issues panel:** open the devtools Issues panel after a reminder: there must be no "CSP blocks the use of 'eval'".

Tell me the result of each. A failure of item 4 now is a REDO of this round.

## Open

1. 4d check 2 (fake source): you will report it separately.

## Next

The verifier is called for 04e2. After an APPROVE I stop and wait for your retest.
