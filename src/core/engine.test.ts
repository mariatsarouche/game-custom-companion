import { describe, expect, it } from 'vitest';
import { SimulatedClock } from './clock';
import { createEngine } from './engine';
import type { EngineConfig } from './types';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday
const MINUTE = 60_000;

async function makeEngine(config?: Partial<EngineConfig>) {
  const clock = new SimulatedClock(T);
  let n = 0;
  const ids = (): string => `id-${++n}`;
  const storage = createMemoryStorage();
  const engine = await createEngine({
    clock,
    rng: new SeededRng(1),
    storage,
    localTime: fixedOffsetLocalTime(0),
    ids,
    knownPackIds: ['p-default', 'p-two'],
    defaultPackId: 'p-default',
    ...(config === undefined ? {} : { config }),
  });
  return { engine, clock, storage };
}

describe('createEngine skeleton', () => {
  it('a fresh engine snapshot holds the defaults', async () => {
    const { engine } = await makeEngine();
    expect(engine.getSnapshot()).toStrictEqual({
      now: 640_800_000,
      goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
      activePackIds: ['p-default'],
      notificationSettings: { enabled: true, muted: false },
      games: [],
      openSessions: [],
      totals: { todayMinutes: 0, weekMinutes: 0, perGame: {} },
      continuousMinutes: 0,
      tier: 0,
      ignoredReminders: 0,
    });
    expect(engine.startupEvents).toStrictEqual([]);
  });

  it('snapshot.now reads the injected clock on every call', async () => {
    const { engine, clock } = await makeEngine();
    clock.set(T + 5 * MINUTE);
    expect(engine.getSnapshot().now).toBe(641_100_000);
  });

  it('getSnapshot returns a copy', async () => {
    const { engine } = await makeEngine();
    const first = engine.getSnapshot();
    first.goals.dailyLimitMinutes = 1;
    first.games.push({ id: 'x', name: 'X', source: 'manual', executable: 'x' });
    first.activePackIds.push('p-two');
    first.notificationSettings.enabled = false;
    first.notificationSettings.muted = true;
    first.totals.todayMinutes = 99;
    first.totals.perGame['x'] = 99;
    first.openSessions.push({ id: 's', gameId: 'x', startedAt: T, endedAt: null, lastSeenAt: T });
    const second = engine.getSnapshot();
    expect(second.goals.dailyLimitMinutes).toBe(240);
    expect(second.games).toStrictEqual([]);
    expect(second.activePackIds).toStrictEqual(['p-default']);
    expect(second.notificationSettings).toStrictEqual({ enabled: true, muted: false });
    expect(second.totals).toStrictEqual({ todayMinutes: 0, weekMinutes: 0, perGame: {} });
    expect(second.openSessions).toStrictEqual([]);
  });

  it('DEFAULT_ENGINE_CONFIG is 120 seconds and 10 minutes', async () => {
    const { engine } = await makeEngine();
    expect(engine.config).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 10 });
  });

  it('a partial config is merged with the defaults', async () => {
    const { engine } = await makeEngine({ ackWindowMinutes: 5 });
    expect(engine.config).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 5 });
    expect(engine.startupEvents).toStrictEqual([]);
  });

  it('a small positive finite maxTickGapSeconds is accepted unchanged', async () => {
    const { engine } = await makeEngine({ maxTickGapSeconds: 0.5 });
    expect(engine.config).toStrictEqual({ maxTickGapSeconds: 0.5, ackWindowMinutes: 10 });
    expect(engine.startupEvents).toStrictEqual([]);
  });

  it('an invalid maxTickGapSeconds falls back to 120 with one INVALID_CONFIG startup warning', async () => {
    for (const bad of [0, -1, NaN, Infinity]) {
      const { engine } = await makeEngine({ maxTickGapSeconds: bad });
      expect(engine.config, `value ${bad}`).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 10 });
      expect(engine.startupEvents, `value ${bad}`).toHaveLength(1);
      expect(engine.startupEvents[0]).toMatchObject({ type: 'Warning', code: 'INVALID_CONFIG' });
    }
  });

  it('an invalid ackWindowMinutes falls back to 10 with one INVALID_CONFIG startup warning', async () => {
    for (const bad of [0, -5, NaN, Infinity]) {
      const { engine } = await makeEngine({ ackWindowMinutes: bad });
      expect(engine.config, `value ${bad}`).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 10 });
      expect(engine.startupEvents, `value ${bad}`).toHaveLength(1);
      expect(engine.startupEvents[0]).toMatchObject({ type: 'Warning', code: 'INVALID_CONFIG' });
    }
  });

  it('a valid value is kept when the other is invalid', async () => {
    const a = await makeEngine({ maxTickGapSeconds: 30, ackWindowMinutes: NaN });
    expect(a.engine.config).toStrictEqual({ maxTickGapSeconds: 30, ackWindowMinutes: 10 });
    expect(a.engine.startupEvents).toHaveLength(1);
    expect(a.engine.startupEvents[0]).toMatchObject({ code: 'INVALID_CONFIG' });

    const b = await makeEngine({ maxTickGapSeconds: 0, ackWindowMinutes: 3 });
    expect(b.engine.config).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 3 });
    expect(b.engine.startupEvents).toHaveLength(1);
    expect(b.engine.startupEvents[0]).toMatchObject({ code: 'INVALID_CONFIG' });

    const c = await makeEngine({ maxTickGapSeconds: 0, ackWindowMinutes: NaN });
    expect(c.engine.config).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 10 });
    expect(c.engine.startupEvents).toHaveLength(2);
    expect(c.engine.startupEvents[0]).toMatchObject({ code: 'INVALID_CONFIG' });
    expect((c.engine.startupEvents[0] as { message: string }).message).toContain('maxTickGapSeconds');
    expect(c.engine.startupEvents[1]).toMatchObject({ code: 'INVALID_CONFIG' });
    expect((c.engine.startupEvents[1] as { message: string }).message).toContain('ackWindowMinutes');

    const d = await makeEngine({ maxTickGapSeconds: undefined, ackWindowMinutes: undefined });
    expect(d.engine.config).toStrictEqual({ maxTickGapSeconds: 120, ackWindowMinutes: 10 });
    expect(d.engine.startupEvents).toStrictEqual([]);
  });
});
