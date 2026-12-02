import { describe, expect, it, vi } from 'vitest';
import type { DesktopBridge } from '../adapters/desktop/bridge';
import type { OsNotificationCtor, OsNotificationHandle } from '../adapters/desktop/osNotifier';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import { STORAGE_KEYS } from '../adapters/web/webStorage';
import type { Scheduler } from '../ports/Scheduler';
import { OS_NOTIFICATION_ICON } from '../adapters/desktop/osNotifier';
import { buildDesktopApp } from './buildDesktopApp';
import { collectPacks } from './collectPacks';
import { SeededRng } from '../core/rng';
import type { Rng } from '../core/rng';
import type { AudioPort, Src } from '../adapters/web/webSoundPlayer';
import type { CollectedPacks } from './collectPacks';
import type { BuildDesktopAppDeps } from './buildDesktopApp';

/** 2026-06-15 06:00 UTC, a Monday. */
const START = 1_781_503_200_000;

function makeStore(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  const store: KeyValueStore = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
  return { store, map };
}

const scheduler: Scheduler = {
  setInterval: () => 1,
  clearInterval: () => {},
  setTimeout: () => 1,
  clearTimeout: () => {},
};

function fakeBridge() {
  const callbacks = new Set<(names: readonly string[]) => void>();
  const bridge: DesktopBridge = {
    subscribeProcesses(callback) {
      callbacks.add(callback);
      return () => void callbacks.delete(callback);
    },
  };
  return { bridge, push: (names: string[]) => callbacks.forEach((cb) => cb(names)), count: () => callbacks.size };
}

function fakeNotification(permission = 'granted') {
  const created: { title: string; body?: string; icon?: string; handle: OsNotificationHandle }[] = [];
  class FakeNotification implements OsNotificationHandle {
    static permission = permission;
    static requestPermission(): Promise<string> {
      return Promise.resolve(FakeNotification.permission);
    }
    onclick: (() => void) | null = null;
    constructor(title: string, options?: { body?: string; icon?: string }) {
      created.push({ title, body: options?.body, icon: options?.icon, handle: this });
    }
  }
  return { ctor: FakeNotification as unknown as OsNotificationCtor, created };
}

async function build(overrides: Partial<BuildDesktopAppDeps> & { initial?: Record<string, string> } = {}) {
  const { store, map } = makeStore(overrides.initial);
  const fake = fakeBridge();
  const os = fakeNotification();
  const focusWindow = vi.fn();
  let focused = false;
  const app = await buildDesktopApp({
    store,
    realNow: () => START,
    scheduler,
    bridge: fake.bridge,
    notification: os.ctor,
    hasFocus: () => focused,
    focusWindow,
    ...overrides,
  });
  return { app, store, map, fake, os, focusWindow, setFocused: (v: boolean) => (focused = v) };
}

const entrySources = import.meta.glob<string>('./main.desktop.tsx', { query: '?raw', import: 'default', eager: true });

const GAME = { name: 'Spooky Game', source: 'manual' as const, executable: 'spooky' };

