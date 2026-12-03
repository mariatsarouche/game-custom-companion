import { createDemoClock, OFFSET_KEY } from '../adapters/web/demoClock';
import { createDemoControls } from '../adapters/web/demoControls';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import { createToastNotifier } from '../adapters/web/toastNotifier';
import { createWebIds } from '../adapters/web/webIds';
import { createWebLocalTime } from '../adapters/web/webLocalTime';
import { createWebProcessWatcher } from '../adapters/web/webProcessWatcher';
import { createWebSoundPlayer } from '../adapters/web/webSoundPlayer';
import type { AudioPort } from '../adapters/web/webSoundPlayer';
import { createWebStorage, STORAGE_KEYS } from '../adapters/web/webStorage';
import { createEngine } from '../core/engine';
import { SeededRng } from '../core/rng';
import type { Rng } from '../core/rng';
import { DEFAULT_CHARACTER_ID, loadPacks } from '../core/themes';
import type { Snapshot } from '../core/types';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import type { AppProps } from '../ui/App';
import { createBestStore } from '../ui/game/bestScore';
import { createLogStore } from '../ui/logStore';
import { createShell } from '../ui/shell';
import { createToastStore } from '../ui/toasts';
import { collectPacks } from './collectPacks';
import type { CollectedPacks } from './collectPacks';
import { createThemeRuntime } from './themeRuntime';

const RNG_SEED = 1;

export interface BuildWebAppDeps {
  store: KeyValueStore;
  realNow: () => number;
  randomUUID?: () => string;
  scheduler: Scheduler;
  reload: () => void;
  packs?: CollectedPacks;
  lineRng?: Rng;
  audio?: AudioPort;
  /** Seed one game named "Demo game" (process name demodemo) on a first start, for the Run demo button. Default false. */
  seedDemoGame?: boolean;
}

export type WebApp = AppProps & { unlockAudio: () => void };

const SILENT_AUDIO: AudioPort = {
  createContext: () => null,
  fetchBytes: () => Promise.reject(new Error('no audio')),
};

export async function buildWebApp(deps: BuildWebAppDeps): Promise<WebApp> {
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
  const packs = deps.packs ?? collectPacks();
  const loaded = loadPacks(packs.raw, packs.assets);
  for (const warning of loaded.warnings) {
    log.append(warning);
  }
  let getSnapshot: () => Snapshot = () => {
    throw new Error('engine not ready');
  };
  const themeRuntime = createThemeRuntime({
    characters: loaded.characters,
    modifiers: loaded.modifiers,
    rng: deps.lineRng ?? new SeededRng(realNow()),
    getSnapshot: () => getSnapshot(),
    inner: createToastNotifier(toasts),
  });
  const sound = createWebSoundPlayer({
    audio: deps.audio ?? SILENT_AUDIO,
    soundUrl: themeRuntime.soundUrl,
    onWarning: (warning) => {
      log.append(warning);
    },
  });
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
    notifier: themeRuntime.notifier,
    sound,
    demo,
    capabilities: { realProcessDetection: false, demoControls: true },
  };
  const engine = await createEngine({
    clock,
    rng,
    storage,
    localTime,
    ids,
    knownPackIds: [...loaded.characters.map((c) => c.id), ...loaded.modifiers.map((m) => m.id)],
    defaultPackId: DEFAULT_CHARACTER_ID,
  });
  getSnapshot = () => engine.getSnapshot();
  for (const event of engine.startupEvents) {
    log.append(event);
  }
  const shell = createShell({ engine, platform, scheduler, log });
  // Seed through the shell so the process watcher learns the game. Removed games count as present,
  // so a removed demo game is not added again.
  if (deps.seedDemoGame === true && engine.getSnapshot().games.length < 1) {
    shell.dispatch({ type: 'GameAdded', game: { name: 'Demo game', source: 'manual', executable: 'demodemo' } });
  }
  return {
    platform,
    shell,
    engine,
    scheduler,
    toasts,
    log,
    characters: loaded.characters,
    modifiers: loaded.modifiers,
    rawSvg: packs.rawSvg,
    gameBest: createBestStore(store),
    gameRng: new SeededRng(realNow()),
    welcomeStore: store,
    unlockAudio: () => {
      sound.unlock();
    },
  };
}
