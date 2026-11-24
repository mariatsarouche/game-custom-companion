import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import type { Scheduler } from '../ports/Scheduler';
import { buildWebApp } from './buildWebApp';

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

  it('a clean start has the placeholder pack active and an empty log', async () => {
    const { app } = await build();
    expect(app.engine.getSnapshot().activePackIds).toStrictEqual(['placeholder']);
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
