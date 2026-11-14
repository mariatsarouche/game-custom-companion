import { describe, expect, it } from 'vitest';
import { computeContinuousMinutes, computeRunStart } from './continuous';
import type { Session } from './types';

const MIN = 60_000;
const H = 60 * MIN;
const s = (id: string, startedAt: number, endedAt: number | null, gameId = 'g'): Session => ({
  id,
  gameId,
  startedAt,
  endedAt,
  lastSeenAt: endedAt ?? startedAt,
});

describe('computeContinuousMinutes: basics (R7.3)', () => {
  const NOW = 10 * H;
  const BREAK = 10;

  it('no sessions returns 0', () => {
    expect(computeContinuousMinutes([], NOW, BREAK)).toBe(0);
  });

  it('open session started 30 min ago returns 30', () => {
    expect(computeContinuousMinutes([s('a', NOW - 30 * MIN, null)], NOW, BREAK)).toBe(30);
  });

  it('closed session that ended less than breakMinutes ago returns now - start (idle counts as play)', () => {
    const start = NOW - 60 * MIN;
    const end = NOW - 5 * MIN;
    expect(computeContinuousMinutes([s('a', start, end)], NOW, BREAK)).toBe(60);
  });
});

describe('computeContinuousMinutes: breaks (R7.1)', () => {
  const NOW = 10 * H;
  const BREAK = 10;

  it('idle longer than breakMinutes returns 0', () => {
    const sessions = [s('a', NOW - 60 * MIN, NOW - 11 * MIN)];
    expect(computeContinuousMinutes(sessions, NOW, BREAK)).toBe(0);
  });

  it('idle of exactly breakMinutes returns 0, and 1 ms less does not', () => {
    const exact = [s('a', NOW - 60 * MIN, NOW - BREAK * MIN)];
    expect(computeContinuousMinutes(exact, NOW, BREAK)).toBe(0);
    const shy = [s('a', NOW - 60 * MIN, NOW - BREAK * MIN + 1)];
    expect(computeContinuousMinutes(shy, NOW, BREAK)).toBe(60);
  });

  it('an open session is never a break', () => {
    // breakMinutes = 0 is outside R6.1 (breakMinutes is a positive integer); used only to exercise the open-session guard.
    expect(computeContinuousMinutes([s('a', NOW - 30 * MIN, null)], NOW, 0)).toBe(30);
    expect(computeContinuousMinutes([s('a', NOW, null)], NOW, BREAK)).toBe(0);
    const reopened = [s('a', NOW - 120 * MIN, NOW - 100 * MIN), s('b', NOW - 5 * MIN, null)];
    expect(computeContinuousMinutes(reopened, NOW, BREAK)).toBe(5);
  });
});

describe('computeContinuousMinutes: runs and gaps (R7.2, R7.3)', () => {
  const BREAK = 10;
  const at = (minutes: number): number => minutes * MIN;

  it('a gap shorter than breakMinutes keeps one run (now - firstStart)', () => {
    const sessions = [s('a', at(0), at(20)), s('b', at(25), at(40))];
    expect(computeContinuousMinutes(sessions, at(45), BREAK)).toBe(45);
    const almostBreak = [s('a', at(0), at(20)), s('b', at(30) - 1, at(40))];
    expect(computeContinuousMinutes(almostBreak, at(45), BREAK)).toBe(45);
  });

  it('a gap longer than breakMinutes, and a gap of exactly breakMinutes, each start a new run', () => {
    const longGap = [s('a', at(0), at(20)), s('b', at(31), at(40))];
    expect(computeContinuousMinutes(longGap, at(45), BREAK)).toBe(14);
    const exactGap = [s('a', at(0), at(20)), s('b', at(30), at(40))];
    expect(computeContinuousMinutes(exactGap, at(45), BREAK)).toBe(15);
  });

  it('with alternating long and short gaps, only the last run counts', () => {
    const sessions = [
      s('a', at(0), at(10)),
      s('b', at(40), at(50)), // gap 30 (long)
      s('c', at(55), at(60)), // gap 5 (short)
      s('d', at(80), at(90)), // gap 20 (long): last run starts here
      s('e', at(93), at(100)), // gap 3 (short)
      s('f', at(104), at(110)), // gap 4 (short)
    ];
    expect(computeContinuousMinutes(sessions, at(112), BREAK)).toBe(32);
  });
});

describe('computeContinuousMinutes: merging, clamp, purity', () => {
  const BREAK = 10;
  const at = (minutes: number): number => minutes * MIN;

  it('overlapping sessions of different games form one run (gameId ignored)', () => {
    const sessions = [
      s('a', at(0), at(100), 'game-1'),
      s('b', at(10), at(20), 'game-2'), // inside A; its end is 85 min before C starts
      s('c', at(105), at(120), 'game-3'), // starts 5 min after A ends
    ];
    expect(computeContinuousMinutes(sessions, at(125), BREAK)).toBe(125);
  });

  it('a session starting after now, alone, returns 0 (clamp)', () => {
    expect(computeContinuousMinutes([s('a', at(110), null)], at(100), BREAK)).toBe(0);
    expect(computeContinuousMinutes([s('a', at(110), at(120))], at(100), BREAK)).toBe(0);
  });

  it('does not mutate the input array or its sessions', () => {
    const input = [
      s('c', at(60), at(70)),
      s('b', at(30), at(40)),
      s('a', at(0), at(20)),
    ]; // descending start
    const copy = structuredClone(input);
    for (const x of input) Object.freeze(x);
    Object.freeze(input);
    expect(computeContinuousMinutes(input, at(75), BREAK)).toBe(15);
    expect(input).toEqual(copy);
  });
});

