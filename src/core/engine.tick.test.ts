import { describe, expect, it } from 'vitest';
import { createEngine } from './engine';
import type { EngineConfig } from './types';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday

/** A plain mutable clock: a SimulatedClock may refuse NaN. */
interface TestClock {
  t: number;
  now(): number;
}

async function makeEngine(config?: Partial<EngineConfig>) {
  const clock: TestClock = { t: T, now() { return this.t; } };
  let n = 0;
  const ids = (): string => `id-${++n}`;
  const engine = await createEngine({
    clock,
    rng: new SeededRng(1),
    storage: createMemoryStorage(),
    localTime: fixedOffsetLocalTime(0),
    ids,
    knownPackIds: ['p-default', 'p-two'],
    defaultPackId: 'p-default',
    ...(config === undefined ? {} : { config }),
  });
  engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
  engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
  return { engine, clock };
}

describe('engine tick skeleton', () => {
  it('a tick moves lastSeenAt of open sessions to now', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    expect(engine.tick()).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: 640_800_000, endedAt: null, lastSeenAt: 640_860_000 },
    ]);
  });

  it('the first tick is never a suspend', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 651_600_000;
    expect(engine.tick()).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: 640_800_000, endedAt: null, lastSeenAt: 651_600_000 },
    ]);
  });

  it('an invalid clock value warns INVALID_EVENT and does not advance lastTickAt', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    engine.tick();
    clock.t = NaN;
    const bad = engine.tick();
    expect(bad).toHaveLength(1);
    expect(bad[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
    clock.t = 640_981_000; // 121 s after the last good tick
    expect(engine.tick()).toStrictEqual([]);
    const snap = engine.getSnapshot();
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(1);
  });
});

describe('engine suspend detection', () => {
  it('a gap of exactly 120 seconds is not a suspend', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    engine.tick();
    clock.t = 640_980_000; // gap 120_000 ms
    expect(engine.tick()).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: 640_800_000, endedAt: null, lastSeenAt: 640_980_000 },
    ]);
  });

  it('a gap of 121 seconds closes open sessions at the previous heartbeat', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    engine.tick();
    clock.t = 640_981_000; // gap 121_000 ms
    expect(engine.tick()).toStrictEqual([]);
    const snap = engine.getSnapshot();
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(1);
  });

  it('a configured maxTickGapSeconds overrides the default', async () => {
    const a = await makeEngine({ maxTickGapSeconds: 30 });
    a.clock.t = 640_860_000;
    a.engine.tick();
    a.clock.t = 640_890_000; // 30 s
    a.engine.tick();
    expect(a.engine.getSnapshot().openSessions).toHaveLength(1);

    const b = await makeEngine({ maxTickGapSeconds: 30 });
    b.clock.t = 640_860_000;
    b.engine.tick();
    b.clock.t = 640_891_000; // 31 s
    b.engine.tick();
    const snap = b.engine.getSnapshot();
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(1);
  });
});

describe('engine suspend before totals', () => {
  it('totals after a suspend tick exclude the gap', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    engine.tick();
    clock.t = 644_460_000; // T + 61 min
    engine.tick();
    const snap = engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(1);
    expect(snap.openSessions).toStrictEqual([]);
  });

  it('a GameStarted after a suspend opens a new session from now', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    engine.tick();
    clock.t = 644_460_000;
    engine.tick();
    expect(engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 644_460_000 })).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-3', gameId: 'id-1', startedAt: 644_460_000, endedAt: null, lastSeenAt: 644_460_000 },
    ]);
    clock.t = 644_520_000; // 60 s later
    engine.tick();
    expect(engine.getSnapshot().totals.todayMinutes).toBe(2);
  });

  it('a clock that moves backwards is not a suspend and does not throw', async () => {
    const { engine, clock } = await makeEngine();
    clock.t = 640_860_000;
    engine.tick();
    clock.t = 640_830_000;
    expect(engine.tick()).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: 640_800_000, endedAt: null, lastSeenAt: 640_860_000 },
    ]);
  });
});

describe('engine tier input wiring', () => {
  const MIN = 60_000;
  /** n ticks, each after advancing the clock by `ms`. */
  function tickN(engine: { tick(): unknown }, clock: TestClock, n: number, ms: number): void {
    for (let i = 0; i < n; i++) {
      clock.t += ms;
      engine.tick();
    }
  }

  it('75 percent of maxContinuousMinutes while running gives tier 1', async () => {
    const { engine, clock } = await makeEngine();
    tickN(engine, clock, 44, 120_000); // 88 min, ratio 0.733
    expect(engine.getSnapshot().tier).toBe(0);
    tickN(engine, clock, 1, 120_000); // 90 min
    expect(engine.getSnapshot().tier).toBe(1);
  });

  it('an idle state passes continuous 0 to the tier even when continuousMinutes is above 0', async () => {
    const { engine, clock } = await makeEngine();
    tickN(engine, clock, 50, 120_000); // T + 100 min = 646_800_000
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: 646_800_000 });
    tickN(engine, clock, 1, 120_000); // T + 102 min = 646_920_000
    const snap = engine.getSnapshot();
    expect(snap.tier).toBe(0);
    expect(snap.continuousMinutes).toBe(102);
  });

  it('an idle state with today at or above the daily limit stays tier 2', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 60, maxContinuousMinutes: 120, breakMinutes: 10 },
    });
    tickN(engine, clock, 30, 120_000); // today 60
    expect(engine.getSnapshot().tier).toBe(2);
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 60 * MIN });
    clock.t = T + 62 * MIN;
    expect(engine.tick()).toStrictEqual([]);
    expect(engine.getSnapshot().tier).toBe(2);
  });
});
