# Requirements Document

## Introduction
The core engine is the pure TypeScript heart of gameCustomCompanion. It manages the game library,
turns "game started / stopped" signals into sessions, computes play totals, decides the escalation tier
(0 to 2), issues reminders, and persists its state. It must behave identically in the web demo
(simulated clock) and the Electron app (real clock).

All requirements use the pattern: WHEN <event> THE SYSTEM SHALL <behavior>.

## Glossary
- **Game**: an entry in the local library, with a source (`manual` or `steam`).
- **Removed game**: a game the user removed. It stays in the library with `removedAt` set (archived),
  keeps its id and its sessions, and is excluded from active games.
- **Session**: one continuous run of one game, from start to stop.
- **Play interval**: a time span during which at least one game was running (overlaps are merged).
- **Break**: a gap with no game running that lasts at least `breakMinutes`.
- **Continuous play**: minutes of play since the last break, with gaps shorter than `breakMinutes` counted as play.
- **Tier**: escalation level, one of three: 0 (spooky), 1 (scary), 2 (nightmare). "Reminder" is the
  core's internal event; "notification" is the user-facing term for how a reminder is presented.

---

## Requirements

### R1: Game library
**User story:** As a player, I want to add and manage games, so that the ghost knows what I play.

1. WHEN the user adds a manual game with a non-empty name and an executable name THE SYSTEM SHALL store it with a unique id and source `manual`.
2. WHEN the user adds a manual game with an empty name or empty executable THE SYSTEM SHALL reject it with a validation error and leave the library unchanged.
3. WHEN the user edits a game THE SYSTEM SHALL update the library and keep that game's past sessions in the history.
   IF the game is removed THEN THE SYSTEM SHALL reject the edit.
   WHEN the user removes a game THE SYSTEM SHALL archive it (set `removedAt`) instead of deleting it, and keep its past sessions in the history.
4. WHEN a game with source `steam` is added with a valid positive `steamAppId` THE SYSTEM SHALL store it and treat it like any other game for tracking.
   IF the `steamAppId` is missing or not a positive integer THEN THE SYSTEM SHALL reject it with a validation error and leave the library unchanged.
5. IF two active games share the same executable name (compared trimmed and case-insensitively) THEN THE SYSTEM SHALL still keep them as separate entries and report the conflict to the caller. Removed games are ignored in this check.
6. WHEN the user adds a game that matches a removed game (same executable, or same `steamAppId`) and no active game matches THE SYSTEM SHALL NOT create a new game or consume an id, and SHALL return a `MATCHES_REMOVED` result containing the removed game (the most recently removed one if several match).
   IF an active game also matches THEN THE SYSTEM SHALL add the game normally and report the conflict as in R1.5, ignoring the removed match.
7. WHEN the user restores a removed game, with optional edits, THE SYSTEM SHALL clear `removedAt`, keep the same id so past sessions reattach, ignore any `id` or `removedAt` in the edits, validate the edited game as a whole, and report conflicts against active games only.
   IF the game is active, the id is unknown, or the edits are invalid THEN THE SYSTEM SHALL return an error and the game SHALL stay removed.

### R2: Deterministic time and randomness
**User story:** As a developer, I want all time and randomness to come from injectable sources, so that tests and the web demo can control them.

1. THE SYSTEM SHALL read the current time only through a `Clock` interface.
2. WHEN a simulated clock is advanced by N milliseconds THE SYSTEM SHALL behave as if N milliseconds of real time had passed, including firing any tier changes and reminders that would occur.
3. THE SYSTEM SHALL NOT call `Date.now()`, `new Date()`, or `Math.random()` inside `src/core` except SystemClock in clock.ts.
4. THE SYSTEM SHALL obtain randomness only through a seedable `Rng` interface (`src/core/rng.ts`) so that runs are reproducible.
5. THE SYSTEM SHALL keep engine tuning values (`maxTickGapSeconds`, `ackWindowMinutes`) in a separate `EngineConfig` object, distinct from user-facing `Goals`, so the settings UI exposes only `Goals`. Escalation thresholds live in `ESCALATION_CONFIG`.


