import { describe, expect, it } from 'vitest';
import {
  clipIntervals,
  mergeIntervals,
  minutesInWindow,
  nextDayStart,
  nextWeekStart,
  sumMinutes,
  toIntervals,
} from './totals';
import { fixedOffsetLocalTime } from './test-helpers';
import type { Session } from './types';

const MIN = 60_000;
const H = 60 * MIN;
const D = 24 * H;

const s = (id: string, startedAt: number, endedAt: number | null, gameId = 'g'): Session => ({
  id,
  gameId,
  startedAt,
  endedAt,
  lastSeenAt: endedAt ?? startedAt,
});

describe('toIntervals + sumMinutes', () => {
  it('R4.5: end before start gives 0', () => {
    const iv = toIntervals([s('a', 100 * MIN, 50 * MIN)], 200 * MIN);
    expect(sumMinutes(iv)).toBe(0);
  });

  it('R4.5: zero-length session gives 0', () => {
    expect(sumMinutes(toIntervals([s('a', 10 * MIN, 10 * MIN)], 200 * MIN))).toBe(0);
  });

  it('R4.5: session starting after now gives 0', () => {
    expect(sumMinutes(toIntervals([s('a', 300 * MIN, 400 * MIN)], 200 * MIN))).toBe(0);
    expect(sumMinutes(toIntervals([s('a', 300 * MIN, null)], 200 * MIN))).toBe(0);
  });

  it('R4.6: open session counts up to now', () => {
    const iv = toIntervals([s('a', 10 * MIN, null)], 70 * MIN);
    expect(iv).toEqual([{ start: 10 * MIN, end: 70 * MIN }]);
    expect(sumMinutes(iv)).toBe(60);
  });

  it('R4.6: closed session ending after now is clipped to now', () => {
    const iv = toIntervals([s('a', 10 * MIN, 500 * MIN)], 70 * MIN);
    expect(iv).toEqual([{ start: 10 * MIN, end: 70 * MIN }]);
  });

  it('R4.5: non-finite startedAt or endedAt is skipped (counts 0)', () => {
    const iv = toIntervals(
      [
        s('a', Number.NaN, 10 * MIN),
        s('b', 0, Number.POSITIVE_INFINITY),
        s('c', 0, Number.NaN),
        s('d', Number.NEGATIVE_INFINITY, null),
        s('ok', 0, 5 * MIN),
      ],
      100 * MIN,
    );
    expect(iv).toEqual([{ start: 0, end: 5 * MIN }]);
  });

  it('R4.5: non-finite now gives no intervals', () => {
    expect(toIntervals([s('a', 0, null)], Number.NaN)).toEqual([]);
  });

  it('empty list gives 0', () => {
    expect(toIntervals([], 100)).toEqual([]);
    expect(sumMinutes([])).toBe(0);
  });

  it('returns un-rounded minutes', () => {
    expect(sumMinutes([{ start: 0, end: 90_000 }])).toBe(1.5);
  });

  it('does not mutate input', () => {
    const input = Object.freeze([Object.freeze(s('a', 0, 10 * MIN)), Object.freeze(s('b', 5 * MIN, null))]);
    expect(() => toIntervals(input, 100 * MIN)).not.toThrow();
    expect(input[1]?.endedAt).toBeNull();
  });
});

describe('mergeIntervals', () => {
  it('R4.2: overlapping (0-60, 30-90) merge', () => {
    const merged = mergeIntervals([
      { start: 0, end: 60 * MIN },
      { start: 30 * MIN, end: 90 * MIN },
    ]);
    expect(merged).toEqual([{ start: 0, end: 90 * MIN }]);
    expect(sumMinutes(merged)).toBe(90);
  });

  it('R4.2: touching (0-10, 10-20) merge', () => {
    expect(mergeIntervals([{ start: 0, end: 10 * MIN }, { start: 10 * MIN, end: 20 * MIN }])).toEqual([
      { start: 0, end: 20 * MIN },
    ]);
  });

  it('R4.2: nested interval is absorbed', () => {
    expect(mergeIntervals([{ start: 0, end: 100 * MIN }, { start: 20 * MIN, end: 30 * MIN }])).toEqual([
      { start: 0, end: 100 * MIN },
    ]);
  });

  it('R4.2: unsorted input is sorted and merged; disjoint stay separate', () => {
    const merged = mergeIntervals([
      { start: 50 * MIN, end: 60 * MIN },
      { start: 0, end: 10 * MIN },
      { start: 5 * MIN, end: 20 * MIN },
    ]);
    expect(merged).toEqual([
      { start: 0, end: 20 * MIN },
      { start: 50 * MIN, end: 60 * MIN },
    ]);
  });

  it('empty list gives empty list', () => {
    expect(mergeIntervals([])).toEqual([]);
  });

  it('does not mutate input', () => {
    const a = Object.freeze({ start: 0, end: 10 * MIN });
    const b = Object.freeze({ start: 5 * MIN, end: 20 * MIN });
    const input = Object.freeze([b, a]);
    expect(() => mergeIntervals(input)).not.toThrow();
    expect(a.end).toBe(10 * MIN);
    expect(b.start).toBe(5 * MIN);
  });
});

