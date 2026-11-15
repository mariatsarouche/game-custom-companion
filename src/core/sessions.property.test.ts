import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { applyGameSignal, applyTickToSessions, type GameSignal } from './sessions';
import { fixedOffsetLocalTime } from './test-helpers';
import { computeTotals } from './totals';
import type { Game, Session } from './types';

const games: Game[] = [
  { id: 'a', name: 'A', source: 'manual', executable: 'a.exe' },
  { id: 'b', name: 'B', source: 'manual', executable: 'b.exe' },
  { id: 'r', name: 'R', source: 'manual', executable: 'r.exe', removedAt: 1 },
];

const typeArb = fc.constantFrom('GameStarted' as const, 'GameStopped' as const);
const gameIdArb = fc.constantFrom('a', 'b', 'r', 'unknown');

/** Valid timestamps only: non-negative integers. */
const validAtArb = fc.integer({ min: 0, max: 1_000_000 });

/** Valid and hostile timestamps: NaN, +-Infinity, negatives, floats, huge values. */
const wildAtArb: fc.Arbitrary<number> = fc.oneof(
  validAtArb,
  fc.double({ noNaN: false }),
  fc.integer({ min: -1_000_000, max: -1 }),
  fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.MAX_SAFE_INTEGER),
);

const signalArb: fc.Arbitrary<GameSignal> = fc.record({ type: typeArb, gameId: gameIdArb, at: validAtArb });
const wildSignalArb: fc.Arbitrary<GameSignal> = fc.record({ type: typeArb, gameId: gameIdArb, at: wildAtArb });

function run(events: readonly GameSignal[]): readonly Session[] {
  let n = 0;
  const ids = () => `s${++n}`;
  let sessions: readonly Session[] = [];
  for (const e of events) sessions = applyGameSignal(sessions, games, e, ids).sessions;
  return sessions;
}

const MS_PER_DAY = 86_400_000;
const MS_PER_MINUTE = 60_000;

const offsetArb = fc.constantFrom(-300, 0, 120);
const limitArb = fc.constantFrom(1, 2, 60, 120);
const deltaArb = fc.oneof(fc.constantFrom(0, 1, 59_999, 60_000), fc.integer({ min: 0, max: 3_600_000 }));

/** Gaps between ticks in ms, clustered around the suspend limit. Constants come first. */
function gapArb(limitMs: number): fc.Arbitrary<number> {
  return fc.oneof(
    { weight: 3, arbitrary: fc.constant(limitMs - 1) },
    { weight: 3, arbitrary: fc.constant(limitMs) },
    { weight: 3, arbitrary: fc.constant(limitMs + 1) },
    { weight: 2, arbitrary: fc.constant(limitMs + 2) },
    { weight: 2, arbitrary: fc.integer({ min: 1, max: limitMs - 1 }) },
    { weight: 2, arbitrary: fc.integer({ min: limitMs + 3, max: 2 * MS_PER_DAY }) },
  );
}

interface Scenario {
  offset: number;
  limit: number;
  t0: number;
  gaps: number[];
}

const scenarioArb: fc.Arbitrary<Scenario> = fc
  .record({ offset: offsetArb, limit: limitArb, k: fc.integer({ min: 1, max: 1000 }), delta: deltaArb })
  .chain(({ offset, limit, k, delta }) =>
    fc.array(gapArb(limit * 1000), { minLength: 1, maxLength: 12 }).map((gaps) => ({
      offset,
      limit,
      t0: k * MS_PER_DAY - offset * MS_PER_MINUTE - delta,
      gaps,
    })),
  );

/** Like scenarioArb, but one gap above the limit is always inserted, so at least one suspend happens. */
const suspendScenarioArb: fc.Arbitrary<Scenario> = fc
  .tuple(scenarioArb, fc.nat({ max: 1_000 }), fc.integer({ min: 0, max: 2 * MS_PER_DAY }))
  .chain(([sc, pos, extra]) => {
    const above = sc.limit * 1000 + 1 + extra;
    const at = pos % (sc.gaps.length + 1);
    return fc.constant({ ...sc, gaps: [...sc.gaps.slice(0, at), above, ...sc.gaps.slice(at)] });
  });

/** Liveness scenario: only gaps at or below the limit, so no tick is a suspend. */
const liveScenarioArb: fc.Arbitrary<Scenario> = fc
  .record({ offset: offsetArb, limit: limitArb, k: fc.integer({ min: 1, max: 1000 }), delta: deltaArb })
  .chain(({ offset, limit, k, delta }) => {
    const limitMs = limit * 1000;
    const gap = fc.oneof(
      fc.constant(limitMs - 1),
      fc.constant(limitMs),
      fc.constant(1),
      fc.integer({ min: 1, max: limitMs - 1 }),
    );
    return fc.array(gap, { minLength: 1, maxLength: 12 }).map((gaps) => ({
      offset,
      limit,
      t0: k * MS_PER_DAY - offset * MS_PER_MINUTE - delta,
      gaps,
    }));
  });

