import type { Clock, Game } from '../../core/types';
import type { GameSignal, ProcessWatcher } from '../../ports/ProcessWatcher';
import type { DesktopBridge } from './bridge';
import { createPresenceTracker } from './presence';

export interface DesktopProcessWatcherDeps {
  clock: Clock;
  /** The preload bridge (window.desktopBridge). Without it the watcher never signals. */
  bridge: DesktopBridge | undefined;
  /** Polls a name must be missing before the game stops. Default 2. */
  missingLimit?: number;
}

/**
 * The ProcessWatcher port on the desktop (R5.1). Every list of process names from the bridge goes
 * through the presence tracker and becomes GameStarted and GameStopped signals stamped with the
 * clock's now().
 * - It subscribes to the bridge when the first listener arrives and leaves it when the last one leaves,
 *   so no list is processed while nobody listens.
 * - setGames only stores the Library. The change takes effect at the next list (at most one poll later),
 *   so one poll counts as one poll for the two-miss rule.
 * - With no bridge it does nothing.
 */
export function createDesktopProcessWatcher({ clock, bridge, missingLimit }: DesktopProcessWatcherDeps): ProcessWatcher {
  const tracker = createPresenceTracker(missingLimit);
  const listeners = new Set<{ fn: (signal: GameSignal) => void }>();
  let games: readonly Game[] = [];
  let unsubscribeBridge: (() => void) | null = null;

  function emit(signal: GameSignal): void {
    for (const l of [...listeners]) l.fn(signal);
  }

  function onNames(names: readonly string[]): void {
    if (!Array.isArray(names)) return;
    const change = tracker.update(names, games);
    const at = clock.now();
    for (const gameId of change.started) emit({ type: 'GameStarted', gameId, at });
    for (const gameId of change.stopped) emit({ type: 'GameStopped', gameId, at });
  }

  return {
    subscribe(listener) {
      const entry = { fn: listener };
      listeners.add(entry);
      if (unsubscribeBridge === null && bridge !== undefined) {
        unsubscribeBridge = bridge.subscribeProcesses(onNames);
      }
      return () => {
        listeners.delete(entry);
        if (listeners.size === 0 && unsubscribeBridge !== null) {
          unsubscribeBridge();
          unsubscribeBridge = null;
        }
      };
    },
    setGames(next) {
      games = [...next];
    },
  };
}
