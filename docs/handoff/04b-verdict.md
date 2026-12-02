# Verdict 04b: STOP

Work commit under test (from `git log --oneline -8`, run this turn): **52ad1ab** `feat(desktop): task 4 redo, tests for the copied composition and the entry`. Earlier work on Task 4: **19c5196** (4a, 4b) and **b3bb4aa** (4c). Report commit: **9be0acd** `docs(handoff): report 04b`. Verdict answered: docs/handoff/04-verdict.md (REDO, the first REDO on Task 4). Branch electron, `git pull origin electron` printed "Already up to date", and `docs/handoff/04b-verdict.md` did not exist before this file (rule 15).

## Decision

**STOP.** Every item on my REDO list is met and every other check passes. The only reason for STOP is one new finding that was not on the REDO list: my mutant **N9** (the theme runtime reads a snapshot frozen at construction) SURVIVES in `buildDesktopApp.test.ts`. It is the same kind of gap as B6 and B11 (copied composition line, web test has no desktop counterpart) and it has a user-visible effect. A second REDO on one task becomes STOP (VERIFIER.md rule 7), and `electron-branch.md` says a mutation that passes stops the loop and waits for the user. I do not decide for you.

Options (the cost of each):

1. **A: the builder adds the missing desktop tests, then I check once more (recommended).** Two tests in `src/app/buildDesktopApp.test.ts`, no source change: (a) the web test at `buildWebApp.test.ts` "A1 Doom 99" (the `{minutes}` token shows the real continuous minutes), (b) the web "a saved mild modifier gives two tier-1 lines after 3 hours" (an `ActivePacksChanged` dispatched after build changes the reminder). Both must kill N9 (`getSnapshot` frozen), shown with skipped 0, plus the matching entry in `docs/handoff/mut/specs/buildDesktopApp.json`. Cost: one short builder turn and one short verifier turn. The pack `coven` uses `{minutes}` in its lines (`src/packs/character/coven/pack.json:22`, `:24`, `:27`), so the defect this guards against would print "0 minutes" in every desktop reminder.
2. **B: accept the gap and go on to 4d.** Cost: nothing now. The gap stays; a later edit of the copied `getSnapshot` line would not be noticed by any test, and you would need to read the reminder text by eye in 4e (it must show the real number of minutes, and a modifier you pick must change the reminder).
3. **C: accept the gap, but add the check to the manual 4e list.** Cost: one line in tasks.md (outside my files), the same eye check as B, and the same untested line.

Recommended: A. Everything else is ready for 4d, and 4d to 4f stay with you either way.

## 1. Raw `npm run verify` (rule 10)

Run this turn on the clean tree at HEAD 9be0acd. Exit 0 (`VERIFY_EXIT=0`). Colour codes removed. The one long progress-dots line (1216 characters) is collapsed and marked; blank lines between sections are reduced; every other line is as printed.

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

(progress dots line, 1216 chars, collapsed)

 Test Files  83 passed (83)
      Tests  1216 passed (1216)
   Start at  20:37:47
   Duration  31.60s (tests 87%, import 10%, transform 3%, worker 1%)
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
9be0acd docs(handoff): report 04b
52ad1ab feat(desktop): task 4 redo, tests for the copied composition and the entry
f34057a verdict 04
0e67f9e docs(handoff): report 04
b3bb4aa feat(desktop): task 4c desktop composition and entry
VERIFY_EXIT=0
```

Flakiness check (two more full runs this turn, then six runs of the desktop test file alone), all green and identical:

```
== full run 1
 Test Files  83 passed (83)
      Tests  1216 passed (1216)
   Duration  33.25s (tests 88%, import 9%, transform 3%, worker 1%)
== full run 2
 Test Files  83 passed (83)
      Tests  1216 passed (1216)
   Duration  33.03s (tests 88%, import 9%, transform 3%, worker 1%)
      Tests  34 passed (34)     (six times, buildDesktopApp.test.ts alone)
