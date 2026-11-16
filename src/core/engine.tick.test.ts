import { describe, expect, it } from 'vitest';
import { createEngine } from './engine';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday

/** A plain mutable clock: a SimulatedClock may refuse NaN. */
interface TestClock {
  t: number;
  now(): number;
}

async function makeEngine() {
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
