```
12.1a. Lockstep driver, tick-only, and the null-engine control
File: src/core/engine.property.test.ts (edit only; the user created it). No new exports.
Requirements: R2.2, R2.4, R11.1, R11.2, R12.1
Baseline: 473 tests, 22 files.

Driver (applies to every sub-step):
- fc.asyncProperty. The generated value is the operation list (fc.array of descriptors), so fast-check shrinks the list.
- Two engines from one factory. Each gets its own SimulatedClock, its own createMemoryStorage(), a fixed new SeededRng(42), a fresh ids counter created inside the factory (never at module level), the same localTime and the same config.
- One subscribe listener per engine; compare the recorded snapshot lists.
- After every operation: await a private settle (setTimeout 0), then compare the returned OutgoingEvent lists and getSnapshot() with toStrictEqual.
- After each run: compare the two stored documents (storage.stored()).
- Assert engineA !== engineB.
- Seconds convert to ms only inside the test (gap = 120 s * 1000 = 120000 ms).

Criteria and tests:
1. `P11 tick-only: two engines agree`
   - Setup: GameAdded, GoalsChanged (dailyLimitMinutes 10, maxContinuousMinutes 5, breakMinutes 2; use the field names in goals.ts), GameStarted.
   - Then a list of ticks, each after a clock step dt (ms).
   - After the property, assert liveness: at least one non-empty event list, one TierChanged and one snapshot change.
   - Non-vacuous because 10 min = 600000 ms of play passes the limit, so tiers must change.
2. `liveness check rejects an engine that ignores everything`
   - Null engine: dispatch and tick return [], snapshot constant, subscribe never calls the listener.
   - It passes the agreement but must fail the liveness assertion.

Mutations that must fail (each needs at least 18 of 20 runs):
- M1: engine.ts tick returns [] always. Test 1 fails, through the liveness assertion.
- M2: driver gives B dt+1 ms. Test 1 fails.

Expected count: 473 + 2 = 475 tests, 23 files.
```

```
12.1b. All eight event types, valid only
File: src/core/engine.property.test.ts (edit only). No new exports.
Requirements: R11.1, R11.3, R12.1
Baseline: 475 tests.

Generator:
- Operations: tick, plus the eight event types GameStarted, GameStopped, ReminderAcknowledged, GoalsChanged, GameAdded, GameRemoved, ActivePacksChanged, NotificationSettingsChanged.
- Descriptors are abstract. The driver resolves a game by index into engine A's snapshot and a reminder by index into A's unacknowledged reminders.
- Executables are `game-<n>.exe` with a per-run counter, so there is no EXECUTABLE_CONFLICT.
- activePackIds is a non-empty, duplicate-free subset of ['p-default','p-two'].
- Goals are positive integers.
- `at` equals clock.now(). Out-of-order `at` comes in 12.1c.
- Acknowledgments use only ids of reminders A issued and has not yet acknowledged.

Criteria and tests:
1. `driver generates all eight event types`
   - The tally counts events actually dispatched, not skipped. Each type must appear at least once across the runs.
2. `driver never produces an invalid event`
   - No returned Warning has code INVALID_EVENT, INVALID_GOALS, MISSING_PACK, INVALID_CONFIG or EXECUTABLE_CONFLICT.
3. `P11 full mix: two engines agree`
   - Same comparisons as 12.1a over the full mix.

Mutations:
- M3: drop the GameRemoved generator. Test 1 fails (at least 18 of 20 runs).
- M4: generate an empty activePackIds. Test 2 fails (at least 18 of 20 runs).
- M5: acknowledge with an unknown id. Expected to pass, because the engine ignores it. Report it as an equivalent mutant; do not fix it.

Expected count: 475 + 3 = 478 tests.
```

