import type { LocalTime, Ms } from './types';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * Pure fixed-offset LocalTime for tests (no Date, no timezone database).
 * `offsetMinutes` is the local offset from UTC (e.g. +120 for UTC+2).
 * Weeks start Monday; 1970-01-01 was a Thursday, so Monday = 0 gives ((d + 3) mod 7).
 */
export function fixedOffsetLocalTime(offsetMinutes: number): LocalTime {
  const offset = offsetMinutes * MS_PER_MINUTE;
  const localDay = (t: Ms): number => Math.floor((t + offset) / MS_PER_DAY);
  return {
    dayStart: (t) => localDay(t) * MS_PER_DAY - offset,
    weekStart: (t) => {
      const d = localDay(t);
      const weekday = (((d + 3) % 7) + 7) % 7;
      return (d - weekday) * MS_PER_DAY - offset;
    },
  };
}
