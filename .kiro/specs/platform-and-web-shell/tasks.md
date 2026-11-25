# Implementation Plan: Platform and Web Shell

## Overview
Work through these tasks in order, one step at a time, with the same pipeline as core-engine:
`/task-plan`, `/plan-review`, `/plan-finalize`, builder `step-task`, `/task-audit`, then the user ticks, commits
and pushes. Code tasks use the full pipeline. Manual tasks (14, 15) do not; the user does them on the running
page and pastes the result. The user creates every new file listed in a task plan before step-task. `src/core` is not modified by this spec. If a task seems to need a core change,
stop and ask.

## Task Dependency Graph
```json
{
  "waves": [
    { "wave": 1, "tasks": ["1", "2", "3"], "dependsOn": [] },
    { "wave": 2, "tasks": ["4", "5", "6", "7", "8", "9"], "dependsOn": ["1", "3"] },
    { "wave": 3, "tasks": ["10", "11"], "dependsOn": ["4", "5", "6", "7", "8", "9"] },
    { "wave": 4, "tasks": ["12"], "dependsOn": ["10", "11"] },
    { "wave": 5, "tasks": ["13"], "dependsOn": ["12"] },
    { "wave": 6, "tasks": ["14"], "dependsOn": ["13", "2"] },
    { "wave": 7, "tasks": ["15"], "dependsOn": ["14"] },
    { "wave": 8, "tasks": ["16"], "dependsOn": ["15"] },
    { "wave": 9, "tasks": ["17"], "dependsOn": ["16"] }
  ]
}
```

## Tasks

- [x] 1. Tooling prep
  - Change `scripts/verify.sh` so the task-ticks section reads `${SPEC:-core-engine}` (default keeps spec 1 working);
    run it as `SPEC=platform-and-web-shell npm run verify`.
  - Add an ESLint block in `eslint.config.js`: files in `src/ui/**` and `src/ports/**` may not import `**/adapters/**`
    (adapter test files next to adapters are allowed). Keep the existing `src/core` block unchanged.
  - Prove the rule once with a temporary bad import of an adapter in a file in `src/ui`, then remove it.
  - _Requirements: R1.3_

- [x] 2. Build target and bare deploy
  - `build:web` becomes `tsc -b && vite build --mode web`; in `vite.config.ts` use only `index.web.html` as input
    when `mode === 'web'`. Keep the two-input default for other modes.
  - Add `vercel.json` (build command, `dist`, rewrite `/` to `/index.web.html`).
  - Manual: connect the repository to Vercel and deploy the current template page. Record the URL in `docs/kiro-log.md`.
    Decision date: if Vercel does not work by Nov 20, switch to GitHub Pages (design.md, Build and deploy).
  - _Requirements: R11.1, R11.2_

- [x] 3. Ports and Platform types
  - Add `src/ports/ProcessWatcher.ts`, `Notifier.ts`, `SoundPlayer.ts`, `Scheduler.ts`, `Platform.ts` exactly as in design.md
    (including `GameSignal`, `ReminderNotification`, `DemoControls`, `localTime`, `ids`).
  - `src/ports/Scheduler.ts` declares `setInterval`, `clearInterval`, `setTimeout`, `clearTimeout`; timer handles are `unknown`.
  - Update `.kiro/steering/structure.md`: Platform gains `localTime`, `ids` and the optional `demo` field; capabilities are `realProcessDetection` and `demoControls` only.
  - Types only. No runtime test, by decision (as in core-engine 11a). Checked by typecheck, lint and grep.
  - _Requirements: R1.1, R1.2_

- [x] 4. Demo clock
  - `src/adapters/web/demoClock.ts` as in design.md. Bad, missing or negative saved offset gives 0; `advance` with
    a non-positive-integer does nothing and never throws.
  - Unit tests: offset arithmetic, invalid saved value, persistence call, `advance(engine, clock, ms)` from the core
    ends at the target time with the engine's tick count as expected.
  - [x] 4.1 Property tests W1 (never decreases, equals real plus sum) and W2 (a new clock from the same store has the same offset).
    Guards and mutations per workflow.md; detection 18 of 20.
  - _Requirements: R3.1-R3.4_

