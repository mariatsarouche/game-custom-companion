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

describe('engine inconsistent documents', () => {
  const NOW = 644_400_000; // T + 60 min
  const baseDoc = {
    schemaVersion: 1,
    games: [{ id: 'g1', name: 'A', source: 'manual', executable: 'a.exe' }],
    goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
    activePackIds: ['p-default'],
    notificationSettings: { enabled: true, muted: false },
    sessions: [] as unknown[],
    reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
  };

  async function engineFor(doc: object) {
    const sim = new SimulatedClock(NOW);
    let n = 0;
    const engine = await createEngine({
      clock: sim,
      rng: new SeededRng(1),
      storage: createMemoryStorage(JSON.stringify(doc)),
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++n}`,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    return { engine, sim };
  }

  it('endedAt before startedAt, or lastSeenAt before startedAt: no throw and totals are not negative', async () => {
    const doc = {
      ...baseDoc,
      sessions: [
        { id: 's1', gameId: 'g1', startedAt: 641_000_000, endedAt: 640_900_000, lastSeenAt: 641_000_000 },
        { id: 's2', gameId: 'g1', startedAt: 642_000_000, endedAt: null, lastSeenAt: 641_900_000 },
      ],
    };
    const { engine } = await engineFor(doc);
    const snap = engine.getSnapshot();
    expect(Number.isFinite(snap.totals.todayMinutes)).toBe(true);
    expect(snap.totals.todayMinutes).toBeGreaterThanOrEqual(0);
    expect(snap.openSessions).toStrictEqual([]);
  });

  it('duplicate game or session ids: the engine ticks and dispatches without throwing', async () => {
    const doc = {
      ...baseDoc,
      games: [
        { id: 'g1', name: 'A', source: 'manual', executable: 'a.exe' },
        { id: 'g1', name: 'B', source: 'manual', executable: 'b.exe' },
      ],
      sessions: [
        { id: 's3', gameId: 'g1', startedAt: 640_800_000, endedAt: 641_400_000, lastSeenAt: 641_400_000 },
        { id: 's3', gameId: 'g1', startedAt: 642_000_000, endedAt: 642_600_000, lastSeenAt: 642_600_000 },
      ],
    };
    const { engine } = await engineFor(doc);
    expect(() => engine.dispatch({ type: 'GameStarted', gameId: 'g1', at: NOW })).not.toThrow();
    expect(() => engine.tick()).not.toThrow();
    expect(() => engine.getSnapshot()).not.toThrow();
  });

  it('a session for an unknown game still counts in totals', async () => {
    const doc = {
      ...baseDoc,
      sessions: [
        { id: 's1', gameId: 'ghost-game', startedAt: 640_800_000, endedAt: 641_400_000, lastSeenAt: 641_400_000 },
      ],
    };
    const { engine } = await engineFor(doc);
    const snap = engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(10);
    expect(snap.totals.perGame).toStrictEqual({ 'ghost-game': 10 });
  });
});

/** A storage that records every save() call and delegates to a memory storage. */
function createRecordingStorage(initial: string | null = null) {
  const inner = createMemoryStorage(initial);
  const saves: string[] = [];
  return {
    saves,
    stored: () => inner.stored(),
    load: () => inner.load(),
    backup: (data: string) => inner.backup(data),
    save: async (data: string) => {
      saves.push(data);
      await inner.save(data);
    },
  };
}

/** Lets queued async saves finish. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** The last saved document, parsed. */
const lastSaved = (saves: string[]): Record<string, unknown> =>
  JSON.parse(saves[saves.length - 1] ?? 'null') as Record<string, unknown>;

describe('engine save after dispatch', () => {
  const T0 = 640_800_000;
  const MIN = 60_000;

  async function savingEngine(initial: string | null = null) {
    const clock = new SimulatedClock(T0);
    const storage = createRecordingStorage(initial);
    let n = 0;
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++n}`,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    return { engine, clock, storage };
  }

  it('each state-changing event saves the full state once', async () => {
    const { engine, clock, storage } = await savingEngine();
    const step = async (event: Parameters<typeof engine.dispatch>[0], expectedSaves: number) => {
      engine.dispatch(event);
      await settle();
      expect(storage.saves, event.type).toHaveLength(expectedSaves);
      return lastSaved(storage.saves);
    };

    let doc = await step({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } }, 1);
    expect(doc['games']).toStrictEqual([{ id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe' }]);

    doc = await step({ type: 'GameStarted', gameId: 'id-1', at: T0 }, 2);
    expect(doc['sessions']).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: T0, endedAt: null, lastSeenAt: T0 },
    ]);

    doc = await step({ type: 'GameStopped', gameId: 'id-1', at: T0 + MIN }, 3);
    expect(doc['sessions']).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: T0, endedAt: T0 + MIN, lastSeenAt: T0 + MIN },
    ]);

    clock.set(T0 + 2 * MIN);
    doc = await step({ type: 'GameRemoved', gameId: 'id-1' }, 4);
    expect(doc['games']).toStrictEqual([
      { id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe', removedAt: T0 + 2 * MIN },
    ]);

    doc = await step(
      { type: 'GoalsChanged', goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 } },
      5,
    );
    expect(doc['goals']).toStrictEqual({ dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 });

    doc = await step({ type: 'ActivePacksChanged', activePackIds: ['p-two'] }, 6);
    expect(doc['activePackIds']).toStrictEqual(['p-two']);

    // A settings event that really changes a value still saves once.
    doc = await step({ type: 'NotificationSettingsChanged', settings: { muted: true } }, 7);
    expect(doc['notificationSettings']).toStrictEqual({ enabled: true, muted: true });

    // An acknowledgment changes reminderState.
    const withPending = {
      ...savedDoc,
      activePackIds: ['p-default'],
      reminderState: {
        runStart: null,
        lastReminderTier: 1,
        ignoredReminders: 0,
        pending: [{ reminderId: 'r1', tier: 1, issuedAt: 640_800_000, deadline: 641_400_000 }],
      },
    };
    const second = await savingEngine(JSON.stringify(withPending));
    second.engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'r1', at: 641_000_000 });
    await settle();
    expect(second.storage.saves).toHaveLength(1);
    expect((lastSaved(second.storage.saves)['reminderState'] as { pending: unknown[] }).pending).toStrictEqual([]);
  });

  it('ignored events do not save', async () => {
    const { engine, storage } = await savingEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T0 });
    await settle();
    const baseline = storage.saves.length;
    expect(baseline).toBe(2);

    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 0, maxContinuousMinutes: 120, breakMinutes: 10 },
    });
    engine.dispatch({ type: 'GameStarted', gameId: 'nope', at: T0 });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T0 }); // duplicate
    engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'nope', at: T0 });
    engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ['ghost'] });
    engine.dispatch({
      type: 'NotificationSettingsChanged',
      settings: { enabled: 'no' } as unknown as { enabled?: boolean },
    });
    engine.dispatch({ type: 'GameAdded', game: { name: '', source: 'manual', executable: 'x.exe' } });
    engine.dispatch({ type: 'GameRemoved', gameId: 'nope' });
    // Accepted but changing nothing: no provided field, or values equal to the stored defaults.
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: undefined } });
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: {} });
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: true, muted: false } });
    await settle();
    expect(storage.saves).toHaveLength(baseline);
  });

  it('the saved document reloads to the same snapshot', async () => {
    const clock = new SimulatedClock(T0 + 5 * MIN);
    const storage = createRecordingStorage();
    let n = 0;
    const deps = {
      clock,
      rng: new SeededRng(1),
      localTime: fixedOffsetLocalTime(0),
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    };
    const first = await createEngine({ ...deps, storage, ids: () => `id-${++n}` });
    first.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    first.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T0 });
    first.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T0 + MIN });
    first.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 },
    });
    first.dispatch({ type: 'ActivePacksChanged', activePackIds: ['p-two'] });
    first.dispatch({ type: 'NotificationSettingsChanged', settings: { muted: true } });
    await settle();

    const second = await createEngine({
      ...deps,
      storage: createMemoryStorage(storage.stored()),
      ids: () => 'other',
    });
    expect(second.getSnapshot()).toStrictEqual(first.getSnapshot());
  });
});

