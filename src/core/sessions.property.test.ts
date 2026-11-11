import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { applyGameSignal, type GameSignal } from './sessions';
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
});
