import type { Clock, Game } from '../../core/types';
import type { GameSignal, ProcessWatcher } from '../../ports/ProcessWatcher';

export type WebProcessWatcher = ProcessWatcher & {
  startGame(id: string): void;
  stopGame(id: string): void;
};

export function createWebProcessWatcher({ clock }: { clock: Clock }): WebProcessWatcher {
  let known = new Set<string>();
  const running = new Set<string>();
  const listeners = new Set<{ fn: (signal: GameSignal) => void }>();

  function emit(signal: GameSignal): void {
    for (const l of [...listeners]) l.fn(signal);
  }

  return {
    subscribe(listener) {
      const entry = { fn: listener };
      listeners.add(entry);
      return () => {
        listeners.delete(entry);
      };
    },
    setGames(games: readonly Game[]) {
      known = new Set(games.map((g) => g.id));
    },
    startGame(id) {
      if (!known.has(id) || running.has(id)) return;
      running.add(id);
      emit({ type: 'GameStarted', gameId: id, at: clock.now() });
    },
    stopGame(id) {
      if (!running.has(id)) return;
      running.delete(id);
      emit({ type: 'GameStopped', gameId: id, at: clock.now() });
    },
  };
}
