import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import type { Rng } from '../core/rng';
import type { AudioPort, Src } from '../adapters/web/webSoundPlayer';
import type { Scheduler } from '../ports/Scheduler';
import { buildWebApp } from './buildWebApp';
import type { CollectedPacks } from './collectPacks';

/** 2026-06-15 06:00 UTC, a Monday. */
const START = 1_781_503_200_000;

function makeStore() {
  const map = new Map<string, string>();
  const getCalls: Record<string, number> = {};
  const store: KeyValueStore = {
    getItem(k) {
      getCalls[k] = (getCalls[k] ?? 0) + 1;
      return map.get(k) ?? null;
    },
    setItem(k, v) {
      map.set(k, v);
    },
    removeItem(k) {
      map.delete(k);
    },
  };
  return { store, map, getCalls };
}

function makeScheduler(): Scheduler {
  return {
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
}

function makeFailingStore(): KeyValueStore {
  return {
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
}

async function build(overrides: { randomUUID?: () => string } = {}) {
  const { store, getCalls } = makeStore();
  const app = await buildWebApp({
    store,
    realNow: () => START,
    randomUUID: overrides.randomUUID,
    scheduler: makeScheduler(),
    reload: () => {},
  });
  return { app, getCalls };
}

describe('buildWebApp clock, platform, ids', () => {
  it('one demo clock is shared by platform, demo controls and engine', async () => {
    const { app, getCalls } = await build();
    const { platform, engine } = app;
    if (platform.demo === undefined) throw new Error('demo controls missing');
    expect(platform.clock).toBe(platform.demo.clock);
    expect(getCalls['gcc.offset']).toBe(1);
    platform.demo.clock.advance(60_000);
    expect(engine.getSnapshot().now).toBe(1_781_503_260_000);
  });

  it('web capabilities: no real process detection, demo controls on', async () => {
    const { app } = await build();
    expect(app.platform.capabilities).toStrictEqual({
      realProcessDetection: false,
      demoControls: true,
    });
    expect(app.platform.demo).toBeDefined();
  });

  it('ids come from the injected randomUUID', async () => {
    const { app } = await build({ randomUUID: () => 'uuid-x' });
    expect(app.platform.ids()).toBe('uuid-x');
  });
});

describe('buildWebApp log, startup events, fallback, pack', () => {
  it('startup warnings are appended to the log', async () => {
    const { store, map } = makeStore();
    map.set('gcc.data', 'x');
    const app = await buildWebApp({
      store,
      realNow: () => START,
      scheduler: makeScheduler(),
      reload: () => {},
    });
    const codes = app.log.list().map((e) => (e.type === 'Warning' ? e.code : e.type));
    expect(codes).toStrictEqual(['STORAGE_CORRUPT']);
  });

  it('a failing store appends one STORAGE_FALLBACK warning', async () => {
    const app = await buildWebApp({
      store: makeFailingStore(),
      realNow: () => START,
      scheduler: makeScheduler(),
      reload: () => {},
    });
    expect(app.log.list()).toStrictEqual([
      {
        type: 'Warning',
        code: 'STORAGE_FALLBACK',
        message: 'browser storage unavailable; using memory for this page load',
      },
    ]);
  });

  it('a clean start has the coven pack active and an empty log', async () => {
    const { app } = await build();
    expect(app.engine.getSnapshot().activePackIds).toStrictEqual(['coven']);
    expect(app.log.list()).toStrictEqual([]);
  });
});

function makeRecordingScheduler() {
  const intervals: Array<{ ms: number }> = [];
  const tickers: Array<() => void> = [];
  const scheduler: Scheduler = {
    setInterval(fn, ms) {
      intervals.push({ ms });
      tickers.push(fn);
      return intervals.length;
    },
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  return { scheduler, intervals, tickers };
}

async function buildWithShell() {
  const { store } = makeStore();
  const nowRef = { value: START };
  const rec = makeRecordingScheduler();
  const app = await buildWebApp({
    store,
    realNow: () => nowRef.value,
    scheduler: rec.scheduler,
    reload: () => {},
  });
  return { app, nowRef, ...rec };
}

function addDoom(app: Awaited<ReturnType<typeof buildWithShell>>['app']): string {
  app.shell.dispatch({
    type: 'GameAdded',
    game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
  });
  const game = app.engine.getSnapshot().games[0];
  if (game === undefined) throw new Error('game was not added');
  return game.id;
}

describe('buildWebApp shell', () => {
  it('exactly one ticker, every 1000 ms', async () => {
    const { intervals } = await buildWithShell();
    expect(intervals).toStrictEqual([{ ms: 1000 }]);
  });

  it('acknowledge stamps at from the clock that advance moved', async () => {
    const { app, nowRef, tickers } = await buildWithShell();
    const demo = app.platform.demo;
    if (demo === undefined) throw new Error('demo controls missing');
    const id = addDoom(app);
    demo.startGame(id);
    app.shell.advance(5_940_000);
    expect(app.toasts.list().map((t) => t.tier)).toStrictEqual([1]);
    nowRef.value += 60_000;
    const toast = app.toasts.list()[0];
    if (toast === undefined) throw new Error('toast missing');
    app.shell.acknowledge(toast.id);
    tickers[0]?.();
    expect(app.engine.getSnapshot().ignoredReminders).toBe(1);
  });

  it('a game added through the shell can be started and stopped through demo controls', async () => {
    const { app } = await buildWithShell();
    const demo = app.platform.demo;
    if (demo === undefined) throw new Error('demo controls missing');
    const id = addDoom(app);
    demo.startGame(id);
    expect(app.engine.getSnapshot().openSessions).toHaveLength(1);
    demo.stopGame(id);
    expect(app.engine.getSnapshot().openSessions).toHaveLength(0);
  });
});

describe('buildWebApp fast-forward with a moving real clock', () => {
  async function buildMoving() {
    const { store } = makeStore();
    const real = { value: START };
    const rec = makeRecordingScheduler();
    const app = await buildWebApp({
      store,
      realNow: () => {
        real.value += 1;
        return real.value;
      },
      scheduler: rec.scheduler,
      reload: () => {},
    });
    return { app, real, ...rec };
  }

  async function runningGame() {
    const built = await buildMoving();
    const demo = built.app.platform.demo;
    if (demo === undefined) throw new Error('demo controls missing');
    demo.startGame(addDoom(built.app));
    built.tickers[0]?.();
    built.real.value += 500;
    return built;
  }

  it('3 h fast-forward keeps the session open and issues both reminders', async () => {
    const { app } = await runningGame();
    app.shell.advance(10_800_000);
    const snapshot = app.engine.getSnapshot();
    expect(snapshot.openSessions).toHaveLength(1);
    expect(snapshot.tier).toBe(2);
    expect(snapshot.ignoredReminders).toBe(2);
    expect(app.toasts.list().map((t) => t.tier)).toStrictEqual([1, 2]);
  });

  it('1 h fast-forward keeps the session open at tier 0 with 60 minutes', async () => {
    const { app } = await runningGame();
    app.shell.advance(3_600_000);
    const snapshot = app.engine.getSnapshot();
    expect(snapshot.openSessions).toHaveLength(1);
    expect(snapshot.tier).toBe(0);
    expect(Object.values(snapshot.totals.perGame).map(Math.floor)).toStrictEqual([60]);
  });
});

function characterData(id: string) {
  const lines = (prefix: string) => [1, 2, 3, 4, 5].map((i) => `${prefix}${String(i)} {game}`);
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
    lines: { tier1: lines('A'), tier2: lines('B') },
  };
}

function packsFixture(extra: CollectedPacks['raw'] = []): CollectedPacks {
  const assets = new Map<string, string>();
  for (const id of ['moth', 'coven']) {
    assets.set(`character/${id}/snd/tier1.mp3`, `/s/${id}-1.mp3`);
    assets.set(`character/${id}/snd/tier2.mp3`, `/s/${id}-2.mp3`);
  }
  return {
    raw: [
      { dir: 'character/moth', data: characterData('moth') },
      { dir: 'character/coven', data: characterData('coven') },
      { dir: 'modifier/mild', data: { id: 'mild', name: 'Mild', ceiling: 1 } },
      { dir: 'modifier/intense', data: { id: 'intense', name: 'Intense', ceiling: 2 } },
      ...extra,
    ],
    assets,
    rawSvg: new Map(),
  };
}

function buildWithPacks(packs: CollectedPacks, store: KeyValueStore) {
  return buildWebApp({
    store,
    realNow: () => START,
    scheduler: makeScheduler(),
    reload: () => {},
    packs,
  });
}

describe('buildWebApp packs', () => {
  it('saved pack ids survive and a missing one falls back', async () => {
    const { store, map } = makeStore();
    const first = await buildWithPacks(packsFixture(), store);
    first.shell.dispatch({ type: 'ActivePacksChanged', activePackIds: ['coven', 'mild'] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await buildWithPacks(packsFixture(), store);
    expect(second.engine.getSnapshot().activePackIds).toStrictEqual(['coven', 'mild']);
    const saved = JSON.parse(map.get('gcc.data') ?? '{}') as Record<string, unknown>;
    saved.activePackIds = ['gone'];
    map.set('gcc.data', JSON.stringify(saved));
    const third = await buildWithPacks(packsFixture(), store);
    expect(third.engine.getSnapshot().activePackIds).toStrictEqual(['coven']);
  });

  it('an invalid pack is logged and the app builds', async () => {
    const { store } = makeStore();
    const app = await buildWithPacks(packsFixture([{ dir: 'character/bad', data: { id: 'bad' } }]), store);
    const warning = app.log.list().find((e) => e.type === 'Warning' && e.code === 'INVALID_PACK');
    expect(warning).toMatchObject({ type: 'Warning', code: 'INVALID_PACK' });
    expect(app.engine.getSnapshot().activePackIds).toStrictEqual(['coven']);
  });

  it('no packs at all still builds', async () => {
    const { store } = makeStore();
    const app = await buildWithPacks({ raw: [], assets: new Map(), rawSvg: new Map() }, store);
    expect(app.engine.getSnapshot().activePackIds).toStrictEqual(['coven']);
  });
});

function themedPacks(tier1: string[], tier2: string[]): CollectedPacks {
  const base = packsFixture();
  const coven = { ...characterData('coven'), lines: { tier1, tier2 } };
  return {
    ...base,
    raw: [
      { dir: 'character/coven', data: coven },
      { dir: 'modifier/mild', data: { id: 'mild', name: 'Mild', ceiling: 1 } },
      { dir: 'modifier/intense', data: { id: 'intense', name: 'Intense', ceiling: 2 } },
    ],
  };
}

async function buildThemed(packs: CollectedPacks, lineRng?: Rng, audio?: AudioPort) {
  const { store } = makeStore();
  const app = await buildWebApp({
    store,
    realNow: () => START,
    scheduler: makeScheduler(),
    reload: () => {},
    packs,
    lineRng,
    audio,
  });
  return app;
}

function startDoom(app: Awaited<ReturnType<typeof buildThemed>>): void {
  const demo = app.platform.demo;
  if (demo === undefined) throw new Error('demo controls missing');
  demo.startGame(addDoom(app));
}

const names = (prefix: string, tail: string) => [1, 2, 3, 4, 5].map((i) => `${prefix}${String(i)}${tail}`);

describe('buildWebApp themed notifier', () => {
  it('a 99 minute fast-forward gives the first tier1 line filled in', async () => {
    const app = await buildThemed(themedPacks(names('A', ' {game} {minutes}'), names('B', ' {game}')), {
      next: () => 0,
    });
    startDoom(app);
    app.shell.advance(5_940_000);
    expect(app.toasts.list().map((t) => t.message)).toStrictEqual(['A1 Doom 99']);
  });

  it('a saved mild modifier gives two tier-1 lines after 3 hours', async () => {
    const app = await buildThemed(themedPacks(names('A', ' {game}'), names('B', ' {game}')), {
      next: () => 0,
    });
    app.shell.dispatch({ type: 'ActivePacksChanged', activePackIds: ['coven', 'mild'] });
    startDoom(app);
    app.shell.advance(10_800_000);
    const toasts = app.toasts.list();
    expect(toasts.map((t) => t.tier)).toStrictEqual([1, 1]);
    expect(toasts.map((t) => t.message)).toStrictEqual(['A1 Doom', 'A2 Doom']);
  });

  it('with no lineRng the first line comes from the clock seed', async () => {
    const app = await buildThemed(themedPacks([0, 1, 2, 3, 4].map((i) => `L${String(i)} {game}`), names('M', ' {game}')));
    startDoom(app);
    app.shell.advance(5_940_000);
    expect(app.toasts.list()[0]?.message).toBe('L1 Doom');
  });
});

function makeFakeAudio() {
  const counts = { contexts: 0, starts: 0 };
  const started: string[] = [];
  const audio: AudioPort = {
    createContext: () => {
      counts.contexts += 1;
      return {
        destination: {},
        resume: () => Promise.resolve(),
        decodeAudioData: (bytes) => Promise.resolve({ url: (bytes as ArrayBuffer & { url: string }).url }),
        createBufferSource: (): Src => {
          const src: Src = {
            buffer: null,
            connect: () => undefined,
            start: () => {
              counts.starts += 1;
              started.push((src.buffer as { url: string }).url);
            },
            stop: () => undefined,
            onended: null,
          };
          return src;
        },
      };
    },
    fetchBytes: (url) => Promise.resolve(Object.assign(new ArrayBuffer(1), { url })),
  };
  return { audio, counts, started };
}

function soundPacks(): CollectedPacks {
  const packs = themedPacks(names('A', ' {game}'), names('B', ' {game}'));
  const assets = new Map(packs.assets);
  assets.set('character/coven/snd/tier1.mp3', '/s/t1.mp3');
  assets.set('character/coven/snd/tier2.mp3', '/s/t2.mp3');
  return { ...packs, assets };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('buildWebApp sound', () => {
  it('before unlockAudio a reminder plays nothing', async () => {
    const fake = makeFakeAudio();
    const app = await buildThemed(soundPacks(), { next: () => 0 }, fake.audio);
    startDoom(app);
    app.shell.advance(5_940_000);
    await settle();
    expect(app.toasts.list()).toHaveLength(1);
    expect(fake.counts.contexts).toBe(0);
    expect(fake.counts.starts).toBe(0);
  });

  it('known limit: after unlock a 3 hour batch starts only the tier 2 sound', async () => {
    const fake = makeFakeAudio();
    const app = await buildThemed(soundPacks(), { next: () => 0 }, fake.audio);
    app.unlockAudio();
    startDoom(app);
    app.shell.advance(10_800_000);
    await settle();
    expect(fake.started).toStrictEqual(['/s/t2.mp3']);
  });

  it('a saved mild modifier plays the tier 1 sound for the tier 2 reminder', async () => {
    const fake = makeFakeAudio();
    const app = await buildThemed(soundPacks(), { next: () => 0 }, fake.audio);
    app.shell.dispatch({ type: 'ActivePacksChanged', activePackIds: ['coven', 'mild'] });
    app.unlockAudio();
    startDoom(app);
    app.shell.advance(10_800_000);
    await settle();
    expect(fake.started).toStrictEqual(['/s/t1.mp3']);
  });
});

describe('buildWebApp pack exposure', () => {
  it('the app exposes the loaded characters and modifiers in load order', async () => {
    const base = packsFixture();
    const packs: CollectedPacks = {
      ...base,
      raw: [
        { dir: 'character/coven', data: characterData('coven') },
        { dir: 'character/moth', data: characterData('moth') },
        { dir: 'modifier/mild', data: { id: 'mild', name: 'Mild', ceiling: 1 } },
        { dir: 'modifier/intense', data: { id: 'intense', name: 'Intense', ceiling: 2 } },
      ],
    };
    const app = await buildThemed(packs);
    expect(app.characters.map((c) => c.id)).toStrictEqual(['coven', 'moth']);
    expect(app.modifiers.map((m) => m.id)).toStrictEqual(['mild', 'intense']);
  });

  it('welcomeStore is the browser store, so the page can keep its welcome stamps', async () => {
    const { store } = makeStore();
    const app = await buildWithPacks({ raw: [], assets: new Map(), rawSvg: new Map() }, store);
    expect(app.welcomeStore).toBe(store);
  });

  it('rawSvg is exposed keyed by url', async () => {
    const packs: CollectedPacks = { ...packsFixture(), rawSvg: new Map([['/a/acc.svg', '<svg/>']]) };
    const app = await buildThemed(packs);
    expect(app.rawSvg).toStrictEqual(new Map([['/a/acc.svg', '<svg/>']]));
  });
});
describe('buildWebApp seedDemoGame', () => {
  async function buildSeeded(store: KeyValueStore, seedDemoGame?: boolean) {
    return buildWebApp({
      store,
      realNow: () => START,
      scheduler: makeScheduler(),
      reload: () => {},
      ...(seedDemoGame === undefined ? {} : { seedDemoGame }),
    });
  }

  it('seedDemoGame defaults to false and adds no game', async () => {
    const { store } = makeStore();
    const app = await buildSeeded(store);
    expect(app.engine.getSnapshot().games).toStrictEqual([]);
    const { store: other } = makeStore();
    const explicit = await buildSeeded(other, false);
    expect(explicit.engine.getSnapshot().games).toStrictEqual([]);
  });

  it('seedDemoGame true seeds one Demo game (process name demodemo) that demo controls can start', async () => {
    const { store } = makeStore();
    const app = await buildSeeded(store, true);
    const games = app.engine.getSnapshot().games;
    expect(games).toHaveLength(1);
    const game = games[0];
    if (game === undefined) throw new Error('game missing');
    expect(game.name).toBe('Demo game');
    expect(game.source).toBe('manual');
    expect(game.executable).toBe('demodemo');
    const demo = app.platform.demo;
    if (demo === undefined) throw new Error('demo controls missing');
    demo.startGame(game.id);
    expect(app.engine.getSnapshot().openSessions).toHaveLength(1);
  });

  it('seedDemoGame does not re-add after a reboot, even when the game was removed', async () => {
    const { store } = makeStore();
    const first = await buildSeeded(store, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const second = await buildSeeded(store, true);
    expect(second.engine.getSnapshot().games).toHaveLength(1);
    const id = second.engine.getSnapshot().games[0]?.id;
    if (id === undefined) throw new Error('game missing');
    second.shell.dispatch({ type: 'GameRemoved', gameId: id });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const third = await buildSeeded(store, true);
    const games = third.engine.getSnapshot().games;
    expect(games, 'removed game stays archived and nothing is added').toHaveLength(1);
    expect(games[0]?.removedAt, 'the one game is the removed one').toBeDefined();
    expect(first.engine.getSnapshot().games).toHaveLength(1);
  });
});
