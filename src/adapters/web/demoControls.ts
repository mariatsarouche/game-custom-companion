import type { AdvanceableClock } from '../../core/engine';
import type { DemoControls } from '../../ports/Platform';
import type { KeyValueStore } from './keyValueStore';
import type { WebProcessWatcher } from './webProcessWatcher';

export function createDemoControls({
  clock,
  watcher,
  store,
  keys,
  reload,
}: {
  clock: AdvanceableClock;
  watcher: Pick<WebProcessWatcher, 'startGame' | 'stopGame'>;
  store: KeyValueStore;
  keys: { data: string; backup: string; offset: string };
  reload: () => void;
}): DemoControls {
  return {
    clock,
    startGame: (gameId) => watcher.startGame(gameId),
    stopGame: (gameId) => watcher.stopGame(gameId),
    reset() {
      store.removeItem(keys.data);
      store.removeItem(keys.backup);
      store.removeItem(keys.offset);
      reload();
    },
  };
}
