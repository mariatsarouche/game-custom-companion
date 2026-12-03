import type { Snapshot } from '../../core/types';
import { createGameSession } from './gameSession';
import type { GameSession, GameSessionOptions } from './gameSession';

/** True when the game has an open session in the snapshot (a session with no end). */
export function isGameRunning(snapshot: Pick<Snapshot, 'openSessions'>, gameId: string): boolean {
  return snapshot.openSessions.some((session) => session.gameId === gameId && session.endedAt === null);
}

/**
 * Opens the session link for the Demo game. The snapshot at the moment of the click decides whether the
 * game starts the session (and so stops it on close) or finds it already running (and leaves it alone).
 */
export function openGameSession(options: GameSessionOptions & { snapshot: Pick<Snapshot, 'openSessions'> }): GameSession {
  const { snapshot, ...sessionOptions } = options;
  const session = createGameSession(sessionOptions);
  session.open(isGameRunning(snapshot, sessionOptions.gameId));
  return session;
}
