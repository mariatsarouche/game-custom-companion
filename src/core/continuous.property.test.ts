import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { computeContinuousMinutes } from './continuous';
import type { Session } from './types';

const MS_PER_DAY = 86_400_000;
const MS_PER_MINUTE = 60_000;
/** Instants within roughly 20 days of the epoch. */
const instantArb = fc.integer({ min: 0, max: 20 * MS_PER_DAY });
const gameIdArb = fc.constantFrom('a', 'b', 'c');
/** Break length in whole minutes. */
const breakMinutesArb = fc.integer({ min: 1, max: 240 });
/** Zero about half the time, so `now - lastEnd === breakMs` (the exact boundary) is exercised. */
const extraMsArb = fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 3_600_000 }));

/** Valid, closed sessions: endedAt >= startedAt (zero-length allowed). */
const validClosedSessionArb: fc.Arbitrary<Session> = fc
  .record({
    id: fc.uuid(),
    gameId: gameIdArb,
    startedAt: instantArb,
    durationMs: fc.integer({ min: 0, max: MS_PER_DAY }),
  })
  .map(({ id, gameId, startedAt, durationMs }) => ({
    id,
    gameId,
    startedAt,
    endedAt: startedAt + durationMs,
    lastSeenAt: startedAt,
  }));

/**
 * Hostile but finite, closed sessions: endedAt may be before startedAt, zero-length when
 * sameInstant is true, overlapping (instants share one 20-day range), across games a/b/c.
 */
const hostileClosedSessionArb: fc.Arbitrary<Session> = fc
  .record({
    id: fc.uuid(),
    gameId: gameIdArb,
    startedAt: instantArb,
    endedAt: instantArb, // may land before startedAt
    sameInstant: fc.boolean(),
  })
  .map(({ id, gameId, startedAt, endedAt, sameInstant }) => ({
    id,
    gameId,
    startedAt,
    endedAt: sameInstant ? startedAt : endedAt,
    lastSeenAt: startedAt,
  }));

describe('continuous properties', () => {
  /**
   * P3: once the trailing idle time since the latest end is at least breakMinutes, continuous
   * play is exactly 0, for any valid closed sessions across games. **Validates: Requirements 7.1**
   */
  it('P3: continuous play is 0 once the idle gap reaches the break length', () => {
    fc.assert(
      fc.property(
        fc.array(validClosedSessionArb, { minLength: 1, maxLength: 20 }),
        breakMinutesArb,
        extraMsArb,
        (sessions, breakMinutes, extraMs) => {
          const maxEnd = Math.max(...sessions.map((s) => s.endedAt ?? s.startedAt));
          const now = maxEnd + breakMinutes * MS_PER_MINUTE + extraMs;
          return computeContinuousMinutes(sessions, now, breakMinutes) === 0;
        },
      ),
    );
  });

  /**
   * P3 (hostile input): with inverted, zero-length, overlapping and multi-game sessions, `now`
   * at or after (latest instant of any start or end) + breakMinutes still gives exactly 0.
   * **Validates: Requirements 7.1**
   */
  it('P3: continuous play is 0 after a break for hostile sessions', () => {
    fc.assert(
      fc.property(
        fc.array(hostileClosedSessionArb, { minLength: 1, maxLength: 20 }),
        breakMinutesArb,
        extraMsArb,
        (sessions, breakMinutes, extraMs) => {
          const latest = Math.max(...sessions.flatMap((s) => [s.startedAt, s.endedAt ?? s.startedAt]));
          const now = latest + breakMinutes * MS_PER_MINUTE + extraMs;
          return computeContinuousMinutes(sessions, now, breakMinutes) === 0;
        },
      ),
    );
  });

  /**
   * Control: one closed session (start < end) with idle of 1 ms up to breakMs - 1 ms before `now`
   * is not a break, so the run spans start to `now` exactly. **Validates: Requirements 7.1**
   */
  it('control: idle shorter than the break keeps the run from start to now', () => {
    fc.assert(
      fc.property(
        instantArb,
        fc.integer({ min: 1, max: MS_PER_DAY }),
        breakMinutesArb.chain((breakMinutes) =>
          fc.integer({ min: 1, max: breakMinutes * MS_PER_MINUTE - 1 }).map((idleMs) => ({ breakMinutes, idleMs })),
        ),
        (start, durationMs, { breakMinutes, idleMs }) => {
          const end = start + durationMs;
          const now = end + idleMs;
          const session: Session = { id: 's', gameId: 'a', startedAt: start, endedAt: end, lastSeenAt: end };
          expect(computeContinuousMinutes([session], now, breakMinutes)).toBe((now - start) / MS_PER_MINUTE);
        },
      ),
    );
  });

  /**
   * Control: one open session started strictly before `now` is never a break, for any
   * breakMinutes, so the run is start to `now` exactly. **Validates: Requirements 7.1**
   */
  it('control: an open session is never a break', () => {
    fc.assert(
      fc.property(
        instantArb,
        fc.integer({ min: 1, max: 30 * MS_PER_DAY }),
        breakMinutesArb,
        (s, elapsedMs, breakMinutes) => {
          const now = s + elapsedMs;
          const session: Session = { id: 's', gameId: 'a', startedAt: s, endedAt: null, lastSeenAt: s };
          expect(computeContinuousMinutes([session], now, breakMinutes)).toBe((now - s) / MS_PER_MINUTE);
        },
      ),
    );
  });
});
