# Implementation Plan: Core Engine

## Overview
Work through these tasks in order. After each task: run the tests and typecheck, I commit after reviewing each step, and keep `src/core` pure (no DOM/Electron/Node, time via `Clock`, randomness via `Rng`).

## Task Dependency Graph
```json
{
  "waves": [
    { "wave": 1, "tasks": ["1"], "dependsOn": [] },
    { "wave": 2, "tasks": ["2"], "dependsOn": ["1"] },
    { "wave": 3, "tasks": ["3", "4", "6"], "dependsOn": ["2"] },
    { "wave": 4, "tasks": ["5", "10"], "dependsOn": ["4"] },
    { "wave": 5, "tasks": ["7"], "dependsOn": ["5"] },
    { "wave": 6, "tasks": ["8"], "dependsOn": ["7"] },
    { "wave": 7, "tasks": ["9"], "dependsOn": ["8"] },
    { "wave": 8, "tasks": ["11"], "dependsOn": ["3", "6", "9", "10"] },
    { "wave": 9, "tasks": ["12"], "dependsOn": ["11"] },
    { "wave": 10, "tasks": ["12.2"], "dependsOn": ["12"] },
    { "wave": 11, "tasks": ["12.3"], "dependsOn": ["12.2"] },
    { "wave": 12, "tasks": ["12.1"], "dependsOn": ["12.3"] },
    { "wave": 13, "tasks": ["14"], "dependsOn": ["12.1"] }
  ]
}
```

## Tasks

- [x] 1. Project scaffolding
  - Vite + React + TypeScript (strict), Vitest, fast-check, zod, ESLint.
  - Create the folder layout from `structure.md`. Confirm `.kiro/` is committed and not in `.gitignore`.
  -   A simple starting rule: under 75% of goal = tier 0, 75% to just under 100% = tier 1, 100% or more = tier 2.
  - Add an ESLint rule (or import check) that forbids `Date.now`, `new Date`, `Math.random`, and non-core imports inside `src/core`.
  - _Requirements: R2.3_

- [x] 2. Core types and ports
  - Create the types from the design doc and the interfaces `Clock`, `Rng`, `LocalTime`, `Storage`, and the `EngineConfig` object (tuning knobs, separate from `Goals`).
  - Implement `SystemClock` (for adapters) and `SimulatedClock` (`now()`, `advance(ms)`, `set(ms)`).
  - Implement a seedable `Rng` in `src/core/rng.ts` (deterministic `next()`), plus unit tests for it.
  - Unit tests for `SimulatedClock`.
  - _Requirements: R2.1, R2.2, R2.4_

- [x] 3. Game library
  - Implement add, edit, and remove with validation (non-empty name, executable required for manual games, positive integer steamAppId required for steam games; reject invalid input and leave the library unchanged).
  - Generate ids through an injected id function.
  - Unit tests for valid and invalid input, and for shared executables.
  - Note (soft-delete change): `Game.removedAt` is set by `removeGame` instead of deleting; add `activeGames(library)`; `removeGame(library, id, at)` returns `{ ok: true, library, game } | { ok: false, errors }`; `addGame` returns `MATCHES_REMOVED` (with the removed game) when only a removed game matches; add `restoreGame(library, id, overrides?)`; update existing library tests accordingly.
    - Done: `MATCHES_REMOVED` (R1.6): `addGame` returns `{ ok: false, errors, matchesRemoved }` and consumes no id; the engine answers a Warning `MATCHES_REMOVED` with `gameId` of the removed game. Done on branch soft-delete (tests: library.test.ts, library.property.test.ts, engine.test.ts).
    - Done: `restoreGame` (R1.7) and the engine event `GameRestored`: clears `removedAt`, keeps the id, ignores `id` and `removedAt` in the edits, validates like an add, conflicts against active games only; saved and notified like `GameUpdated`; refusals warn `INVALID_EVENT`. Done on branch soft-delete. The lockstep property P11 now sends `GameRestored` as a ninth event type.

  - _Requirements: R1.1-R1.7_