- [x] 5. Web storage adapter
  - `src/adapters/web/webStorage.ts` with an injected `KeyValueStore`, keys `gcc.data` and `gcc.backup`, and the
    in-memory fallback with one `onFallback` call.
  - Unit tests: round trip, missing key returns null, throwing store falls back once, backup uses its own key.
  - _Requirements: R4.1-R4.4_

- [x] 6. Local time and ids
  - `webLocalTime.ts` (local midnight; Monday week start) and `webIds.ts` (`crypto.randomUUID` with a fallback).
  - Unit tests with fixed dates: midnight, Sunday to Monday, and a date near a daylight-saving change
    if the test runner's time zone allows it (otherwise inject the offset function and test the arithmetic).
  - Ids: two calls differ; the fallback path differs across calls.
  - _Requirements: R2.1, R2.5, R4.4_

- [x] 7. Throttle
  - `src/ui/throttle.ts`: `createThrottle(fn, ms, scheduler)` with `flush()`.
  - Unit tests with a fake scheduler: burst, trailing call with the latest argument, flush.
  - [x] 7.1 Property test W3 (at most one delivery per window; the last argument is delivered).
    Guards and mutations per workflow.md; detection 18 of 20.
  - _Requirements: R6.2, R6.3_

- [x] 8. Toast model and notifier
  - `src/ui/toasts.ts` (pure store) and `src/adapters/web/toastNotifier.ts`.
  - Unit tests: add, issue-order stacking, dismiss removes without any acknowledgment call, acknowledge removes.
  - _Requirements: R7.1, R7.3, R7.5_

- [x] 9. Web process watcher
  - `src/adapters/web/webProcessWatcher.ts`: listeners, `setGames`, `startGame`, `stopGame` emitting signals with
    `at = clock.now()`.
  - Unit tests: signals sent on start and stop, unsubscribe works, starting twice and stopping a stopped game send
    nothing extra (the watcher tracks its own running set).
  - Also `src/adapters/web/demoControls.ts`: `createDemoControls({ clock, watcher, store, keys, reload })`.
    Unit tests: `reset()` clears three keys (`gcc.data`, `gcc.backup`, the offset key) and calls `reload` once.
  - _Requirements: R3.5, R8.1, R8.2, R8.4_

- [x] 10. Shell controller
  - `src/ui/shell.ts` as in design.md, built in three sub-steps.
  - Sub-steps 10a to 10l are in docs/plans/task-10-11.md (old 10a = 10a-10c, old 10b = 10d-10h, old 10c = 10i-10k, 10l = cross-check)
  - [-] 10.1 parked: routing is covered by 10b and 10c unit tests. Not built.
  - _Requirements: R5.1-R5.6, R7.2_

- [x] 11. Integration test
  - Integration tests 11a to 11c in src/app/web.integration.test.ts.
  - The test lives in `src/app/`.
  - One test with the real engine, web storage on a fake key-value store and the demo clock: add a game, start it,
    `advance` 3 hours, rebuild the engine from the same store and clock offset, compare the snapshot (games, goals,
    notification settings and closed sessions survive; time while "closed" is not counted).
  - A second test: corrupt saved data gives defaults, a backup key and a `STORAGE_CORRUPT` warning in `startupEvents`.
  - _Requirements: R10.1-R10.3_

