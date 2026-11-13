import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { computeTotals, minutesInWindow, nextDayStart, perGameMinutes, toIntervals } from './totals';
import { fixedOffsetLocalTime } from './test-helpers';
import type { Game, Session } from './types';

const MS_PER_DAY = 86_400_000;
/** Instants within roughly 20 days of the epoch: enough to cross several midnights and a week boundary. */
const instantArb = fc.integer({ min: 0, max: 20 * MS_PER_DAY });
const gameIdArb = fc.constantFrom('a', 'b', 'c');
/** Whole-minute local offsets from UTC-12:00 to UTC+14:00. */
const offsetArb = fc.integer({ min: -720, max: 840 });
const games: Game[] = [];
/**
 * Float tolerance in minutes. Totals are ms sums divided by 60000 once, so a union and a
 * single-game value over the same intervals can differ by rounding noise; 1e-9 min is far
 * below any real difference (1 ms = ~1.7e-5 min).
 */
const EPS = 1e-9;

/**
 * Sessions that may be hostile but always finite (R4.5 does not cover NaN/Infinity):
 * endedAt before startedAt, zero-length, and still-open (endedAt null).
 */
const sessionArb: fc.Arbitrary<Session> = fc
  .record({
    id: fc.uuid(),
    gameId: gameIdArb,
    startedAt: instantArb,
    endedAt: fc.oneof(
      fc.constant(null),
      instantArb, // may land before startedAt
    ),
    sameInstant: fc.boolean(), // forces a zero-length session when true and the session is closed
  })
  .map(({ id, gameId, startedAt, endedAt, sameInstant }) => ({
    id,
    gameId,
    startedAt,
    endedAt: endedAt !== null && sameInstant ? startedAt : endedAt,
    lastSeenAt: startedAt,
  }));

describe('totals properties', () => {
  /** P4: no total is ever negative, for any session list, `now` and local offset. **Validates: Requirements 4.5** */
  it('P4: all totals are non-negative', () => {
    fc.assert(
      fc.property(fc.array(sessionArb, { maxLength: 20 }), instantArb, offsetArb, (sessions, now, offset) => {
        const totals = computeTotals(sessions, games, now, fixedOffsetLocalTime(offset));
        if (!(totals.todayMinutes >= 0)) return false; // `>= 0` is also false for NaN
        if (!(totals.weekMinutes >= 0)) return false;
        return Object.values(totals.perGame).every((m) => m >= 0);
      }),
    );
  });

  /**
   * P5: over one shared window the union total is >= every per-game total (lower bound only),
   * and computeTotals().todayMinutes is >= the largest perGame value. **Validates: Requirements 4.2**
   */
  it('P5: union total is >= each per-game total', () => {
    fc.assert(
      fc.property(
        fc.array(sessionArb, { maxLength: 20 }),
        instantArb,
        instantArb,
        instantArb,
        offsetArb,
        (sessions, now, a, b, offset) => {
          const w = { start: Math.min(a, b), end: Math.max(a, b) };
          const union = minutesInWindow(toIntervals(sessions, now), w);
          const perGame = perGameMinutes(sessions, now, w);
          for (const v of Object.values(perGame)) {
            if (!(union + EPS >= v)) return false; // `!(x >= y)` also fails on NaN
          }
          const t = computeTotals(sessions, [], now, fixedOffsetLocalTime(offset));
          const maxPerGame = Math.max(0, ...Object.values(t.perGame));
          return t.todayMinutes + EPS >= maxPerGame;
        },
      ),
    );
  });

  /**
   * P6: a closed session of at most 24h splits across at most two local days, and the minutes in
   * day 1 plus day 2 equal the session's own minutes. Fixed offsets cannot produce 23h/25h days,
   * so DST is deliberately not covered here. **Validates: Requirements 4.3**
   */
  it('P6: midnight split conserves the session minutes', () => {
    fc.assert(
      fc.property(instantArb, fc.integer({ min: 0, max: MS_PER_DAY }), offsetArb, (s, durationMs, offset) => {
        const localTime = fixedOffsetLocalTime(offset);
        const e = s + durationMs;
        const session: Session = { id: 'p6', gameId: 'a', startedAt: s, endedAt: e, lastSeenAt: s };
        const iv = toIntervals([session], e);
        const m = nextDayStart(s, localTime);
        const whole = durationMs / 60_000;
        const day1 = minutesInWindow(iv, { start: localTime.dayStart(s), end: m });
        const day2 = minutesInWindow(iv, { start: m, end: nextDayStart(m, localTime) });
        return Math.abs(day1 + day2 - whole) <= EPS; // false for NaN
      }),
    );
  });
});