describe('engine save after tick', () => {
  const T1 = 640_800_000;
  const MIN1 = 60_000;

  /** A mutable clock; the same object goes to createEngine. */
  async function tickEngine(goals?: { dailyLimitMinutes: number; maxContinuousMinutes: number; breakMinutes: number }) {
    const clock = { t: T1, now() { return this.t; } };
    const storage = createRecordingStorage();
    let n = 0;
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++n}`,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    if (goals !== undefined) engine.dispatch({ type: 'GoalsChanged', goals });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T1 });
    await settle();
    return { engine, clock, storage };
  }

  it('a tick that moves lastSeenAt saves it', async () => {
    const { engine, clock, storage } = await tickEngine();
    const before = storage.saves.length;
    clock.t = 640_860_000;
    engine.tick();
    await settle();
    expect(storage.saves.length - before).toBe(1);
    const sessions = lastSaved(storage.saves)['sessions'] as { endedAt: number | null; lastSeenAt: number }[];
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.endedAt).toBeNull();
    expect(sessions[0]?.lastSeenAt).toBe(640_860_000);
  });

  it('a tick that changes nothing does not save', async () => {
    // An engine with no open session.
    const clock = { t: T1, now() { return this.t; } };
    const storage = createRecordingStorage();
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => 'x',
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    clock.t = T1 + MIN1;
    engine.tick();
    await settle();
    expect(storage.saves).toHaveLength(0);

    // A game started at T and a tick at the same instant. The heartbeat changes nothing, but the
    // first tick records the run start: reminderState.runStart goes from null to T, so it saves once.
    const started = await tickEngine();
    const before = started.storage.saves.length;
    started.engine.tick(); // clock still at 640_800_000
    await settle();
    expect(started.storage.saves.length - before).toBe(1);
    const savedState = lastSaved(started.storage.saves)['reminderState'] as { runStart: number | null };
    expect(savedState.runStart).toBe(T1);
    // A second tick at the same instant changes nothing: 0 more saves.
    started.engine.tick();
    await settle();
    expect(started.storage.saves.length - before).toBe(1);
  });

  it('a tick that changes only the reminder state saves', async () => {
    const G60 = { dailyLimitMinutes: 240, maxContinuousMinutes: 60, breakMinutes: 10 };
    const { engine, clock, storage } = await tickEngine(G60);
    for (let k = 1; k <= 45; k++) {
      clock.t = T1 + k * MIN1;
      engine.tick();
    }
    clock.t = 643_800_000; // T + 50 min
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: 643_800_000 });
    await settle();
    const before = storage.saves.length;
    for (const k of [51, 52, 53, 54]) {
      clock.t = T1 + k * MIN1;
      engine.tick();
      await settle();
      expect(storage.saves.length - before, `idle tick T+${k}M`).toBe(0);
    }
    clock.t = 644_100_000; // T + 55 min: the reminder expires
    engine.tick();
    await settle();
    expect(storage.saves.length - before).toBe(1);
    const rs = lastSaved(storage.saves)['reminderState'] as { ignoredReminders: number };
    expect(rs.ignoredReminders).toBe(1);
  });
});

describe('engine crash recovery after ticks', () => {
  it('a crash after N ticks recovers to the last heartbeat', async () => {
    const storage = createMemoryStorage(); // shared by both engines
    const knownPackIds = ['p-default', 'p-two'];

    // Engine A: add a game, start it at T, five 60 s ticks (last heartbeat 641_100_000).
    const clockA = { t: 640_800_000, now() { return this.t; } };
    let a = 0;
    const engineA = await createEngine({
      clock: clockA,
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++a}`,
      knownPackIds,
      defaultPackId: 'p-default',
    });
    engineA.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engineA.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 640_800_000 });
    for (const t of [640_860_000, 640_920_000, 640_980_000, 641_040_000, 641_100_000]) {
      clockA.t = t;
      engineA.tick();
      // Ticks arrive in separate timer callbacks. A synchronous tick loop would coalesce into one queued write.
      await settle();
    }
    await settle();
    // Engine A is dropped here without stopping the game (a crash).

    // Engine B on the same storage, one hour after the start.
    let b = 0;
    const engineB = await createEngine({
      clock: { now: () => 644_400_000 },
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => `other-${++b}`,
      knownPackIds,
      defaultPackId: 'p-default',
    });
    const snap = engineB.getSnapshot();
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(5);
  });
});