- [x] 4. Sessions
  - Implement open and close from `GameStarted` / `GameStopped` with idempotent handling and unknown-game warnings.
  - Support several open sessions at once.
  - Close orphaned sessions: `closeSessionsForGame(sessions, gameId, at)` closes every open session of a game, and a `GameStopped` for a game no longer in the library still closes its open session.
  - Handle bad input: invalid timestamps give an `INVALID_EVENT` warning, id collisions give `ID_COLLISION`, and every ignored event returns the same `sessions` array reference.
  - Unit tests for every acceptance criterion in R3.
  - [x] 4.1 Property test P7: idempotence of duplicate events.
  - _Requirements: R3.1-R3.10_

- [x] 5. Play totals
  - Implement interval conversion, merging (union), clipping to days, and week totals using `LocalTime` (week starts Monday, local time).
  - Include still-open sessions up to `now`; clamp negative durations to 0.
  - Unit tests: overlap, midnight crossing, week boundary, open sessions.
  - Note: sessions of removed games still count in day and week totals (R4.7). No
    removed-flag is added to perGame's output; callers check activeGames(library) if they need to
    know whether a game id is still active.
  - [x] 5.1 Property tests P4 (non-negative), P5 (union lower bound: overall >= largest per-game), P6 (midnight conservation).
  - _Requirements: R4.1-R4.7_

- [x] 6. Goals
  - Implement goals with defaults and validation; reject invalid values and keep the previous goals.
  - Unit tests.
  - _Requirements: R6.1-R6.3_

- [x] 7. Continuous play and breaks
  - Implement run detection with the break rule and the `continuousMinutes` calculation.
  - Unit tests: short gap stays one run, long gap resets, game currently running.
  - [x] 7.1 Property test P3: break reset.
  - _Requirements: R7.1-R7.3_

- [x] 8. Escalation
  - Implement `computeTier` and `ESCALATION_CONFIG` exactly as in the design (tiers 0..2).
  - Unit tests at every threshold boundary (r = 0.75 and r = 1.0) and for the ignored-reminders bump (capped at tier 2).
  - [x] 8.1 Property tests P1 (range 0..2) and P2 (monotonic within a run, no break).
  - _Requirements: R8.1-R8.6_

- [x] 9. Reminders
  - Implement `ReminderIssued` on tier rise, acknowledgment, ignore counting after `ackWindowMinutes`, and reset on break.
  - Unit tests with the simulated clock.
  - [x] 9.1 Property test P10: at most one reminder per tier per continuous run.
  - _Requirements: R9.1-R9.5_

- [x] 10. Suspend and crash recovery
  - Heartbeat on tick, suspend detection via `maxTickGapSeconds`, startup recovery of open sessions.
  - Unit tests: laptop sleep, app restart with an open session, game still running after restart.
  - [x] 10.1 Property test P9: suspend gaps never counted.
  - _Requirements: R5.1-R5.4_

- [x] 11. Persistence
  - Define the zod schema with `schemaVersion`; implement load, save, backup-on-corruption, retry on save failure, missing/renamed pack fallback, and 90-day compaction (compaction is deferred until after core-v1, see Decisions).
  - In-memory `Storage` implementation for tests.
  - Note: the zod schema has optional `removedAt`. Saved data keeps removed games. Compaction drops removed games with no remaining sessions.
  - Unit tests for corrupt data, save failure, and missing pack id.
  - [x] 11.1 Property test P8: save/load round-trip.
  - _Requirements: R10.1-R10.6_

- [x] 12. Engine
  - Compose everything into `createEngine({ clock, rng, storage, localTime, ids, config })` with `dispatch`, `tick`, `getSnapshot`, `subscribe`, and outgoing events.
  - Integration tests: a full evening of play in a few lines using the simulated clock.
  - Note: on `GameRemoved` the engine calls `removeGame` and `closeSessionsForGame` in the same dispatch. Process watching and conflict checks use `activeGames`. The UI offers restore on `MATCHES_REMOVED`.
  - [x] 12.2 Engine part 2: tick, suspend, tier, reminders, outgoing events, advance (fast-forward). _Requirements: R2.2, R5.1-R5.4, R7, R8.5, R9.1-R9.5, R11.1, R11.3, R11.4_
  - [x] 12.3 Engine part 3: load and startup recovery, saves, subscribe, evening integration tests, final cross-check. _Requirements: R5.3, R5.4, R10.1-R10.4, R10.6, R11.1-R11.4_
  - [x] 12.1 Property test P11: determinism over random event sequences (same clock + seed).
  - _Requirements: R11.1-R11.4, R12.1-R12.2_

