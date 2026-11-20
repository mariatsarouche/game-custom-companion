import type { Ms, Game } from '../core/types';

export interface GameSignal { type: 'GameStarted' | 'GameStopped'; gameId: string; at: Ms }

export interface ProcessWatcher {
  /** Receive start and stop signals. Returns an unsubscribe function. */
  subscribe(listener: (signal: GameSignal) => void): () => void;
  /** The watcher is told which games to watch. A real watcher maps executables to ids. */
  setGames(games: readonly Game[]): void;
}
