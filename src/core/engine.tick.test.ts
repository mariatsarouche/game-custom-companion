import { describe, expect, it } from 'vitest';
import { SimulatedClock } from './clock';
import { advance, createEngine } from './engine';
import type { AdvanceableClock } from './engine';
import type { EngineConfig, OutgoingEvent } from './types';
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
    expect(engine.tick().filter((e) => e.type === 'Warning')).toStrictEqual([]);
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

describe('engine TierChanged', () => {
  /** n ticks, each after advancing the clock by `ms`; returns the events of each tick. */
  function tickEvents(
    engine: { tick(): OutgoingEvent[] },
    clock: TestClock,
    n: number,
    ms: number,
  ): OutgoingEvent[][] {
    const out: OutgoingEvent[][] = [];
    for (let i = 0; i < n; i++) {
      clock.t += ms;
      out.push(engine.tick());
    }
    return out;
  }
  const tierChanges = (events: OutgoingEvent[]): OutgoingEvent[] =>
    events.filter((e) => e.type === 'TierChanged');

  it('a rise emits TierChanged with from, to and at', async () => {
    const { engine, clock } = await makeEngine();
    const first44 = tickEvents(engine, clock, 44, 120_000);
    for (const events of first44) expect(tierChanges(events)).toStrictEqual([]);
    const [tick45] = tickEvents(engine, clock, 1, 120_000);
    expect(tierChanges(tick45 ?? [])).toStrictEqual([
      { type: 'TierChanged', from: 0, to: 1, at: 646_200_000 },
    ]);
  });

  it('a drop after a break emits TierChanged', async () => {
    const { engine, clock } = await makeEngine();
    tickEvents(engine, clock, 50, 120_000); // T + 100 min = 646_800_000
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: 646_800_000 });
    const [tick] = tickEvents(engine, clock, 1, 120_000); // T + 102 min = 646_920_000
    expect(tierChanges(tick ?? [])).toStrictEqual([
      { type: 'TierChanged', from: 1, to: 0, at: 646_920_000 },
    ]);
  });

  it('the same tier on consecutive ticks emits nothing', async () => {
    const { engine, clock } = await makeEngine();
    tickEvents(engine, clock, 45, 120_000);
    const [tick46] = tickEvents(engine, clock, 1, 120_000); // T + 92 min
    expect(tierChanges(tick46 ?? [])).toStrictEqual([]);
  });
});

describe('engine ReminderIssued', () => {
  const issuedOf = (events: OutgoingEvent[]): OutgoingEvent[] =>
    events.filter((e) => e.type === 'ReminderIssued');
  /** n ticks, each after advancing the clock by `ms`; returns the events of each tick. */
  function ticks(engine: { tick(): OutgoingEvent[] }, clock: TestClock, n: number, ms: number): OutgoingEvent[][] {
    const out: OutgoingEvent[][] = [];
    for (let i = 0; i < n; i++) {
      clock.t += ms;
      out.push(engine.tick());
    }
    return out;
  }
  const expectedReminder = { type: 'ReminderIssued', reminderId: 'id-3', tier: 1, at: 646_200_000 };

  it('a tier rise while running issues one reminder with an injected id and at = now', async () => {
    // Case 1: default notification settings.
    const one = await makeEngine();
    ticks(one.engine, one.clock, 44, 120_000);
    const [tick45] = ticks(one.engine, one.clock, 1, 120_000);
    expect(issuedOf(tick45 ?? [])).toStrictEqual([expectedReminder]);

    // Case 2: notifications disabled and muted. The engine still emits; adapters honour the settings.
    const two = await makeEngine();
    two.engine.dispatch({
      type: 'NotificationSettingsChanged',
      settings: { enabled: false, muted: true },
    });
    ticks(two.engine, two.clock, 44, 120_000);
    const [tick45b] = ticks(two.engine, two.clock, 1, 120_000);
    expect(issuedOf(tick45b ?? [])).toStrictEqual([expectedReminder]);
  });

  it('tier 0 and an idle state issue no reminder', async () => {
    const a = await makeEngine();
    for (const events of ticks(a.engine, a.clock, 44, 120_000)) {
      expect(issuedOf(events)).toStrictEqual([]);
    }

    const b = await makeEngine();
    ticks(b.engine, b.clock, 20, 120_000); // 40 min, tier 0
    b.engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 40 * 60_000 });
    b.engine.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 50, maxContinuousMinutes: 120, breakMinutes: 10 },
    });
    const [tick] = ticks(b.engine, b.clock, 1, 120_000);
    expect(tick).toStrictEqual([{ type: 'TierChanged', from: 0, to: 1, at: T + 42 * 60_000 }]);
  });

  it('a second tick at the same tier issues nothing', async () => {
    const { engine, clock } = await makeEngine();
    ticks(engine, clock, 45, 120_000);
    const [tick46] = ticks(engine, clock, 1, 120_000);
    expect(issuedOf(tick46 ?? [])).toStrictEqual([]);
  });
});

