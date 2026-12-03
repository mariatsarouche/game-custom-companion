import { describe, expect, it } from 'vitest';
import { SimulatedClock } from './clock';
import { createEngine } from './engine';
import type { EngineConfig, LocalTime } from './types';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday
const MINUTE = 60_000;

async function makeEngine(config?: Partial<EngineConfig>, localTime: LocalTime = fixedOffsetLocalTime(0)) {
  const clock = new SimulatedClock(T);
  let n = 0;
  const ids = (): string => `id-${++n}`;
  const storage = createMemoryStorage();
  const engine = await createEngine({
    clock,
    rng: new SeededRng(1),
    storage,
    localTime,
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

  it('valid goals replace the snapshot goals', async () => {
    const { engine } = await makeEngine();
    const out = engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 },
    });
    expect(out).toStrictEqual([]);
    expect(engine.getSnapshot().goals).toStrictEqual({
      dailyLimitMinutes: 180,
      maxContinuousMinutes: 90,
      breakMinutes: 5,
    });
  });

  it('invalid goals keep the previous goals and warn INVALID_GOALS', async () => {
    for (const bad of [0, 1.5]) {
      const { engine } = await makeEngine();
      const out = engine.dispatch({
        type: 'GoalsChanged',
        goals: { dailyLimitMinutes: bad, maxContinuousMinutes: 120, breakMinutes: 10 },
      });
      expect(out, `value ${bad}`).toHaveLength(1);
      expect(out[0], `value ${bad}`).toMatchObject({ type: 'Warning', code: 'INVALID_GOALS' });
      expect(engine.getSnapshot().goals, `value ${bad}`).toStrictEqual({
        dailyLimitMinutes: 240,
        maxContinuousMinutes: 120,
        breakMinutes: 10,
      });
    }
  });

  it('goals are copied, not aliased', async () => {
    const { engine } = await makeEngine();
    const goals = { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 };
    engine.dispatch({ type: 'GoalsChanged', goals });
    goals.dailyLimitMinutes = 1;
    expect(engine.getSnapshot().goals).toStrictEqual({
      dailyLimitMinutes: 180,
      maxContinuousMinutes: 90,
      breakMinutes: 5,
    });
  });

  it('a valid add appears in snapshot.games with the injected id', async () => {
    const { engine } = await makeEngine();
    const out = engine.dispatch({
      type: 'GameAdded',
      game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
    });
    expect(out).toStrictEqual([]);
    expect(engine.getSnapshot().games).toStrictEqual([
      { id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe' },
    ]);
  });

  it('an invalid add leaves games unchanged and warns INVALID_EVENT', async () => {
    const bad = [
      { name: '', source: 'manual' as const, executable: 'doom.exe' },
      { name: 'Doom', source: 'manual' as const, executable: '' },
    ];
    for (const game of bad) {
      const { engine } = await makeEngine();
      const out = engine.dispatch({ type: 'GameAdded', game });
      expect(out, JSON.stringify(game)).toHaveLength(1);
      expect(out[0], JSON.stringify(game)).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      expect(engine.getSnapshot().games, JSON.stringify(game)).toStrictEqual([]);
    }
  });

  it('a shared executable adds the game and reports EXECUTABLE_CONFLICT', async () => {
    const { engine } = await makeEngine();
    // library.ts findConflicts compares trim().toLowerCase(), so ' X.EXE ' is shared.
    const first = engine.dispatch({
      type: 'GameAdded',
      game: { name: 'A', source: 'manual', executable: 'x.exe' },
    });
    const second = engine.dispatch({
      type: 'GameAdded',
      game: { name: 'B', source: 'manual', executable: ' X.EXE ' },
    });
    expect(first).toStrictEqual([]);
    expect(second).toHaveLength(1);
    expect(second[0]).toMatchObject({ type: 'Warning', code: 'EXECUTABLE_CONFLICT' });
    expect(engine.getSnapshot().games).toHaveLength(2);
  });

  it('a start opens a session at event.at', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    const out = engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 640_740_000 });
    expect(out).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: 640_740_000, endedAt: null, lastSeenAt: 640_740_000 },
    ]);
  });

  it('a duplicate start leaves the snapshot unchanged and does not warn', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 640_740_000 });
    const before = engine.getSnapshot().openSessions;
    const out = engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 640_740_000 });
    expect(out).toStrictEqual([]);
    const after = engine.getSnapshot().openSessions;
    expect(after).toStrictEqual(before);
    expect(after).toHaveLength(1);
  });

  it('a start for an unknown game warns UNKNOWN_GAME', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    const out = engine.dispatch({ type: 'GameStarted', gameId: 'nope', at: 640_740_000 });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'UNKNOWN_GAME' });
    expect(engine.getSnapshot().openSessions).toStrictEqual([]);
  });

  it('a stop closes the session at event.at', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    clock.set(T + 45 * MINUTE);
    const out = engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 30 * MINUTE });
    expect(out).toStrictEqual([]);
    clock.set(T + 60 * MINUTE);
    const snap = engine.getSnapshot();
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(30);
    expect(snap.totals.perGame).toStrictEqual({ 'id-1': 30 });
  });

  it('a stop with no open session warns only when the game is unknown', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    expect(engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T })).toStrictEqual([]);
    const out = engine.dispatch({ type: 'GameStopped', gameId: 'nope', at: T });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'UNKNOWN_GAME' });
  });

  it('an invalid timestamp leaves sessions unchanged and warns INVALID_EVENT', async () => {
    for (const bad of [NaN, -1, 1.5]) {
      const { engine } = await makeEngine();
      engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
      engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
      const out = engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: bad });
      expect(out, `value ${bad}`).toHaveLength(1);
      expect(out[0], `value ${bad}`).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      expect(engine.getSnapshot().openSessions, `value ${bad}`).toStrictEqual([
        { id: 'id-2', gameId: 'id-1', startedAt: T, endedAt: null, lastSeenAt: T },
      ]);
    }
  });

  it('totals use the injected localTime and count an open session up to now', async () => {
    const { engine, clock } = await makeEngine(undefined, fixedOffsetLocalTime(120));
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 682_200_000 });
    clock.set(687_600_000);
    const snap = engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(60);
    expect(snap.totals.weekMinutes).toBe(90);
    expect(snap.totals.perGame).toStrictEqual({ 'id-1': 60 });
  });

  it('continuousMinutes keeps a gap shorter than breakMinutes and resets at exactly breakMinutes', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 30 * MINUTE });
    clock.set(643_140_000);
    expect(engine.getSnapshot().continuousMinutes).toBe(39);
    clock.set(643_200_000);
    expect(engine.getSnapshot().continuousMinutes).toBe(0);
  });

  it('a GoalsChanged breakMinutes change alters continuousMinutes', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 30 * MINUTE });
    clock.set(643_140_000);
    expect(engine.getSnapshot().continuousMinutes).toBe(39);
    engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 5 },
    });
    expect(engine.getSnapshot().continuousMinutes).toBe(0);
  });

  it('a removal archives the game and closes its open sessions at now in one dispatch', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    clock.set(T + 20 * MINUTE);
    const out = engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    expect(out).toStrictEqual([]);
    const snap = engine.getSnapshot();
    expect(snap.games).toStrictEqual([
      { id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe', removedAt: 642_000_000 },
    ]);
    expect(snap.openSessions).toStrictEqual([]);
    const stop = engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: 642_000_000 });
    expect(stop).toHaveLength(1);
    expect(stop[0]).toMatchObject({ type: 'Warning', code: 'UNKNOWN_GAME' });
  });

  it("a removed game's sessions still count in totals", async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    clock.set(T + 20 * MINUTE);
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    clock.set(T + 50 * MINUTE);
    const snap = engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(20);
    expect(snap.totals.perGame).toStrictEqual({ 'id-1': 20 });
  });

  it('an unknown or already-removed id warns INVALID_EVENT and changes nothing', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    clock.set(T + 20 * MINUTE);
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    const unknown = engine.dispatch({ type: 'GameRemoved', gameId: 'nope' });
    expect(unknown).toHaveLength(1);
    expect(unknown[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
    // library.ts removeGame: an already-removed id is an error, not a silent success.
    clock.set(T + 40 * MINUTE);
    const again = engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
    expect(engine.getSnapshot().games[0]?.removedAt).toBe(642_000_000);
  });

  it('known ids replace activePackIds and the array is copied', async () => {
    const { engine } = await makeEngine();
    const ids = ['p-two'];
    const out = engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ids });
    expect(out).toStrictEqual([]);
    expect(engine.getSnapshot().activePackIds).toStrictEqual(['p-two']);
    ids.push('p-default');
    expect(engine.getSnapshot().activePackIds).toStrictEqual(['p-two']);
  });

  it('an unknown id ignores the whole event and warns MISSING_PACK', async () => {
    const { engine } = await makeEngine();
    const out = engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ['p-two', 'ghost'] });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'MISSING_PACK' });
    expect(engine.getSnapshot().activePackIds).toStrictEqual(['p-default']);
    const dup = engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ['ghost', 'ghost'] });
    expect(dup).toHaveLength(1);
    expect(dup[0]).toMatchObject({ type: 'Warning', code: 'MISSING_PACK' });
    expect(engine.getSnapshot().activePackIds).toStrictEqual(['p-default']);
  });

  it('an empty list or a duplicate id is rejected with INVALID_EVENT', async () => {
    for (const ids of [[], ['p-two', 'p-two']]) {
      const { engine } = await makeEngine();
      const out = engine.dispatch({ type: 'ActivePacksChanged', activePackIds: ids });
      expect(out, JSON.stringify(ids)).toHaveLength(1);
      expect(out[0], JSON.stringify(ids)).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      expect(engine.getSnapshot().activePackIds, JSON.stringify(ids)).toStrictEqual(['p-default']);
    }
  });

  it('changing enabled leaves muted unchanged', async () => {
    const { engine } = await makeEngine();
    const first = { muted: true };
    const second = { enabled: false };
    expect(engine.dispatch({ type: 'NotificationSettingsChanged', settings: first })).toStrictEqual([]);
    expect(engine.dispatch({ type: 'NotificationSettingsChanged', settings: second })).toStrictEqual([]);
    expect(engine.getSnapshot().notificationSettings).toStrictEqual({ enabled: false, muted: true });
    first.muted = false;
    Object.assign(second, { enabled: true, muted: false });
    expect(engine.getSnapshot().notificationSettings).toStrictEqual({ enabled: false, muted: true });
  });

  it('changing muted leaves enabled unchanged', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: false } });
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { muted: true } });
    expect(engine.getSnapshot().notificationSettings).toStrictEqual({ enabled: false, muted: true });
    // An explicit undefined means "not provided": the other field is still applied.
    engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: false, muted: false } });
    const out = engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: undefined, muted: true } });
    expect(out).toStrictEqual([]);
    expect(engine.getSnapshot().notificationSettings).toStrictEqual({ enabled: false, muted: true });
    // No provided field: nothing changes, returns [].
    expect(engine.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: undefined } })).toStrictEqual([]);
    expect(engine.getSnapshot().notificationSettings).toStrictEqual({ enabled: false, muted: true });
  });

  it('a non-boolean value is rejected with INVALID_EVENT and nothing changes', async () => {
    const bad: unknown[] = [
      { enabled: 'no' },
      { muted: 1 },
      { enabled: undefined, muted: 'x' },
      // not a plain object
      null,
      [true],
      'x',
      42,
    ];
    for (const settings of bad) {
      const { engine } = await makeEngine();
      const out = engine.dispatch({
        type: 'NotificationSettingsChanged',
        settings: settings as unknown as { enabled?: boolean; muted?: boolean },
      });
      expect(out, JSON.stringify(settings)).toHaveLength(1);
      expect(out[0], JSON.stringify(settings)).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      expect(engine.getSnapshot().notificationSettings, JSON.stringify(settings)).toStrictEqual({
        enabled: true,
        muted: false,
      });
    }
  });
});
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const DOOM = { name: 'Doom', source: 'manual', executable: 'doom.exe' } as const;
describe('GameUpdated', () => {
  it('renames and re-points a game, keeping its id, its open session and its totals', async () => {
    const { engine, clock } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: DOOM });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    clock.set(T + 20 * MINUTE);
    const before = engine.getSnapshot();
    const out = engine.dispatch({ type: 'GameUpdated', gameId: 'id-1', name: '  Doom II ', executable: ' doom2.exe ' });
    expect(out).toStrictEqual([]);
    const after = engine.getSnapshot();
    expect(after.games).toStrictEqual([{ id: 'id-1', name: 'Doom II', source: 'manual', executable: 'doom2.exe' }]);
    expect(after.openSessions, 'the open session survives').toStrictEqual(before.openSessions);
    expect(after.totals, 'totals are untouched').toStrictEqual(before.totals);
    expect(after.totals.perGame).toStrictEqual({ 'id-1': 20 });
    expect(after.tier).toBe(before.tier);
  });
  it('an invalid name or executable warns INVALID_EVENT and changes nothing', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: DOOM });
    const before = engine.getSnapshot();
    for (const [name, executable] of [['', 'x.exe'], ['  ', 'x.exe'], ['X', ''], ['X', '   ']] as const) {
      const out = engine.dispatch({ type: 'GameUpdated', gameId: 'id-1', name, executable });
      expect(out, `${name}|${executable}`).toHaveLength(1);
      expect(out[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      expect(out[0]?.type === 'Warning' ? out[0].message : '', 'message names the action').toMatch(/^Game not updated/);
      expect(engine.getSnapshot().games).toStrictEqual(before.games);
    }
  });
  it('an unknown id or a removed game warns INVALID_EVENT and changes nothing', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: DOOM });
    const unknown = engine.dispatch({ type: 'GameUpdated', gameId: 'nope', name: 'X', executable: 'x.exe' });
    expect(unknown[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    const removedGame = engine.getSnapshot().games;
    const out = engine.dispatch({ type: 'GameUpdated', gameId: 'id-1', name: 'X', executable: 'x.exe' });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
    expect(engine.getSnapshot().games).toStrictEqual(removedGame);
  });
  it('a shared executable is applied and warns EXECUTABLE_CONFLICT, like GameAdded', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: DOOM });
    engine.dispatch({ type: 'GameAdded', game: { name: 'Quake', source: 'manual', executable: 'quake.exe' } });
    const out = engine.dispatch({ type: 'GameUpdated', gameId: 'id-2', name: 'Quake', executable: 'DOOM.EXE' });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'EXECUTABLE_CONFLICT' });
    expect(engine.getSnapshot().games[1]?.executable).toBe('DOOM.EXE');
    const same = engine.dispatch({ type: 'GameUpdated', gameId: 'id-1', name: 'Doom', executable: 'doom.exe' });
    expect(same.map((e) => e.type === 'Warning' && e.code), 'quake now shares doom.exe: still reported').toStrictEqual(['EXECUTABLE_CONFLICT']);
  });
  it('is saved and reloaded, and notifies subscribers only when it changes something', async () => {
    const { engine, storage } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: DOOM });
    let notified = 0;
    engine.subscribe(() => {
      notified += 1;
    });
    engine.dispatch({ type: 'GameUpdated', gameId: 'id-1', name: 'Doom II', executable: 'doom2.exe' });
    expect(notified, 'a good update notifies once').toBe(1);
    engine.dispatch({ type: 'GameUpdated', gameId: 'id-1', name: '', executable: 'doom2.exe' });
    engine.dispatch({ type: 'GameUpdated', gameId: 'nope', name: 'X', executable: 'x.exe' });
    expect(notified, 'a rejected update does not notify').toBe(1);
    await settle();
    const reloaded = await createEngine({
      clock: new SimulatedClock(T),
      rng: new SeededRng(1),
      storage: createMemoryStorage(storage.stored()),
      localTime: fixedOffsetLocalTime(0),
      ids: () => 'other',
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    expect(reloaded.getSnapshot().games).toStrictEqual([{ id: 'id-1', name: 'Doom II', source: 'manual', executable: 'doom2.exe' }]);
  });
});