describe('fixedOffsetLocalTime (test helper)', () => {
  // Epoch day 0 is Thursday. Day 3 = Sunday 1970-01-04, day 4 = Monday 1970-01-05.
  describe('offset 0', () => {
    const lt = fixedOffsetLocalTime(0);

    it('dayStart floors to UTC midnight', () => {
      expect(lt.dayStart(4 * D + 5 * H)).toBe(4 * D);
    });

    it('time exactly at midnight is its own dayStart and weekStart (Monday)', () => {
      expect(lt.dayStart(4 * D)).toBe(4 * D);
      expect(lt.weekStart(4 * D)).toBe(4 * D);
    });

    it('Sunday 23:59 belongs to the week that began the previous Monday', () => {
      expect(lt.weekStart(3 * D + 23 * H + 59 * MIN)).toBe(-3 * D);
      expect(lt.dayStart(3 * D + 23 * H + 59 * MIN)).toBe(3 * D);
    });

    it('Sunday to Monday boundary: Monday 00:00 starts a new week', () => {
      expect(lt.weekStart(4 * D - 1)).toBe(-3 * D);
      expect(lt.weekStart(4 * D)).toBe(4 * D);
    });

    it('Thursday epoch maps to the Monday 3 days earlier; negative days work', () => {
      expect(lt.weekStart(0)).toBe(-3 * D);
      expect(lt.dayStart(-1)).toBe(-D);
    });
  });

  describe('offset +120 min (UTC+2)', () => {
    const lt = fixedOffsetLocalTime(120);

    it('local midnight is 22:00 UTC the day before', () => {
      expect(lt.dayStart(4 * D - 2 * H)).toBe(4 * D - 2 * H);
      expect(lt.dayStart(4 * D - 2 * H - 1)).toBe(3 * D - 2 * H);
    });

    it('Sunday to Monday boundary shifts with the offset', () => {
      expect(lt.weekStart(4 * D - 2 * H - 1)).toBe(-3 * D - 2 * H);
      expect(lt.weekStart(4 * D - 2 * H)).toBe(4 * D - 2 * H);
    });
  });

  describe('offset -300 min (UTC-5)', () => {
    const lt = fixedOffsetLocalTime(-300);

    it('local midnight is 05:00 UTC', () => {
      expect(lt.dayStart(4 * D + 5 * H)).toBe(4 * D + 5 * H);
      expect(lt.dayStart(4 * D + 5 * H - 1)).toBe(3 * D + 5 * H);
    });

    it('Sunday to Monday boundary shifts with the offset', () => {
      expect(lt.weekStart(4 * D + 5 * H - 1)).toBe(-3 * D + 5 * H);
      expect(lt.weekStart(4 * D + 5 * H)).toBe(4 * D + 5 * H);
    });
  });
});

describe('clipIntervals', () => {
  it('clips to the half-open window and drops empty results', () => {
    const w = { start: 10 * MIN, end: 20 * MIN };
    expect(clipIntervals([{ start: 0, end: 15 * MIN }], w)).toEqual([{ start: 10 * MIN, end: 15 * MIN }]);
    expect(clipIntervals([{ start: 0, end: 10 * MIN }], w)).toEqual([]);
    expect(clipIntervals([{ start: 20 * MIN, end: 30 * MIN }], w)).toEqual([]);
    expect(clipIntervals([], w)).toEqual([]);
  });
});