describe('engine acknowledge and expiry', () => {
  /** 45 ticks of 120 s issue id-3 at 646_200_000 (deadline 646_800_000); 4 more ticks reach 646_680_000. */
  async function withPendingReminder() {
    const { engine, clock } = await makeEngine();
    for (let i = 0; i < 49; i++) {
      clock.t += 120_000;
      engine.tick();
    }
    expect(clock.t).toBe(646_680_000);
    return { engine, clock };
  }

  it('an ack at deadline minus 1 ms, dispatched before the expiring tick, leaves ignoredReminders at 0', async () => {
    const { engine, clock } = await withPendingReminder();
    clock.t = 646_799_999;
    expect(
      engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'id-3', at: 646_799_999 }),
    ).toStrictEqual([]);
    clock.t = 646_800_000;
    engine.tick();
    expect(engine.getSnapshot().ignoredReminders).toBe(0);
  });

  it('an ack at exactly the deadline is late and the reminder counts as ignored', async () => {
    const { engine, clock } = await withPendingReminder();
    expect(
      engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'id-3', at: 646_800_000 }),
    ).toStrictEqual([]);
    clock.t = 646_800_000;
    engine.tick();
    expect(engine.getSnapshot().ignoredReminders).toBe(1);
  });

  it('an ack for an unknown or repeated id changes nothing', async () => {
    const a = await withPendingReminder();
    expect(
      a.engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'nope', at: 646_680_000 }),
    ).toStrictEqual([]);
    a.clock.t = 646_800_000;
    a.engine.tick();
    expect(a.engine.getSnapshot().ignoredReminders).toBe(1);

    const b = await withPendingReminder();
    b.clock.t = 646_799_999;
    b.engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'id-3', at: 646_799_999 });
    expect(
      b.engine.dispatch({ type: 'ReminderAcknowledged', reminderId: 'id-3', at: 646_799_999 }),
    ).toStrictEqual([]);
    b.clock.t = 646_800_000;
    b.engine.tick();
    expect(b.engine.getSnapshot().ignoredReminders).toBe(0);
  });
});