describe('buildDesktopApp: capabilities and demo (R7.1)', () => {
  it('capabilities are { realProcessDetection: true, demoControls: false }', async () => {
    const { app } = await build();
    expect(app.platform.capabilities).toStrictEqual({ realProcessDetection: true, demoControls: false });
  });

  it('there is no demo object', async () => {
    const { app } = await build();
    expect(app.platform.demo).toBeUndefined();
    expect('demo' in app.platform).toBe(false);
  });

  it('no demo game is seeded on a first start', async () => {
    const { app } = await build();
    expect(app.engine.getSnapshot().games).toEqual([]);
  });

  it('the entry does not seed a demo game and does not use buildWebApp', () => {
    const entry = Object.values(entrySources)[0] ?? '';
    expect(entry.length).toBeGreaterThan(100);
    expect(entry).toContain("import { buildDesktopApp } from './buildDesktopApp';");
    expect(entry).not.toMatch(/seedDemoGame|buildWebApp/);
    expect(entry).toMatch(/bridge:\s*window\.desktopBridge/);
  });

  it('the entry imports the zod jitless module before every other module', () => {
    const entry = Object.values(entrySources)[0] ?? '';
    const imports = entry.split('\n').filter((line) => line.startsWith('import '));
    expect(imports[0]).toBe("import '../adapters/desktop/zodJitless';");
    expect(imports.filter((line) => line.includes('zodJitless')).length).toBe(1);
  });

  it('the entry wires the focus rule, the click, the Notification object, the audio unlock and the real clock', () => {
    const entry = Object.values(entrySources)[0] ?? '';
    expect(entry).toContain('hasFocus: () => document.hasFocus(),');
    expect(entry).toContain('focusWindow: () => window.focus(),');
    expect(entry).toContain('warn: (message) => console.warn(message),');
    expect(entry).toMatch(/notification:\s*typeof Notification === 'undefined' \? undefined : Notification,/);
    expect(entry).toContain('realNow: () => Date.now(),');
    expect(entry).toContain('randomUUID: globalThis.crypto?.randomUUID?.bind(globalThis.crypto),');
    expect(entry).toMatch(/const \{ unlockAudio, \.\.\.app \} = await buildDesktopApp\(/);
    expect(entry).toMatch(/window\.addEventListener\('pointerdown', unlock, \{ once: true \}\);/);
    expect(entry).toMatch(/window\.addEventListener\('keydown', unlock, \{ once: true \}\);/);
    expect(entry).toMatch(/window\.removeEventListener\('pointerdown', unlock\);\s*window\.removeEventListener\('keydown', unlock\);\s*unlockAudio\(\);/);
    expect(entry).toMatch(/<StrictMode>\s*<App \{\.\.\.app\} \/>\s*<\/StrictMode>/);
    expect(entry).toContain('setItem: (k, v) => localStorage.setItem(k, v),');
    expect(entry).toContain('getItem: (k) => localStorage.getItem(k),');
    expect(entry).toMatch(/audio:\s*createBrowserAudio\(\{/);
    expect(entry).toMatch(/AudioContext: window\.AudioContext as unknown as new \(\) => AudioCtx,/);
  });
});

describe('buildDesktopApp: the real process watcher (R5.1)', () => {
  it('a name from the bridge starts the session of a Library game, and two missing lists stop it', async () => {
    const { app, fake } = await build();
    app.shell.dispatch({ type: 'GameAdded', game: GAME });
    expect(app.engine.getSnapshot().openSessions.length).toBe(0);
    fake.push(['Spooky.EXE']);
    expect(app.engine.getSnapshot().openSessions.length).toBe(1);
    expect(app.engine.getSnapshot().openSessions[0].startedAt).toBe(START);
    fake.push([]);
    expect(app.engine.getSnapshot().openSessions.length).toBe(1);
    fake.push([]);
    expect(app.engine.getSnapshot().openSessions.length).toBe(0);
  });

  it('a name that is not in the Library starts nothing', async () => {
    const { app, fake } = await build();
    app.shell.dispatch({ type: 'GameAdded', game: GAME });
    fake.push(['bash', 'firefox']);
    expect(app.engine.getSnapshot().openSessions.length).toBe(0);
  });

  it('subscribes to the bridge', async () => {
    const { fake } = await build();
    expect(fake.count()).toBe(1);
  });

  it('works without a bridge: it builds and nothing starts', async () => {
    const { app } = await build({ bridge: undefined });
    app.shell.dispatch({ type: 'GameAdded', game: GAME });
    expect(app.engine.getSnapshot().openSessions.length).toBe(0);
  });
});

describe('buildDesktopApp: reminders (R6)', () => {
  const reminder = { reminderId: 'r1', tier: 1 as const, at: START, gameNames: ['Spooky Game'] };

  it('an unfocused window gets the toast and an OS notification titled "Costume Companion" with the themed line and the ghost icon', async () => {
    const { app, os } = await build();
    app.platform.notifier.notify(reminder);
    const toasts = app.toasts.list();
    expect(toasts.length).toBe(1);
    expect(os.created.length).toBe(1);
    expect(os.created[0].title).toBe('Costume Companion');
    expect(os.created[0].body).toBe(toasts[0].message ?? toasts[0].gameNames.join(', '));
    expect(os.created[0].icon).toBe(OS_NOTIFICATION_ICON);
    expect(typeof toasts[0].message).toBe('string');
  });

  it('a focused window gets only the toast', async () => {
    const { app, os, setFocused } = await build();
    setFocused(true);
    app.platform.notifier.notify(reminder);
    expect(app.toasts.list().length).toBe(1);
    expect(os.created).toEqual([]);
  });

  it('clicking the notification focuses the window', async () => {
    const { app, os, focusWindow } = await build();
    app.platform.notifier.notify(reminder);
    (os.created[0].handle.onclick as () => void)();
    expect(focusWindow).toHaveBeenCalledTimes(1);
  });

  it('clicking the notification also asks the main process to show the window, through the bridge (D22)', async () => {
    const order: string[] = [];
    const fake = fakeBridge();
    const bridge: DesktopBridge = { ...fake.bridge, showWindow: () => void order.push('show') };
    const { app, os } = await build({ bridge, focusWindow: () => void order.push('focus') });
    app.platform.notifier.notify(reminder);
    expect(order).toEqual([]);
    (os.created[0].handle.onclick as () => void)();
    expect(order).toEqual(['focus', 'show']);
  });

  it('a bridge without showWindow, or no bridge, still lets the click focus the window', async () => {
    for (const bridge of [fakeBridge().bridge, undefined]) {
      const { app, os, focusWindow } = await build({ bridge });
      app.platform.notifier.notify(reminder);
      expect(() => (os.created[0].handle.onclick as () => void)()).not.toThrow();
      expect(focusWindow).toHaveBeenCalledTimes(1);
    }
  });

  it('without a Notification object only the toast shows', async () => {
    const { app } = await build({ notification: undefined });
    app.platform.notifier.notify(reminder);
    expect(app.toasts.list().length).toBe(1);
  });

  it('a denied permission leaves only the toast', async () => {
    const denied = fakeNotification('denied');
    const { app } = await build({ notification: denied.ctor });
    app.platform.notifier.notify(reminder);
    expect(app.toasts.list().length).toBe(1);
    expect(denied.created).toEqual([]);
  });
});

describe('buildDesktopApp: ids, packs, logging, lines', () => {
  it('ids come from the injected randomUUID', async () => {
    const { app } = await build({ randomUUID: () => 'uuid-x' });
    expect(app.platform.ids()).toBe('uuid-x');
  });

  it('a clean start logs no warning', async () => {
    const { app } = await build();
    expect(app.log.list()).toEqual([]);
  });

  it('a pack that fails to load is logged as a warning', async () => {
    const real = collectPacks();
    const { app } = await build({ packs: { ...real, raw: [...real.raw, { dir: 'bogus/x', data: {} }] } });
    expect(app.log.list().map((e) => (e.type === 'Warning' ? e.code : e.type))).toEqual(['INVALID_PACK']);
  });

  it('a startup event (unreadable saved data) is logged', async () => {
    const { app } = await build({ initial: { 'gcc.data': '{bad json' } });
    expect(app.log.list().map((e) => (e.type === 'Warning' ? e.code : e.type))).toEqual(['STORAGE_CORRUPT']);
  });

  it('known pack ids include characters and modifiers: a chosen modifier survives a restart', async () => {
    const first = await build();
    const character = first.app.characters[0].id;
    const modifier = first.app.modifiers[0].id;
    first.app.shell.dispatch({ type: 'ActivePacksChanged', activePackIds: [character, modifier] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await build({ initial: Object.fromEntries(first.map) });
    expect(second.app.engine.getSnapshot().activePackIds).toEqual([character, modifier]);
  });

  it('the reminder lines use the injected line rng', async () => {
    const next = vi.fn(() => 0);
    const lineRng: Rng = { next };
    const { app } = await build({ lineRng });
    app.platform.notifier.notify({ reminderId: 'r1', tier: 1, at: START, gameNames: ['G'] });
    expect(next).toHaveBeenCalled();
  });
});

describe('buildDesktopApp: storage, clock, audio (R7.2)', () => {
  it('uses real time and ignores a stored demo offset', async () => {
    const { app } = await build({ initial: { 'gcc.offset': '3600000' } });
    expect(app.platform.clock.now()).toBe(START);
    expect(app.engine.getSnapshot().now).toBe(START);
  });

  it('keeps the Library across a restart through the same store', async () => {
    const first = await build();
    first.app.shell.dispatch({ type: 'GameAdded', game: GAME });
    // The engine saves through an async write queue: let it finish.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(first.map.has(STORAGE_KEYS.data)).toBe(true);
    const second = await build({ initial: Object.fromEntries(first.map) });
    expect(second.app.engine.getSnapshot().games.map((g) => g.name)).toEqual(['Spooky Game']);
  });

  it('has the same unlockAudio hook as the web page, and it does not throw', async () => {
    const { app } = await build();
    expect(typeof app.unlockAudio).toBe('function');
    expect(() => app.unlockAudio()).not.toThrow();
  });

  it('the sound is unlocked at start: the audio context is created during the build, without any gesture', async () => {
    const createContext = vi.fn(() => null);
    const { app } = await build({ audio: { createContext, fetchBytes: () => Promise.reject(new Error('x')) } });
    expect(createContext).toHaveBeenCalledTimes(1);
    app.unlockAudio();
    // The fallback unlock (first gesture) tries again only while there is no context; here createContext gave none.
    expect(createContext).toHaveBeenCalledTimes(2);
  });

  it('the fallback unlock after a gesture reuses the context created at start and resumes it', async () => {
    const resume = vi.fn(() => Promise.resolve());
    const base = fakeAudio().audio.createContext();
    if (base === null) throw new Error('no fake context');
    const context = { ...base, resume };
    const createContext = vi.fn((): typeof context => context);
    const { app } = await build({ audio: { createContext, fetchBytes: () => Promise.reject(new Error('x')) } });
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(1);
    app.unlockAudio();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(2);
  });

  it('exposes what App needs and nothing of the web demo', async () => {
    const { app } = await build();
    expect(Object.keys(app).sort()).toEqual(
      ['characters', 'engine', 'log', 'modifiers', 'platform', 'rawSvg', 'scheduler', 'shell', 'toasts', 'unlockAudio'].sort(),
    );
    expect(app.characters.length).toBeGreaterThan(0);
  });
});

// The lines below are the behaviours buildDesktopApp copies from buildWebApp. buildWebApp.test.ts tests them
// for the web composition; these are the same tests for the desktop one.

function characterData(id: string, tier1: string[], tier2: string[]) {
  return {
    id,
    name: id,
    setting: 'test',
    tone: 'test',
    tiers: {
      '0': { accent: '#112233' },
      '1': { accent: '#223344', sound: 'snd/tier1.mp3' },
      '2': { accent: '#334455', sound: 'snd/tier2.mp3' },
    },
    lines: { tier1, tier2 },
  };
}

const lineSet = (prefix: string) => [0, 1, 2, 3, 4].map((i) => `${prefix}${String(i)} {game}`);

function themedPacks(tier1 = lineSet('L'), tier2 = lineSet('M')): CollectedPacks {
  return {
    raw: [
      { dir: 'character/coven', data: characterData('coven', tier1, tier2) },
      { dir: 'modifier/mild', data: { id: 'mild', name: 'Mild', ceiling: 1 } },
      { dir: 'modifier/intense', data: { id: 'intense', name: 'Intense', ceiling: 2 } },
    ],
    assets: new Map([
      ['character/coven/snd/tier1.mp3', '/s/t1.mp3'],
      ['character/coven/snd/tier2.mp3', '/s/t2.mp3'],
    ]),
    rawSvg: new Map([['/a/acc.svg', '<svg/>']]),
  };
}

function recordingScheduler() {
  const tickers: Array<() => void> = [];
  const recorded: Scheduler = {
    setInterval(fn) {
      tickers.push(fn);
      return tickers.length;
    },
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  return { recorded, tickers };
}

function fakeAudio() {
  const started: string[] = [];
  const audio: AudioPort = {
    createContext: () => ({
      destination: {},
      resume: () => Promise.resolve(),
      decodeAudioData: (bytes) => Promise.resolve({ url: (bytes as ArrayBuffer & { url: string }).url }),
      createBufferSource: (): Src => {
        const src: Src = {
          buffer: null,
          connect: () => undefined,
          start: () => void started.push((src.buffer as { url: string }).url),
          stop: () => undefined,
          onended: null,
        };
        return src;
      },
    }),
    fetchBytes: (url) => Promise.resolve(Object.assign(new ArrayBuffer(1), { url })),
  };
  return { audio, started };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A desktop app that plays one running game for `minutes` of real time, ticking once a minute (like the shell does every second). */
async function playedApp(
  minutes: number,
  overrides: Partial<BuildDesktopAppDeps> = {},
  unlockFirst = false,
  afterBuild: (app: Awaited<ReturnType<typeof buildDesktopApp>>) => void = () => {},
) {
  const { store } = makeStore();
  const nowRef = { value: START };
  const { recorded, tickers } = recordingScheduler();
  const fake = fakeBridge();
  const os = fakeNotification();
  const app = await buildDesktopApp({
    store,
    realNow: () => nowRef.value,
    scheduler: recorded,
    bridge: fake.bridge,
    notification: os.ctor,
    hasFocus: () => false,
    focusWindow: () => {},
    packs: themedPacks(),
    ...overrides,
  });
  if (unlockFirst) app.unlockAudio();
  afterBuild(app);
  app.shell.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
  fake.push(['doom']);
  for (let i = 0; i < minutes; i++) {
    nowRef.value += 60_000;
    tickers[0]?.();
  }
  return { app, os, fake, nowRef, tickers };
}

describe('buildDesktopApp: the theme runtime reads the live snapshot (same as buildWebApp)', () => {
  const minuteLines = [0, 1, 2, 3, 4].map((i) => `T${String(i)} {game} after {minutes}`);

  it('the {minutes} token shows the real continuous minutes at the moment of the reminder', async () => {
    const { store } = makeStore();
    const nowRef = { value: START };
    const { recorded, tickers } = recordingScheduler();
    const fake = fakeBridge();
    const app = await buildDesktopApp({
      store,
      realNow: () => nowRef.value,
      scheduler: recorded,
      bridge: fake.bridge,
      notification: undefined,
      hasFocus: () => true,
      focusWindow: () => {},
      packs: themedPacks(minuteLines, minuteLines),
    });
    app.shell.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    fake.push(['doom']);
    for (let i = 0; i < 200 && app.toasts.list().length === 0; i++) {
      nowRef.value += 60_000;
      tickers[0]?.();
    }
    const toast = app.toasts.list()[0];
    expect(toast).toBeDefined();
    const minutes = Number(/after (\d+)$/.exec(toast.message ?? '')?.[1]);
    expect(minutes).toBe(Math.floor(app.engine.getSnapshot().continuousMinutes));
    expect(minutes).toBeGreaterThanOrEqual(90);
  });

  it('a modifier chosen after the app was built changes the reminders: mild shows tier 2 as tier 1', async () => {
    const withMild = await playedApp(125, {}, false, (app) => {
      app.shell.dispatch({ type: 'ActivePacksChanged', activePackIds: ['coven', 'mild'] });
    });
    expect(withMild.app.toasts.list().map((t) => t.tier)).toStrictEqual([1, 1]);
    const plain = await playedApp(125);
    expect(plain.app.toasts.list().map((t) => t.tier)).toStrictEqual([1, 2]);
  });
});

describe('buildDesktopApp: the same behaviour as buildWebApp where the code is copied', () => {
  it('a failing store appends one STORAGE_FALLBACK warning', async () => {
    const failing: KeyValueStore = {
      getItem() {
        throw new Error('storage unavailable');
      },
      setItem() {
        throw new Error('storage unavailable');
      },
      removeItem() {
        throw new Error('storage unavailable');
      },
    };
    const app = await buildDesktopApp({
      store: failing,
      realNow: () => START,
      scheduler,
      bridge: undefined,
      notification: undefined,
      hasFocus: () => false,
      focusWindow: () => {},
    });
    expect(app.log.list()).toStrictEqual([
      { type: 'Warning', code: 'STORAGE_FALLBACK', message: 'storage unavailable; using memory for this run' },
    ]);
  });

  it('rawSvg is exposed keyed by url', async () => {
    const { app } = await build({ packs: themedPacks() });
    expect(app.rawSvg).toStrictEqual(new Map([['/a/acc.svg', '<svg/>']]));
  });

  it('a clean start has the coven pack active and an empty log', async () => {
    const { app } = await build();
    expect(app.engine.getSnapshot().activePackIds).toStrictEqual(['coven']);
    expect(app.log.list()).toStrictEqual([]);
  });

  it('the engine random numbers come from the fixed seed 1', async () => {
    const { app } = await build();
    const expected = new SeededRng(1);
    expect([app.platform.rng.next(), app.platform.rng.next()]).toStrictEqual([expected.next(), expected.next()]);
  });

  it('with no lineRng the first line comes from the clock seed', async () => {
    const { app } = await playedApp(99);
    expect(app.toasts.list().map((t) => t.message)).toStrictEqual(['L1 Doom']);
  });

  it('a reminder that the shell routes reaches the toast, the OS notification and the shared log', async () => {
    const { app, os } = await playedApp(99);
    const toast = app.toasts.list()[0];
    expect(toast.tier).toBe(1);
    expect(os.created.length).toBe(1);
    expect(os.created[0].title).toBe('Costume Companion');
    expect(os.created[0].icon).toBe(OS_NOTIFICATION_ICON);
    expect(os.created[0].body).toBe('L1 Doom');
    const logged = app.log.list().map((e) => e.type);
    expect(logged).toContain('ReminderIssued');
  });

  it('the sound player gets the themed sound url: after unlock the tier 1 sound starts', async () => {
    const sound = fakeAudio();
    const { store } = makeStore();
    const nowRef = { value: START };
    const { recorded, tickers } = recordingScheduler();
    const fake = fakeBridge();
    const app = await buildDesktopApp({
      store,
      realNow: () => nowRef.value,
      scheduler: recorded,
      bridge: fake.bridge,
      notification: undefined,
      hasFocus: () => true,
      focusWindow: () => {},
      packs: themedPacks(),
      audio: sound.audio,
    });
    app.unlockAudio();
    app.shell.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    fake.push(['doom']);
    for (let i = 0; i < 99; i++) {
      nowRef.value += 60_000;
      tickers[0]?.();
    }
    await settle();
    expect(sound.started).toStrictEqual(['/s/t1.mp3']);
  });

  it('a sound that fails is logged once as SOUND_FAILED and the toast still shows', async () => {
    const failing: AudioPort = {
      createContext: fakeAudio().audio.createContext,
      fetchBytes: () => Promise.reject(new Error('disk gone')),
    };
    const { app } = await playedApp(99, { audio: failing }, true);
    await settle();
    expect(app.toasts.list().length).toBe(1);
    const warnings = app.log.list().filter((e) => e.type === 'Warning' && e.code === 'SOUND_FAILED');
    expect(warnings.length).toBe(1);
  });

  it('with no click or key press at all (4d check C), the tier 1 reminder plays its sound', async () => {
    const sound = fakeAudio();
    const { app } = await playedApp(99, { audio: sound.audio });
    await settle();
    expect(app.toasts.list().length).toBe(1);
    expect(sound.started).toStrictEqual(['/s/t1.mp3']);
  });

  it('with no gesture, tier 1 and tier 2 reminders play their sounds in order', async () => {
    const sound = fakeAudio();
    const { app, nowRef, tickers } = await playedApp(99, { audio: sound.audio });
    await settle();
    expect(sound.started).toStrictEqual(['/s/t1.mp3']);
    for (let i = 0; i < 26; i++) {
      nowRef.value += 60_000;
      tickers[0]?.();
    }
    await settle();
    expect(app.toasts.list().map((t) => t.tier)).toStrictEqual([1, 2]);
    expect(sound.started).toStrictEqual(['/s/t1.mp3', '/s/t2.mp3']);
  });
});

describe('buildDesktopApp: warnings go to the desktop logger', () => {
  it('a STORAGE_FALLBACK at start reaches warn', async () => {
    const failing: KeyValueStore = {
      getItem() {
        throw new Error('no');
      },
      setItem() {
        throw new Error('no');
      },
      removeItem() {
        throw new Error('no');
      },
    };
    const warned: string[] = [];
    await buildDesktopApp({
      store: failing,
      realNow: () => START,
      scheduler,
      bridge: undefined,
      notification: undefined,
      hasFocus: () => false,
      focusWindow: () => {},
      warn: (m) => warned.push(m),
    });
    expect(warned).toStrictEqual(['[Costume Companion] STORAGE_FALLBACK: storage unavailable; using memory for this run']);
  });

  it('a sound failure during play reaches warn, once, with its reason', async () => {
    const warned: string[] = [];
    const failing: AudioPort = { createContext: fakeAudio().audio.createContext, fetchBytes: () => Promise.reject(new Error('HTTP 404 for x')) };
    await playedApp(99, { audio: failing, warn: (m) => warned.push(m) });
    await settle();
    expect(warned).toStrictEqual(['[Costume Companion] SOUND_FAILED: Sound failed: HTTP 404 for x']);
  });

  it('a clean start warns nothing, and without a warn function nothing breaks', async () => {
    const warned: string[] = [];
    await build({ warn: (m) => warned.push(m) });
    expect(warned).toStrictEqual([]);
    await expect(build()).resolves.toBeDefined();
  });
});