describe('day windows (R4.3)', () => {
  const lt = fixedOffsetLocalTime(0);
  const day = (n: number) => ({ start: n * D, end: nextDayStart(n * D, lt) });
  const mins = (ivs: { start: number; end: number }[], n: number) => minutesInWindow(ivs, day(n));

  it('nextDayStart returns the following local midnight', () => {
    expect(nextDayStart(10 * D, lt)).toBe(11 * D);
    expect(nextDayStart(10 * D + 5 * H, lt)).toBe(11 * D);
    expect(nextDayStart(11 * D - 1, lt)).toBe(11 * D);
  });

  it('R4.3: session crossing midnight splits across two days (day1 + day2 = whole)', () => {
    const ivs = [{ start: 10 * D + 22 * H, end: 11 * D + 2 * H }];
    expect(mins(ivs, 10)).toBe(120);
    expect(mins(ivs, 11)).toBe(120);
    expect(mins(ivs, 10) + mins(ivs, 11)).toBe(sumMinutes(ivs));
  });

  it('R4.3: session spanning three days', () => {
    const ivs = [{ start: 10 * D + 12 * H, end: 12 * D + 12 * H }];
    expect(mins(ivs, 10)).toBe(720);
    expect(mins(ivs, 11)).toBe(1440);
    expect(mins(ivs, 12)).toBe(720);
    expect(mins(ivs, 9)).toBe(0);
    expect(mins(ivs, 13)).toBe(0);
  });

  it('R4.3: interval ending exactly at midnight belongs wholly to the earlier day', () => {
    const ivs = [{ start: 10 * D + 23 * H, end: 11 * D }];
    expect(mins(ivs, 10)).toBe(60);
    expect(mins(ivs, 11)).toBe(0);
  });

  it('R4.3: interval starting exactly at midnight belongs wholly to the later day', () => {
    const ivs = [{ start: 11 * D, end: 11 * D + H }];
    expect(mins(ivs, 10)).toBe(0);
    expect(mins(ivs, 11)).toBe(60);
  });

  it('R4.2: overlapping intervals count once inside a window', () => {
    const ivs = [
      { start: 10 * D, end: 10 * D + 60 * MIN },
      { start: 10 * D + 30 * MIN, end: 10 * D + 90 * MIN },
    ];
    expect(mins(ivs, 10)).toBe(90);
  });

  it('R4.3/R4.4: same answers under a non-zero offset (UTC+2)', () => {
    const lt2 = fixedOffsetLocalTime(120);
    // local day 10 = [10D - 2h, 11D - 2h)
    const w10 = { start: lt2.dayStart(10 * D), end: nextDayStart(10 * D, lt2) };
    expect(w10).toEqual({ start: 10 * D - 2 * H, end: 11 * D - 2 * H });
    const ivs = [{ start: 11 * D - 3 * H, end: 11 * D - H }]; // local 23:00 to 01:00
    expect(minutesInWindow(ivs, w10)).toBe(60);
    const w11 = { start: w10.end, end: nextDayStart(w10.end, lt2) };
    expect(minutesInWindow(ivs, w11)).toBe(60);
  });
});

describe('week windows (R4.4)', () => {
  const week = (t: number, lt: ReturnType<typeof fixedOffsetLocalTime>) => ({
    start: lt.weekStart(t),
    end: nextWeekStart(t, lt),
  });

  it('nextWeekStart returns the following Monday 00:00', () => {
    const lt = fixedOffsetLocalTime(0);
    expect(nextWeekStart(0, lt)).toBe(4 * D); // Thursday epoch -> Monday day 4
    expect(nextWeekStart(4 * D, lt)).toBe(11 * D); // Monday -> next Monday
    expect(nextWeekStart(11 * D - 1, lt)).toBe(11 * D); // Sunday 23:59:59.999
  });

  it('R4.4: week starts Monday; Sunday-to-Monday crossing splits across two weeks', () => {
    const lt = fixedOffsetLocalTime(0);
    const ivs = [{ start: 4 * D - H, end: 4 * D + H }]; // Sun 23:00 to Mon 01:00
    expect(minutesInWindow(ivs, week(4 * D - 1, lt))).toBe(60);
    expect(minutesInWindow(ivs, week(4 * D, lt))).toBe(60);
  });

  it('R4.4: a full Monday-to-Sunday week contains 7 days', () => {
    const lt = fixedOffsetLocalTime(0);
    const w = week(7 * D, lt); // day 7 = Thursday
    expect(w).toEqual({ start: 4 * D, end: 11 * D });
  });

  it('R4.4: same answers under a non-zero offset (UTC-5)', () => {
    const lt = fixedOffsetLocalTime(-300);
    const mondayLocal = 4 * D + 5 * H; // local Monday 00:00
    expect(nextWeekStart(mondayLocal, lt)).toBe(11 * D + 5 * H);
    const ivs = [{ start: mondayLocal - H, end: mondayLocal + H }];
    expect(minutesInWindow(ivs, week(mondayLocal - 1, lt))).toBe(60);
    expect(minutesInWindow(ivs, week(mondayLocal, lt))).toBe(60);
  });
});