describe('engine break reset', () => {
  const MIN = 60_000;
  const G60 = { dailyLimitMinutes: 240, maxContinuousMinutes: 60, breakMinutes: 10 };
  const issuedOf = (events: OutgoingEvent[]): OutgoingEvent[] =>
    events.filter((e) => e.type === 'ReminderIssued');

  async function setup() {
    const made = await makeEngine();
    made.engine.dispatch({ type: 'GoalsChanged', goals: G60 });
    const tickAt = (t: number): OutgoingEvent[] => {
      made.clock.t = t;
      return made.engine.tick();
    };
    return { ...made, tickAt };
  }

  /** Runs the fixture of tests 2 and 3 up to the idle tick at T+69M. */
  async function untilIdle69() {
    const s = await setup();
    for (let k = 1; k <= 55; k++) s.tickAt(T + k * MIN);
    expect(s.engine.getSnapshot().ignoredReminders).toBe(1); // id-3 expired at T+55M
    for (let k = 56; k <= 59; k++) s.tickAt(T + k * MIN);
    const tick60 = s.tickAt(T + 60 * MIN);
    expect(issuedOf(tick60)).toStrictEqual([
      { type: 'ReminderIssued', reminderId: 'id-4', tier: 2, at: 644_400_000 },
    ]);
    s.engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 60 * MIN });
    for (let k = 61; k <= 69; k++) {
      s.tickAt(T + k * MIN);
      expect(s.engine.getSnapshot().ignoredReminders, `idle tick T+${k}M`).toBe(1);
    }
    return s;
  }

  it('a gap shorter than breakMinutes keeps the run and does not re-issue the tier', async () => {
    const { engine, clock, tickAt } = await setup();
    for (let k = 1; k <= 44; k++) tickAt(T + k * MIN);
    expect(issuedOf(tickAt(T + 45 * MIN))).toStrictEqual([
      { type: 'ReminderIssued', reminderId: 'id-3', tier: 1, at: 643_500_000 },
    ]);
    engine.dispatch({ type: 'GameStopped', gameId: 'id-1', at: T + 45 * MIN });
    for (let k = 46; k <= 54; k++) tickAt(T + k * MIN);
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T + 54 * MIN });
    expect(issuedOf(tickAt(T + 55 * MIN))).toStrictEqual([]);
    expect(issuedOf(tickAt(T + 56 * MIN))).toStrictEqual([]);
    expect(clock.t).toBe(T + 56 * MIN);
    const snap = engine.getSnapshot();
    expect(snap.continuousMinutes).toBe(56);
    expect(snap.ignoredReminders).toBe(1);
    expect(snap.tier).toBe(1);
  });

  it('a gap of exactly breakMinutes resets ignoredReminders and allows a new reminder', async () => {
    const { engine, tickAt } = await untilIdle69();
    tickAt(T + 70 * MIN); // 645_000_000
    expect(engine.getSnapshot().ignoredReminders).toBe(0);
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T + 70 * MIN }); // session id-5
    const issued: OutgoingEvent[][] = [];
    for (let k = 71; k <= 115; k++) issued.push(issuedOf(tickAt(T + k * MIN)));
    expect(issued.slice(0, -1).flat()).toStrictEqual([]);
    expect(issued[issued.length - 1]).toStrictEqual([
      { type: 'ReminderIssued', reminderId: 'id-6', tier: 1, at: 647_700_000 },
    ]);
  });

  it('one millisecond short of breakMinutes is not a break', async () => {
    const { engine, tickAt } = await untilIdle69();
    tickAt(644_999_999);
    expect(engine.getSnapshot().ignoredReminders).toBe(1);
    tickAt(645_000_000);
    expect(engine.getSnapshot().ignoredReminders).toBe(0);
  });
});