- 13. Web adapter and developer panel: MOVED to the spec platform-and-web-shell (its first tasks). Not built in core-engine.

- [x] 14. Checkpoint
  - All tests, including property tests, pass. Lint and typecheck pass. Tag the commit `core-v1` only when Task 12, 12.2, 12.3 and 12.1 are all green (each verified and committed).
  - Verification of items 1 to 5, 7, 8 and 9 of the core checklist in product.md in a developer panel moves to the spec platform-and-web-shell.
    - Known gaps at core-v1 (by decision): R1.6 and R1.7 (Task 3 parked), R10.5 compaction and dailyTotals (deferred), R11.2 "immutable" (snapshots are deep copies, not frozen), R12.2 unit-test half (no counterexample exists yet).


## Notes
- Suggested agent hook: on save of any file in `src/core/**`, run `vitest run` and report failures. A good "agent hooks" example for the write-up.
- `src/core` stays pure; adapters (web/electron) are out of scope except the minimal dev panel in task 13.
- Steam is deliberately out of scope for this spec; a `steam` game is a valid library entry type, but no Steam API or file access is implemented here.

### Execution order (approved Nov 11)
Run one step at a time, in this order. After each step: `npm run verify`, review the diff, commit.
Only steps A, B and C may chain, and only if verify passes. Every other step stops for review.
- Step A: soft-delete Step 3 (conflicts skip removed games; editGame rejects removed games). Chain-ok.
- Step B: soft-delete Step 6 (sessions treat removed games as unknown on start). Chain-ok.
- Step C: lint rule restricting imports in src/core. Chain-ok.
- Step D: Task 5 (play totals).
- Step E: Task 5.1 (P4, P5, P6).
- Step F: Task 7 (continuous play and breaks).
- Step G: Task 7.1 (P3).
- Step H: Task 8 (escalation).
- Step I: Task 8.1 (P1, P2).
- Step J: Task 9 (reminders).
- Step K: Task 9.1 (P10).
- Step L: Task 10 (suspend and crash recovery).
- Step M: Task 10.1 (P9).
- Step N: Task 11 in two parts: 11a (schema, load, save, in-memory Storage) and 11b (corrupt-data
  backup, save retry, pack fallback).
- Step O: Task 11.1 (P8).
- Step P: Task 12 in three tasks, in this order: P1 = Task 12 (12a-12m: state, dispatch, snapshot),
  P2 = Task 12.2 (12.2a-12.2l: tick, suspend, tier, reminders, outgoing events, advance),
  P3 = Task 12.3 (12.3a-12.3n: persistence, subscribers, evening integration tests, final cross-check).
- Step Q: Task 12.1 (P11), after Task 12.3.
- Step R: (Task 13 moved to platform-and-web-shell).
- Step S: Task 14 (checkpoint, tag core-v1).
- After core-v1: soft-delete Step 4 (MATCHES_REMOVED) and Step 5 (restoreGame). Done on branch soft-delete (see Task 3).

Decisions: tier thresholds are 0.75 and 1.0; continuousMinutes is the real value and the tier input
uses 0 when no game is running; fast-forward ticks in steps of at most maxTickGapSeconds; tier 0
does not issue a reminder; the 90-day compaction in R10.5 and dailyTotals are deferred until after
core-v1, because no session can be 90 days old in the hackathon window.


Task 7 decisions: `computeContinuousMinutes(sessions, now, breakMinutes)` in `src/core/continuous.ts`,
returns un-rounded minutes, clamped >= 0. Instants are ms, breakMinutes is minutes, converted once
(`breakMinutes * 60_000`). Running = an open session (`endedAt === null`). Idle < breakMinutes returns
`now - runStart` (design step 4; trailing idle counts as play). Idle >= breakMinutes returns 0 (R7.1);
a gap of exactly breakMinutes is a break. The tier input is 0 when no game is running (R8.5); the engine
does that (Task 8/12), not this function, which resolves R7 vs R8.5. Reuses toIntervals/mergeIntervals;
gameId is ignored. R5.2 does not conflict with R7.2: R5.2 governs play totals, continuous play is wall-clock.