- [ ] 12. Composition root, hook and app skeleton
  - 12a Composition root, Platform, DemoControls wiring, `index.desktop.html`: move the entry to
    `src/app/main.web.tsx` (named exports, `await createEngine`, adapters built here only). Update `index.web.html`.
    Make `main.desktop.tsx` a compiling stub under `src/app/` for spec 5, and repoint `index.desktop.html` to
    `/src/app/main.desktop.tsx`. `capabilities.realProcessDetection` is false (R8.4); the shell calls `setGames` at creation (Task 10g); verify it.
  - 12b `src/ui/useSnapshot.ts`: subscribe once, throttle 250 ms, immediate tier through `shell.onTierChanged`
    calling the throttle's `flush`, unsubscribe on unmount. Unit test for subscribe and unsubscribe if it can be done
    without a DOM library; otherwise manual (Task 14).
  - 12c `src/ui/App.tsx` and `ToastHost.tsx` as named exports: App shows the tier name, tier badge, today and week
    minutes, and `ToastHost`; the toast button calls `shell.acknowledge` and then the toast store's `acknowledged`. Delete template files that nothing imports (`App.css`, `src/assets/*`, template text).
  - _Requirements: R1.4, R2.1-R2.5, R3.4, R3.5, R4.3, R6.1-R6.3, R7.1-R7.5, R8.3, R8.4, R11.1_

- [ ] 13. Developer panel
  - `src/ui/DevPanel.tsx` (collapsible, shown when `capabilities.demoControls`). It calls only `shell.advance` for fast-forward.
  - 13a `src/ui/forms.ts` with tests: validation helpers (game form, goals form). Unit tests for the helpers only.
  - 13b Games, start and stop, readouts: add and remove game, Start and Stop per game, readouts.
  - 13c Goals, fast-forward, switches, log, reset, background-tab line: goals form, fast-forward 15 min, 1 h, 3 h,
    enabled and muted switches, event and warning log, Reset demo, and the line "Ticking pauses in background tabs."
  - _Requirements: R1.4, R9.1-R9.8_

- [x] 14. Manual checks on the running page (`npm run dev:web`, open `/index.web.html`)
  Each check lists the expected values for the default goals (daily 240, continuous 120, break 10). If the page shows
  a different number, stop and report it. Do not adjust the expected value to fit.
  - [x] 14.1 Item 1, add a game: add "Test" with executable "test.exe": it appears. Add one with an empty name: an
    error shows and the list is unchanged. Add a second game with "TEST.EXE": it is added and an `EXECUTABLE_CONFLICT` warning shows.
  - [x] 14.2 Items 2 and 3, sessions: Start "Test", fast-forward 1 h: today 60, week 60, continuous 60, tier 0 (spooky).
    Start a second game too and fast-forward 15 min: its own minutes grow and today's total stays the union.
    Minutes shown are floored.
  - [x] 14.3 Item 5, escalation: start by pressing Reset demo; run before 19:00 local time. With only "Test" running, fast-forward 3 h in one click from 0. Expect: log shows
    `TierChanged 0 to 1`, a tier-1 toast, later `TierChanged 1 to 2` and a tier-2 toast; final today 180, continuous 180,
    tier 2, ignored 2.
  - [x] 14.4 Item 5, break reset: Stop the game, fast-forward 15 min. Expect continuous 0, ignored 0, tier 1
    (today 180 of 240 is 75%, so daily pressure remains), and `TierChanged 2 to 1` in the log.
  - [x] 14.5 Item 7, toasts: press Reset demo (before 19:00 local time), add a game, start it, fast-forward 90 min:
    a tier-1 toast shows. Press "I'm taking a break" within 10 min (no further advance): the toast goes and ignored stays 0.
    Fast-forward 30 min: a tier-2 toast shows. Dismiss it, fast-forward 15 min: ignored is 1.
    Stop the game, fast-forward 15 min (a break), turn enabled off, start the game, fast-forward 2 min:
    a ReminderIssued entry is in the log and no toast shows (a new run starts at tier 1 because today is already over 75%).
    The muted check is a unit test (W4) until spec 3.
  - [x] 14.6 Item 4, goals: set daily 60, continuous 30, break 5: values change. Set 0 or 1.5: rejected with a message and the previous values stay.
  - [x] 14.7 Item 8, reload: add a game, set goals, Start it, fast-forward 30 min, reload the page. Expect games, goals,
    settings back, no game running, today about 30 (the time the page was closed is not counted), and the clock still ahead.
  - [ ] 14.8 Corrupt data: in the browser console set `localStorage['gcc.data'] = 'x'`, reload. Expect defaults,
    `STORAGE_CORRUPT` in the log, and `gcc.backup` present.
  - [ ] 14.9 Reset demo: press it, the page reloads empty, both keys and the offset are cleared.
  - [ ] 14.10 Responsiveness: with a game running, fast-forward 3 h three times: the page stays responsive, no console error.
  - _Requirements: R2.4, R3.5, R5, R6, R7, R8.3, R9, R10_