describe('engine suspend and runs', () => {
  const MIN = 60_000;
  const G60 = { dailyLimitMinutes: 240, maxContinuousMinutes: 60, breakMinutes: 10 };
  const issuedOf = (events: OutgoingEvent[]): OutgoingEvent[] =>
    events.filter((e) => e.type === 'ReminderIssued');

  /** Goals G60, 45 ticks of 60 s: reminder id-3 (tier 1) is issued by the 45th. */
  async function after45Ticks() {
    const made = await makeEngine();
    made.engine.dispatch({ type: 'GoalsChanged', goals: G60 });
    const tickAt = (t: number): OutgoingEvent[] => {
      made.clock.t = t;
      return made.engine.tick();
    };
    for (let k = 1; k <= 44; k++) tickAt(T + k * MIN);
    expect(issuedOf(tickAt(T + 45 * MIN))).toStrictEqual([
      { type: 'ReminderIssued', reminderId: 'id-3', tier: 1, at: 643_500_000 },
    ]);
    return { ...made, tickAt };
  }

  it('a short suspend keeps runStart and does not re-issue', async () => {
    const { engine, tickAt } = await after45Ticks();
    const suspendTick = tickAt(643_800_000); // T + 50 min, 300 s gap: a suspend
    expect(issuedOf(suspendTick)).toStrictEqual([]);
    expect(engine.getSnapshot().openSessions).toStrictEqual([]);
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 643_800_000 }); // session id-4
    const next = tickAt(T + 51 * MIN);
    expect(issuedOf(next)).toStrictEqual([]);
    const snap = engine.getSnapshot();
    expect(snap.continuousMinutes).toBe(51);
    expect(snap.ignoredReminders).toBe(0);
  });

  it('a suspend of at least breakMinutes resets reminder state through observeRun', async () => {
    const { engine, tickAt } = await after45Ticks();
    tickAt(644_100_000); // T + 55 min: a suspend, idle exactly 10 min
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: 644_100_000 }); // session id-4
    const issued: OutgoingEvent[][] = [];
    for (let k = 56; k <= 100; k++) issued.push(issuedOf(tickAt(T + k * MIN)));
    expect(issued).toHaveLength(45);
    expect(issued.slice(0, -1).flat()).toStrictEqual([]);
    expect(issued[44]).toStrictEqual([
      { type: 'ReminderIssued', reminderId: 'id-5', tier: 1, at: 646_800_000 },
    ]);
  });

  it('after a suspend and before re-announce the idle tier input is 0', async () => {
    const { engine, tickAt } = await after45Ticks();
    const events = tickAt(643_800_000); // T + 50 min
    expect(events.filter((e) => e.type === 'TierChanged')).toStrictEqual([
      { type: 'TierChanged', from: 1, to: 0, at: 643_800_000 },
    ]);
    const snap = engine.getSnapshot();
    expect(snap.tier).toBe(0);
    expect(snap.openSessions).toStrictEqual([]);
    expect(snap.continuousMinutes).toBe(50);
  });
});

describe('engine outgoing event order', () => {
  const types = (events: OutgoingEvent[]): string[] => events.map((e) => e.type);

  /** n ticks of 120 s from the current clock; returns the events of the last one. */
  function tickTo(engine: { tick(): OutgoingEvent[] }, clock: TestClock, n: number): OutgoingEvent[] {
    let last: OutgoingEvent[] = [];
    for (let i = 0; i < n; i++) {
      clock.t += 120_000;
      last = engine.tick();
    }
    return last;
  }

  it('within a tick, TierChanged comes before ReminderIssued', async () => {
    const { engine, clock } = await makeEngine();
    tickTo(engine, clock, 44);
    expect(types(tickTo(engine, clock, 1))).toStrictEqual(['TierChanged', 'ReminderIssued']);
  });

  it('each event is delivered once and never replayed on the next tick', async () => {
    const { engine, clock } = await makeEngine();
    tickTo(engine, clock, 45);
    expect(tickTo(engine, clock, 1)).toStrictEqual([]);
  });

  it('an invalid-clock tick returns only its warning and no tier or reminder events', async () => {
    const { engine, clock } = await makeEngine();
    tickTo(engine, clock, 44);
    expect(clock.t).toBe(646_080_000);
    clock.t = NaN;
    const bad = engine.tick();
    expect(bad).toHaveLength(1);
    expect(bad[0]).toMatchObject({ type: 'Warning', code: 'INVALID_EVENT' });
    expect(engine.getSnapshot().tier).toBe(0);
    clock.t = 646_200_000;
    expect(types(engine.tick())).toStrictEqual(['TierChanged', 'ReminderIssued']);
  });
});