describe('computeContinuousMinutes: degenerate and non-finite input', () => {
  const BREAK = 10;
  const at = (minutes: number): number => minutes * MIN;
  const expectFiniteNonNegative = (value: number): void => {
    expect(Number.isFinite(value)).toBe(true);
    expect(value).toBeGreaterThanOrEqual(0);
  };

  it('zero-length and inverted sessions give a finite result >= 0', () => {
    const now = at(100);
    const zeroLength = s('z', at(95), at(95));
    const inverted = s('i', at(97), at(90));
    const valid = s('v', at(50), at(60));
    expectFiniteNonNegative(computeContinuousMinutes([zeroLength], now, BREAK));
    expectFiniteNonNegative(computeContinuousMinutes([inverted], now, BREAK));
    expectFiniteNonNegative(computeContinuousMinutes([valid, zeroLength], now, BREAK));
    expectFiniteNonNegative(computeContinuousMinutes([valid, inverted], now, BREAK));
    expectFiniteNonNegative(computeContinuousMinutes([valid, zeroLength, inverted], now, BREAK));
  });

  it('ignores non-finite timestamps, and now = NaN gives 0', () => {
    const valid = [s('a', at(0), at(20)), s('b', at(25), at(40))];
    const now = at(45);
    const baseline = computeContinuousMinutes(valid, now, BREAK);
    expect(baseline).toBe(45);
    const junk = [
      s('j1', Number.NaN, at(30)),
      s('j2', Number.POSITIVE_INFINITY, at(30)),
      s('j3', Number.NEGATIVE_INFINITY, at(30)),
      s('j4', Number.NaN, null),
      s('j5', at(10), Number.NaN),
      s('j6', at(10), Number.POSITIVE_INFINITY),
    ];
    const withJunk = computeContinuousMinutes([...junk, ...valid, ...junk], now, BREAK);
    expect(withJunk).toBe(baseline);
    expectFiniteNonNegative(withJunk);
    // toIntervals returns [] when now is not finite, so there is no run: result 0.
    expect(computeContinuousMinutes(valid, Number.NaN, BREAK)).toBe(0);
  });
});

describe('computeContinuousMinutes: un-rounded result', () => {
  it('returns fractional minutes without rounding', () => {
    const now = 10 * 60 * MIN;
    // Open session started 30 min 30 s ago: 1_830_000 ms / 60_000 = 30.5 exactly.
    expect(computeContinuousMinutes([s('a', now - (30 * MIN + 30_000), null)], now, 10)).toBe(30.5);
    // Closed session that ended 1 ms ago, started 90_000 ms ago: now - start = 90_000 ms = 1.5 exactly.
    expect(computeContinuousMinutes([s('a', now - 90_000, now - 1)], now, 10)).toBe(1.5);
  });
});
describe('computeRunStart (R9.4, R9.5)', () => {
  const now = 10 * H;
  it('returns null for no sessions', () => {
    expect(computeRunStart([], now, 10)).toBeNull();
  });
  it('returns null when idle is exactly breakMinutes or more, and the start just under it', () => {
    const closed = [s('a', now - 60 * MIN, now - 10 * MIN)];
    expect(computeRunStart(closed, now, 10)).toBeNull();
    expect(computeRunStart([s('a', now - 60 * MIN, now - 20 * MIN)], now, 10)).toBeNull();
    expect(computeRunStart([s('a', now - 60 * MIN, now - 10 * MIN + 1)], now, 10)).toBe(now - 60 * MIN);
  });
  it('returns the start of the LAST run across short and long gaps', () => {
    const a = s('a', now - 200 * MIN, now - 150 * MIN);
    const b = s('b', now - 100 * MIN, now - 90 * MIN); // 50 min gap: new run
    const c = s('c', now - 85 * MIN, now - 70 * MIN); // 5 min gap: same run
    const d = s('d', now - 60 * MIN, null); // 10 min gap exactly: new run
    expect(computeRunStart([a, b, c], now - 65 * MIN, 10)).toBe(now - 100 * MIN);
    expect(computeRunStart([a, b, c, d], now, 10)).toBe(now - 60 * MIN);
  });
  it('a gap of exactly breakMinutes starts a new run; one ms less joins', () => {
    const a = s('a', now - 60 * MIN, now - 40 * MIN);
    expect(computeRunStart([a, s('b', now - 30 * MIN, null)], now, 10)).toBe(now - 30 * MIN);
    expect(computeRunStart([a, s('b', now - 30 * MIN - 1, null)], now, 10)).toBe(now - 60 * MIN);
  });
  it('returns the same run start while idle < breakMinutes and while a game is running', () => {
    const a = s('a', now - 60 * MIN, now - 30 * MIN);
    expect(computeRunStart([a], now - 30 * MIN + 1, 10)).toBe(now - 60 * MIN);
    expect(computeRunStart([a], now - 21 * MIN, 10)).toBe(now - 60 * MIN);
    expect(computeRunStart([a], now - 20 * MIN - 1, 10)).toBe(now - 60 * MIN);
    expect(computeRunStart([s('o', now - 60 * MIN, null)], now, 10)).toBe(now - 60 * MIN);
  });
});