- [ ] 15. Live deploy and README
  - Push to the default branch; confirm the Vercel build passes with `build:web`.
  - Open the live URL in a clean browser profile (no extensions, empty storage) and repeat checks 14.1 to 14.5, 14.7 and 14.9.
  - Add the live URL to the README.
  - _Requirements: R11.1-R11.4_

- [ ] 16. Checkpoint
  - All tests pass; lint and typecheck pass; `build:web` exits 0; Task 14 and 15 checks done and recorded.
  - Tag `shell-v1` only when Tasks 1 to 15 are ticked.

- [ ] 17. Mini game (parked, optional; only after Task 16)
  - A small game that registers as one more game source (R12). Plan it as its own task-plan if time allows.
  - Cut first.
  - _Requirements: R12.1, R12.2_

## Notes
- Core is read-only in this spec. The known limitations recorded in core-engine Task 12 (equal-value saves and
  notifies, every valid tick notifies) are handled in the shell by the equal-value skip and the throttle.
- Background tabs: browsers slow timers, the engine reads a gap above 120 s as a suspend, and the open session closes.
  Documented in the dev panel; record the video with the tab in front.
- Schedule target: Tasks 1 to 3 on Nov 18, 4 to 11 by Nov 19, 12 to 16 by Nov 20 to 21. Spec 3 can run in parallel.

Tasks 1-3 decisions: Q1: a fourth port `Scheduler` (setInterval, clearInterval, setTimeout, clearTimeout; handles typed `unknown`) lives in `src/ports/Scheduler.ts`; `Platform` does not use it. Q3: the 1b lint check runs only `npx eslint` on the temp files, never typecheck; the user deletes the temp files and 1b must show them gone before 1c. Q4: the user edits R1.1, R1.2 and the Glossary "Platform" entry in requirements.md, not the builder. Q5: no criterion for a bad `SPEC` value in verify.sh. Task 3 is types only with no runtime test; each criterion is checked by typecheck, lint or grep. Task 2 covers code and config only; the Vercel connection, the deploy and logging the URL are manual and the user's. 3e C3: the check is an import-only grep (grep -rnE "from ['\"].*adapters" src/ports must print nothing), not a plain grep for the word, because src/ports/Storage.ts line 3 contains "adapters" in a doc comment (decided by the user).

