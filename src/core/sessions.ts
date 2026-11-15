import { activeGames } from './library';
import type { EngineEvent, Game, Ms, OutgoingEvent, Session } from './types';

/**
 * Sessions from game signals (R3). Pure functions over `readonly Session[]`:
 * nothing is mutated, and ids come from an injected generator.
 *
 * Invariant kept by this module: at most one open session per game, any
 * number of games open at once (R3.6).
 *
 * Every path that changes nothing returns the SAME `sessions` array reference
 * it was given (not a copy), so callers can detect "no change" with `===`.
 * Because of that, results are typed `readonly Session[]`.
 *
 * Callers should call `closeSessionsForGame` when a game is removed from the
 * library, so no session stays open forever (R3.7).
 */

export type SessionIdGenerator = () => string;

export type SessionWarning = Extract<OutgoingEvent, { type: 'Warning' }>;

/** The only events this module reacts to. */
export type GameSignal = Extract<EngineEvent, { type: 'GameStarted' | 'GameStopped' }>;

export interface SessionsResult {
  sessions: readonly Session[];
  warnings: SessionWarning[];
}

/** A timestamp must be a non-negative integer (rejects NaN, Infinity, floats, negatives). */
function isValidTimestamp(at: unknown): at is Ms {
  return typeof at === 'number' && Number.isInteger(at) && at >= 0;
}

function warning(code: string, message: string): SessionWarning {
  return { type: 'Warning', code, message };
}

function ignored(sessions: readonly Session[], ...warnings: SessionWarning[]): SessionsResult {
  return { sessions, warnings };
}

function invalidTimestamp(sessions: readonly Session[], what: string, at: unknown): SessionsResult {
  return ignored(
    sessions,
    warning('INVALID_EVENT', `${what} has an invalid timestamp: ${String(at)}`),
  );
}

/** The open session for a game, if any. */
export function findOpenSession(
  sessions: readonly Session[],
  gameId: string,
): Session | undefined {
  return sessions.find((s) => s.gameId === gameId && s.endedAt === null);
}

/** All sessions that are still open. */
export function openSessions(sessions: readonly Session[]): Session[] {
  return sessions.filter((s) => s.endedAt === null);
}

/** Close one session at `at`, never before its start. */
function closeAt(session: Session, at: Ms): Session {
  const endedAt = Math.max(at, session.startedAt);
  return { ...session, endedAt, lastSeenAt: Math.max(session.lastSeenAt, endedAt) };
}

/**
 * Close every open session of a game at `at` (R3.7), e.g. when the game is
 * removed from the library. `endedAt` is clamped to each session's start.
 * Nothing open, or an invalid `at` (`INVALID_EVENT`), returns the same array.
 */
export function closeSessionsForGame(
  sessions: readonly Session[],
  gameId: string,
  at: Ms,
): SessionsResult {
  if (!isValidTimestamp(at)) return invalidTimestamp(sessions, 'closeSessionsForGame', at);
  const isOpenForGame = (s: Session) => s.gameId === gameId && s.endedAt === null;
  if (!sessions.some(isOpenForGame)) return ignored(sessions);
  return {
    sessions: sessions.map((s) => (isOpenForGame(s) ? closeAt(s, at) : s)),
    warnings: [],
  };
}

/**
 * Apply a GameStarted / GameStopped signal.
 * - Invalid timestamp: ignored, `INVALID_EVENT` warning.
 * - Start for an unknown or removed game: ignored, `UNKNOWN_GAME` warning (R3.5).
 * - Start with an open session: ignored (R3.3). Otherwise opens one (R3.1).
 *   If the generated id already exists, nothing opens (`ID_COLLISION`).
 * - Stop with an open session closes it (R3.2), even if the game has since
 *   left the library or been removed (R3.7). Stop without one is ignored (R3.4), with an
 *   `UNKNOWN_GAME` warning only when the game is also unknown (R3.5).
 * A stop timestamp earlier than the start is clamped to the start, so a
 * session never has a negative duration.
 */
