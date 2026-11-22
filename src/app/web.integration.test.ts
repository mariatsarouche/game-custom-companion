import { describe, expect, it } from 'vitest';
import { createDemoClock } from '../adapters/web/demoClock';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import { createWebIds } from '../adapters/web/webIds';
import { createWebStorage } from '../adapters/web/webStorage';
import { advance, createEngine } from '../core/engine';
import { SeededRng } from '../core/rng';
import { fixedOffsetLocalTime } from '../core/test-helpers';
import type { OutgoingEvent } from '../core/types';

/** 2026-06-15 06:00 UTC, a Monday. */
const START = 1_781_503_200_000;
const RANDOM_LOAD_1 = 0.25; // base 36: 'hra0hs'
const RANDOM_LOAD_2 = 0.75; // base 36: '1h9u1hc'

function makeStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function makeWorld() {
  const store = makeStore();
  const nowRef = { value: START };

  async function boot(random: number) {
    const clock = createDemoClock({ realNow: () => nowRef.value, store });
    const storage = createWebStorage({ store });
    const issuedIds: string[] = [];
    const rawIds = createWebIds({ now: () => START, random: () => random });
    const ids = (): string => {
      const id = rawIds();
      issuedIds.push(id);
      return id;
    };
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    return { clock, storage, engine, issuedIds };
  }

  /** Lets the engine's queued saves finish before the next boot. */
  async function settle(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }

  return { store, nowRef, boot, settle };
}

describe('web integration: restore of games, goals, settings, packs, offset', () => {
  it('settings and library survive reload', async () => {
    const { boot, settle } = makeWorld();
    const first = await boot(RANDOM_LOAD_1);
    first.engine.dispatch({
      type: 'GameAdded',
      game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
    });
    first.engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 15 },
    });
    first.engine.dispatch({
      type: 'NotificationSettingsChanged',
      settings: { enabled: false, muted: true },
    });
    first.engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ['p-two'] });
    await settle();
    expect(first.issuedIds).toHaveLength(1);
    const gameId = first.issuedIds[0];

    const second = await boot(RANDOM_LOAD_2);
    const snapshot = second.engine.getSnapshot();
    expect(snapshot.games).toEqual([
      { id: gameId, name: 'Doom', source: 'manual', executable: 'doom.exe' },
    ]);
    expect(snapshot.goals).toEqual({
      dailyLimitMinutes: 180,
      maxContinuousMinutes: 90,
      breakMinutes: 15,
    });
    expect(snapshot.notificationSettings).toEqual({ enabled: false, muted: true });
    expect(snapshot.activePackIds).toEqual(['p-two']);
  });

  it('demo offset survives reload', async () => {
    const { store, nowRef, boot } = makeWorld();
    const first = await boot(RANDOM_LOAD_1);
    first.clock.advance(7_200_000);
    expect(store.getItem('gcc.offset')).toBe('7200000');
    nowRef.value += 60_000;
    const second = await boot(RANDOM_LOAD_2);
    expect(second.clock.now()).toBe(1_781_510_460_000);
  });

  it('clean reload has no warnings', async () => {
    const { boot, settle } = makeWorld();
    const first = await boot(RANDOM_LOAD_1);
    expect(first.engine.startupEvents).toEqual([]);
    first.engine.dispatch({
      type: 'GameAdded',
      game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
    });
    await settle();
    const second = await boot(RANDOM_LOAD_2);
    expect(second.engine.startupEvents).toEqual([]);
    expect(second.engine.getSnapshot().games).toHaveLength(1);
  });
});

describe('web integration: sessions across reload', () => {
  /** Doom added, started at START, 3 h of play (90 ticks of 120 s), saves settled. */
  async function playThreeHours() {
    const world = makeWorld();
    const first = await world.boot(RANDOM_LOAD_1);
    first.engine.dispatch({
      type: 'GameAdded',
      game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
    });
    const gameId = first.issuedIds[0];
    if (gameId === undefined) throw new Error('no game id');
    first.engine.dispatch({ type: 'GameStarted', gameId, at: START });
    advance(first.engine, first.clock, 10_800_000);
    await world.settle();
    return { world, first, gameId };
  }

  it('closed session survives, no open session after reload', async () => {
    const { world, first, gameId } = await playThreeHours();
    const before = first.engine.getSnapshot();
    expect(before.totals.perGame[gameId]).toBe(180);
    expect(before.totals.todayMinutes).toBe(180);
    expect(before.openSessions).toHaveLength(1);

    const second = await world.boot(RANDOM_LOAD_2);
    const after = second.engine.getSnapshot();
    expect(after.totals.perGame[gameId]).toBe(180);
    expect(after.totals.todayMinutes).toBe(180);
    expect(after.openSessions).toEqual([]);
  });

  it('time while closed is not counted', async () => {
    const { world, gameId } = await playThreeHours();
    world.nowRef.value += 7_200_000;
    const second = await world.boot(RANDOM_LOAD_2);
    const after = second.engine.getSnapshot();
    expect(after.totals.perGame[gameId]).toBe(180);
    expect(after.totals.todayMinutes).toBe(180);
    expect(after.openSessions).toEqual([]);
  });

  it('new session after reload has a fresh id', async () => {
    const { world, first, gameId } = await playThreeHours();
    const second = await world.boot(RANDOM_LOAD_2);
    const events: OutgoingEvent[] = [...second.engine.startupEvents];
    events.push(
      ...second.engine.dispatch({ type: 'GameStarted', gameId, at: second.clock.now() }),
    );
    events.push(...advance(second.engine, second.clock, 60_000));
    expect(events.filter((e) => e.type === 'Warning' && e.code === 'ID_COLLISION')).toEqual([]);
    expect(second.engine.getSnapshot().totals.perGame[gameId]).toBe(181);
    expect(second.issuedIds.length).toBeGreaterThanOrEqual(1);
    expect(second.issuedIds.filter((id) => first.issuedIds.includes(id))).toEqual([]);
    for (const id of second.issuedIds) {
      expect(id.startsWith('1781503200000-1h9u1hc-')).toBe(true);
    }
  });
});

describe('web integration: corrupt data', () => {
  async function bootCorrupt() {
    const world = makeWorld();
    world.store.setItem('gcc.data', 'x');
    const booted = await world.boot(RANDOM_LOAD_1);
    return { world, booted };
  }

  it('corrupt data warns', async () => {
    const { booted } = await bootCorrupt();
    expect(booted.engine.startupEvents).toHaveLength(1);
    expect(booted.engine.startupEvents[0]).toMatchObject({
      type: 'Warning',
      code: 'STORAGE_CORRUPT',
    });
  });

  it('corrupt data is backed up', async () => {
    const { world } = await bootCorrupt();
    await world.settle();
    expect(world.store.getItem('gcc.backup')).toBe('x');
  });

  it('corrupt data starts from defaults', async () => {
    const { booted } = await bootCorrupt();
    const snapshot = booted.engine.getSnapshot();
    expect(snapshot.games).toEqual([]);
    expect(snapshot.goals).toEqual({
      dailyLimitMinutes: 240,
      maxContinuousMinutes: 120,
      breakMinutes: 10,
    });
    expect(snapshot.tier).toBe(0);
    expect(snapshot.activePackIds).toEqual(['p-default']);
    expect(snapshot.notificationSettings).toEqual({ enabled: true, muted: false });
    expect(snapshot.openSessions).toEqual([]);
  });
});