```
12.1c. dt, out-of-order and advance guards
File: src/core/engine.property.test.ts (edit only). No new exports.
Requirements: R2.2, R11.4, R12.1
Baseline: 478 tests.

Generator additions:
- dt classes (ms): 0, 119999, 120000, 120001, a small value (1 to 120000), and multi-hour jumps (3600000 to 43200000). The literals are hand-computed from 120 s * 1000.
- About 1 in 8 events that carry `at` (GameStarted, GameStopped, ReminderAcknowledged) get an out-of-order but valid `at` = now minus 1 to 60000 ms (not below 0).
- A new advance operation: advance(engine, clock, ms) with ms a positive integer up to 600000. Each engine uses its own clock.
- If the engine rejects a past `at` (INVALID_EVENT), stop and report the conflict.

Criteria and tests:
1. `dt classes all occur`
   - Each class occurs at least once across the runs, and the exact-gap class equals the literal 120000.
2. `out-of-order at occurs in a small fraction`
   - Count > 0, and the fraction among `at`-bearing events is between 1/16 and 1/4.
3. `advance operations occur`
   - At least one advance with ms > 120000, so it takes several steps.

Mutations (each needs at least 18 of 20 runs):
- M6: remove the gap+1 class. Test 1 fails.
- M6b: remove the gap-1 class. Test 1 fails.
- M7: change `*1000` to `*60`. Test 1 fails, because the exact-gap class is no longer 120000.
- M7b: remove the out-of-order generator. Test 2 fails.
- M7c: raise the fraction to 1/2. Test 2 fails.
- M7d: remove the advance operation. Test 3 fails.
- Unmutated guards must pass 20 of 20 runs.

Expected count: 478 + 3 = 481 tests.
```

```
12.1d. Tier and reminder reach guards
File: src/core/engine.property.test.ts (edit only). No new exports.
Requirements: R7, R8, R9, R12.1
Baseline: 481 tests.

Generator:
- Goals are small enough that tiers climb inside a run: dailyLimitMinutes 10 to 120, maxContinuousMinutes 5 to 60, breakMinutes 1 to 30 (all minutes, positive integers).
- If the engine rejects a combination as INVALID_GOALS, stop and report.

Criteria and tests:
1. `tier 1 is reached`
   - Some run's snapshot shows tier 1.
2. `tier 2 is reached`
   - Some run's snapshot shows tier 2.
3. `reminders are issued`
   - At least one ReminderIssued appears in the outputs.

Mutations (each needs at least 18 of 20 runs):
- M8: raise the goals minimum to 100000 minutes, so no tier is reachable. Tests 1, 2 and 3 fail.
- M8b: remove the multi-hour dt class. Test 2 must fail. If it does not, report it.
- Unmutated guards must pass 20 of 20 runs.

Expected count: 481 + 3 = 484 tests.
```

```
12.1e. Scenario guards: tier changes, suspend gap, midnight crossing
File: src/core/engine.property.test.ts (edit only). No new exports.
Requirements: R5.2, R9, R12.1
Baseline: 484 tests.

Generator:
- The start instant is a local midnight minus 0 to 59 minutes (localTime offset 0, day length 86400000 ms).
- Guards are tallied driver-side. A suspend gap is a dt greater than 120000 ms while engine A has an open session. A midnight crossing is a change of the local day (floor(now / 86400000)) during a step.

Criteria and tests:
1. `tier changes are issued`
   - At least one TierChanged appears in the outputs.
2. `suspend gap occurs while a game runs`
3. `midnight crossing occurs`

Mutations (each needs at least 18 of 20 runs):
- M9g: remove the over-gap dt classes. Test 2 fails.
- M9h: start at noon instead of near midnight. Test 3 fails.
- M8: goals minimum 100000 minutes. Test 1 fails.
- Unmutated guards must pass 20 of 20 runs.

Expected count: 484 + 3 = 487 tests.
```

```
12.1f. Break guard and stored-document comparison
File: src/core/engine.property.test.ts (edit only). No new exports.
Requirements: R9, R10.1, R12.1
Baseline: 487 tests.

Criteria and tests:
1. `break lowers the tier`
   - At least one TierChanged with `to` lower than `from`, after a GameStopped followed by an idle period.
2. `stored documents are compared`
   - A factory whose B storage writes a changed document must make the end-of-run comparison fail.

Mutations:
- Drop the GameStopped generator. Test 1 fails (at least 18 of 20 runs).
- Remove the stored-document comparison from the driver. Test 2 fails.
- The unmutated guard in test 1 must pass 20 of 20 runs.

Expected count: 487 + 2 = 489 tests.
```

