import type { Snapshot } from '../../core/types';
import type { GameSession, GameSessionOptions } from './gameSession';
import { openGameSession } from './openGame';

/**
 * The app-side half of the game: open it from the button, close it, and tell the app whether it is
 * playing. It holds the session, so closing the overlay (Close, Escape) or the app going away ends the
 * session exactly as the session link says. No React in here.
 */
export interface GameHostOptions {
  demo: GameSessionOptions['demo'];
  page: GameSessionOptions['page'];
  /** The id of the Demo game now, or null when the library has none. */
  getGameId(): string | null;
  /** The latest snapshot: it says whether the Demo game already has an open session. */
  getSnapshot(): Pick<Snapshot, 'openSessions'>;
  onPlayingChange(playing: boolean): void;
}

export interface GameHost {
  open(): void;
  close(): void;
  /** Ends the session without telling the app (the app is going away). */
  dispose(): void;
  isPlaying(): boolean;
}

export function createGameHost(options: GameHostOptions): GameHost {
  let session: GameSession | null = null;

  function open(): void {
    if (session !== null) return;
    const gameId = options.getGameId();
    if (gameId === null) return;
    session = openGameSession({ demo: options.demo, page: options.page, gameId, snapshot: options.getSnapshot() });
    options.onPlayingChange(true);
  }

  function close(): void {
    if (session === null) return;
    session.close();
    session = null;
    options.onPlayingChange(false);
  }

  function dispose(): void {
    session?.close();
    session = null;
  }

  return { open, close, dispose, isPlaying: () => session !== null };
}

/** True when focus should go back to the "Play a game" button: the game was open and now is not. */
export function shouldReturnFocus(wasPlaying: boolean, playing: boolean): boolean {
  return wasPlaying && !playing;
}