describe('engine advance stepping', () => {
  /** ONE recording wrapper goes to createEngine and to advance. */
  async function advanceFixture(config?: Partial<EngineConfig>) {
    const sim = new SimulatedClock(T);
    const steps: number[] = [];
    const clock: AdvanceableClock = {
      now: () => sim.now(),
      advance: (ms: number) => {
        steps.push(ms);
        sim.advance(ms);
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
      ...(config === undefined ? {} : { config }),
    });
    engine.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    engine.dispatch({ type: 'GameStarted', gameId: 'id-1', at: T });
    return { engine, clock, steps };
  }

  it('no step exceeds maxTickGapSeconds and the clock ends at the target time', async () => {
    const { engine, clock, steps } = await advanceFixture();
    advance(engine, clock, 300_000);
    expect(steps).toStrictEqual([120_000, 120_000, 60_000]);
    expect(clock.now()).toBe(641_100_000);
    expect(engine.getSnapshot().now).toBe(641_100_000);
  });

  it('the tick count is the number of steps with a shorter final step', async () => {
    const cases: { config?: Partial<EngineConfig>; ms: number; steps: number[] }[] = [
      { ms: 240_000, steps: [120_000, 120_000] },
      { ms: 250_000, steps: [120_000, 120_000, 10_000] },
      { config: { maxTickGapSeconds: 30 }, ms: 100_000, steps: [30_000, 30_000, 30_000, 10_000] },
      { config: { maxTickGapSeconds: 0.0015 }, ms: 3, steps: [1, 1, 1] },
    ];
    for (const c of cases) {
      const { engine, clock, steps } = await advanceFixture(c.config);
      advance(engine, clock, c.ms);
      expect(steps, `ms ${c.ms}`).toStrictEqual(c.steps);
    }
  });

  it('a fast-forward never triggers a suspend', async () => {
    const { engine, clock } = await advanceFixture();
    advance(engine, clock, 10_800_000); // 90 ticks of 120 s
    const snap = engine.getSnapshot();
    expect(snap.openSessions).toStrictEqual([
      { id: 'id-2', gameId: 'id-1', startedAt: 640_800_000, endedAt: null, lastSeenAt: 651_600_000 },
    ]);
    expect(snap.totals.todayMinutes).toBe(180);
    expect(snap.continuousMinutes).toBe(180);
  });

  const FOUR_EVENTS = [
    { type: 'TierChanged', from: 0, to: 1, at: 646_200_000 },
    { type: 'ReminderIssued', reminderId: 'id-3', tier: 1, at: 646_200_000 },
    { type: 'TierChanged', from: 1, to: 2, at: 648_000_000 },
    { type: 'ReminderIssued', reminderId: 'id-4', tier: 2, at: 648_000_000 },
  ];

  it('reminders and tier changes fire during one fast-forward call', async () => {
    const { engine, clock } = await advanceFixture();
    expect(advance(engine, clock, 7_200_000)).toStrictEqual(FOUR_EVENTS);
  });

  it('zero, negative, NaN and non-integer ms do nothing', async () => {
    for (const bad of [0, -1, NaN, 1.5]) {
      const { engine, clock, steps } = await advanceFixture();
      expect(advance(engine, clock, bad), `ms ${bad}`).toStrictEqual([]);
      expect(steps, `ms ${bad}`).toStrictEqual([]);
      expect(clock.now(), `ms ${bad}`).toBe(640_800_000);
      expect(engine.getSnapshot().openSessions[0]?.lastSeenAt, `ms ${bad}`).toBe(640_800_000);
    }
  });

  it('the returned events equal the events of two half-length calls in order', async () => {
    const { engine, clock } = await advanceFixture();
    const first = advance(engine, clock, 3_600_000);
    const second = advance(engine, clock, 3_600_000);
    expect([...first, ...second]).toStrictEqual(FOUR_EVENTS);
  });
});
