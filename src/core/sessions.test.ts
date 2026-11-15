import { describe, expect, it } from 'vitest';
import {
  applyGameSignal,
  applyTickToSessions,
  closeOpenSessionsAtHeartbeat,
  closeSessionsForGame,
  findOpenSession,
  isSuspendGap,
  openSessions,
  recordHeartbeat,
} from './sessions';
import { fixedOffsetLocalTime } from './test-helpers';
import { computeRunStart } from './continuous';
import { minutesInWindow, perGameMinutes, toIntervals } from './totals';
import type { Game, Session } from './types';

const games: Game[] = [
  { id: 'a', name: 'A', source: 'manual', executable: 'a.exe' },
  { id: 'b', name: 'B', source: 'manual', executable: 'b.exe' },
];

function counter(): () => string {
  let n = 0;
  return () => `s${++n}`;
}

const start = (gameId: string, at: number) => ({ type: 'GameStarted' as const, gameId, at });
const stop = (gameId: string, at: number) => ({ type: 'GameStopped' as const, gameId, at });

const session = (id: string, gameId: string, startedAt: number, endedAt: number | null, lastSeenAt = endedAt ?? startedAt): Session => ({
  id,
  gameId,
  startedAt,
  endedAt,
  lastSeenAt,
});

describe('sessions (R3)', () => {
  it('R3.1 opens a session at the event time for a known game', () => {
    const r = applyGameSignal([], games, start('a', 1000), counter());
    expect(r.warnings).toEqual([]);
    expect(r.sessions).toEqual([
      { id: 's1', gameId: 'a', startedAt: 1000, endedAt: null, lastSeenAt: 1000 },
    ]);
  });

  it('R3.2 closes the open session at the event time', () => {
    const ids = counter();
    const s1 = applyGameSignal([], games, start('a', 1000), ids).sessions;
    const r = applyGameSignal(s1, games, stop('a', 5000), ids);
    expect(r.sessions).toHaveLength(1);
    expect(r.sessions[0]).toMatchObject({ startedAt: 1000, endedAt: 5000, lastSeenAt: 5000 });
    expect(openSessions(r.sessions)).toEqual([]);
  });

  it('R3.3 ignores a duplicate start and returns the same array', () => {
    const ids = counter();
    const s1 = applyGameSignal([], games, start('a', 1000), ids).sessions;
    const r = applyGameSignal(s1, games, start('a', 2000), ids);
    expect(r.sessions).toBe(s1);
    expect(r.warnings).toEqual([]);
  });

  it('R3.4 ignores a stop without an open session and returns the same array', () => {
    const empty: Session[] = [];
    const r = applyGameSignal(empty, games, stop('a', 1000), counter());
    expect(r.sessions).toBe(empty);
    expect(r.warnings).toEqual([]);
  });

  it('R3.4 ignores a stop without an open session when other sessions exist', () => {
    const existing = [session('x', 'b', 100, null)];
    const r = applyGameSignal(existing, games, stop('a', 1000), counter());
    expect(r.sessions).toBe(existing);
    expect(r.warnings).toEqual([]);
  });

  it('R3.5 ignores events for unknown games and warns', () => {
    for (const ev of [start('zzz', 1), stop('zzz', 2)]) {
      const empty: Session[] = [];
      const r = applyGameSignal(empty, games, ev, counter());
      expect(r.sessions).toBe(empty);
      expect(r.warnings).toHaveLength(1);
      expect(r.warnings[0]).toMatchObject({ type: 'Warning', code: 'UNKNOWN_GAME' });
    }
  });

  it('R3.5 leaves a non-empty session list unchanged for unknown games', () => {
    const existing = [session('x', 'a', 100, null), session('y', 'b', 50, 80)];
    for (const ev of [start('zzz', 500), stop('zzz', 500)]) {
      const r = applyGameSignal(existing, games, ev, counter());
      expect(r.sessions).toBe(existing);
      expect(r.warnings[0]).toMatchObject({ code: 'UNKNOWN_GAME' });
    }
  });

  it('R3.6 keeps a separate session per game when several run at once', () => {
    const ids = counter();
    let s: readonly Session[] = [];
    s = applyGameSignal(s, games, start('a', 1000), ids).sessions;
    s = applyGameSignal(s, games, start('b', 2000), ids).sessions;
    expect(openSessions(s)).toHaveLength(2);
    s = applyGameSignal(s, games, stop('a', 3000), ids).sessions;
    expect(findOpenSession(s, 'a')).toBeUndefined();
    expect(findOpenSession(s, 'b')).toBeDefined();
    expect(s.find((x) => x.gameId === 'b')?.endedAt).toBeNull();
  });

  it('allows a new session after a previous one closed', () => {
    const ids = counter();
    let s: readonly Session[] = [];
    s = applyGameSignal(s, games, start('a', 1000), ids).sessions;
    s = applyGameSignal(s, games, stop('a', 2000), ids).sessions;
    s = applyGameSignal(s, games, start('a', 3000), ids).sessions;
    expect(s).toHaveLength(2);
    expect(openSessions(s)).toHaveLength(1);
  });

  it('clamps an out-of-order stop to the start and sets lastSeenAt', () => {
    const ids = counter();
    const s1 = applyGameSignal([], games, start('a', 5000), ids).sessions;
    const r = applyGameSignal(s1, games, stop('a', 1000), ids);
    expect(r.sessions[0]).toEqual({
      id: 's1',
      gameId: 'a',
      startedAt: 5000,
      endedAt: 5000,
      lastSeenAt: 5000,
    });
  });

  it('keeps a lastSeenAt that is already later than the stop time', () => {
    const open = session('x', 'a', 1000, null, 9000);
    const r = applyGameSignal([open], games, stop('a', 4000), counter());
    expect(r.sessions[0]).toEqual({ ...open, endedAt: 4000, lastSeenAt: 9000 });
  });

  it('does not consume an id for ignored events', () => {
    let calls = 0;
    const ids = () => `s${++calls}`;
    const s1 = applyGameSignal([], games, start('a', 1000), ids).sessions;
    applyGameSignal(s1, games, start('a', 2000), ids); // duplicate start
    applyGameSignal(s1, games, stop('b', 2000), ids); // stop without open session
    applyGameSignal(s1, games, start('zzz', 2000), ids); // unknown game
    applyGameSignal(s1, games, start('b', Number.NaN), ids); // invalid event
    expect(calls).toBe(1);
  });

  it('keeps the original start time when a duplicate start arrives later', () => {
    const ids = counter();
    const s1 = applyGameSignal([], games, start('a', 1000), ids).sessions;
    const s2 = applyGameSignal(s1, games, start('a', 9000), ids).sessions;
    expect(s2[0]).toMatchObject({ startedAt: 1000, endedAt: null });
  });

  it('allows a zero-length session (stop at the same instant as start)', () => {
    const ids = counter();
    const s1 = applyGameSignal([], games, start('a', 1000), ids).sessions;
    const r = applyGameSignal(s1, games, stop('a', 1000), ids);
    expect(r.sessions[0]).toMatchObject({ startedAt: 1000, endedAt: 1000 });
  });

  it('a duplicate stop does not change an already closed session', () => {
    const ids = counter();
    let s: readonly Session[] = [];
    s = applyGameSignal(s, games, start('a', 1000), ids).sessions;
    s = applyGameSignal(s, games, stop('a', 2000), ids).sessions;
    const r = applyGameSignal(s, games, stop('a', 9000), ids);
    expect(r.sessions).toBe(s);
    expect(r.sessions[0]?.endedAt).toBe(2000);
  });

  it("stopping one game leaves the other game's closed history untouched", () => {
    const ids = counter();
    let s: readonly Session[] = [];
    s = applyGameSignal(s, games, start('a', 1000), ids).sessions;
    s = applyGameSignal(s, games, stop('a', 2000), ids).sessions;
    s = applyGameSignal(s, games, start('b', 3000), ids).sessions;
    s = applyGameSignal(s, games, stop('b', 4000), ids).sessions;
    expect(s.map((x) => [x.gameId, x.startedAt, x.endedAt])).toEqual([
      ['a', 1000, 2000],
      ['b', 3000, 4000],
    ]);
  });

  it('does not mutate the input array', () => {
    const ids = counter();
    const s1 = applyGameSignal([], games, start('a', 1000), ids).sessions;
    const frozen = Object.freeze([...s1]);
    expect(() => applyGameSignal(frozen, games, stop('a', 2000), ids)).not.toThrow();
    expect(frozen[0]?.endedAt).toBeNull();
  });
});

