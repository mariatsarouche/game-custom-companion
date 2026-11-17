import { describe, expect, it } from 'vitest';
import { advance, createEngine } from './engine';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';
import type { Storage } from './types';
import type { OutgoingEvent } from './types';

const T = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday

/** One mutable, advanceable clock. The SAME object goes to createEngine and to advance. */
interface TestClock {
  t: number;
  now(): number;
  advance(ms: number): void;
}

/** An engine with default goals; the one clock object starts at `startAt`. */
async function makeEngineAt(startAt: number, offsetMinutes: number) {
  const clock: TestClock = {
    t: startAt,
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
    localTime: fixedOffsetLocalTime(offsetMinutes),
    ids: () => `id-${++n}`,
    knownPackIds: ['p-default', 'p-two'],
    defaultPackId: 'p-default',
  });
  return { engine, clock };
}

/** Game id-1 (session id-2) started at T. Goals are the defaults {240,120,10}. */
async function evening() {
  const { engine, clock } = await makeEngineAt(T, 0);
  engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
  engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
  return { engine, clock };
}

/** Three hours of play: three calls of advance 3_600_000. Returns every event, in order. */
async function threeHours() {
  const { engine, clock } = await evening();
  const events: OutgoingEvent[] = [];
  for (let i = 0; i < 3; i++) events.push(...advance(engine, clock, 3_600_000));
  return { engine, clock, events };
}

describe('engine evening A', () => {
  it('tiers rise at 75 and 100 percent of maxContinuous with one reminder each over three hours', async () => {
    const { engine, events } = await threeHours();
    expect(events.filter((e) => e.type === 'TierChanged')).toStrictEqual([
      { type: 'TierChanged', from: 0, to: 1, at: 646_200_000 },
      { type: 'TierChanged', from: 1, to: 2, at: 648_000_000 },
    ]);
    expect(events.flatMap((e) => (e.type === 'ReminderIssued' ? [e.tier] : []))).toStrictEqual([1, 2]);
    const snap = engine.getSnapshot();
    expect(snap.tier).toBe(2);
    expect(snap.totals.todayMinutes).toBe(180);
    expect(snap.continuousMinutes).toBe(180);
  });

  it('a full evening has no duplicate tier per run', async () => {
    const { events } = await threeHours();
    const tiers = events.flatMap((e) => (e.type === 'ReminderIssued' ? [e.tier] : []));
    expect(tiers).toStrictEqual([1, 2]);
    expect(tiers).toHaveLength(2);
  });

  it('an unanswered reminder becomes ignored after the window, and an acknowledged one does not', async () => {
    const { engine, clock } = await evening();
    advance(engine, clock, 5_940_000); // T + 99 min
    expect(engine.getSnapshot().ignoredReminders).toBe(0);
    advance(engine, clock, 60_000); // 646_800_000, T + 100 min: id-3 (deadline 646_800_000) expires
    expect(engine.getSnapshot().ignoredReminders).toBe(1);
    advance(engine, clock, 1_500_000); // 648_300_000, T + 125 min; id-4 was issued at T + 120 min
    expect(clock.now()).toBe(648_300_000);
    engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'id-4', at: 648_300_000 }); // deadline 648_600_000
    advance(engine, clock, 360_000); // T + 131 min, past id-4's deadline
    expect(engine.getSnapshot().ignoredReminders).toBe(1);
  });
});

describe('engine evening B1 (overlap and midnight)', () => {
  const MIN = 60_000;

  it('two overlapping games count once in the day total and fully per game', async () => {
    const { engine, clock } = await makeEngineAt(T, 0);
    engine.dispatch({ type: 'GameAdded', game: { name: 'A', source: 'manual', executable: 'a.exe' } }); // id-1
    engine.dispatch({ type: 'GameAdded', game: { name: 'B', source: 'manual', executable: 'b.exe' } }); // id-2
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T }); // session id-3
    advance(engine, clock, 1_800_000);
    engine.dispatch({ type: 'GameStarted', gameId: 'id-2', at: T + 30 * MIN }); // session id-4
    advance(engine, clock, 1_800_000);
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 60 * MIN });
    advance(engine, clock, 1_800_000);
    engine.dispatch({ type: 'GameStopped', gameId: 'id-2', at: T + 90 * MIN });
    expect(clock.now()).toBe(646_200_000);
    const snap = engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(90);
    expect(snap.totals.weekMinutes).toBe(90);
    expect(snap.totals.perGame).toStrictEqual({ 'id-1': 60, 'id-2': 60 });
  });

  it('a session across local midnight splits between the two days', async () => {
    // UTC+2: the clock starts at 21:00 UTC (23:00 local); local midnight is 684_000_000.
    const { engine, clock } = await makeEngineAt(680_400_000, 120);
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 680_400_000 });
    advance(engine, clock, 7_200_000);
    expect(clock.now()).toBe(687_600_000); // 23:00 UTC, 01:00 local the next day
    const snap = engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(60);
    expect(snap.totals.weekMinutes).toBe(120);
    expect(snap.totals.perGame).toStrictEqual({ 'id-1': 60 });
  });
});

/** Lets queued async saves finish. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('engine evening B2 (suspend and restart)', () => {
  it('a mid-evening suspend is excluded from totals', async () => {
    const { engine, clock } = await makeEngineAt(T, 0);
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    advance(engine, clock, 3_600_000); // T + 60 min
    clock.t = 651_600_000; // T + 180 min, without ticking
    engine.tick(); // a suspend: the session closes at 644_400_000
    expect(engine.getSnapshot().openSessions).toStrictEqual([]);
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 651_600_000 });
    advance(engine, clock, 1_800_000);
    expect(engine.getSnapshot().totals.todayMinutes).toBe(90);
  });

  /** An engine on a shared storage. `prefix` keeps the ids of a second engine from colliding. */
  async function engineOn(storage: Storage, startAt: number, prefix: string) {
    const clock: TestClock = {
      t: startAt,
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
      storage,
      localTime: fixedOffsetLocalTime(0),
      ids: () => `${prefix}-${++n}`,
      knownPackIds: ['p-default', 'p-two'],
      defaultPackId: 'p-default',
    });
    return { engine, clock };
  }

  it('a restart restores the persisted state and continues', async () => {
    const storage = createMemoryStorage(); // shared by both engines

    // Engine A.
    const a = await engineOn(storage, T, 'id');
    a.engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 },
    });
    a.engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    a.engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    advance(a.engine, a.clock, 1_800_000);
    await settle();
    // Engine A is dropped without stopping the game.

    // Engine B on the same storage, at T + 60 min.
    const b = await engineOn(storage, 644_400_000, 'b');
    const snap = b.engine.getSnapshot();
    expect(snap.goals).toStrictEqual({ dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 5 });
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.totals.todayMinutes).toBe(30);
    b.engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 644_400_000 });
    advance(b.engine, b.clock, 1_800_000);
    expect(b.engine.getSnapshot().totals.todayMinutes).toBe(60);
  });
});