```
12.1g. Divergence controls and engine hidden-state mutations
File: src/core/engine.property.test.ts (edit only). No new exports. Temporary mutations of engine.ts are allowed.
Requirements: R2.2, R2.4, R12.1
Baseline: 489 tests.

Criteria and tests (each runs the driver with a deliberately faulty factory and expects the comparison to fail):
1. `shared module-level id counter is detected`
   - The factory's ids use one counter shared by both engines.
2. `hidden call counter is detected`
   - A wrapper whose getSnapshot() embeds a hidden call counter.
3. `different event list is detected`
   - A wrapper whose tick() reorders its events on B only. The length stays the same, so a length-only compare would miss it.

Mutations:
- Comparator checks only lengths. Test 3 fails.
- Comparator checks only the final snapshot. Test 2 fails.
- Test-file mutation: B never calls its subscribe listener. `P11 full mix: two engines agree` fails (at least 18 of 20 runs). This covers R11.2.
- engine.ts mutations (each needs at least 18 of 20 runs of `P11 full mix: two engines agree`):
  - M9: a module-level `lastTickAt` shared by all createEngine calls.
  - M10: module-level reminder state (the pending list) shared across createEngine calls.
  - M11: a module-level `lastTier` in place of the closure `tier`.
- If the driver never reaches a mutated path, report it.
- Save engine.ts to /tmp with cp before each mutation. Restore with cp and confirm with cmp.

Expected count: 489 + 3 = 492 tests.
```

```
12.1h. Failure report and shrinking
File: src/core/engine.property.test.ts (edit only). No new exports.
Requirements: R12.1, R12.2
Baseline: 492 tests.

Criteria and tests:
1. `divergence message names step and operation`
   - The error message contains the step index in the list, the diverging operation (JSON) and the field that diverged.
2. `a failing property shrinks to a single operation`
   - Uses fc.check with a B whose getSnapshot diverges from its first call.
   - An empty list passes, so the minimal counterexample is a one-operation list.
   - Assert failed is true, the counterexample list has length 1, and the step index in the message is 0.

Mutations (each needs at least 18 of 20 runs):
- M12: drop the step index from the message. Test 1 fails.
- M13: drop the operation from the message. Test 1 fails.

Expected count: 492 + 2 = 494 tests.
```