describe('invalid input', () => {
  it.each([Number.NaN, -1, 1.5, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'ignores timestamp %s with INVALID_EVENT and the same array',
    (at) => {
      const existing = [session('x', 'a', 100, null)];
      for (const ev of [start('b', at), stop('a', at)]) {
        const r = applyGameSignal(existing, games, ev, counter());
        expect(r.sessions).toBe(existing);
        expect(r.warnings).toHaveLength(1);
        expect(r.warnings[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      }
    },
  );

  it('validates the timestamp before the unknown-game check', () => {
    const r = applyGameSignal([], games, start('zzz', Number.NaN), counter());
    expect(r.warnings.map((w) => w.code)).toEqual(['INVALID_EVENT']);
  });

  it('accepts 0 and large safe integers as timestamps', () => {
    const r = applyGameSignal([], games, start('a', 0), counter());
    expect(r.warnings).toEqual([]);
    expect(r.sessions).toHaveLength(1);
    const r2 = applyGameSignal([], games, start('a', Number.MAX_SAFE_INTEGER), counter());
    expect(r2.sessions).toHaveLength(1);
  });

  it('rejects an open whose generated id already exists', () => {
    const existing = [session('dup', 'b', 100, 200)];
    const r = applyGameSignal(existing, games, start('a', 500), () => 'dup');
    expect(r.sessions).toBe(existing);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatchObject({ type: 'Warning', code: 'ID_COLLISION' });
  });
});

describe('orphaned sessions (R3.7)', () => {
  it('stop for a game removed from the library closes its open session without a warning', () => {
    const open = session('x', 'gone', 1000, null);
    const r = applyGameSignal([open], games, stop('gone', 4000), counter());
    expect(r.warnings).toEqual([]);
    expect(r.sessions).toEqual([{ ...open, endedAt: 4000, lastSeenAt: 4000 }]);
  });

  it('stop for an unknown game with no open session warns UNKNOWN_GAME', () => {
    const existing = [session('x', 'a', 100, 200)];
    const r = applyGameSignal(existing, games, stop('gone', 4000), counter());
    expect(r.sessions).toBe(existing);
    expect(r.warnings[0]).toMatchObject({ code: 'UNKNOWN_GAME' });
  });

  it('start for an unknown game still warns and is ignored', () => {
    const existing = [session('x', 'gone', 100, null)];
    const r = applyGameSignal(existing, games, start('gone', 400), counter());
    expect(r.sessions).toBe(existing);
    expect(r.warnings[0]).toMatchObject({ code: 'UNKNOWN_GAME' });
  });

  describe('closeSessionsForGame', () => {
    it('closes all open sessions of that game only', () => {
      const input = [
        session('1', 'a', 100, 150),
        session('2', 'a', 200, null),
        session('3', 'a', 250, null),
        session('4', 'b', 120, null),
      ];
      const r = closeSessionsForGame(input, 'a', 1000);
      expect(r.warnings).toEqual([]);
      expect(r.sessions).toEqual([
        input[0],
        { ...input[1], endedAt: 1000, lastSeenAt: 1000 },
        { ...input[2], endedAt: 1000, lastSeenAt: 1000 },
        input[3],
      ]);
      expect(r.sessions[0]).toBe(input[0]);
      expect(r.sessions[3]).toBe(input[3]);
    });

    it('clamps to startedAt and keeps a later lastSeenAt', () => {
      const input = [session('1', 'a', 5000, null, 7000), session('2', 'a', 6000, null)];
      const r = closeSessionsForGame(input, 'a', 1000);
      expect(r.sessions).toEqual([
        { ...input[0], endedAt: 5000, lastSeenAt: 7000 },
        { ...input[1], endedAt: 6000, lastSeenAt: 6000 },
      ]);
    });

    it('returns the same array when nothing is open for the game', () => {
      const input = [session('1', 'a', 100, 150), session('2', 'b', 100, null)];
      const r = closeSessionsForGame(input, 'a', 1000);
      expect(r.sessions).toBe(input);
      expect(r.warnings).toEqual([]);
      expect(closeSessionsForGame([], 'a', 1000).warnings).toEqual([]);
    });

    it.each([Number.NaN, -5, 2.5, Number.POSITIVE_INFINITY])(
      'treats invalid time %s as INVALID_EVENT and changes nothing',
      (at) => {
        const input = [session('1', 'a', 100, null)];
        const r = closeSessionsForGame(input, 'a', at);
        expect(r.sessions).toBe(input);
        expect(r.warnings[0]).toMatchObject({ code: 'INVALID_EVENT' });
      },
    );

    it('does not mutate its input', () => {
      const input = Object.freeze([Object.freeze(session('1', 'a', 100, null))]);
      expect(() => closeSessionsForGame(input, 'a', 500)).not.toThrow();
      expect(input[0]?.endedAt).toBeNull();
    });
  });
});

describe('findOpenSession', () => {
  it('returns undefined for a game with no sessions', () => {
    expect(findOpenSession([session('1', 'a', 1, null)], 'missing')).toBeUndefined();
  });

  it('returns undefined when the only session is closed', () => {
    expect(findOpenSession([session('1', 'a', 1, 2)], 'a')).toBeUndefined();
  });
});

describe('removed games (R3.5, R3.7)', () => {
  const library: Game[] = [
    ...games,
    { id: 'r', name: 'R', source: 'manual', executable: 'r.exe', removedAt: 50 },
  ];

  it('R3.5 start for a removed game is ignored, same array, UNKNOWN_GAME warning', () => {
    const existing = [session('x', 'a', 100, 200)];
    const r = applyGameSignal(existing, library, start('r', 500), counter());
    expect(r.sessions).toBe(existing);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatchObject({ type: 'Warning', code: 'UNKNOWN_GAME' });
  });

  it('R3.7 stop for a removed game with an open session closes it, no warning', () => {
    const open = session('x', 'r', 100, null);
    const r = applyGameSignal([open], library, stop('r', 900), counter());
    expect(r.sessions).toEqual([session('x', 'r', 100, 900)]);
    expect(r.warnings).toEqual([]);
  });

  it('R3.5 stop for a removed game with no open session is ignored, same array, UNKNOWN_GAME warning', () => {
    const existing = [session('x', 'r', 100, 200)];
    const r = applyGameSignal(existing, library, stop('r', 900), counter());
    expect(r.sessions).toBe(existing);
    expect(r.warnings[0]).toMatchObject({ code: 'UNKNOWN_GAME' });
  });

  it('R3.5 stop for an active game with no open session is ignored without a warning', () => {
    const existing = [session('x', 'a', 100, 200)];
    const r = applyGameSignal(existing, library, stop('a', 900), counter());
    expect(r.sessions).toBe(existing);
    expect(r.warnings).toEqual([]);
  });

  it('R3.7 closeSessionsForGame still closes open sessions of a removed game', () => {
    const open = [session('x', 'r', 100, null), session('y', 'a', 100, null)];
    const r = closeSessionsForGame(open, 'r', 700);
    expect(r.sessions).toEqual([session('x', 'r', 100, 700), open[1]]);
    expect(r.warnings).toEqual([]);
  });
});

describe('recordHeartbeat (R5.1)', () => {
  it('recordHeartbeat updates only open sessions', () => {
    const a = session('a1', 'a', 0, null, 0);
    const b = session('b1', 'b', 60_000, null, 60_000);
    const c = session('c1', 'a', 0, 120_000);
    const r = recordHeartbeat([a, b, c], 300_000);
    expect(r.warnings).toEqual([]);
    expect(r.sessions[0]).toMatchObject({ startedAt: 0, endedAt: null, lastSeenAt: 300_000 });
    expect(r.sessions[1]).toMatchObject({ startedAt: 60_000, endedAt: null, lastSeenAt: 300_000 });
    expect(r.sessions[2]).toBe(c);
  });
  it('recordHeartbeat returns same array when nothing changes and never goes backward', () => {
    const ahead = [session('a1', 'a', 0, null, 500_000)];
    const r1 = recordHeartbeat(ahead, 300_000);
    expect(r1.sessions).toBe(ahead);
    expect(r1.sessions[0]?.lastSeenAt).toBe(500_000);
    expect(r1.warnings).toEqual([]);
    const equal = [session('a1', 'a', 0, null, 300_000)];
    expect(recordHeartbeat(equal, 300_000).sessions).toBe(equal);
    const closed = [session('c1', 'a', 0, 120_000)];
    expect(recordHeartbeat(closed, 300_000).sessions).toBe(closed);
    const behind = session('a1', 'a', 0, null, 0);
    const ahead2 = session('b1', 'b', 0, null, 500_000);
    const mixed = recordHeartbeat([behind, ahead2], 300_000);
    expect(mixed.sessions[0]?.lastSeenAt).toBe(300_000);
    expect(mixed.sessions[1]?.lastSeenAt).toBe(500_000);
    expect(mixed.sessions[1]).toBe(ahead2);
  });
  it('recordHeartbeat rejects invalid timestamp', () => {
    for (const bad of [-1, 1.5, NaN]) {
      const open = [session('a1', 'a', 0, null, 0)];
      const r = recordHeartbeat(open, bad);
      expect(r.sessions).toBe(open);
      expect(r.warnings).toHaveLength(1);
      expect(r.warnings[0]).toMatchObject({ code: 'INVALID_EVENT' });
    }
  });
});

describe('isSuspendGap (R5.2)', () => {
  it('isSuspendGap is strict greater-than', () => {
    expect(isSuspendGap(0, 60_000, 60)).toBe(false);
    expect(isSuspendGap(0, 60_001, 60)).toBe(true);
  });
  it('isSuspendGap converts seconds to ms', () => {
    expect(isSuspendGap(1_000, 121_000, 120)).toBe(false);
    expect(isSuspendGap(1_000, 121_001, 120)).toBe(true);
    expect(isSuspendGap(0, 120, 120)).toBe(false);
    expect(isSuspendGap(0, 7_200_000, 120)).toBe(true);
  });
  it('isSuspendGap is false for zero, negative or invalid input', () => {
    expect(isSuspendGap(5_000, 5_000, 120)).toBe(false);
    expect(isSuspendGap(200_000, 100_000, 120)).toBe(false);
    expect(isSuspendGap(5_000_000, 100_000, 120)).toBe(false);
    expect(isSuspendGap(-500_000, 100_000, 120)).toBe(false);
    expect(isSuspendGap(0, 1_000_000.5, 120)).toBe(false);
    expect(isSuspendGap(NaN, 5_000_000, 120)).toBe(false);
  });
});

describe('closeOpenSessionsAtHeartbeat (R5.2, R5.3)', () => {
  it('closeOpenSessionsAtHeartbeat closes at lastSeenAt', () => {
    const a = session('a1', 'a', 0, null, 90_000);
    const b = session('b1', 'b', 30_000, null, 150_000);
    const c = session('c1', 'a', 0, 60_000, 40_000);
    const r = closeOpenSessionsAtHeartbeat([a, b, c]);
    expect(r[0]).toMatchObject({ startedAt: 0, endedAt: 90_000 });
    expect(r[1]).toMatchObject({ startedAt: 30_000, endedAt: 150_000 });
    expect(r[2]).toBe(c);
    expect(r[2]?.endedAt).toBe(60_000);
  });
  it('closeOpenSessionsAtHeartbeat no-op returns same array', () => {
    const closedOnly = [session('c1', 'a', 0, 60_000, 40_000)];
    expect(closeOpenSessionsAtHeartbeat(closedOnly)).toBe(closedOnly);
    const empty: Session[] = [];
    expect(closeOpenSessionsAtHeartbeat(empty)).toBe(empty);
  });
  it('closeOpenSessionsAtHeartbeat clamps to start', () => {
    const r = closeOpenSessionsAtHeartbeat([session('a1', 'a', 100_000, null, 40_000)]);
    expect(r[0]?.endedAt).toBe(100_000);
  });
});

describe('applyTickToSessions (R5.1, R5.2)', () => {
  it('applyTickToSessions normal tick heartbeats', () => {
    const open = [session('a1', 'a', 0, null, 0)];
    const r1 = applyTickToSessions(open, 60_000, 120_000, 120);
    expect(r1.suspended).toBe(false);
    expect(r1.warnings).toEqual([]);
    expect(r1.sessions[0]).toMatchObject({ endedAt: null, lastSeenAt: 120_000 });
    // gap of exactly the max (120 s) is not a suspend
    const r2 = applyTickToSessions(open, 0, 120_000, 120);
    expect(r2.suspended).toBe(false);
    expect(r2.sessions[0]).toMatchObject({ endedAt: null, lastSeenAt: 120_000 });
  });
  it('laptop sleep: gap not counted in totals', () => {
    // T0 = 2024-10-04 00:00 UTC, a Friday, day-aligned.
    const T0 = 1_728_000_000_000;
    const H = 3_600_000;
    const M = 60_000;
    expect(fixedOffsetLocalTime(0).dayStart(T0)).toBe(T0);
    const open = [session('a1', 'a', T0 + 9 * H, null, T0 + 9 * H + 10 * M)];
    const r = applyTickToSessions(open, T0 + 9 * H + 10 * M, T0 + 10 * H + 10 * M, 120);
    expect(r.suspended).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(r.sessions[0]).toMatchObject({ endedAt: T0 + 9 * H + 10 * M });
    const now = T0 + 10 * H + 10 * M;
    const day = { start: T0, end: T0 + 86_400_000 };
    expect(minutesInWindow(toIntervals(r.sessions, now), day)).toBe(10);
  });
  it('applyTickToSessions first tick and invalid lastTickAt are not suspends', () => {
    const open = [session('a1', 'a', 0, null, 0)];
    const r1 = applyTickToSessions(open, null, 10_000_000, 120);
    expect(r1.suspended).toBe(false);
    expect(r1.sessions[0]).toMatchObject({ endedAt: null, lastSeenAt: 10_000_000 });
    const r2 = applyTickToSessions(open, NaN, 10_000_000, 120);
    expect(r2.suspended).toBe(false);
    expect(r2.sessions[0]).toMatchObject({ endedAt: null, lastSeenAt: 10_000_000 });
  });
  it('applyTickToSessions invalid now closes nothing', () => {
    const open = [session('a1', 'a', 0, null, 0)];
    const r = applyTickToSessions(open, 0, -1, 120);
    expect(r.sessions).toBe(open);
    expect(r.suspended).toBe(false);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatchObject({ code: 'INVALID_EVENT' });
    expect(r.sessions[0]?.endedAt).toBeNull();
  });
});

describe('restart and recovery (R5.3, R5.4)', () => {
  // T0 = 2024-10-04 00:00 UTC (Friday), day-aligned; window = that UTC day.
  const T0 = 1_728_000_000_000;
  const H = 3_600_000;
  const M = 60_000;
  const day = { start: T0, end: T0 + 86_400_000 };
  const minutesAt = (sessions: readonly Session[], now: number) =>
    minutesInWindow(toIntervals(sessions, now), day);

  it('restart with open session closes at heartbeat', () => {
    expect(fixedOffsetLocalTime(0).dayStart(T0)).toBe(T0);
    const open = [session('s1', 'a', T0 + 9 * H, null, T0 + 9 * H + 20 * M)];
    const recovered = closeOpenSessionsAtHeartbeat(open);
    expect(recovered[0]).toMatchObject({ endedAt: T0 + 9 * H + 20 * M });
    // restart at T0 + 12h: 20 minutes, not 180
    expect(minutesAt(recovered, T0 + 12 * H)).toBe(20);
  });
  it('a GameStarted after recovery opens a NEW session from now', () => {
    const open = [session('s1', 'a', T0 + 9 * H, null, T0 + 9 * H + 20 * M)];
    const recovered = closeOpenSessionsAtHeartbeat(open);
    const r = applyGameSignal(recovered, games, start('a', T0 + 12 * H), () => 's2');
    expect(r.warnings).toEqual([]);
    expect(r.sessions).toHaveLength(2);
    expect(r.sessions[0]).toBe(recovered[0]);
    expect(r.sessions[1]).toEqual({
      id: 's2',
      gameId: 'a',
      startedAt: T0 + 12 * H,
      endedAt: null,
      lastSeenAt: T0 + 12 * H,
    });
    expect(findOpenSession(r.sessions, 'a')).toBe(r.sessions[1]);
    // 20 (old) + 30 (new) at T0 + 12h30m
    expect(minutesAt(r.sessions, T0 + 12 * H + 30 * M)).toBe(50);

    // suspend path: same outcome through applyTickToSessions
    const tick = applyTickToSessions(open, T0 + 9 * H + 20 * M, T0 + 12 * H, 120);
    expect(tick.suspended).toBe(true);
    const r2 = applyGameSignal(tick.sessions, games, start('a', T0 + 12 * H), () => 's2');
    expect(r2.sessions).toHaveLength(2);
    expect(r2.sessions[0]).toMatchObject({ id: 's1', endedAt: T0 + 9 * H + 20 * M });
    expect(r2.sessions[1]).toMatchObject({ id: 's2', startedAt: T0 + 12 * H, endedAt: null });
    expect(minutesAt(r2.sessions, T0 + 12 * H + 30 * M)).toBe(50);
  });
  it('crash before first heartbeat yields zero-length session', () => {
    const open = [session('s1', 'a', T0 + 10 * H, null, T0 + 10 * H)];
    const recovered = closeOpenSessionsAtHeartbeat(open);
    expect(recovered).toHaveLength(1);
    expect(recovered[0]).toMatchObject({ id: 's1', startedAt: T0 + 10 * H, endedAt: T0 + 10 * H });
    expect(minutesAt(recovered, T0 + 12 * H)).toBe(0);
  });
});

describe('suspend edge cases (R5.2, R5.3)', () => {
  // T0 = 2024-10-04 00:00 UTC (Friday), day-aligned; fixedOffsetLocalTime(0).
  const T0 = 1_728_000_000_000;
  const H = 3_600_000;
  const M = 60_000;
  const day1 = { start: T0, end: T0 + 24 * H };
  const day2 = { start: T0 + 24 * H, end: T0 + 48 * H };

  it('suspend closes overlapping sessions at own heartbeats', () => {
    const sessions = [
      session('s1', 'a', T0 + 9 * H, null, T0 + 9 * H + 30 * M),
      session('s2', 'b', T0 + 9 * H + 10 * M, null, T0 + 9 * H + 20 * M),
    ];
    const now = T0 + 10 * H + 30 * M;
    const r = applyTickToSessions(sessions, T0 + 9 * H + 30 * M, now, 120);
    expect(r.suspended).toBe(true);
    expect(r.sessions[0]).toMatchObject({ endedAt: T0 + 9 * H + 30 * M });
    expect(r.sessions[1]).toMatchObject({ endedAt: T0 + 9 * H + 20 * M });
    expect(perGameMinutes(r.sessions, now, day1)).toEqual({ a: 30, b: 10 });
    expect(minutesInWindow(toIntervals(r.sessions, now), day1)).toBe(30);
  });
  it('suspend across midnight counts nothing', () => {
    expect(fixedOffsetLocalTime(0).dayStart(T0)).toBe(T0);
    const open = [session('s1', 'a', T0 + 23 * H + 30 * M, null, T0 + 23 * H + 50 * M)];
    const now = T0 + 26 * H;
    const r = applyTickToSessions(open, T0 + 23 * H + 50 * M, now, 120);
    expect(r.suspended).toBe(true);
    expect(r.sessions[0]).toMatchObject({ endedAt: T0 + 23 * H + 50 * M });
    expect(minutesInWindow(toIntervals(r.sessions, now), day1)).toBe(20);
    expect(minutesInWindow(toIntervals(r.sessions, now), day2)).toBe(0);
  });
  it('suspend splits a run only when the gap reaches breakMinutes', () => {
    const now = T0 + 10 * H;
    const runStartFor = (newStart: number): number | null => {
      const open = [session('s1', 'a', T0 + 9 * H, null, T0 + 9 * H + 20 * M)];
      const tick = applyTickToSessions(open, T0 + 9 * H + 20 * M, newStart, 120);
      expect(tick.suspended).toBe(true);
      const r = applyGameSignal(tick.sessions, games, start('a', newStart), () => 's2');
      expect(r.sessions).toHaveLength(2);
      return computeRunStart(r.sessions, now, 10);
    };
    // gap 5 min (< 10): same run
    expect(runStartFor(T0 + 9 * H + 25 * M)).toBe(T0 + 9 * H);
    // gap exactly 10 min: a break, new run
    expect(runStartFor(T0 + 9 * H + 30 * M)).toBe(T0 + 9 * H + 30 * M);
    // gap 11 min: new run
    expect(runStartFor(T0 + 9 * H + 31 * M)).toBe(T0 + 9 * H + 31 * M);
  });
});