### R3: Sessions from game signals
**User story:** As a player, I want my play tracked automatically, so that I do not have to start timers.

1. WHEN a `GameStarted` event arrives for a known game that has no open session THE SYSTEM SHALL open a session at the event time.
2. WHEN a `GameStopped` event arrives for a game with an open session THE SYSTEM SHALL close the session at the event time.
3. WHEN a `GameStarted` event arrives for a game that already has an open session THE SYSTEM SHALL ignore it (idempotent).
4. WHEN a `GameStopped` event arrives for a game with no open session THE SYSTEM SHALL ignore it.
5. WHEN a `GameStarted` event arrives for an unknown or removed game THE SYSTEM SHALL ignore it and report a non-fatal `UNKNOWN_GAME` warning.
   WHEN a `GameStopped` event arrives for an unknown or removed game THE SYSTEM SHALL close its open session if it has one, without a warning, and otherwise ignore it with an `UNKNOWN_GAME` warning.
6. WHEN two or more games run at the same time THE SYSTEM SHALL keep a separate session per game.
7. WHEN a game is removed from the library THE SYSTEM SHALL close its open sessions at the removal time and keep the sessions.
8. WHEN an event has a timestamp that is not a non-negative integer THE SYSTEM SHALL ignore it, leave the sessions unchanged, and report an `INVALID_EVENT` warning.
9. WHEN a generated session id already exists THE SYSTEM SHALL NOT open the session and SHALL report an `ID_COLLISION` warning.
10. WHEN a `GameStopped` time is earlier than the session start THE SYSTEM SHALL close the session at its start time.

### R4: Play totals
**User story:** As a player, I want to see how much I played today and this week.

1. THE SYSTEM SHALL compute total play minutes for today, this week, and per game.
2. WHEN sessions overlap in time THE SYSTEM SHALL count the overlapping time once in the overall total (union of intervals) and fully in each game's own total.
3. WHEN a session crosses local midnight THE SYSTEM SHALL split its minutes between the two days.
4. THE SYSTEM SHALL determine day and week boundaries with an injectable local-time function (so tests do not depend on the machine timezone). A week starts on Monday (local time).
5. THE SYSTEM SHALL never return a negative total, whatever order events arrive in.
6. THE SYSTEM SHALL include the time of a still-open session up to the current clock time.
7. THE SYSTEM SHALL include sessions of removed games in the day and week totals, and in per-game totals.

### R5: Suspend and crash recovery
**User story:** As a player, I want my totals to stay correct if my computer sleeps or the app crashes.

1. WHILE a session is open THE SYSTEM SHALL record a heartbeat time on every tick.
2. WHEN the gap between two ticks exceeds `maxTickGapSeconds` (default 120) THE SYSTEM SHALL treat the machine as suspended, close open sessions at the last heartbeat, and not count the gap as play.
3. WHEN the engine starts and finds sessions that were left open THE SYSTEM SHALL close them at their last heartbeat.
4. WHEN a game is still running after recovery THE SYSTEM SHALL open a new session for it from the current time.

### R6: Goals
**User story:** As a player, I want to set limits that fit my life.

1. THE SYSTEM SHALL support goals `dailyLimitMinutes`, `maxContinuousMinutes`, and `breakMinutes`, each a positive integer.
2. WHEN goals are missing THE SYSTEM SHALL use defaults (daily 240, continuous 120, break 10).
3. WHEN the user submits an invalid goal (zero, negative, non-integer) THE SYSTEM SHALL reject it and keep the previous goals.

### R7: Continuous play and breaks
**User story:** As a player, I want the ghost to calm down when I take a real break.

1. WHEN no game has been running for at least `breakMinutes` THE SYSTEM SHALL reset continuous play to zero.
2. WHEN the gap between two play intervals is shorter than `breakMinutes` THE SYSTEM SHALL count the gap as part of the same continuous play.
3. WHILE a game is running THE SYSTEM SHALL report continuous play as the minutes since the start of the current continuous run.

