import { describe, expect, it } from 'vitest';
import { advance, createEngine } from './engine';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';
import type { Snapshot } from './types';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday
const goals180 = { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 };

/** A mutable clock that can also be advanced; the same object goes to createEngine. */
interface TestClock {
  t: number;
  now(): number;
  advance(ms: number): void;
}

async function makeEngine() {
  const clock: TestClock = {
    t: T,
    now() {
      return this.t;
    },
    advance(ms: number) {
      this.t += ms;
    },
  };
  let n = 0;
  const engine = await createEngine({
    clock,
    rng: new SeededRng(1),
    storage: createMemoryStorage(),
    localTime: fixedOffsetLocalTime(0),
    ids: () => `id-${++n}`,
    knownPackIds: ['p-default', 'p-two'],
    defaultPackId: 'p-default',
  });
  engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
  return { engine, clock };
}

/** A recording listener. */
function recorder() {
  const calls: Snapshot[] = [];
  return { calls, listener: (snapshot: Snapshot) => void calls.push(snapshot) };
}

describe('engine subscribe', () => {
  it('an effective dispatch notifies a subscriber once with the new snapshot', async () => {
    const { engine } = await makeEngine();
    const rec = recorder();
    engine.subscribe(rec.listener);
    engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    expect(rec.calls).toHaveLength(1);
    expect(rec.calls[0]?.goals.dailyLimitMinutes).toBe(180);
  });

  it('an ignored dispatch does not notify', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T }); // one real start, before subscribing
    const rec = recorder();
    engine.subscribe(rec.listener);
    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 0, maxContinuousMinutes: 120, breakMinutes: 10 },
    });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T }); // duplicate start
    engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'nope', at: T });
    engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ['ghost'] });
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: {} });
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: true, muted: false } });
    expect(rec.calls).toHaveLength(0);
  });

  it('every valid tick notifies once and an invalid-clock tick does not', async () => {
    const { engine, clock } = await makeEngine();
    const rec = recorder();
    engine.subscribe(rec.listener);
    for (const t of [T + 60_000, T + 120_000, T + 180_000]) {
      clock.t = t;
      engine.tick();
    }
    expect(rec.calls).toHaveLength(3);
    clock.t = NaN;
    engine.tick();
    expect(rec.calls).toHaveLength(3);
  });
});

describe('engine subscriber safety', () => {
  it('unsubscribe stops notifications', async () => {
    const { engine } = await makeEngine();
    const rec = recorder();
    const unsubscribe = engine.subscribe(rec.listener);
    engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    expect(rec.calls).toHaveLength(1);
    unsubscribe();
    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 170, maxContinuousMinutes: 90, breakMinutes: 5 },
    });
    expect(rec.calls).toHaveLength(1);
  });

  it('a throwing listener does not stop other listeners or the engine', async () => {
    const { engine } = await makeEngine();
    const l2 = recorder();
    engine.subscribe(() => {
      throw new Error('listener failed');
    });
    engine.subscribe(l2.listener);
    expect(() => engine.dispatch({ type: 'GoalsChanged', goals: goals180 })).not.toThrow();
    expect(l2.calls).toHaveLength(1);
    expect(engine.getSnapshot().goals.dailyLimitMinutes).toBe(180);
    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 170, maxContinuousMinutes: 90, breakMinutes: 5 },
    });
    expect(l2.calls).toHaveLength(2);
  });

  it('unsubscribing inside a listener is safe', async () => {
    const { engine } = await makeEngine();
    let l1Calls = 0;
    let l2Calls = 0;
    let unsubscribe2: () => void = () => undefined;
    const unsubscribe1 = engine.subscribe(() => {
      l1Calls += 1;
      unsubscribe1();
      unsubscribe2();
    });
    unsubscribe2 = engine.subscribe(() => {
      l2Calls += 1;
    });
    engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    expect(l1Calls).toBe(1);
    expect(l2Calls).toBe(1); // still called for this dispatch: delivery iterates a copy
    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 170, maxContinuousMinutes: 90, breakMinutes: 5 },
    });
    expect(l1Calls).toBe(1);
    expect(l2Calls).toBe(1);
  });
});

describe('engine subscriber isolation', () => {
  it('a listener hears only the engine it subscribed to', async () => {
    const a = await makeEngine();
    const b = await makeEngine();
    const recA = recorder();
    const recB = recorder();
    a.engine.subscribe(recA.listener);
    b.engine.subscribe(recB.listener);
    a.engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    expect(recA.calls).toHaveLength(1);
    expect(recB.calls).toHaveLength(0);
    b.engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    expect(recA.calls).toHaveLength(1);
    expect(recB.calls).toHaveLength(1);
  });
});

describe('engine delivered snapshots', () => {
  it('a delivered snapshot is a copy', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T }); // session id-2
    // The same clock object goes to createEngine and advance. 29 minutes first, then subscribe.
    advance(engine, clock, 1_740_000);
    let l1: Snapshot | null = null;
    let l2: Snapshot | null = null;
    // What L1 saw before it mutated. Asserted after the tick: an assertion thrown inside a listener
    // would be swallowed by the engine's try/catch.
    let l1Saw: unknown = null;
    engine.subscribe((snapshot) => {
      l1 = snapshot;
      l1Saw = {
        sessions: snapshot.openSessions.length,
        startedAt: snapshot.openSessions[0]?.startedAt,
        perGame: { ...snapshot.totals.perGame },
        settings: { ...snapshot.notificationSettings },
      };
      // L1 mutates everything it received.
      snapshot.goals.dailyLimitMinutes = 1;
      snapshot.games.push({ id: 'x', name: 'X', source: 'manual', executable: 'x' });
      snapshot.activePackIds.push('p-two');
      snapshot.notificationSettings.muted = true;
      const first = snapshot.openSessions[0];
      if (first !== undefined) first.startedAt = 0;
      snapshot.totals.perGame['id-1'] = 999;
    });
    engine.subscribe((snapshot) => {
      l2 = snapshot;
    });
    clock.t = 642_600_000; // T + 30 min
    engine.tick();

    expect(l1).not.toBeNull();
    expect(l2).not.toBeNull();
    expect(l1Saw).toStrictEqual({
      sessions: 1,
      startedAt: 640_800_000,
      perGame: { 'id-1': 30 },
      settings: { enabled: true, muted: false },
    });
    const expectUntouched = (snap: Snapshot | null, label: string): void => {
      expect(snap, label).not.toBeNull();
      if (snap === null) return;
      expect(snap.goals.dailyLimitMinutes, label).toBe(240);
      expect(snap.games, label).toStrictEqual([
        { id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe' },
      ]);
      expect(snap.activePackIds, label).toStrictEqual(['p-default']);
      expect(snap.notificationSettings, label).toStrictEqual({ enabled: true, muted: false });
      expect(snap.openSessions[0]?.startedAt, label).toBe(640_800_000);
      expect(snap.totals.perGame, label).toStrictEqual({ 'id-1': 30 });
    };
    expectUntouched(l2, 'the other listener');
    expectUntouched(engine.getSnapshot(), 'a fresh getSnapshot');
  });
});