export function applyGameSignal(
  sessions: readonly Session[],
  games: readonly Game[],
  event: GameSignal,
  newId: SessionIdGenerator,
): SessionsResult {
  if (!isValidTimestamp(event.at)) return invalidTimestamp(sessions, event.type, event.at);

  // A removed game counts as unknown (R3.5, R3.7).
  const known = activeGames(games).some((g) => g.id === event.gameId);
  const open = findOpenSession(sessions, event.gameId);
  const unknownGame = () =>
    warning('UNKNOWN_GAME', `${event.type} received for unknown game '${event.gameId}'`);

  if (event.type === 'GameStarted') {
    if (!known) return ignored(sessions, unknownGame());
    if (open !== undefined) return ignored(sessions);
    const id = newId();
    if (sessions.some((s) => s.id === id)) {
      return ignored(sessions, warning('ID_COLLISION', `generated session id '${id}' already exists`));
    }
    const session: Session = {
      id,
      gameId: event.gameId,
      startedAt: event.at,
      endedAt: null,
      lastSeenAt: event.at,
    };
    return { sessions: [...sessions, session], warnings: [] };
  }

  if (open === undefined) return ignored(sessions, ...(known ? [] : [unknownGame()]));
  return {
    sessions: sessions.map((s) => (s === open ? closeAt(s, event.at) : s)),
    warnings: [],
  };
}

/**
 * Record a heartbeat (R5.1): every open session's `lastSeenAt` moves forward to
 * `now`, never backward. Closed sessions are untouched (same objects). Nothing
 * to change returns the SAME array; an invalid `now` (`INVALID_EVENT`) does too.
 */
export function recordHeartbeat(sessions: readonly Session[], now: Ms): SessionsResult {
  if (!isValidTimestamp(now)) return invalidTimestamp(sessions, 'recordHeartbeat', now);
  const needsUpdate = (s: Session) => s.endedAt === null && s.lastSeenAt < now;
  if (!sessions.some(needsUpdate)) return ignored(sessions);
  return {
    sessions: sessions.map((s) => (needsUpdate(s) ? { ...s, lastSeenAt: now } : s)),
    warnings: [],
  };
}

/**
 * Suspend detection (R5.2): true when more than `maxTickGapSeconds` passed
 * between two ticks. Strict greater-than; the seconds-to-ms conversion happens
 * only here. A zero or negative gap, or an invalid `lastTickAt` or `now`, is false.
 */
export function isSuspendGap(lastTickAt: Ms, now: Ms, maxTickGapSeconds: number): boolean {
  if (!isValidTimestamp(lastTickAt) || !isValidTimestamp(now)) return false;
  return now - lastTickAt > maxTickGapSeconds * 1000;
}

/**
 * Close every open session at its own last heartbeat (R5.2, R5.3), for suspend
 * and restart recovery. `endedAt` is clamped to each session's start.
 * Nothing open returns the SAME array; closed sessions stay the same objects.
 */
export function closeOpenSessionsAtHeartbeat(sessions: readonly Session[]): readonly Session[] {
  const isOpen = (s: Session) => s.endedAt === null;
  if (!sessions.some(isOpen)) return sessions;
  return sessions.map((s) => (isOpen(s) ? closeAt(s, s.lastSeenAt) : s));
}

export interface TickResult {
  sessions: readonly Session[];
  /** True when the gap since the previous tick was a suspend (R5.2). */
  suspended: boolean;
  warnings: SessionWarning[];
}

/**
 * One tick over the sessions (R5.1, R5.2). Suspend detection runs BEFORE any
 * heartbeat update: on a suspend the open sessions close at their previous
 * heartbeat and no heartbeat is recorded; otherwise a heartbeat is recorded.
 * A `null` or invalid `lastTickAt` is never a suspend. An invalid `now`
 * (`INVALID_EVENT`) returns the same array, `suspended: false`, and closes nothing.
 */
export function applyTickToSessions(
  sessions: readonly Session[],
  lastTickAt: Ms | null,
  now: Ms,
  maxTickGapSeconds: number,
): TickResult {
  if (!isValidTimestamp(now)) {
    return { ...invalidTimestamp(sessions, 'applyTickToSessions', now), suspended: false };
  }
  if (lastTickAt !== null && isSuspendGap(lastTickAt, now, maxTickGapSeconds)) {
    return { sessions: closeOpenSessionsAtHeartbeat(sessions), suspended: true, warnings: [] };
  }
  return { ...recordHeartbeat(sessions, now), suspended: false };
}