### R8: Escalation tier
**User story:** As a player, I want the ghost to get scarier the longer I overplay.

1. THE SYSTEM SHALL compute the tier with a pure function `computeTier(input, goals)` that returns an integer from 0 to 2 (0 spooky, 1 scary, 2 nightmare).
2. THE SYSTEM SHALL define the pressure ratio `r = max(continuousMinutes / maxContinuousMinutes, todayMinutes / dailyLimitMinutes)`.
3. THE SYSTEM SHALL map the ratio to a base tier: `r < 0.75` gives 0; `0.75 <= r < 1` gives 1; `r >= 1` gives 2.
4. WHEN `ignoredReminders` is 2 or more and the base tier is at least 1 THE SYSTEM SHALL raise the tier by one, up to a maximum of 2.
5. WHEN no game is running THE SYSTEM SHALL compute the tier from continuous play of zero, so only the daily total can keep the tier above 0. (Intentional: a short break resets continuous-play pressure, but if today's total already exceeds the daily limit the tier can remain at nightmare until the day rolls over.)
6. WHILE no break occurs THE SYSTEM SHALL never decrease the tier as continuous play, today's minutes, and ignored reminders grow. (A break legitimately lowers the tier by resetting continuous play and ignored reminders.)

### R9: Reminders
**User story:** As a player, I want a nudge at the right moments, and I want the ghost to notice if I ignore it.

1. WHEN the tier rises to a higher value while a game is running THE SYSTEM SHALL emit a `ReminderIssued` event with the new tier.
2. WHEN the user acknowledges a reminder (for example "taking a break") THE SYSTEM SHALL mark it acknowledged.
3. WHEN a reminder is not acknowledged within `ackWindowMinutes` (default 10) THE SYSTEM SHALL count it as ignored and increase `ignoredReminders`.
4. WHEN a break is detected THE SYSTEM SHALL reset `ignoredReminders` to zero.
5. THE SYSTEM SHALL NOT emit the same tier reminder twice within one continuous run.

### R10: Persistence
**User story:** As a player, I want my library, goals, and history to survive restarts.

1. THE SYSTEM SHALL save the library, goals, active pack ids, notification settings, sessions, and reminder state through a `Storage` interface after every change that affects them.
2. THE SYSTEM SHALL include a `schemaVersion` in saved data and validate it with a schema on load.
3. IF saved data is corrupt or invalid THEN THE SYSTEM SHALL keep a backup copy of it, start with defaults, and report a non-fatal warning.
4. IF saving fails THEN THE SYSTEM SHALL keep running in memory and retry on the next change.
5. THE SYSTEM SHALL keep history bounded: sessions older than 90 days are summarised into daily totals.
   The same compaction SHALL drop removed games that have no remaining sessions. Saved data keeps removed games, and `removedAt` is optional in the schema.
6. IF saved data references a missing or renamed pack id THEN THE SYSTEM SHALL fall back to a default pack and keep running.

### R11: Engine interface and demo support
**User story:** As a developer, I want one small interface that both the web demo and Electron use.

1. THE SYSTEM SHALL expose `dispatch(event)`, `tick()`, `getSnapshot()`, and `subscribe(listener)`.
2. WHEN state changes THE SYSTEM SHALL notify subscribers with a new immutable snapshot.
3. THE SYSTEM SHALL emit outgoing events (`ReminderIssued`, `TierChanged`, `Warning`) that adapters can turn into notifications and sounds.
4. WHEN used with a simulated clock THE SYSTEM SHALL support fast-forwarding hours of play in a single call without real waiting.

### R12: Property-based testing
**User story:** As a developer, I want properties checked over thousands of random event sequences, so that edge cases are caught.

1. THE SYSTEM SHALL have property-based tests (fast-check) for the properties listed in the design document.
2. WHEN a property test fails THE SYSTEM SHALL provide a minimal shrunk counterexample, which the developer adds as a regular unit test.
