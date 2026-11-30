import { describe, expect, it, vi } from 'vitest';
import type { DesktopBridge } from '../adapters/desktop/bridge';
import type { OsNotificationCtor, OsNotificationHandle } from '../adapters/desktop/osNotifier';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import { STORAGE_KEYS } from '../adapters/web/webStorage';
import type { Scheduler } from '../ports/Scheduler';
import { tierName } from '../ui/format';
import { buildDesktopApp } from './buildDesktopApp';
import { collectPacks } from './collectPacks';
import type { Rng } from '../core/rng';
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
  const created: { title: string; body?: string; handle: OsNotificationHandle }[] = [];
  class FakeNotification implements OsNotificationHandle {
    static permission = permission;
    static requestPermission(): Promise<string> {
      return Promise.resolve(FakeNotification.permission);
    }
    onclick: (() => void) | null = null;
    constructor(title: string, options?: { body?: string }) {
      created.push({ title, body: options?.body, handle: this });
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

  it('an unfocused window gets the toast and an OS notification with the themed title and line', async () => {
    const { app, os } = await build();
    app.platform.notifier.notify(reminder);
    const toasts = app.toasts.list();
    expect(toasts.length).toBe(1);
    expect(os.created.length).toBe(1);
    expect(os.created[0].title).toBe(tierName(toasts[0].tier));
    expect(os.created[0].body).toBe(toasts[0].message ?? toasts[0].gameNames.join(', '));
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

  it('unlockAudio creates the audio context of the injected audio port, once the sound player is unlocked', async () => {
    const createContext = vi.fn(() => null);
    const { app } = await build({ audio: { createContext, fetchBytes: () => Promise.reject(new Error('x')) } });
    expect(createContext).not.toHaveBeenCalled();
    app.unlockAudio();
    expect(createContext).toHaveBeenCalledTimes(1);
  });

  it('exposes what App needs and nothing of the web demo', async () => {
    const { app } = await build();
    expect(Object.keys(app).sort()).toEqual(
      ['characters', 'engine', 'log', 'modifiers', 'platform', 'rawSvg', 'scheduler', 'shell', 'toasts', 'unlockAudio'].sort(),
    );
    expect(app.characters.length).toBeGreaterThan(0);
  });
});