describe('GameRestored and MATCHES_REMOVED (R1.6, R1.7)', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  async function removedDoom() {
    const made = await makeEngine();
    const { engine, clock } = made;
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } }); // id-1
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T }); // session id-2
    clock.set(T + 20 * MINUTE);
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 20 * MINUTE });
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    await settle();
    return made;
  }

  it('restores a removed game with its id, and its old sessions count again in the totals', async () => {
    const { engine, clock } = await removedDoom();
    expect(engine.getSnapshot().totals.perGame).toStrictEqual({ 'id-1': 20 });
    const out = engine.dispatch({ type: 'GameRestored', gameId: 'id-1' });
    expect(out).toStrictEqual([]);
    const snap = engine.getSnapshot();
    expect(snap.games).toStrictEqual([{ id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe' }]);
    expect(snap.totals.perGame, 'the old session reattaches').toStrictEqual({ 'id-1': 20 });
    expect(snap.totals.todayMinutes).toBe(20);
    // The game can start again, on the same id.
    clock.set(T + 30 * MINUTE);
    const start = engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T + 30 * MINUTE });
    expect(start).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions.map((s) => s.gameId)).toStrictEqual(['id-1']);
  });

  it('applies edits, saves, and notifies subscribers once', async () => {
    const { engine, storage } = await removedDoom();
    const seen: number[] = [];
    engine.subscribe((s) => seen.push(s.games.length));
    const savedBefore = storage.stored();
    engine.dispatch({ type: 'GameRestored', gameId: 'id-1', edits: { name: ' Doom II ' } });
    await settle();
    expect(seen).toStrictEqual([1]);
    expect(engine.getSnapshot().games[0]).toStrictEqual({ id: 'id-1', name: 'Doom II', source: 'manual', executable: 'doom.exe' });
    expect(storage.stored()).not.toBe(savedBefore);
    expect(storage.stored()).toContain('Doom II');
    expect(storage.stored()).not.toContain('removedAt');
  });

  it('rejects an unknown id, an active game and bad edits with INVALID_EVENT, changing nothing', async () => {
    const { engine, storage } = await removedDoom();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Quake', source: 'manual', executable: 'quake.exe' } }); // id-3
    await settle();
    const seen: unknown[] = [];
    engine.subscribe((s) => seen.push(s));
    const before = engine.getSnapshot();
    const saved = storage.stored();
    const cases = [
      { type: 'GameRestored', gameId: 'nope' },
      { type: 'GameRestored', gameId: 'id-3' },
      { type: 'GameRestored', gameId: 'id-1', edits: { name: '  ' } },
      { type: 'GameRestored', gameId: 'id-1', edits: { executable: '' } },
    ] as const;
    for (const event of cases) {
      const out = engine.dispatch(event);
      expect(out, JSON.stringify(event)).toHaveLength(1);
      expect(out[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
      expect(out[0]?.type === 'Warning' ? out[0].message : '').toMatch(/^Game not restored/);
    }
    await settle();
    expect(engine.getSnapshot().games).toStrictEqual(before.games);
    expect(seen, 'no notification').toStrictEqual([]);
    expect(storage.stored(), 'no save').toBe(saved);
  });

  it('warns EXECUTABLE_CONFLICT when the restored game shares an executable with an active game, and still restores it', async () => {
    const { engine } = await removedDoom();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Quake', source: 'manual', executable: 'quake.exe' } });
    const out = engine.dispatch({ type: 'GameRestored', gameId: 'id-1', edits: { executable: 'QUAKE.exe' } });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'EXECUTABLE_CONFLICT' });
    expect(engine.getSnapshot().games.find((g) => g.id === 'id-1')?.removedAt).toBeUndefined();
  });

  it('adding a game that matches a removed one returns MATCHES_REMOVED with its id, creates nothing, uses no id and saves nothing', async () => {
    const { engine, storage } = await removedDoom();
    const seen: unknown[] = [];
    engine.subscribe((s) => seen.push(s));
    const before = engine.getSnapshot();
    const saved = storage.stored();
    const out = engine.dispatch({ type: 'GameAdded', game: { name: 'Doom again', source: 'manual', executable: '  DOOM.EXE ' } });
    expect(out).toStrictEqual([
      { type: 'Warning', code: 'MATCHES_REMOVED', message: "Game not added: it matches the removed game 'Doom'.", gameId: 'id-1' },
    ]);
    await settle();
    expect(engine.getSnapshot().games).toStrictEqual(before.games);
    expect(seen).toStrictEqual([]);
    expect(storage.stored()).toBe(saved);
    // No id was consumed: the next real add gets the id right after the session id-2.
    engine.dispatch({ type: 'GameAdded', game: { name: 'Quake', source: 'manual', executable: 'quake.exe' } });
    expect(engine.getSnapshot().games.map((g) => g.id)).toStrictEqual(['id-1', 'id-3']);
  });

  it('a steam game with the app id of a removed game returns MATCHES_REMOVED too', async () => {
    const { engine } = await makeEngine();
    engine.dispatch({ type: 'GameAdded', game: { name: 'Half', source: 'steam', steamAppId: 70 } });
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    const out = engine.dispatch({ type: 'GameAdded', game: { name: 'Half 2', source: 'steam', steamAppId: 70 } });
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'MATCHES_REMOVED', gameId: 'id-1' });
    expect(engine.getSnapshot().games).toHaveLength(1);
  });

  it('with an active match too, the add goes ahead with the R1.5 conflict warning', async () => {
    const { engine } = await makeEngine();
    const shared = { source: 'manual', executable: 'shared.exe' } as const;
    engine.dispatch({ type: 'GameAdded', game: { ...shared, name: 'A' } }); // id-1
    const second = engine.dispatch({ type: 'GameAdded', game: { ...shared, name: 'B' } }); // id-2, active match: conflict
    expect(second[0]).toMatchObject({ code: 'EXECUTABLE_CONFLICT' });
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    const out = engine.dispatch({ type: 'GameAdded', game: { ...shared, name: 'C' } }); // matches removed id-1 AND active id-2
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: 'Warning', code: 'EXECUTABLE_CONFLICT' });
    expect(engine.getSnapshot().games.map((g) => g.id)).toStrictEqual(['id-1', 'id-2', 'id-3']);
  });

  it('the seeded-game pattern is unaffected: an empty library adds normally and a removed game is not re-added', async () => {
    const { engine } = await makeEngine();
    expect(engine.dispatch({ type: 'GameAdded', game: { name: 'Demo game', source: 'manual', executable: 'demodemo' } })).toStrictEqual([]);
    engine.dispatch({ type: 'GameRemoved', gameId: 'id-1' });
    expect(engine.startupEvents).toStrictEqual([]);
    expect(engine.getSnapshot().games).toHaveLength(1);
  });
});
