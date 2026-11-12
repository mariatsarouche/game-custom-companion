import type { Ms, Session } from './types';

/** Half-open play interval [start, end), in milliseconds. */
export interface Interval {
  start: Ms;
  end: Ms;
}

const MS_PER_MINUTE = 60_000;

/**
 * Convert sessions to intervals (R4.5, R4.6). Open sessions run to `now`, every
 * interval is clipped to `now`, and end is never before start. Sessions with a
 * non-finite startedAt or endedAt count as 0 and are skipped. Input is not mutated.
 */
export function toIntervals(sessions: readonly Session[], now: Ms): Interval[] {
  if (!Number.isFinite(now)) return [];
  const out: Interval[] = [];
  for (const s of sessions) {
    if (!Number.isFinite(s.startedAt)) continue;
    if (s.endedAt !== null && !Number.isFinite(s.endedAt)) continue;
    const end = Math.max(s.startedAt, Math.min(s.endedAt ?? now, now));
    out.push({ start: s.startedAt, end });
  }
  return out;
}

/** Union of intervals: overlapping or touching intervals merge (R4.2). Sorted by start. */
export function mergeIntervals(intervals: readonly Interval[]): Interval[] {
  const sorted = intervals.map((i) => ({ start: i.start, end: i.end })).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last !== undefined && i.start <= last.end) {
      last.end = Math.max(last.end, i.end);
    } else {
      out.push(i);
    }
  }
  return out;
}

/** Total length in minutes (un-rounded). Sums milliseconds, divides once at the end. */
export function sumMinutes(intervals: readonly Interval[]): number {
  let ms = 0;
  for (const i of intervals) ms += Math.max(0, i.end - i.start);
  return ms / MS_PER_MINUTE;
}