Tasks 4-9 decisions: OQ1 4a creates keyValueStore.ts (type only). OQ2 the demo clock has no reset(); its type is AdvanceableClock. OQ3 demoControls may call store.removeItem for the three keys. OQ4 the saved offset is parsed with Number(), accepted only if safe integer, >= 0 and <= MAX_OFFSET_MS = 315360000000 (demoClock.ts); OFFSET_KEY = 'gcc.offset' is exported from demoClock.ts and STORAGE_KEYS = { data: 'gcc.data', backup: 'gcc.backup' } from webStorage.ts. advance ignores a value that would pass the cap, with no setItem. OQ5 a throwing setItem is swallowed and the offset updates in memory. OQ6 a second backup overwrites the first. OQ7 onFallback is optional and called once with no arguments. OQ8 webLocalTime tests pin process.env.TZ = 'Europe/Helsinki' (guard test: new Date(2026, 6, 1).getTimezoneOffset() is -180); the factory takes no parameters; DST tests use 2026-03-29 and 2026-10-25. OQ9 createWebIds({ randomUUID?, now?, random? }). OQ10 the fallback id has an injected random part. OQ11 createThrottle returns { call, flush }. OQ12 a trailing delivery starts a new window. OQ13 ToastStore.list() returns a new array of copies, subscribe returns an unsubscribe function, a no-op dismiss does not notify. OQ14 a duplicate reminderId is ignored. OQ15 Task 8 tests only that the store has no dispatch dependency; the dismiss-sends-no-ack check belongs to 10i. OQ16 the adapter may import the ToastStore type from src/ui/toasts.ts. OQ17 createWebProcessWatcher({ clock }) returns ProcessWatcher & { startGame, stopGame }; createDemoControls({ clock, watcher, store, keys: { data, backup, offset }, reload }). OQ18 startGame for an id not in the list is ignored; removing a running game from the list does not stop it; the shell calls setGames at startup. OQ19 Task 12a covers R8.4, by grep.
Task 10i must test: dismiss dispatches no ReminderAcknowledged. Task 12a must test (grep): capabilities.realProcessDetection is false, and the shell calls setGames at creation (Task 10g). Task 12 must wire: webStorage onFallback to the log (dev-panel warning), and createWebIds with crypto.randomUUID bound (see ASSUMPTION A1).

Task 7 known limit: if the delivered function throws during a trailing delivery, the throttle keeps the fired timer handle and defers every later call. Accepted for v1: the delivered function is a React state setter, and Task 10k catches throwing notifier and sound calls. A try/finally around the delivery in onFire is the fix if it is ever needed.



Tasks 10-11 decisions: OQ1 src/ui/log.ts is type-only:
LogSink { append(event: OutgoingEvent): void }; log entries are outgoing events.
OQ2 the log receives every outgoing event (ReminderIssued, TierChanged, Warning).
OQ3 labels are 10a-10k plus the cross-check 10l (old 10a = 10a-10c, old 10b = 10d-10h,
old 10c = 10i-10k); Task 11 is 11a-11c plus the cross-check 11d.
OQ4 createShell calls watcher.setGames(activeGames) once at creation, and after every
operation (tick, dispatch, watcher signal, acknowledge, advance) when the active game ids
differ from the last list passed, compared by ids in order.
OQ5 every shell path routes the returned events.
OQ6 shell.advance without platform.demo is a no-op (tested in 10j criterion 3 with invalid ms).
OQ7 notifier and sound calls each have their own try/catch; Warning codes NOTIFIER_FAILED
and SOUND_FAILED with messages "notifier failed: <String(error)>" and
"sound failed: <String(error)>"; sound still runs after a notifier throw;
throws from engine.tick and engine.dispatch are not caught.
OQ8 advance routes with the snapshot at the end of the advance (v1 limit: a ReminderIssued
from an early tick is joined to the sessions open at the end).
OQ9 Task 11 localTime is fixedOffsetLocalTime(0); ids come from createWebIds with a constant
now and a distinct fake random per load, recorded; 11b criterion 3 checks the id sets
are disjoint.
OQ10 11b may temporarily mutate src/core/sessions.ts (cp, cmp after, nothing committed).
OQ11 closed sessions are checked through totals.
OQ12 Task 11 is one file with three describe blocks.
OQ13 11a includes active pack ids and the clock offset.
10.1 (W4) is parked. The dismiss-sends-no-ack check is 10i criterion 3, a guard only;
the real checks are Task 12c (toast button wiring) and manual 14.5.
The throwing-notifier and throwing-sound catch is 10k.
The fake engine in tests provides config {maxTickGapSeconds: 120, ackWindowMinutes: 10}.

