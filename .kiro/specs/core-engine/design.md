# Design Document

## Overview
`src/core` is a deterministic state machine. Inputs are events and clock ticks. Outputs are an immutable
snapshot plus outgoing events. All side effects (storage, notifications, process detection) are behind ports.

## Architecture

```
ProcessWatcher (port) --GameStarted/GameStopped--> engine.dispatch()
Clock (port) ------------------------------------> engine.tick()
                                    engine --> snapshot (subscribe)
                                    engine --> outgoing events (ReminderIssued, TierChanged, Warning)
                                    engine <-> Storage (port)
```

## Data Models

```ts
export type Ms = number; // ms since Unix epoch, UTC

export interface Clock { now(): Ms }

export type GameSource = 'manual' | 'steam';
export interface Game {
  id: string;
  name: string;
  source: GameSource;
  executable?: string;   // required for manual games
  steamAppId?: number;   // required for steam games
  removedAt?: Ms;        // set when archived by removal
}

export interface Session {
  id: string;
  gameId: string;
  startedAt: Ms;
  endedAt: Ms | null;    // null while open
  lastSeenAt: Ms;        // heartbeat, used for crash/suspend recovery
}

export interface Goals {
  dailyLimitMinutes: number;
  maxContinuousMinutes: number;
  breakMinutes: number;
}

export interface EngineConfig {
  // engine tuning knobs, NOT user-facing Goals
  maxTickGapSeconds: number;   // default 120
  ackWindowMinutes: number;    // default 10
  // escalation thresholds live in ESCALATION_CONFIG below
}

export type Tier = 0 | 1 | 2; // 0 spooky, 1 scary, 2 nightmare

export type EngineEvent =
  | { type: 'GameStarted'; gameId: string; at: Ms }
  | { type: 'GameStopped'; gameId: string; at: Ms }
  | { type: 'ReminderAcknowledged'; reminderId: string; at: Ms }
  | { type: 'GoalsChanged'; goals: Goals }
  | { type: 'GameAdded'; game: Omit<Game, 'id'> }
  | { type: 'GameRemoved'; gameId: string };

export type OutgoingEvent =
  | { type: 'ReminderIssued'; reminderId: string; tier: Tier; at: Ms }
  | { type: 'TierChanged'; from: Tier; to: Tier; at: Ms }
  | { type: 'Warning'; code: string; message: string };

export interface Snapshot {
  now: Ms;
  games: Game[];
  openSessions: Session[];
  totals: { todayMinutes: number; weekMinutes: number; perGame: Record<string, number> };
  continuousMinutes: number;
  tier: Tier;
  ignoredReminders: number;
  goals: Goals;
}
```

## Components and Interfaces

Ports (interfaces only): `Storage` (`load(): Promise<string | null>`, `save(data: string): Promise<void>`,
`backup(data: string): Promise<void>`), `LocalTime` (`dayStart(t: Ms): Ms`, `weekStart(t: Ms): Ms`),
plus the `Clock` above. Engine tuning values (`maxTickGapSeconds`, `ackWindowMinutes`) live in an `EngineConfig` object passed to `createEngine`, kept separate from user-facing `Goals`. Randomness uses a seedable `Rng` (`next(): number`) defined in `src/core/rng.ts`
with a deterministic implementation, so core stays pure and reproducible.

`GameRemoved` calls `removeGame(library, id, at)` and `closeSessionsForGame(sessions, id, at)` in the same dispatch.

## Key algorithms

### Play intervals and totals (R4)
1. Convert all sessions to intervals `[startedAt, endedAt ?? now]`.
2. For the overall total, sort and merge overlapping or touching intervals (union).
3. For each day, clip merged intervals to `[dayStart, nextDayStart)` and sum. Midnight splitting falls out of clipping.
4. Per-game totals use each game's own intervals without merging with other games.
5. Clamp every interval so `end >= start`; negative durations become 0.

### Continuous play and breaks (R7)
1. Take merged intervals sorted by start.
2. Walk backward from the most recent interval: if the gap to the previous interval is `< breakMinutes`, they belong to the same run.
3. If no game is running and `now - lastEnd >= breakMinutes`, continuous = 0.
4. Otherwise continuous = `now - runStart` (wall-clock since the start of the current run).

### Tier (R8)
```ts
export const ESCALATION_CONFIG = {
  tier1Ratio: 0.75,   // r >= 0.75 -> at least scary
  tier2Ratio: 1.0,    // r >= 1.0  -> nightmare
  ignoreBumpAt: 2,    // ignoredReminders >= 2 bumps the tier by one
  maxTier: 2 as Tier,
};

export function computeTier(
  input: { continuousMinutes: number; todayMinutes: number; ignoredReminders: number },
  goals: Goals,
): Tier {
  const r = Math.max(
    input.continuousMinutes / goals.maxContinuousMinutes,
    input.todayMinutes / goals.dailyLimitMinutes,
  );
  let tier: Tier = r < ESCALATION_CONFIG.tier1Ratio ? 0 : r < ESCALATION_CONFIG.tier2Ratio ? 1 : 2;
  if (tier >= 1 && input.ignoredReminders >= ESCALATION_CONFIG.ignoreBumpAt) {
    tier = Math.min(ESCALATION_CONFIG.maxTier, (tier + 1) as Tier) as Tier;
  }
  return tier;
}
```
Thresholds and the ignore bump live in `ESCALATION_CONFIG` so they are easy to tune. The mapping matches
the placeholder rule in `tech.md` (under 75% = spooky, 75-100% = scary, at/over the limit = nightmare).
The `ignoredReminders` value fed in comes from prior ticks, so the current tier never depends on a
reminder emitted on the same tick (no circularity). A break resets continuous play and ignored reminders, but today's total still feeds `r`, so the tier can stay at nightmare after a break if the daily limit is already exceeded (intended).

