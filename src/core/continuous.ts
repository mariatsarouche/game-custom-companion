import { mergeIntervals, toIntervals } from './totals';
import type { Ms, Session } from './types';

const MS_PER_MINUTE = 60_000;

/**
 * Start instant of the current run of play at `now`, or null when there is no run (R9.4).
 * Same merging and break rules as computeContinuousMinutes: a gap of `breakMinutes` or more
 * starts a new run, and trailing idle of `breakMinutes` or more (with no open session) means no run.
 * Input is not mutated.
 */
export function computeRunStart(sessions: readonly Session[], now: Ms, breakMinutes: number): Ms | null {
  const merged = mergeIntervals(toIntervals(sessions, now));
  const last = merged[merged.length - 1];
  if (last === undefined) return null;

  const breakMs = breakMinutes * MS_PER_MINUTE;
  const hasOpen = sessions.some((x) => x.endedAt === null && Number.isFinite(x.startedAt));
  if (!hasOpen && now - last.end >= breakMs) return null;

  let runStart = last.start;
  for (let i = merged.length - 2; i >= 0; i--) {
    const prev = merged[i];
    if (prev === undefined || runStart - prev.end >= breakMs) break;
    runStart = prev.start;
  }
  return runStart;
}

/**
 * Minutes of continuous play ending at `now` (R7). Sessions are merged across games
 * (gameId is ignored). Idle time shorter than `breakMinutes` counts as play; a gap of
 * `breakMinutes` or more ends a run. Returns 0 when the trailing idle is a break (R7.1).
 * An open session is never a break. Un-rounded minutes, clamped >= 0. Input is not mutated.
 */
export function computeContinuousMinutes(sessions: readonly Session[], now: Ms, breakMinutes: number): number {
  const runStart = computeRunStart(sessions, now, breakMinutes);
  if (runStart === null) return 0;
  return Math.max(0, (now - runStart) / MS_PER_MINUTE);
}