Task 12 must test: idle (no open session) gives a tier input of 0, even when computeContinuousMinutes > 0. Task 8 cannot test this: computeTier takes numbers only.

Task 8 decisions: computeTier and ESCALATION_CONFIG in src/core/escalation.ts exactly as in the design; input type inline; no guard for zero or NaN goals (R6.1 validates upstream); zero and negative minutes give tier 0 (tested); single bump (the cap makes repeated bumps moot); R8.5 is enforced by the engine (Task 12), which must test idle -> 0; thresholds live in ESCALATION_CONFIG, not EngineConfig.

Task 11 must run validateGoals on goals loaded from storage before use; computeTier has no guard.

Task 9 decisions: run identity comes from a new pure function computeRunStart(sessions, now, breakMinutes): Ms | null in continuous.ts (null when there is no run or idle >= breakMinutes); computeContinuousMinutes is refactored to use it with no behaviour change. src/core/reminders.ts holds ReminderState { runStart, lastReminderTier, ignoredReminders, pending } as plain serialisable data (Task 11 persists it). observeRun(state, runStart) is the break detector: any change of runStart, including to null, resets lastReminderTier, ignoredReminders and pending (R9.4, R9.5); the same runStart keeps the state, so short idle gaps stay in one run. A run that starts with the tier already 1 or 2 issues that tier. Acknowledging only stops that reminder from being counted; it does not reset ignoredReminders. An acknowledgment counts only if at < deadline; expireReminders counts a reminder as ignored at now >= deadline, each adding 1. reminderId comes from the injected ids function. Tick order (Task 12): observeRun, expireReminders, computeTier, issueReminder.

Task 12 must test: an acknowledgment dispatched at at < deadline is processed before the tick that expires that reminder (dispatch before tick); one at at >= deadline is late and the reminder is counted as ignored. The default EngineConfig has ackWindowMinutes 10 (R9.3).

Task 9.1 decisions: P10 uses a test-local driver (observeRun, expireReminders, issueReminder). Runs are generated as blocks with strictly increasing runStart and a null tick between blocks; events are grouped by block, not by runStart value. Liveness is checked: the highest issued tier in a run equals the highest tier seen at a running tick. A short idle gap with the same runStart never re-issues a tier. Task 12 must add one integration test that a full evening has no duplicate tier per run.

Task 10 decisions: everything goes in src/core/sessions.ts and sessions.test.ts: recordHeartbeat(sessions, now); isSuspendGap(lastTickAt, now, maxTickGapSeconds) (strict greater-than, seconds converted to ms once, zero or negative gap is false); closeOpenSessionsAtHeartbeat(sessions) (closes at lastSeenAt, clamped to startedAt); applyTickToSessions(sessions, lastTickAt | null, now, maxTickGapSeconds). The engine (Task 12) holds lastTickAt; null is not a suspend. Startup recovery needs lastSeenAt persisted (Task 11). After a suspend or restart the watcher re-announces running games and applyGameSignal opens fresh sessions from now (R5.4). Between wake-up and the first tick, a snapshot counts an open session up to now (R4.6); accepted, one tick long; Task 12 runs suspend detection before computing totals. Continuous play after a suspend stays wall-clock (R7.2, Task 7 decisions); a suspend of at least breakMinutes is a break; computeContinuousMinutes is unchanged. Task 12 must test: after a suspend the idle tier input is 0 (R8.5), and a short suspend keeps runStart while a long one resets the reminder state through observeRun.

Task 9 findings: the R8.4 ignore bump cannot change the tier in a normal run, because R9.5 allows one reminder per tier per run and a second ignored reminder is already issued at tier 2. It is kept as specified; repeat reminders at the same tier would change this (post-v1 decision). Stopping the game is not an acknowledgment: a pending reminder still expires into ignoredReminders unless a break resets the run first (tick order: observeRun before expireReminders).