/** A memory storage that counts started saves and can hold the first save until the test releases it. */
function createControlledStorage() {
  const inner = createMemoryStorage();
  let started = 0;
  let holdFirst = false;
  let release: (() => void) | null = null;
  return {
    failures: inner.failures,
    stored: () => inner.stored(),
    started: () => started,
    holdFirstSave: () => {
      holdFirst = true;
    },
    releaseFirstSave: () => release?.(),
    load: () => inner.load(),
    backup: (data: string) => inner.backup(data),
    save: (data: string): Promise<void> => {
      started += 1;
      if (holdFirst && started === 1) {
        return new Promise<void>((resolve, reject) => {
          release = () => {
            inner.save(data).then(resolve, reject);
          };
        });
      }
      return inner.save(data);
    },
  };
}

describe('engine save failure and ordering', () => {
  const T2 = 640_800_000;
  const goals180 = { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 };

  async function controlledEngine() {
    const clock = { t: T2, now() { return this.t; } };
    const storage = createControlledStorage();
    let n = 0;
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++n}`,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    return { engine, clock, storage };
  }

  it('a rejected save does not throw and the engine keeps running', async () => {
    const { engine, clock, storage } = await controlledEngine();
    storage.failures.save = true;
    let out: unknown;
    expect(() => {
      out = engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    }).not.toThrow();
    expect(out).toStrictEqual([]);
    await settle();
    expect(engine.getSnapshot().goals.dailyLimitMinutes).toBe(180);
    clock.t = T2 + 60_000;
    expect(() => engine.tick()).not.toThrow();
  });

  it('the next change saves the latest full state', async () => {
    const { engine, storage } = await controlledEngine();
    storage.failures.save = true;
    engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    await settle();
    expect(storage.stored()).toBeNull();
    storage.failures.save = false;
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { muted: true } });
    await settle();
    const doc = JSON.parse(storage.stored() ?? 'null') as {
      goals: { dailyLimitMinutes: number };
      notificationSettings: { muted: boolean };
    };
    expect(doc.goals.dailyLimitMinutes).toBe(180);
    expect(doc.notificationSettings.muted).toBe(true);
  });

  it('a slow earlier save cannot overwrite a later one', async () => {
    const { engine, storage } = await controlledEngine();
    storage.holdFirstSave();
    // Change A and change B with no await in between.
    engine.dispatch({ type: 'GoalsChanged', goals: goals180 });
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { muted: true } });
    await settle();
    // The held first save writes its own document only when released; the others write at once.
    // Soft assertions, so a failure in the counts does not hide the stored-document checks below.
    expect.soft(storage.started(), 'one save started before the release').toBe(1);
    expect.soft(storage.stored(), 'nothing written before the release').toBeNull();
    storage.releaseFirstSave();
    await settle();
    expect.soft(storage.started(), 'two saves started after the release').toBe(2);
    const doc = JSON.parse(storage.stored() ?? 'null') as {
      goals: { dailyLimitMinutes: number };
      notificationSettings: { muted: boolean };
    };
    expect.soft(doc.goals.dailyLimitMinutes, 'stored goals after the release').toBe(180);
    expect.soft(doc.notificationSettings.muted, 'stored muted after the release').toBe(true);
  });
});