### Suspend and crash recovery (R5)
- On every `tick()`: if `now - lastTickAt > maxTickGapSeconds`, close all open sessions at their `lastSeenAt` (no gap time counted), then let the process watcher re-announce running games, which opens fresh sessions.
- On startup: any session with `endedAt === null` is closed at `lastSeenAt`.

### Reminders (R9)
- Keep `lastReminderTier` for the current continuous run. When the computed tier is greater than `lastReminderTier` and a game is running, emit `ReminderIssued`, store it as pending with a deadline of `at + ackWindowMinutes`.
- On each tick, pending reminders past their deadline become ignored: `ignoredReminders += 1`.
- A detected break resets `lastReminderTier = 0` and `ignoredReminders = 0`.

### Persistence (R10)
- Saved as one JSON document with `schemaVersion`. Validate with zod on load.
- The document holds: library, goals, active pack ids, notification settings, sessions, reminder state.
- Write atomically at the adapter level (write temp file, then rename in Electron; single key in web).
- On invalid data: call `Storage.backup(raw)`, start with defaults, emit `Warning('STORAGE_CORRUPT')`.
- A reference to a missing or renamed pack id falls back to a default pack, emit `Warning('MISSING_PACK')`.
- Sessions older than 90 days are folded into a `dailyTotals` map.
- The same 90-day compaction (Task 11) drops removed games (`removedAt` set) that have no remaining sessions.
- The library keeps removed games. `activeGames(library)` returns the games without `removedAt`, and conflict checks, process watching and the UI use it.

## Error handling
| Situation | Behavior |
|---|---|
| Event for unknown game | Ignore, emit `Warning('UNKNOWN_GAME')` |
| Event with an invalid timestamp | Ignore, return the same sessions, `Warning('INVALID_EVENT')` |
| Generated session id already exists | Do not open, `Warning('ID_COLLISION')` |
| Start for a removed game | Ignore, `Warning('UNKNOWN_GAME')` |
| Stop for a removed game | Close its open session without a warning; if none is open, `Warning('UNKNOWN_GAME')` |
| Re-add matching a removed game | Return `MATCHES_REMOVED` with the removed game, no new game |
| Duplicate start/stop | Ignore (idempotent) |
| Invalid goals | Reject, keep previous, emit `Warning('INVALID_GOALS')` |
| Corrupt saved data | Backup, defaults, `Warning('STORAGE_CORRUPT')` |
| Missing/renamed pack id | Fall back to default pack, `Warning('MISSING_PACK')` |
| Save failure | Keep in memory, retry on next change |
| Tick gap too large | Treat as suspend (R5) |

## Testing Strategy
Unit tests cover the algorithms with fixed examples (every threshold boundary, midnight crossing,
suspend/resume, crash recovery, corrupt data, save failure). Property-based tests (fast-check) generate
random event sequences with a simulated clock and a seeded `Rng`. Tests live next to the code as
`*.test.ts` and `*.property.test.ts`. When a property fails, its shrunk counterexample is added as a
regular unit test.

## Correctness Properties
The following invariants are each verified by a fast-check property test:

### Property 1: Tier range
`computeTier` always returns 0, 1, or 2.
**Validates: Requirements 8.1**

### Property 2: Tier monotonic (no break)
Within a single continuous run (no break occurs), increasing continuous minutes, today's minutes, or ignored reminders never lowers the tier.
**Validates: Requirements 8.6**

### Property 3: Break reset
After a gap of at least `breakMinutes` with no game running, continuous minutes are 0.
**Validates: Requirements 7.1**

### Property 4: Non-negative totals
All totals are >= 0 for any event order (including out-of-order and duplicate events).
**Validates: Requirements 4.5**

### Property 5: Union bound
The overall total is >= the largest per-game total (lower bound; the upper bound against the sum of per-game totals is not asserted because per-game and overall totals may be clipped to different windows).
**Validates: Requirements 4.2**

### Property 6: Midnight conservation
Splitting a session at midnight never changes its total minutes (day1 + day2 = whole).
**Validates: Requirements 4.3**

### Property 7: Idempotence
Dispatching the same start (or stop) event twice gives the same snapshot as once.
**Validates: Requirements 3.3, 3.4**

### Property 8: Persistence round-trip
`load(save(state))` equals the original state.
**Validates: Requirements 10.1, 10.2**

### Property 9: Suspend safety
A tick gap greater than the limit never adds the gap to any total.
**Validates: Requirements 5.2**

### Property 10: Reminder uniqueness
Within one continuous run, each tier triggers at most one `ReminderIssued`.
**Validates: Requirements 9.5**

### Property 11: Determinism
Running the same event sequence twice with the same clock and seed gives identical snapshots.
**Validates: Requirements 2.2, 2.4**

Helpers: arbitraries for `Game`, `Goals` (positive integers), and event sequences with non-decreasing and
occasionally out-of-order timestamps.