/** Hand oracle: length in ms of [from, to) inside [start, start + length). */
function overlapMs(from: number, to: number, start: number, length: number): number {
  return Math.max(0, Math.min(to, start + length) - Math.max(from, start));
}

/** One tick of the shared driver. */
interface TickStep {
  last: number;
  now: number;
  gap: number;
  suspended: boolean;
  before: readonly Session[];
  after: readonly Session[];
  warnings: readonly unknown[];
  /** Counted segments [from, to) up to and including this tick (hand-built). */
  counted: ReadonlyArray<readonly [number, number]>;
}

/**
 * Runs the scenario: game "a" starts at t0, then one tick per gap. After a
 * suspend the driver reopens "a" at `now` only to keep the scenario going.
 * Calls `onTick` with the sessions right after applyTickToSessions.
 */
function drive(sc: Scenario, onTick: (step: TickStep) => void): void {
  let n = 0;
  const ids = () => `s${++n}`;
  const limitMs = sc.limit * 1000;
  let sessions: readonly Session[] = applyGameSignal(
    [],
    games,
    { type: 'GameStarted', gameId: 'a', at: sc.t0 },
    ids,
  ).sessions;
  let last = sc.t0;
  const counted: Array<readonly [number, number]> = [];
  for (const gap of sc.gaps) {
    const now = last + gap;
    const before = sessions;
    const r = applyTickToSessions(before, last, now, sc.limit);
    if (gap <= limitMs) counted.push([last, now]);
    onTick({
      last,
      now,
      gap,
      suspended: r.suspended,
      before,
      after: r.sessions,
      warnings: r.warnings,
      counted: [...counted],
    });
    sessions = r.suspended
      ? applyGameSignal(r.sessions, games, { type: 'GameStarted', gameId: 'a', at: now }, ids).sessions
      : r.sessions;
    last = now;
  }
}

/** Hand-computed expected minutes for the day and the week containing `now`. */
function expectedMinutes(step: TickStep, offset: number): { day: number; week: number } {
  const off = offset * MS_PER_MINUTE;
  const d = Math.floor((step.now + off) / MS_PER_DAY);
  const dayStart = d * MS_PER_DAY - off;
  const wd = (((d + 3) % 7) + 7) % 7;
  const weekStart = (d - wd) * MS_PER_DAY - off;
  let dayMs = 0;
  let weekMs = 0;
  for (const [from, to] of step.counted) {
    dayMs += overlapMs(from, to, dayStart, MS_PER_DAY);
    weekMs += overlapMs(from, to, weekStart, 7 * MS_PER_DAY);
  }
  return { day: dayMs / MS_PER_MINUTE, week: weekMs / MS_PER_MINUTE };
}

const isCleanTime = (t: number) => Number.isInteger(t) && t >= 0;

