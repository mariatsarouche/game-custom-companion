import type { Game, LocalTime, Ms, Session } from './types';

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

/** Clip intervals to the half-open window [window.start, window.end). Empty results are dropped. */
export function clipIntervals(intervals: readonly Interval[], window: Interval): Interval[] {
  const out: Interval[] = [];
  for (const i of intervals) {
    const start = Math.max(i.start, window.start);
    const end = Math.min(i.end, window.end);
    if (end > start) out.push({ start, end });
  }
  return out;
}

/**
 * Minutes of the union of `intervals` inside `window` (R4.2, R4.3).
 * Merges first, so overlapping time counts once.
 */
export function minutesInWindow(intervals: readonly Interval[], window: Interval): number {
  return sumMinutes(clipIntervals(mergeIntervals(intervals), window));
}

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** Start of the local day after the one containing `t`. The 36h hop lands inside the next day even on 23h/25h days. */
export function nextDayStart(t: Ms, localTime: LocalTime): Ms {
  return localTime.dayStart(localTime.dayStart(t) + 36 * MS_PER_HOUR);
}

/** Start of the local week after the one containing `t`. The 8-day hop lands inside the next week. */
export function nextWeekStart(t: Ms, localTime: LocalTime): Ms {
  return localTime.weekStart(localTime.weekStart(t) + 8 * MS_PER_DAY);
}

/**
 * Minutes played per game inside `window` (R4.1, R4.2, R4.7). Each game's own
 * intervals are merged separately, never with other games. Keyed by game id, so
 * sessions of games missing from the library (or removed) still count. Games
 * with 0 minutes in the window are omitted.
 */
export function perGameMinutes(sessions: readonly Session[], now: Ms, window: Interval): Record<string, number> {
  const byGame = new Map<string, Session[]>();
  for (const s of sessions) {
    const list = byGame.get(s.gameId);
    if (list === undefined) byGame.set(s.gameId, [s]);
    else list.push(s);
  }
  const entries: [string, number][] = [];
  for (const [gameId, list] of byGame) {
    const minutes = minutesInWindow(toIntervals(list, now), window);
    if (minutes > 0) entries.push([gameId, minutes]);
  }
  return Object.fromEntries(entries);
}

export interface Totals {
  todayMinutes: number;
  weekMinutes: number;
  perGame: Record<string, number>;
}

/**
 * Today, this week and per-game (today) totals (R4.1).
 * Today and week use the union of all games (R4.2) over the local day/week
 * containing `now` (R4.3, R4.4). Open sessions count up to `now` (R4.6).
 * Sessions of removed games count everywhere (R4.7), so `games` is not needed
 * to compute totals; it is accepted to match the engine call site.
 */
export function computeTotals(
  sessions: readonly Session[],
  _games: readonly Game[],
  now: Ms,
  localTime: LocalTime,
): Totals {
  const dayWindow = { start: localTime.dayStart(now), end: nextDayStart(now, localTime) };
  const weekWindow = { start: localTime.weekStart(now), end: nextWeekStart(now, localTime) };
  const intervals = toIntervals(sessions, now);
  return {
    todayMinutes: minutesInWindow(intervals, dayWindow),
    weekMinutes: minutesInWindow(intervals, weekWindow),
    perGame: perGameMinutes(sessions, now, dayWindow),
  };
}