Task 10 additions: isSuspendGap returns false and never throws when lastTickAt or now is invalid. applyTickToSessions with an invalid now returns the same array, suspended false, and one INVALID_EVENT warning, and closes nothing; an invalid non-null lastTickAt is treated like null (no suspend, heartbeat recorded). Both reuse the existing timestamp validation helper in sessions.ts. The reopen-after-suspend case is covered by the 10e test that a GameStarted after recovery opens a new session from now. Task 11 must validate lastSeenAt as a non-negative integer when loading sessions.

Task 12 must test: the default maxTickGapSeconds is 120 (R5.2); the engine holds lastTickAt and calls applyTickToSessions on every tick; startup recovery calls closeOpenSessionsAtHeartbeat before any signal is processed; a suspend detection runs before totals are computed in the same tick.

Task 10.1 decisions: P9 covers R5.2 only (P9's own "Validates" line); R5.1, R5.3 and R5.4 are mapped to existing sessions.test.ts tests in the 10.1c cross-check, with MISSING listed. P9 holds for totals computed after applyTickToSessions; the pre-tick snapshot counts an open session to now for one tick (tasks.md Task 10 decisions). The property lives in src/core/sessions.property.test.ts. There is no reopen assertion (the 10e test covers it); the test-local driver reopens the game at `now` after a suspend only to keep the scenario going, as the watcher does. No hostile lastSeenAt is generated: open sessions keep startedAt <= lastSeenAt <= lastTickAt, because Task 11 validates lastSeenAt on load. The oracle sums minutes by hand from the generated tick times and never calls toIntervals, computeTotals or minutesInWindow to compute expected values. A "run" is one `npx vitest --run src/core/sessions.property.test.ts -t "<test name>"` invocation (one fc.assert per property, default case count, fresh random seed, no numRuns); detection means at least 18 of 20 consecutive runs fail under a mutation.

Task 12 must validate EngineConfig on createEngine: maxTickGapSeconds a positive finite number (a negative value would make every tick a suspend; NaN would disable detection). isSuspendGap has no guard by decision (see Task 8: out-of-contract input is validated upstream).

Task 11 decisions: this 11a-11l list replaces the two-part 11a/11b split in the Step N line; 11l is the read-only cross-check. The document holds schemaVersion (integer), games, goals, activePackIds: string[], notificationSettings: { enabled: boolean; muted: boolean } (default { enabled: true, muted: false }; see the Task 11 amendment), sessions, reminderState. The schema strips unknown keys. Pack ids are injected as knownPackIds and defaultPackId; the clean-start activePackIds is [defaultPackId]. Each unknown pack id is replaced by defaultPackId in place, with one MISSING_PACK warning per load and no de-duplication. Storage moves into src/core/types.ts, with a type re-export in src/ports/Storage.ts; the lint rule is unchanged; the in-memory Storage (createMemoryStorage) lives in test-helpers.ts. Sub-step 11a has no runtime test (types only); it is checked by typecheck, lint and grep. Sub-step 11b adds three exports (savedDataSchema, SavedData, SCHEMA_VERSION), accepted as one concept. 90-day compaction and dailyTotals (R10.5) are deferred to after core-v1 (see the Step decisions paragraph); the removedAt-optional half of R10.5 is covered by 11b. Any schema failure, validateGoals failure or non-current schemaVersion makes the whole document corrupt: backup the raw string, use defaults, return STORAGE_CORRUPT. A null from load() is a clean first start with no warning. LoadResult is { state, warnings: Extract<OutgoingEvent, { type: 'Warning' }>[], corruptRaw: string | null }. saveSavedData never throws and returns { ok: false } on failure, with no queue and no warning. No migration. lastSeenAt is a non-negative integer, removedAt is optional. The schema's goal fields accept any number; validateGoals is the only authority. Known limitation (accepted for v1): a rejected load() returns defaults and no warning, and a following save may overwrite unreadable data; a STORAGE_LOAD_FAILED warning is the post-core-v1 fix. Units: schemaVersion is an integer; every instant (startedAt, endedAt, lastSeenAt, removedAt, issuedAt, deadline) is a non-negative integer in ms; goals are minutes; no conversion in this task.

Task 12c must test: the "after every change" half of R10.1 (engine calls saveSavedData after each state change). Task 12 must close open sessions at startup using the persisted lastSeenAt (R5.3).

Task 11 clarification: the zod schema checks shape only (schemaVersion any integer; goal fields any number). parseSavedData owns the rules: it compares schemaVersion with SCHEMA_VERSION (1; any other integer is corrupt, no migration) and runs validateGoals. Fixtures use hand-written documents with a literal schemaVersion 1, not the constant.

Known limitation (Task 11): a rejected Storage.load() returns defaults, and a failed Storage.backup() on corrupt data still returns the corrupt result; a following save may overwrite the unreadable or corrupt document. Accepted for v1. Revisit with an unsafeToSave flag if the Electron file adapter ships.

Task 12 must test: loading a shape-valid but inconsistent document (a session with endedAt before startedAt or lastSeenAt before startedAt, duplicate game or session ids, a session for an unknown game) does not throw and the engine runs; persistence validates shape only, and the existing core functions (clamps, ID_COLLISION, R4.7) handle these cases.

Task 11 amendment: notificationSettings is { enabled: boolean; muted: boolean } (product.md: mute silences sound only, disable stops notifications only), default { enabled: true, muted: false }, both fields required, no migration (SCHEMA_VERSION stays 1: no saved data exists yet). Notification frequency is not persisted until a spec defines it. Done in sub-steps 11m (schema, defaults, fixtures) and 11n (cross-check) before Task 11.1.

Task 12 decisions (pre-plan): the engine exposes activePackIds and notificationSettings in Snapshot and accepts events to change them (names chosen in the Task 12 plan), and persists after each change (R10.1). The engine does not know packs: createEngine receives knownPackIds and defaultPackId; how an unknown id in a change event is handled is decided in the plan (proposal: ignore with Warning('MISSING_PACK')). The Snapshot and EngineEvent changes update types.ts and design.md. Task 13 moved to the spec platform-and-web-shell. Task 14 stays as the core checkpoint (tests, lint, typecheck, tag core-v1).

Task 11.1 decisions: P8 covers R10.1 and R10.2 only (P8's own "Validates" line); R10.3 to R10.6 are mapped in the 11.1f cross-check to existing persistence.test.ts tests: R10.3 "corrupt data is backed up once, before returning" and "invalid JSON is corrupt"; R10.4 "save failure returns ok false" and "retry writes the latest full state"; R10.6 "unknown pack ids fall back in place, one warning". R10.5 compaction is MISSING by decision (deferred after core-v1); its removedAt-optional half is covered by P8. The "after every change" half of R10.1 belongs to Task 12c. The property lives in src/core/persistence.property.test.ts. The generator makes shape-valid fields independently, with no relation between games and sessions, between endedAt and startedAt, or between deadline and issuedAt. activePackIds may be empty or hold duplicates. Optional keys (executable, steamAppId, removedAt) are omitted, never set to undefined, and comparisons use toStrictEqual. Strings are fc.string(), the empty string, and fc.string({ unit: 'binary' }). Coverage guards are temporary: each is proven once by a temporary generator edit and then removed, with no permanent tallies, so the permanent P8 count is 9 tests. Mutations are temporary edits to persistence.ts (and goals.ts for the isPositiveInteger boundary), saved to /tmp with cp and restored with cp and cmp; the same rule applies to temporary edits of the property test; nothing runs in parallel with a mutation or with verify. Schema-boundary mutations that make the schema stricter (nonnegative to positive on each instant, a tier literal removed, a maximum on ignoredReminders, isPositiveInteger > 0 to > 1) count toward the 18-of-20 detection, each with a guard that its boundary value is generated. Looser-schema mutations (dropping .int(), dropping .nonnegative(), widening tierSchema) are equivalent on valid data and are excluded from the count. A "run" is one `npx vitest --run src/core/persistence.property.test.ts -t "<test name>"` invocation (one fc.assert, default case count, fresh random seed, no numRuns); detection means at least 18 of 20 consecutive runs fail.

Task 12 note (identity): dispatch must store the arrays returned by the core functions by reference, not copies (applyGameSignal, addGame and the others return the SAME array for an ignored event); "changed" is decided by reference inequality of games, sessions, goals and reminderState before and after. 12g and 12h still store [...result.sessions]; change this, and the cast below, when 12.3d introduces the save-and-notify checks (and test that an ignored event neither saves nor notifies). getSnapshot copies on read, so internal references are safe.

Task 12 decisions: Task 12 is split into three spec tasks (a single label run holds 26 letters; 41 sub-steps were needed). Part 1 = Task 12 (12a-12m: state, dispatch, snapshot), Part 2 = Task 12.2 (12.2a-12.2l: tick, suspend, tier, reminders, outgoing events, advance), Part 3 = Task 12.3 (12.3a-12.3n: persistence, subscribers, evening integration tests, and one final cross-check that maps every requirement of Tasks 12, 12.2 and 12.3). Execution order: Task 12, 12.2, 12.3, then Task 12.1 (P11), then Task 14; Task 14 tags core-v1 only when all four are green. "Task 12c must test: the after-every-change half of R10.1" (and the same phrase in the Task 11.1 decisions) now refers to 12.3d. createEngine is async: `const engine = await createEngine({ clock, rng, storage, localTime, ids, config, knownPackIds, defaultPackId })`; the load and startup recovery finish before it returns, so there is no ready promise and no startup queue. rng is accepted and unused. One shared ids function serves games, sessions and reminders. Identity rule: see "Task 12 note (identity)" below (dispatch stores the arrays returned by the core functions by reference, and "changed" is decided by reference inequality). dispatch(event) and tick() return OutgoingEvent[] (Warning, TierChanged, ReminderIssued); warnings produced at startup (invalid config, corrupt load, missing pack) are in engine.startupEvents (read-only), config warnings first, then load warnings. No onEvent listener. Engine also exposes a read-only config. EngineConfig is merged with DEFAULT_ENGINE_CONFIG (120 s, 10 min); an invalid maxTickGapSeconds or ackWindowMinutes (not a positive finite number) falls back to its default with a startup Warning INVALID_CONFIG (fail soft). maxTickGapSeconds stays in seconds as a documented exception to the minutes rule in tech.md (R5.2 uses seconds). New events: ActivePacksChanged { activePackIds: string[] } (full replace) and NotificationSettingsChanged { settings: Partial<NotificationSettings> } (merged, so mute and disable stay independent). An ActivePacksChanged with an unknown id, an empty list or a duplicate id is ignored whole (MISSING_PACK for an unknown id, otherwise INVALID_EVENT), with no save. Non-boolean settings are rejected with INVALID_EVENT. Invalid GameAdded, GameRemoved, notification settings and an invalid clock value on tick all use INVALID_EVENT; a shared executable (trimmed, case-insensitive, library.ts findConflicts) adds the game and returns Warning EXECUTABLE_CONFLICT. The engine always emits ReminderIssued, even when notificationSettings.enabled is false; adapters honour notificationSettings. GameRemoved has no at: the engine uses clock.now() for removeGame and closeSessionsForGame in one dispatch. getSnapshot derives now, totals and continuousMinutes at clock.now() on every read; tier is evaluated only on tick (initial tier 0, so the first TierChanged has from 0); a snapshot is a deep copy, not frozen. Tick order: applyTickToSessions, observeRun, expireReminders, computeTier, issueReminder. Correction to the Task 9 finding on tick order: swapping observeRun and expireReminders leaves the same final state (observeRun resets ignoredReminders and pending whatever expireReminders did), so the order is a convention, not a behaviour, and no test can tell the two orders apart. Saves: after every state-changing dispatch and after every tick that changes sessions or reminderState, through a serialized write queue; ignored events do not save; a failed save never throws and the next change saves the latest full state. Subscribers are notified after every effective dispatch and after every valid tick, not after an ignored dispatch or an invalid-clock tick. fast-forward is a core export: advance(engine, clock, ms) in engine.ts ticks in steps of at most maxTickGapSeconds (final shorter step for the remainder), returns all outgoing events in order, and does nothing for ms that is not a positive integer; advance must receive the same clock object that createEngine received (otherwise the engine never sees the time move); the web shell will call it. Snapshot gains activePackIds and notificationSettings. 12a (types) and the design.md update (12m) have no runtime test, by decision (11a precedent).

Task 12.2 must test: advance never makes a step above maxTickGapSeconds, ends the clock at the target, and fires tier changes and reminders (R2.2, R11.4). Task 12.3 must test: a full evening has no duplicate tier per run (Task 9.1), recovery completes before createEngine resolves, save ordering under a slow earlier save, and startupEvents order. Task 12.1 (P11) runs after Task 12.3 and uses createEngine as built (async, dispatch/tick return events).

Task 12 note (save coalescing): the write queue serializes the engine state when each queued write runs, not when it is scheduled, so several changes made in one synchronous turn coalesce into fewer writes that each carry the latest full state. Tests that count saves or check crash recovery therefore settle after each change, as separate timer callbacks would. The first tick of a run saves because it records reminderState.runStart (observeRun), which is persisted.

Task 12 note (identity, resolved in 12.3d): dispatch stores the arrays and objects returned by the core functions by reference, including GameStarted and GameStopped; "changed" is decided by reference inequality of games, sessions, goals, reminderState, activePackIds and notificationSettings. The readonly casts stay because the type system still needs them. Known limitation: a GoalsChanged with equal goals and an ActivePacksChanged with an identical list build new objects, so they save and notify although nothing changed (a NotificationSettingsChanged with no provided field or only equal values is treated as ignored). This is harmless because saves are idempotent; the UI spec should avoid dispatching unchanged values. Every valid tick notifies subscribers by decision, so UI rendering should be throttled. Startup recovery is not saved until the next change; recovery gives the same result on every start.

Task 12.1 decisions: R11.1-R11.4 and R12.1-R12.2 are in range (R11.2 is in range, so the cross-check maps it; design.md Property 11's "Validates 2.2, 2.4" is covered too). The property is in src/core/engine.property.test.ts and is an fc.asyncProperty, because createEngine is async. The generated values are the operation list itself (fc.array of operation descriptors), so fast-check shrinks the list; R12.2 is met by the shrunk list, and "step index" in a failure message is the index in that (shrunk) list. Operation descriptors are abstract (a game is picked by index into engine A's snapshot, a reminder by index into A's unacknowledged reminders), and the driver resolves them at run time. Both engines get the same fixed `new SeededRng(42)` (rng is accepted and unused by the engine). The lockstep driver builds two engines from one factory: separate SimulatedClock, separate createMemoryStorage(), a fresh ids counter created inside the factory (never at module level), the same localTime and the same config. It attaches one subscribe listener to each engine and compares the recorded snapshot lists (R11.2). After every operation it awaits a private `settle` (setTimeout 0, as in engine.persistence.test.ts) so the serialized save queue finishes (tasks.md:213), then compares the returned OutgoingEvent lists and getSnapshot() with toStrictEqual. After each run it compares the two stored documents (storage.stored()). Operations: tick after a clock step dt (ms), advance(engine, clock, ms) with a small positive integer ms (covers R11.4), and the eight event types. dt classes: 0, gap-1, gap, gap+1 (gap = maxTickGapSeconds*1000 = 120000 ms; seconds convert to ms only inside the test), a small value, and multi-hour jumps. Events are valid (no INVALID_EVENT, INVALID_GOALS, MISSING_PACK, INVALID_CONFIG or EXECUTABLE_CONFLICT warning); `at` equals clock.now() except in a fixed fraction of about 1 in 8 events that carry `at` (GameStarted, GameStopped, ReminderAcknowledged), which get an out-of-order but valid `at` = now minus 1 to 60000 ms (design.md:270). Acknowledgments use only ids of reminders engine A issued and not yet acknowledged. No numRuns is set (default case count). A "run" of a mutation check is one `npx vitest --run src/core/engine.property.test.ts -t "<test name>"` invocation with a fresh seed; detection means at least 18 of 20 consecutive runs fail; unmutated guards must pass 20 of 20. Mutations are temporary edits saved with cp and restored with cp and cmp; nothing runs in parallel with a mutation or with verify. Hidden-state mutations model real engine state (a module-level variable that survives between createEngine calls), not bypasses of ids. No fixed-seed regression test: no counterexample exists yet, and R12.2 is proven by a control that shrinks a deliberate divergence to a one-operation list.