```

## 2. Changes in 52ad1ab, allowed files, dependencies (rules 4)

```
$ git show --stat 52ad1ab
 docs/handoff/mut/README.md                   |   3 +-
 docs/handoff/mut/run-all.sh                  |   1 +
 docs/handoff/mut/specs/buildDesktopApp.json  |  60 +++++++
 docs/handoff/mut/specs/mainDesktopEntry.json |  92 +++++++++++
 src/app/buildDesktopApp.test.ts              | 232 +++++++++++++++++++++++++++
 5 files changed, 387 insertions(+), 1 deletion(-)

$ git diff b3bb4aa 52ad1ab --stat -- src desktop
 src/app/buildDesktopApp.test.ts | 232 ++++++++++++++++++++++++++++++++++++++++
 1 file changed, 232 insertions(+)

$ git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web
(empty; wc -l = 0)

$ git diff --name-only 52ad1ab 9be0acd
docs/handoff/04b-report.md
```

No source file changed in 52ad1ab (only a test file, the mutation specs, their README and run-all.sh), all inside the allowed list (`docs/handoff/**`, `src/app/` test of the new composition). Root package.json, package-lock.json and vercel.json, and everything the web entry imports, are unchanged since 99d538c. The report commit 9be0acd only adds `docs/handoff/04b-report.md`. `git status --short` was empty after every run in this turn, including all mutation runs.

## 3. Web build against a real build of 99d538c (rule 13)

The old tree came from `git archive 99d538c | tar -x -C <temp>/base99` outside the repo, with `node_modules` symlinked; no checkout, worktree or stash.

```
(base99) > game-custom-companion@0.0.0 build:web   > tsc -b && vite build --mode web
✓ 175 modules transformed.
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-D9bszat7.css         10.07 kB │ gzip:   2.65 kB
dist/assets/web-Di37ycpB.js         406.11 kB │ gzip: 135.22 kB
✓ built in 159ms

(repo, HEAD) > game-custom-companion@0.0.0 build:web   > tsc -b && vite build --mode web
✓ 175 modules transformed.
(same six files, same hashes: web-D9bszat7.css, web-Di37ycpB.js)
✓ built in 150ms

$ diff -r base99/dist dist
diff -r exit=0
$ cmp on each of the 8 files in dist
cmp ./assets/accessory-DzW8Wsni.svg exit=0
cmp ./assets/tier1-Czy9piEz.mp3 exit=0
cmp ./assets/tier2-CPcwRXXW.mp3 exit=0
cmp ./assets/web-D9bszat7.css exit=0
cmp ./assets/web-Di37ycpB.js exit=0
cmp ./favicon.svg exit=0
cmp ./icons.svg exit=0
cmp ./index.web.html exit=0
```

The web build is byte-identical to the build of 99d538c.

## 4. Desktop build, R8.2 (rule 14)

```
$ cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci     -> CI_EXIT=0
$ npm run build:page
> costume-companion-desktop@0.0.0 build:page   > cd .. && vite build --mode desktop
✓ 175 modules transformed.
desktop/app/index.desktop.html               0.77 kB │ gzip:   0.43 kB
desktop/app/assets/tier1-Czy9piEz.mp3       24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3       40.94 kB
desktop/app/assets/desktop-D9bszat7.css     10.07 kB │ gzip:   2.65 kB
desktop/app/assets/desktop-DtAE_Ei4.js     406.53 kB │ gzip: 135.33 kB
✓ built in 151ms        BUILD_EXIT=0

$ grep -n 'src=\|href=' app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-DtAE_Ei4.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-D9bszat7.css">

$ grep -nE '(src|href)="(/|https?:|//)' app/index.desktop.html     -> no output, exit 1
```

Only relative paths. `git status --short` stayed empty (the desktop output folder is ignored).

## 5. REDO item 1: the new tests in buildDesktopApp.test.ts (B2, B3, B4, B7, B9, B11, B13)

I read the diff `git diff b3bb4aa 52ad1ab -- src/app/buildDesktopApp.test.ts`. The new tests are real tests of the desktop composition, not copies that pass for the wrong reason:

- They call `buildDesktopApp` itself and drive the real shell, engine, theme runtime, OS notifier and toast store. Only the edges are fake: the scheduler (`recordingScheduler`), the bridge, `Notification`, the audio port and the clock value.
- The assertions are exact: `toStrictEqual` on the whole warning object (B9, with the desktop message), on the `rawSvg` map (B7), on the first two `rng.next()` values of `new SeededRng(1)` (B3), on `['coven']` and an empty log (B4), on `['/s/t1.mp3']` (B11), on the toast message `L1 Doom` and on `ReminderIssued` in the returned log (B2, B13).
- The end-to-end helper `playedApp` really goes through the shell: it takes the first interval registered on the scheduler (`tickers[0]`, which is the shell's tick, `src/ui/shell.ts:90` `const handle = scheduler.setInterval(() => {` and `:91` `route(engine.tick());`), moves the real-time clock 60 s per tick for 99 ticks, dispatches `GameAdded`, and starts the game by pushing `['doom']` through the fake bridge (so presence tracker, desktop watcher, shell and engine all take part). The OS notification and the toast both come from the reminder that the engine issued.
- The step is below the engine's gap: `src/core/engine.ts:14` is `maxTickGapSeconds: 120,` and `src/core/sessions.ts:155` documents a strict greater-than test, so 60 s never counts as a suspend. A tick every 60 s over 99 minutes also stays well below the gap at every step.
- Flake risk: none found. The clock is a plain counter that the test moves, the line rng is seeded from the fixed `START` value (the first line `L1 Doom` is deterministic), the scheduler never fires by itself, and `settle()` (one `setTimeout(0)`) only waits for already queued promise callbacks of the audio path. Six isolated runs and three full runs (section 1) gave identical results.

My own B mutants (the 13 definitions of my verdict 04, section 9.2) and 14 new ones, all run against `src/app/buildDesktopApp.ts` with `docs/handoff/mut/mutate.cjs`, specs in the OS temp folder, run alone (not in parallel). Raw output:

```
baseline (unmutated): 34 passed (34)
#1 B1 clock runs 1 ms ahead: KILLED | 2 failed | 32 passed (34) | skipped 0
#2 B2 default line rng fixed seed: KILLED | 2 failed | 32 passed (34) | skipped 0
#3 B3 engine rng seed 2: KILLED | 1 failed | 33 passed (34) | skipped 0
#4 B4 default pack id wrong: KILLED | 1 failed | 33 passed (34) | skipped 0
#5 B5 scheduler not returned: KILLED | 1 failed | 33 passed (34) | skipped 0
#6 B6 getSnapshot never wired: KILLED | 11 failed | 23 passed (34) | skipped 0
#7 B7 rawSvg empty: KILLED | 1 failed | 33 passed (34) | skipped 0
#8 B8 characters empty: KILLED | 2 failed | 32 passed (34) | skipped 0
#9 B9 storage fallback code changed: KILLED | 1 failed | 33 passed (34) | skipped 0
#10 B10 platform clock differs from watcher clock: KILLED | 1 failed | 33 passed (34) | skipped 0
#11 B11 sound player without the theme sound url: KILLED | 1 failed | 33 passed (34) | skipped 0
#12 B12 audio unlock calls nothing but returns: KILLED | 3 failed | 31 passed (34) | skipped 0
#13 B13 shell created with its own log: KILLED | 1 failed | 33 passed (34) | skipped 0
#14 N1 hasFocus inverted: KILLED | 4 failed | 30 passed (34) | skipped 0
#15 N2 knownPackIds without characters: KILLED | 1 failed | 33 passed (34) | skipped 0
#16 N3 platform rng differs from engine rng: KILLED | 1 failed | 33 passed (34) | skipped 0
#17 N4 startup events logged twice: KILLED | 1 failed | 33 passed (34) | skipped 0
#18 N5 returned log is not the shell log: KILLED | 5 failed | 29 passed (34) | skipped 0
#19 N6 OS notifier wraps a private toast store: KILLED | 8 failed | 26 passed (34) | skipped 0
#20 N7 line rng seed realNow()+1: KILLED | 2 failed | 32 passed (34) | skipped 0
#21 N8 engine seed 0: KILLED | 1 failed | 33 passed (34) | skipped 0
#22 N9 theme snapshot frozen at first read: SURVIVED | 34 passed (34) | skipped 0
#23 N10 shell gets a scheduler that never ticks: KILLED | 5 failed | 29 passed (34) | skipped 0
#24 N11 focusWindow wrapped to pass an argument: KILLED | 1 failed | 33 passed (34) | skipped 0
#25 N12 SILENT_AUDIO fetch resolves: SURVIVED | 34 passed (34) | skipped 0
#26 N13 sound warnings dropped: KILLED | 1 failed | 33 passed (34) | skipped 0
#27 N14 pack warnings dropped: KILLED | 1 failed | 33 passed (34) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=27 survived=2
```

All 13 of my original B mutants are KILLED (seven of them SURVIVED in verdict 04). **Item 1 is met.** Of the 14 new mutants (N1 to N14, all around `buildDesktopApp.ts`, more than the 8 required), 12 are killed and 2 survive:

- **N12 is equivalent.** `SILENT_AUDIO.createContext` returns `null` (`buildDesktopApp.ts:50`), and the sound player calls `fetchBytes` only after it has a context (`webSoundPlayer.ts:58` is inside the branch that has `c`, `:95` is where the context is created). The changed `fetchBytes` can never run. Accepted (rule 9).
- **N9 is a real test gap.** The mutant replaces `getSnapshot = () => engine.getSnapshot();` (`buildDesktopApp.ts:132`) by a version that reads the snapshot once at construction. The theme runtime reads the live snapshot at every reminder and every sound lookup (`src/app/themeRuntime.ts:29` and `:55`) for `activePackIds` (which character and modifier apply) and `continuousMinutes` (the `{minutes}` token). With the frozen snapshot, every desktop reminder would say "0 minutes" and a character or modifier picked after start-up would be ignored. B6 (never wired) is killed, the frozen version is not, because the new desktop reminder test uses a pack whose lines have no `{minutes}` token and never changes the active packs after the build. The web tests cover both (`buildWebApp.test.ts`: "A1 Doom 99" and "a saved mild modifier gives two tier-1 lines after 3 hours"). This is the finding behind the STOP.

The builder's own spec, re-run with `bash docs/handoff/mut/run-all.sh buildDesktopApp` (37 mutants, 0 survivors, matching the report and the README, which lists no expected survivor for this file):

```
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 34 passed (34)
#1 capabilities: demoControls true: KILLED | 1 failed | 33 passed (34) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 33 passed (34) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 33 passed (34) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 32 passed (34) | skipped 0
#5 watcher gets no bridge: KILLED | 7 failed | 27 passed (34) | skipped 0
#6 watcher gets another clock: KILLED | 4 failed | 30 passed (34) | skipped 0
#7 clock is not real time: KILLED | 7 failed | 27 passed (34) | skipped 0
#8 clock adds a stored offset: KILLED | 2 failed | 32 passed (34) | skipped 0
#9 OS notifier removed from the chain: KILLED | 3 failed | 31 passed (34) | skipped 0
#10 OS notifier gets no Notification: KILLED | 3 failed | 31 passed (34) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 3 failed | 31 passed (34) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 33 passed (34) | skipped 0
#13 OS notifier focus does nothing: KILLED | 1 failed | 33 passed (34) | skipped 0
#14 toast notifier removed (OS only): KILLED | 8 failed | 26 passed (34) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 2 failed | 32 passed (34) | skipped 0
#16 theme runtime without the toast store: KILLED | 8 failed | 26 passed (34) | skipped 0
#17 storage is not the injected store: KILLED | 4 failed | 30 passed (34) | skipped 0
#18 audio port ignored: KILLED | 2 failed | 32 passed (34) | skipped 0
#19 unlockAudio does nothing: KILLED | 3 failed | 31 passed (34) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 33 passed (34) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 33 passed (34) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 33 passed (34) | skipped 0
#23 knownPackIds without modifiers: KILLED | 1 failed | 33 passed (34) | skipped 0
#24 returned app lacks toasts: KILLED | 8 failed | 26 passed (34) | skipped 0
#25 line rng ignored: KILLED | 3 failed | 31 passed (34) | skipped 0
#26 B2 default line rng fixed seed: KILLED | 2 failed | 32 passed (34) | skipped 0
#27 B3 engine rng seed 2: KILLED | 1 failed | 33 passed (34) | skipped 0
#28 B4 default pack id wrong: KILLED | 1 failed | 33 passed (34) | skipped 0
#29 B7 rawSvg empty: KILLED | 1 failed | 33 passed (34) | skipped 0
#30 B9 storage fallback code changed: KILLED | 1 failed | 33 passed (34) | skipped 0
#31 B9b storage fallback message changed: KILLED | 1 failed | 33 passed (34) | skipped 0
#32 B11 sound player without the theme sound url: KILLED | 2 failed | 32 passed (34) | skipped 0
#33 B13 shell created without the shared log: KILLED | 1 failed | 33 passed (34) | skipped 0
#34 B14 sound warnings not logged: KILLED | 1 failed | 33 passed (34) | skipped 0
#35 B15 an extra notifier key overrides the real one: KILLED | 10 failed | 24 passed (34) | skipped 0
#36 B16 characters empty: KILLED | 2 failed | 32 passed (34) | skipped 0
#37 B17 modifiers empty: KILLED | 1 failed | 33 passed (34) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=0
```

## 6. REDO item 2: text assertions on src/app/main.desktop.tsx (M2 to M7, M8, M10, M11)

The new test "the entry wires the focus rule, the click, the Notification object, the audio unlock and the real clock" reads the entry as text (`import.meta.glob(..., { query: '?raw' })`) and asserts the exact wiring lines. The real lines, from `cat -n src/app/main.desktop.tsx` this turn: `33: notification: typeof Notification === 'undefined' ? undefined : Notification,`, `34: hasFocus: () => document.hasFocus(),`, `35: focusWindow: () => window.focus(),`, unlock at `43` to `47`, listeners at `48` and `49`, `StrictMode` at `51` to `53`. The assertions match these.

The builder's spec re-run with `bash docs/handoff/mut/run-all.sh mainDesktopEntry` (18 mutants, 0 survivors; the README lists no expected survivor for this file):

```
=== src/app/main.desktop.tsx  <-  mainDesktopEntry.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 34 passed (34)
#1 M1 bridge not passed: KILLED | 1 failed | 33 passed (34) | skipped 0
#2 M2 hasFocus always true: KILLED | 1 failed | 33 passed (34) | skipped 0
#3 M2b hasFocus always false: KILLED | 1 failed | 33 passed (34) | skipped 0
#4 M3 focusWindow does nothing: KILLED | 1 failed | 33 passed (34) | skipped 0
#5 M4 Notification not passed: KILLED | 1 failed | 33 passed (34) | skipped 0
#6 M5 keydown unlock removed: KILLED | 1 failed | 33 passed (34) | skipped 0
#7 M6 pointerdown unlock removed: KILLED | 1 failed | 33 passed (34) | skipped 0
#8 M7 unlockAudio never called: KILLED | 1 failed | 33 passed (34) | skipped 0
#9 M7b unlock listeners not removed: KILLED | 1 failed | 33 passed (34) | skipped 0
#10 M8 StrictMode dropped: KILLED | 1 failed | 33 passed (34) | skipped 0
#11 M9 a demo seed is added: KILLED | 1 failed | 33 passed (34) | skipped 0
#12 M10 clock is Date.now() + 1: KILLED | 1 failed | 33 passed (34) | skipped 0
#13 M11 localStorage setItem goes nowhere: KILLED | 1 failed | 33 passed (34) | skipped 0
#14 M11b localStorage getItem returns null: KILLED | 1 failed | 33 passed (34) | skipped 0
#15 M12 audio port removed from the call: KILLED | 1 failed | 33 passed (34) | skipped 0
#16 M13 the AudioContext cast changed: KILLED | 1 failed | 33 passed (34) | skipped 0
#17 M14 buildWebApp used instead: KILLED | 1 failed | 33 passed (34) | skipped 0
#18 M15 randomUUID not passed: KILLED | 1 failed | 33 passed (34) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
```

My own mutants (M1 to M12 of verdict 04 plus E1 to E10 new, run alone against the same test file):

```
baseline (unmutated): 34 passed (34)
#1 M1 bridge not passed: KILLED | 1 failed | 33 passed (34) | skipped 0
#2 M2 hasFocus always true: KILLED | 1 failed | 33 passed (34) | skipped 0
#3 M3 focusWindow does nothing: KILLED | 1 failed | 33 passed (34) | skipped 0
#4 M4 Notification not passed: KILLED | 1 failed | 33 passed (34) | skipped 0
#5 M5 keydown unlock removed: KILLED | 1 failed | 33 passed (34) | skipped 0
#6 M6 pointerdown unlock removed: KILLED | 1 failed | 33 passed (34) | skipped 0
#7 M7 unlockAudio never called: KILLED | 1 failed | 33 passed (34) | skipped 0
#8 M8 StrictMode dropped: KILLED | 1 failed | 33 passed (34) | skipped 0
#9 M9 a demo seed is added: KILLED | 1 failed | 33 passed (34) | skipped 0
#10 M10 clock is Date.now() + 1: KILLED | 1 failed | 33 passed (34) | skipped 0
#11 M11 localStorage setItem goes nowhere: KILLED | 1 failed | 33 passed (34) | skipped 0
#12 M12 audio not passed: KILLED | 1 failed | 33 passed (34) | skipped 0
#13 E1 hasFocus line commented out, true used: SURVIVED | 34 passed (34) | skipped 0
#14 E2 duplicate later key overrides focusWindow: SURVIVED | 34 passed (34) | skipped 0
#15 E3 scheduler interval is a timeout: SURVIVED | 34 passed (34) | skipped 0
#16 E4 app never rendered: SURVIVED | 34 passed (34) | skipped 0
#17 E5 main never called: SURVIVED | 34 passed (34) | skipped 0
#18 E6 root id wrong: SURVIVED | 34 passed (34) | skipped 0
#19 E7 unlock listener on wrong event: KILLED | 1 failed | 33 passed (34) | skipped 0
#20 E8 removeEventListener order swapped with unlock call: KILLED | 1 failed | 33 passed (34) | skipped 0
#21 E9 fetch not bound to window: SURVIVED | 34 passed (34) | skipped 0
#22 E10 store removeItem is a no-op: SURVIVED | 34 passed (34) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=8
```

My M2 to M7, M8, M10 and M11 are all KILLED now (they survived in verdict 04). My M12 is a value no-op, but it now fails because the test matches the text `audio: createBrowserAudio(`; that is a text effect, not a behaviour effect. **Item 2 is met.**

Are text assertions an acceptable level of evidence for this glue? Yes for what they are asked to do, with these limits, which I accept for the glue and which the manual steps cover:

- They prove that the named lines exist in the file, not that the lines run. E1 (the real line commented out and replaced) and E2 (a later duplicate key that overrides it) both pass the text check. Nobody does that by accident; a normal edit or deletion of these lines is caught (M2 to M7, E7, E8).
- Eight further mutants of the entry survive (E1 to E6, E9, E10): the render call, the call of `main()`, the root id, the scheduler (`setInterval` mapped to `setTimeout` would stop the tick after one run), `fetch` binding and `removeItem`. None of these lines has a test in `main.web.tsx` either; no test reads the web entry. A page that does not render, or does not tick, shows up at once in 4d (page loads, sessions count up), so manual 4d to 4f is the right test for them, as the design intended. I list them so the user knows what the text test does not prove; none is a REDO item.

## 7. Other checks

| Check | Result |
|---|---|
| Spec table R7.1, R7.2, R5, R6 rows and the earlier checks of verdict 04 | unchanged, no source file changed since b3bb4aa |
| Security settings, bridge, CSP, permissions, dependencies | untouched: `git diff b3bb4aa 52ad1ab --stat -- src desktop` lists only the test file |
| `git status --short` after all runs | empty |
| README expected survivors vs my runs | buildDesktopApp and mainDesktopEntry: 0 survivors, as the README says |
| Mutation scripts only restore with `cp` and check `cmp` | `restore cmp exit=0` in every run |
| Credits line | none (rule 16) |

## 8. What stays with the user

Manual steps 4d, 4e and 4f remain yours. I ticked nothing, and I wrote only this file.

If you choose option A, the builder fixes N9 with tests only and writes a short report; if you choose B or C, tell the builder to start 4d and I will not need to run again.