describe('sessions properties', () => {
  /** P7: dispatching the same start/stop twice equals once (generators include a removed game: R3.5, R3.7). **Validates: Requirements 3.3, 3.4** */
  it('P7: duplicate events are idempotent', () => {
    fc.assert(
      fc.property(fc.array(signalArb, { maxLength: 20 }), signalArb, (prefix, event) => {
        const once = run([...prefix, event]);
        const twice = run([...prefix, event, event]);
        // Same signal repeated at the same instant must change nothing.
        return JSON.stringify(once) === JSON.stringify(twice);
      }),
    );
  });

  /**
   * P7 (later duplicate): the same signal for the same game arriving at a
   * later time changes nothing. This holds for every case: after the first
   * event a start leaves the game open (a later start is a duplicate) and a
   * stop leaves it closed or never opened (a later stop has nothing to close).
   * Unknown games warn and are ignored both times. Ignored events consume no
   * ids, so the id sequence stays identical.
   * **Validates: Requirements 3.3, 3.4**
   */
  it('P7: a duplicate arriving at a later time is ignored', () => {
    fc.assert(
      fc.property(
        fc.array(signalArb, { maxLength: 20 }),
        signalArb,
        validAtArb,
        (prefix, event, extra) => {
          const later: GameSignal = { ...event, at: event.at + extra };
          const once = run([...prefix, event]);
          const twice = run([...prefix, event, later]);
          return JSON.stringify(once) === JSON.stringify(twice);
        },
      ),
    );
  });

  /** Invariants for any event sequence. **Validates: Requirements 3.1-3.6** */
  it('invariants: one open session per game, never a negative duration, unique ids', () => {
    fc.assert(
      fc.property(fc.array(wildSignalArb, { maxLength: 40 }), (events) => {
        const sessions = run(events);
        const openPerGame = new Map<string, number>();
        for (const s of sessions) {
          if (s.endedAt === null) openPerGame.set(s.gameId, (openPerGame.get(s.gameId) ?? 0) + 1);
          else if (s.endedAt < s.startedAt) return false;
          if (s.gameId === 'unknown' || s.gameId === 'r') return false; // removed games never open (R3.5, R3.7)
          if (!isCleanTime(s.startedAt) || !isCleanTime(s.lastSeenAt)) return false;
          if (s.endedAt !== null && !isCleanTime(s.endedAt)) return false;
        }
        if ([...openPerGame.values()].some((n) => n > 1)) return false;
        return new Set(sessions.map((s) => s.id)).size === sessions.length;
      }),
    );
  });

  /**
   * P9: a gap above the limit adds nothing, a gap at or below it adds its exact
   * length. Totals are taken right after applyTickToSessions (the pre-tick
   * snapshot would count the open session up to now for one tick).
   * **Validates: Requirements 5.2**
   */
  it('P9: gaps above the limit add nothing, gaps at or below it add their exact length', () => {
    fc.assert(
      fc.property(scenarioArb, (sc) => {
        drive(sc, (step) => {
          expect(step.suspended).toBe(step.gap > sc.limit * 1000);
          const totals = computeTotals(step.after, games, step.now, fixedOffsetLocalTime(sc.offset));
          const want = expectedMinutes(step, sc.offset);
          expect(totals.todayMinutes).toBe(want.day);
          expect(totals.weekMinutes).toBe(want.week);
          expect(totals.perGame['a'] ?? 0).toBe(want.day);
        });
      }),
    );
  });

  /** P9: a suspend closes every open session at its previous heartbeat. **Validates: Requirements 5.2** */
  it('P9: a suspend closes every open session at its previous heartbeat', () => {
    fc.assert(
      fc.property(suspendScenarioArb, (sc) => {
        let suspends = 0;
        drive(sc, (step) => {
          if (!step.suspended) return;
          suspends++;
          expect(step.warnings).toEqual([]);
          for (const prev of step.before) {
            const now = step.after.find((s) => s.id === prev.id);
            expect(now).toBeDefined();
            if (prev.endedAt !== null) {
              expect(now).toBe(prev); // closed sessions are the same objects
              continue;
            }
            expect(now?.endedAt).toBe(step.last);
            expect(now?.endedAt).not.toBe(step.now);
            expect(now?.lastSeenAt).not.toBe(step.now);
          }
        });
        expect(suspends).toBeGreaterThanOrEqual(1);
      }),
    );
  });

  /** P9 liveness: gaps at or below the limit never suspend. **Validates: Requirements 5.2** */
  it('P9 liveness: a gap at or below the limit is never a suspend', () => {
    fc.assert(
      fc.property(liveScenarioArb, (sc) => {
        drive(sc, (step) => {
          expect(step.suspended).toBe(false);
          expect(step.warnings).toEqual([]);
          const open = step.after.filter((s) => s.endedAt === null);
          expect(open).toHaveLength(1);
          expect(open[0]?.lastSeenAt).toBe(step.now);
          const totals = computeTotals(step.after, games, step.now, fixedOffsetLocalTime(sc.offset));
          const want = expectedMinutes(step, sc.offset);
          expect(totals.todayMinutes).toBe(want.day);
        });
      }),
    );
  });

  /** P9 boundary: exactly the limit counts, one millisecond more suspends. **Validates: Requirements 5.2** */
  it('P9 boundary: exactly the limit counts, one millisecond more suspends', () => {
    const local = fixedOffsetLocalTime(0);
    const open: Session = { id: 's1', gameId: 'a', startedAt: 3_600_000, endedAt: null, lastSeenAt: 3_600_000 };
    const first = applyTickToSessions([open], 3_600_000, 3_720_000, 120);
    expect(first.suspended).toBe(false);
    expect(first.sessions[0]?.lastSeenAt).toBe(3_720_000);
    expect(computeTotals(first.sessions, games, 3_720_000, local).todayMinutes).toBe(2);
    const second = applyTickToSessions(first.sessions, 3_720_000, 3_840_001, 120);
    expect(second.suspended).toBe(true);
    expect(second.sessions[0]?.endedAt).toBe(3_720_000);
    expect(computeTotals(second.sessions, games, 3_840_001, local).todayMinutes).toBe(2);
  });
});