Task 10 known limits: a tier listener that throws aborts the rest of that route
call and the syncGames after it; the only listener (the snapshot hook's flush)
calls a state setter, so it is accepted for v1. Only goals, settings and packs
are skipped as duplicates (R5.5); every other event is always forwarded.

Tasks 12-13 decisions: the plan is docs/plans/task-12-13.md. Labels are 12a-12s and 13a-13j
in execution order (pure pieces, then App, then the root; Task 13 follows Task 12). 12s and
13j are read-only cross-checks. OQ1 relabel accepted. OQ2 useSnapshot(engine, shell,
scheduler); App({ platform, shell, engine, scheduler, toasts, log }); named exports. OQ3
src/ui/logStore.ts, a pure LogSink store with list() and subscribe(), capped at 200 entries
(oldest dropped). OQ4 format.ts (tierName and one floorMinutes helper), toastActions.ts,
connectSnapshot in useSnapshot.ts, FAST_FORWARD_STEPS (15 min, 1 h, 3 h in ms) in forms.ts;
each pure function has unit tests and named mutations. OQ5 onFallback appends Warning
STORAGE_FALLBACK with the message "browser storage unavailable; using memory for this page
load". OQ6 PLACEHOLDER_PACK_ID = 'placeholder'. OQ7 forms reuse the core validators (addGame,
validateGoals); the game form trims name and executable and requires both; goal fields accept
only /^\d+$/ after trim. OQ8 src/adapters/web/webScheduler.ts with a test, timer functions
injected. OQ9 the user deletes the template files and runs git mv for the two entries;
src/index.css stays as a minimal reset; src/app/main.desktop.tsx is a comment plus export {}.
OQ10 the toast shows the tier name (R7.1). OQ11 src/app/buildWebApp.ts, tested, holds all
wiring; main.web.tsx only renders. OQ12 App renders DevPanel only when
capabilities.demoControls and platform.demo exist; DevPanel takes demo as a required prop.
No jsdom and no component tests; every grep-only or manual-only criterion has a named
mutation and a Task 14 check number. A1 confirmed: the root passes
globalThis.crypto?.randomUUID?.bind(globalThis.crypto). buildWebApp calls createDemoClock
exactly once and passes that object to createEngine, platform.clock and createDemoControls;
tests 12k AC1 and 12m AC2 check it. Minutes are floored only by floorMinutes, used by App
and DevPanel.

Task 14 must check: 14.1 after the empty-name add the log shows no INVALID_EVENT; a name typed
as " Test " (spaces) shows as "Test"; pressing Remove on "Test" drops it from the list. 14.3
the tier-1 toast is listed before the tier-2 toast (R7.5). 14.6 after the rejected values 0
and 1.5 the log shows no INVALID_GOALS warning.

Tasks 12-13 known limits: the R1.4 capabilities gate in App has no test, because the web
target always has demo controls. The dev panel inputs take their initial values from the
snapshot and do not resync; Reset demo reloads the page, so only a goals change from outside
could show a difference. The log uses the entry index as its key, which is harmless without
per-row state. useSnapshot subscribes in an effect, so a change between the first render and
the effect shows at the next engine notification, within one second.

Fast-forward fix (found by Task 14.2): the demo clock is real time plus an offset, and core
advance steps by exactly the suspend threshold, so real drift made the first step a suspend.
Fix: the demo clock can hold real time during an advance and the shell ticks once first.
Known limit: after a real suspend (a background tab, or a gap over 120 s) the engine closes
the session but the web watcher still lists the game as running, so Start is ignored until
Stop is pressed. Workaround: press Stop, then Start. Spec 4's Run demo does Stop then Start.

Task 14 notes for spec 4: the games form keeps its error list after a later successful add;
the per-game readout still lists a removed game (with 0 minutes); the executable field needs
a clearer label ("Executable or process name").

Task 14.4 note for spec 4: toasts stay on screen after a break lowers the tier; consider
clearing reminders that are no longer pending.

Task 14.7 note for spec 4: continuous minutes keep rising while idle, until the break length
passes. It is correct by R7.2, but the Companion card could show "idle" instead.
