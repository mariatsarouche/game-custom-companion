import { mergeIntervals, toIntervals } from './totals';
import type { Ms, Session } from './types';

const MS_PER_MINUTE = 60_000;

/**
 * Minutes of continuous play ending at `now` (R7). Sessions are merged across games
 * (gameId is ignored). Idle time shorter than `breakMinutes` counts as play; a gap of
 * `breakMinutes` or more ends a run. Returns 0 when the trailing idle is a break (R7.1).
 * An open session is never a break. Un-rounded minutes, clamped >= 0. Input is not mutated.
 */
export function computeContinuousMinutes(sessions: readonly Session[], now: Ms, breakMinutes: number): number {
  const merged = mergeIntervals(toIntervals(sessions, now));
  const last = merged[merged.length - 1];
  if (last === undefined) return 0;

  const breakMs = breakMinutes * MS_PER_MINUTE;
  const hasOpen = sessions.some((x) => x.endedAt === null && Number.isFinite(x.startedAt));
  if (!hasOpen && now - last.end >= breakMs) return 0;

  let runStart = last.start;
  for (let i = merged.length - 2; i >= 0; i--) {
    const prev = merged[i];
    if (prev === undefined || runStart - prev.end >= breakMs) break;
    runStart = prev.start;
  }
  return Math.max(0, (now - runStart) / MS_PER_MINUTE);
}