```
12.1i. Cross-check (read-only)
No files are edited or created.
Requirements: R11.1-R11.4, R12.1-R12.2 (and R2.2, R2.4 from design.md Property 11)
Baseline: 494 tests.

Do:
- Map each requirement to the test names that cover it. List MISSING items.
- Candidate MISSING: the "immutable" half of R11.2, because snapshots are deep copies and not frozen, by decision.
- Run `npm run verify` and paste the raw output.
- Paste git status and `git diff --stat`.
- Report the suite duration, in case the property tests slowed it.

Expected: 23 test files and 494 tests, with no change to the count in this sub-step.
```
Deviation note (12.1a): as first built, the tick-only test ticked with no game running and asserted one subscriber notification and one snapshot change. Since 12.1d every property run (tick-only included) goes through runProperty, which always sets startGame: true, so the tick-only test now ticks with the setup game running after generated initial goals; it still asserts the 12.1a liveness (one notification, one snapshot change), and the plan's TierChanged check is covered by `tier changes are issued`. Accepted; not rewritten.
Correction (12.1c follow-up): the "small" dt class is 1..119998, not 1..120000, in the generator and the classifier, so the classes are disjoint (119999 and 120000 were reachable from small and hid a removed gap-1 or gap class).
Correction (12.1d follow-up, Option A): every property run generates its initial goals from goalsArb (tiny class and plan class, weight 1 each) and dispatches them as a GoalsChanged to both engines before the operation list, compared like any other step and not counted in the event-type tally; reason: the default goals (240/120/10 minutes) let a multi-hour tick reach tier 2 and issue reminders, so M8 could not make tiers unreachable.
Correction (12.1d, start-game setup): every property run adds one game and starts it right after the initial goals; both steps are compared like any operation and left out of the event-type tally. Reason: before it, tier 1 was reached in about 3% of runs (measured over 500 runs) and the unmutated `tier 1 is reached` guard was flaky.
Measurement (12.1d, after the start-game setup, 500 runs of `P11 full mix: two engines agree`): tier 1 reached in 54/500 runs (10.8%), tier 2 in 240/500 (48.0%), at least one ReminderIssued in 240/500 (48.0%), at least one ReminderAcknowledged dispatched in 152/500 (30.4%). No weight changed because of these numbers.
M8b (12.1d): removing the multi-hour dt class is an equivalent mutant for `tier 2 is reached` (0/20; tier 2 does not need a multi-hour tick because goals can be 1-3 minutes) and is caught by `dt classes all occur` (20/20; no dt of 3600000 ms or more).
Correction (12.1e, midnight guard): M9h (start at noon) measured 17/20 and 19/20 under the "any non-suspend crossing" definition (a step counted when any session was open on A, the local day changed and the step was not a suspend): about 90%, flaky around the 18-of-20 threshold because a later session can cross midnight by coincidence. The guard was then narrowed to the setup game's session (found by the setup game's id after the setup GameStarted, tracked by session id), still counting only non-suspend steps (an advance, a tick with dt <= 120000 ms, or the engine's first tick). Under the narrowed definition M9h fails 20/20 (19/20 on the first measurement), and the setup session spans midnight in 63/500 runs (12.6%; 68/500 on the first measurement).
Measurement (12.1e, 500 runs of `P11 full mix: two engines agree`): a midnight-spanning session by the guard's definition in 84/500 runs (16.8%); a suspend gap (tick dt > 120000 ms) while a game runs in 151/500 runs (30.2%). No weight changed because of these numbers.
Correction (12.1e, midnight guard, Option 2): the guard definition changed twice: (1) any day change during a step, (2) non-suspend steps while any session is open (M9h 17/20, then 19/20), (3) now: non-suspend steps while the setup session (opened by the setup game, tracked by session id; later sessions never count) is open. Under (3) M9h (start at noon) fails 19/20. Measurement under (3), 500 runs of `P11 full mix: two engines agree`: the setup session spans midnight in 68/500 runs (13.6%); a suspend gap (tick dt > 120000 ms) while a game runs in 158/500 runs (31.6%). No weight changed because of these numbers.

## Results (Task 12.1)

FAIL counts are transcribed from the sub-step report (the tool output of each sub-step's 20-run loop in the build session), except M14, which was run in the 12.1 follow-up. Each count is one sequential loop of 20 runs with the text reporter. M1 and M2 were measured on the 12.1a driver (tick-only, no setup game); later rows on the driver of their own sub-step.

| Sub-step | Mutation or control | Test that catches it | FAIL / 20 (transcribed from the sub-step report) | Distinguishing value |
|---|---|---|---|---|
| 12.1a | M1: engine.ts tick returns [] | `P11 tick-only: two engines agree` | 20/20 | liveness: no subscriber notification occurred |
| 12.1a | M2: B's clock gets dt + 1 ms | `P11 tick-only: two engines agree` | 20/20 | snapshot now 640920000 vs 640919999 |
| 12.1b | M3: drop the GameRemoved generator | `driver generates all eight event types` | 20/20 | GameRemoved dispatched 0 times |
| 12.1b | M4: activePackIds may be empty | `driver never produces an invalid event` | 20/20 | Warning INVALID_EVENT for an empty list |
| 12.1b | M5: acknowledge an unknown id | `driver never produces an invalid event`; `P11 full mix: two engines agree` | 0/20; 0/20 (equivalent) | none: the engine ignores an unknown id without a warning |
| 12.1c | M6: remove the gap+1 dt class | `dt classes all occur` | 20/20 | dt 120001 never occurs |
| 12.1c | M6b: remove the gap-1 dt class | `dt classes all occur` | 20/20 (16/20 before the small class was made 1..119998) | dt 119999 never occurs |
| 12.1c | M6c: remove the gap dt class | `dt classes all occur` | 20/20 | dt 120000 never occurs |
| 12.1c | M7: 120 * 1000 to 120 * 60 | `dt classes all occur` | 20/20 | gap classes become 7199/7200/7201, so 119999/120000/120001 never occur |
| 12.1c | M7b: remove the out-of-order generator | `out-of-order at occurs in a small fraction` | 20/20 | out-of-order count 0 |
| 12.1c | M7c: out-of-order fraction 1/2 | `out-of-order at occurs in a small fraction` | 20/20 | fraction about 0.5, above 1/4 |
| 12.1c | M7d: remove the advance operation | `advance operations occur` | 20/20 | longest advance 0 |
| 12.1d | M8: every goals range 100000..100100 minutes | `tier 1 is reached`; `tier 2 is reached`; `reminders are issued` | 20/20; 20/20; 20/20 (after initial goals were generated; 20/16/15 before) | tier stays 0; ReminderIssued count 0 |
| 12.1e | M8 | `tier changes are issued` | 20/20 | TierChanged count 0 |
| 12.1d | M8b: remove the multi-hour dt class | `tier 2 is reached`; `dt classes all occur` | 0/20 (equivalent); 20/20 | no dt of 3600000 ms or more |
| 12.1e | M9g: remove the over-gap dt classes (gap+1, multi-hour) | `suspend gap occurs while a game runs` | 20/20 | no tick dt > 120000 while a game runs |
| 12.1e | M9h: start at noon | `midnight crossing occurs` | 20/20 (setup-session definition; 0/20, 17/20, 19/20 under earlier definitions, 19/20 on the first setup-session run) | the setup session never crosses a day boundary in a non-suspend step |
| 12.1f | drop the GameStopped generator | `break lowers the tier` | 20/20 | no lowering TierChanged after a stop |
| 12.1f | remove the stored-document comparison | `stored documents are compared` | 20/20 | the tampered run resolves instead of rejecting |
| 12.1f | control: B's storage writes a changed document | `stored documents are compared` | 0/20 test failures (rejects every run) | B's stored string starts `{"tampered":true,` |
| 12.1g | comparator checks only event-list lengths | `different event list is detected` | 20/20 | B returns [ReminderIssued, TierChanged], A [TierChanged, ReminderIssued] |
| 12.1g | comparator checks only the final snapshot | `hidden call counter is detected` | 20/20 | B's ignoredReminders is +1 after tick 1, equal after tick 2 |
| 12.1g | B never records its subscriber snapshots | `P11 full mix: two engines agree` | 20/20 | b.seen empty, a.seen not |
| 12.1g | M9: module-level lastTickAt | `P11 full mix: two engines agree` | 20/20 | snapshots differ at now 604920000 |
| 12.1g | M10: module-level reminder state | `P11 full mix: two engines agree` | 20/20 | B [TierChanged] vs A [TierChanged, ReminderIssued] |
| 12.1g | M11: module-level lastTier | `P11 full mix: two engines agree` | 20/20 | B [] vs A [TierChanged] |
| 12.1g | control: shared ids counter | `shared module-level id counter is detected` | 0/20 test failures (rejects every run) | A game id-1, B game id-2 |
| 12.1g | control: hidden call counter | `hidden call counter is detected` | 0/20 test failures (rejects every run) | B's ignoredReminders + tick parity |
| 12.1g | control: B's tick reverses its events | `different event list is detected` | 0/20 test failures (rejects every run) | same length, reversed order |
| 12.1h | M12: drop the step index from the message | `divergence message names step and operation` | 20/20 | message lacks `step 1,` |
| 12.1h | M13: drop the operation from the message | `divergence message names step and operation` | 20/20 | message lacks `operation {"kind":"GameAdded"}` |
| follow-up | M14: module-level subscriber set in engine.ts | `P11 full mix: two engines agree` | 0/20 (survives, reported, not fixed) | survives in P11 by design (lockstep); caught by `a listener hears only the engine it subscribed to` in engine.subscribe.test.ts, 20/20 |

