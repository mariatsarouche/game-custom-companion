import { forwardWarnings } from '../adapters/desktop/consoleWarnings';
import { createDesktopProcessWatcher } from '../adapters/desktop/desktopProcessWatcher';
import type { DesktopBridge } from '../adapters/desktop/bridge';
import { createOsNotifier } from '../adapters/desktop/osNotifier';
import type { OsNotificationCtor } from '../adapters/desktop/osNotifier';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import { createToastNotifier } from '../adapters/web/toastNotifier';
import { createWebIds } from '../adapters/web/webIds';
import { createWebLocalTime } from '../adapters/web/webLocalTime';
import { createWebSoundPlayer } from '../adapters/web/webSoundPlayer';
import type { AudioPort } from '../adapters/web/webSoundPlayer';
import { createWebStorage } from '../adapters/web/webStorage';
import { createEngine } from '../core/engine';
import { SeededRng } from '../core/rng';
import type { Rng } from '../core/rng';
import { DEFAULT_CHARACTER_ID, loadPacks } from '../core/themes';
import type { Clock, Snapshot } from '../core/types';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import type { AppProps } from '../ui/App';
import { createLogStore } from '../ui/logStore';
import { createShell } from '../ui/shell';
import { createToastStore } from '../ui/toasts';
import { collectPacks } from './collectPacks';
import type { CollectedPacks } from './collectPacks';
import { createThemeRuntime } from './themeRuntime';

const RNG_SEED = 1;

export interface BuildDesktopAppDeps {
  store: KeyValueStore;
  realNow: () => number;
  randomUUID?: () => string;
  scheduler: Scheduler;
  packs?: CollectedPacks;
  lineRng?: Rng;
  audio?: AudioPort;
  /** window.desktopBridge. Without it the app runs with no process detection. */
  bridge: DesktopBridge | undefined;
  /** window.Notification. Without it only the in-page toast shows. */
  notification: OsNotificationCtor | undefined;
  /** document.hasFocus(). */
  hasFocus: () => boolean;
  /** window.focus(). Called when the user clicks an operating-system notification. */
  focusWindow: () => void;
  /** Where every in-app warning goes (console.warn in the entry), because the desktop shows no log. */
  warn?: (message: string) => void;
}

export type DesktopApp = AppProps & { unlockAudio: () => void };

const SILENT_AUDIO: AudioPort = {
  createContext: () => null,
  fetchBytes: () => Promise.reject(new Error('no audio')),
};

/**
 * The desktop composition (R5, R6, R7). It is buildWebApp without the demo: the same storage, engine,
 * packs, theme runtime, toasts and sound, but
 * - the process watcher reads the real process names from the preload bridge,
 * - capabilities are { realProcessDetection: true, demoControls: false } and there is no demo object
 *   and no seeded demo game,
 * - the in-page toast notifier is wrapped by the operating-system notifier INSIDE the theme runtime,
 *   so the notification carries the themed tier and the composed reminder line,
 * - the clock is real time: the web demo clock only adds a fast-forward offset, which nothing on the
 *   desktop can set,
 * - sound is unlocked at start, without waiting for a gesture, and every warning goes to `warn`.
 * buildWebApp is not touched, so the web build is unchanged.
 */
export async function buildDesktopApp(deps: BuildDesktopAppDeps): Promise<DesktopApp> {
  const { store, realNow, randomUUID, scheduler } = deps;
  const clock: Clock = { now: () => realNow() };
  const log = createLogStore();
  const storage = createWebStorage({
    store,
    onFallback: () => {
      log.append({
        type: 'Warning',
        code: 'STORAGE_FALLBACK',
        message: 'storage unavailable; using memory for this run',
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
    inner: createOsNotifier({
      inner: createToastNotifier(toasts),
      notification: deps.notification,
      hasFocus: deps.hasFocus,
      focusWindow: deps.focusWindow,
      // The bridge's showWindow, when the preload has it (D22). Read at click time, so it is always the current bridge.
      showWindow: () => deps.bridge?.showWindow?.(),
    }),
  });
  const sound = createWebSoundPlayer({
    audio: deps.audio ?? SILENT_AUDIO,
    soundUrl: themeRuntime.soundUrl,
    onWarning: (warning) => {
      log.append(warning);
    },
  });
  const processWatcher = createDesktopProcessWatcher({ clock, bridge: deps.bridge });
  const platform: Platform = {
    clock,
    rng,
    storage,
    localTime,
    ids,
    processWatcher,
    notifier: themeRuntime.notifier,
    sound,
    capabilities: { realProcessDetection: true, demoControls: false },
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
  // The desktop has no Demo card, so the log is not visible in the page: send each warning to the logger.
  if (deps.warn !== undefined) forwardWarnings(log, deps.warn);
  // The desktop app runs in the background and often gets no click or key press before the first
  // reminder (4d check C). Electron allows sound without a gesture (autoplayPolicy is pinned in
  // desktop/main.cjs), so unlock the sound now. The entry keeps the first-gesture listeners as a fallback;
  // they call the same unlock, which resumes the audio context if it started suspended.
  sound.unlock();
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
    unlockAudio: () => {
      sound.unlock();
    },
  };
}
