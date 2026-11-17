import { describe, expect, it } from 'vitest';
import { SimulatedClock } from './clock';
import { createEngine } from './engine';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';
import type { EngineConfig } from './types';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday

const savedDoc = {
  schemaVersion: 1,
  games: [{ id: 'g1', name: 'Doom', source: 'manual', executable: 'doom.exe' }],
  goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 15 },
  activePackIds: ['p-two'],
  notificationSettings: { enabled: false, muted: true },
  sessions: [],
  reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
};

async function makeEngine(doc: string | null, config?: Partial<EngineConfig>) {
  const storage = createMemoryStorage(doc);
  let n = 0;
  const engine = await createEngine({
    clock: new SimulatedClock(T),
    rng: new SeededRng(1),
    storage,
    localTime: fixedOffsetLocalTime(0),
    ids: () => `id-${++n}`,
    knownPackIds: ['p-default', 'p-two'],
    defaultPackId: 'p-default',
    ...(config === undefined ? {} : { config }),
  });
  return { engine, storage };
}

describe('engine load at startup', () => {
  it('a saved document restores games, goals, packs and settings', async () => {
    const { engine } = await makeEngine(JSON.stringify(savedDoc));
    const snap = engine.getSnapshot();
    expect(snap.games).toStrictEqual([{ id: 'g1', name: 'Doom', source: 'manual', executable: 'doom.exe' }]);
    expect(snap.goals).toStrictEqual({ dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 15 });
    expect(snap.activePackIds).toStrictEqual(['p-two']);
    expect(snap.notificationSettings).toStrictEqual({ enabled: false, muted: true });
    expect(engine.startupEvents).toStrictEqual([]);
  });

  it('a corrupt document starts with defaults, reports STORAGE_CORRUPT and backs up once', async () => {
    const { engine, storage } = await makeEngine('not json{');
    const snap = engine.getSnapshot();
    expect(snap.games).toStrictEqual([]);
    expect(snap.goals).toStrictEqual({ dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 });
    expect(snap.activePackIds).toStrictEqual(['p-default']);
    expect(snap.notificationSettings).toStrictEqual({ enabled: true, muted: false });
    expect(engine.startupEvents).toHaveLength(1);
    expect(engine.startupEvents[0]).toMatchObject({ type: 'Warning', code: 'STORAGE_CORRUPT' });
    expect(storage.backups()).toStrictEqual(['not json{']);
  });

  it('an unknown saved pack id becomes defaultPackId and reports MISSING_PACK', async () => {
    const ghostDoc = JSON.stringify({ ...savedDoc, activePackIds: ['ghost'] });

    // Case 1: only the load warning.
    const one = await makeEngine(ghostDoc);
    expect(one.engine.getSnapshot().activePackIds).toStrictEqual(['p-default']);
    expect(one.engine.startupEvents).toHaveLength(1);
    expect(one.engine.startupEvents[0]).toMatchObject({ type: 'Warning', code: 'MISSING_PACK' });

    // Case 2: config warnings come first, then load warnings.
    const two = await makeEngine(ghostDoc, { maxTickGapSeconds: 0 });
    expect(two.engine.startupEvents.map((e) => (e.type === 'Warning' ? e.code : e.type))).toStrictEqual([
      'INVALID_CONFIG',
      'MISSING_PACK',
    ]);
  });
});

describe('engine startup recovery', () => {
  const NOW = 651_600_000;
  const recoveryDoc = {
    schemaVersion: 1,
    games: [
      { id: 'g1', name: 'A', source: 'manual', executable: 'a.exe' },
      { id: 'g2', name: 'B', source: 'manual', executable: 'b.exe' },
    ],
    goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
    activePackIds: ['p-default'],
    notificationSettings: { enabled: true, muted: false },
    sessions: [
      { id: 's1', gameId: 'g1', startedAt: 640_800_000, endedAt: null, lastSeenAt: 641_700_000 },
      { id: 's2', gameId: 'g2', startedAt: 641_000_000, endedAt: null, lastSeenAt: 641_000_000 },
    ],
    reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
  };

  /** A mutable clock at 651_600_000; the same object goes to createEngine. */
  async function recover() {
    const sim = new SimulatedClock(NOW);
    let n = 0;
    const engine = await createEngine({
      clock: sim,
      rng: new SeededRng(1),
      storage: createMemoryStorage(JSON.stringify(recoveryDoc)),
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++n}`,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    return { engine, sim };
  }

  it('sessions left open are closed at their persisted lastSeenAt', async () => {
    const { engine } = await recover();
    const snap = engine.getSnapshot();
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(15);
    expect(snap.totals.perGame['g1']).toBe(15);
  });

  it('recovery is complete when createEngine resolves', async () => {
    const { engine } = await recover();
    expect(engine.getSnapshot().openSessions).toStrictEqual([]);
    expect(engine.dispatch({ type: 'GameStarted', gameId: 'g1', at: NOW })).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-1', gameId: 'g1', startedAt: NOW, endedAt: null, lastSeenAt: NOW },
    ]);
  });

  it('a re-announced game opens a new session from now and downtime is not counted', async () => {
    const { engine, sim } = await recover();
    engine.dispatch({ type: 'GameStarted', gameId: 'g1', at: NOW });
    sim.advance(60_000);
    engine.tick();
    expect(engine.getSnapshot().totals.todayMinutes).toBe(16);
  });
});
