import { createDemoClock, OFFSET_KEY } from '../adapters/web/demoClock';
import { createDemoControls } from '../adapters/web/demoControls';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import { createToastNotifier } from '../adapters/web/toastNotifier';
import { createWebIds } from '../adapters/web/webIds';
import { createWebLocalTime } from '../adapters/web/webLocalTime';
import { createWebProcessWatcher } from '../adapters/web/webProcessWatcher';
import { createWebStorage, STORAGE_KEYS } from '../adapters/web/webStorage';
import { createEngine } from '../core/engine';
import { SeededRng } from '../core/rng';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import type { AppProps } from '../ui/App';
import { createLogStore } from '../ui/logStore';
import { createShell } from '../ui/shell';
import { createToastStore } from '../ui/toasts';

const RNG_SEED = 1;
export const PLACEHOLDER_PACK_ID = 'placeholder';

export interface BuildWebAppDeps {
  store: KeyValueStore;
  realNow: () => number;
  randomUUID?: () => string;
  scheduler: Scheduler;
  reload: () => void;
}

export async function buildWebApp(deps: BuildWebAppDeps): Promise<AppProps> {
  const { store, realNow, randomUUID, scheduler, reload } = deps;
  const clock = createDemoClock({ realNow, store });
  const log = createLogStore();
  const storage = createWebStorage({
    store,
    onFallback: () => {
      log.append({
        type: 'Warning',
        code: 'STORAGE_FALLBACK',
        message: 'browser storage unavailable; using memory for this page load',
      });
    },
  });
  const localTime = createWebLocalTime();
  const ids = createWebIds({ randomUUID });
  const rng = new SeededRng(RNG_SEED);
  const toasts = createToastStore();
  const notifier = createToastNotifier(toasts);
  const processWatcher = createWebProcessWatcher({ clock });
  const demo = createDemoControls({
    clock,
    watcher: processWatcher,
    store,
    keys: { data: STORAGE_KEYS.data, backup: STORAGE_KEYS.backup, offset: OFFSET_KEY },
    reload,
  });
  const platform: Platform = {
    clock,
    rng,
    storage,
    localTime,
    ids,
    processWatcher,
    notifier,
    sound: { playReminder: () => {} },
    demo,
    capabilities: { realProcessDetection: false, demoControls: true },
  };
  const engine = await createEngine({
    clock,
    rng,
    storage,
    localTime,
    ids,
    knownPackIds: [PLACEHOLDER_PACK_ID],
    defaultPackId: PLACEHOLDER_PACK_ID,
  });
  for (const event of engine.startupEvents) {
    log.append(event);
  }
  const shell = createShell({ engine, platform, scheduler, log });
  return { platform, shell, engine, scheduler, toasts, log };
}
