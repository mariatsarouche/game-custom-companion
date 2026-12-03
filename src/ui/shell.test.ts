import { describe, expect, it } from 'vitest';
import type { Engine } from '../core/engine';
import type { Game, OutgoingEvent, Session, Snapshot } from '../core/types';
import type { ReminderNotification } from '../ports/Notifier';
import type { GameSignal, ProcessWatcher } from '../ports/ProcessWatcher';
import type { HoldableClock, Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import type { LogSink } from './log';
import { createShell } from './shell';
import { createToastStore } from './toasts';

interface FakeEngine extends Engine {
  tickCount: number;
  dispatched: unknown[];
  snapshot: Snapshot;
  tickResults: OutgoingEvent[][];
  dispatchResults: OutgoingEvent[][];
  /** Games lists applied to the snapshot INSIDE the next tick or dispatch call. */
  nextGames: Game[][];
}

function emptySnapshot(): Snapshot {
  return {
    now: 0,
    games: [],
    openSessions: [],
    totals: { todayMinutes: 0, weekMinutes: 0, perGame: {} },
    continuousMinutes: 0,
    tier: 0,
    ignoredReminders: 0,
    goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
    activePackIds: ['p-default'],
    notificationSettings: { enabled: true, muted: false },
  };
}

function applyNextGames(engine: FakeEngine): void {
  const next = engine.nextGames.shift();
  if (next !== undefined) engine.snapshot = { ...engine.snapshot, games: next };
}

function makeEngine(): FakeEngine {
  const engine: FakeEngine = {
    tickCount: 0,
    dispatched: [],
    snapshot: emptySnapshot(),
    tickResults: [],
    dispatchResults: [],
    nextGames: [],
    dispatch(event) {
      engine.dispatched.push(event);
      applyNextGames(engine);
      return engine.dispatchResults.shift() ?? [];
    },
    tick() {
      engine.tickCount += 1;
      applyNextGames(engine);
      return engine.tickResults.shift() ?? [];
    },
    subscribe() {
      return () => undefined;
    },
    getSnapshot: () => engine.snapshot,
    startupEvents: [],
    config: { maxTickGapSeconds: 120, ackWindowMinutes: 10 },
  };
  return engine;
}

interface FakeScheduler extends Scheduler {
  intervalCalls: { ms: number }[];
  timeoutCalls: number;
  clearCalls: unknown[];
  fire(): void;
}

function makeScheduler(): FakeScheduler {
  let fn: (() => void) | null = null;
  let cleared = false;
  const scheduler: FakeScheduler = {
    intervalCalls: [],
    timeoutCalls: 0,
    clearCalls: [],
    setInterval(f, ms) {
      scheduler.intervalCalls.push({ ms });
      fn = f;
      return 'h1';
    },
    clearInterval(handle) {
      scheduler.clearCalls.push(handle);
      if (handle === 'h1') cleared = true;
    },
    setTimeout() {
      scheduler.timeoutCalls += 1;
      return 'unused';
    },
    clearTimeout() {
      // not used by the shell
    },
    fire() {
      if (fn !== null && !cleared) fn();
    },
  };
  return scheduler;
}

function makeLog(journal: string[]): LogSink & { events: OutgoingEvent[] } {
  const events: OutgoingEvent[] = [];
  return {
    events,
    append(event) {
      journal.push(`log:${event.type}`);
      events.push(event);
    },
  };
}

interface FakeWatcher extends ProcessWatcher {
  subscribeCount: number;
  unsubscribeCount: number;
  setGamesCalls: (readonly Game[])[];
  emit(signal: GameSignal): void;
}

function makeWatcher(): FakeWatcher {
  const listeners = new Set<(signal: GameSignal) => void>();
  const watcher: FakeWatcher = {
    subscribeCount: 0,
    unsubscribeCount: 0,
    setGamesCalls: [],
    subscribe(listener) {
      watcher.subscribeCount += 1;
      listeners.add(listener);
      return () => {
        watcher.unsubscribeCount += 1;
        listeners.delete(listener);
      };
    },
    setGames(games) {
      watcher.setGamesCalls.push([...games]);
    },
    emit(signal) {
      for (const listener of [...listeners]) listener(signal);
    },
  };
  return watcher;
}

interface FakeDemoClock extends HoldableClock {
  advanceCalls: number[];
  holdCalls: number;
  releaseCalls: number;
}

function makeDemoClock(journal: string[] = []): FakeDemoClock {
  let t = 0;
  const clock: FakeDemoClock = {
    advanceCalls: [],
    holdCalls: 0,
    releaseCalls: 0,
    now: () => t,
    advance(ms) {
      journal.push('advance');
      clock.advanceCalls.push(ms);
      t += ms;
    },
    hold() {
      journal.push('hold');
      clock.holdCalls += 1;
      return () => {
        journal.push('release');
        clock.releaseCalls += 1;
      };
    },
  };
  return clock;
}

function makePlatform(
  journal: string[],
  notified: ReminderNotification[],
  watcher: ProcessWatcher,
  nowRef: { value: number },
  extraNotify?: (n: ReminderNotification) => void,
  demoClock?: FakeDemoClock,
  extraSound?: (tier: number) => void,
): Platform {
  return {
    clock: { now: () => nowRef.value },
    rng: { next: () => 0 },
    storage: {
      load: () => Promise.resolve(null),
      save: () => Promise.resolve(),
      backup: () => Promise.resolve(),
    },
    localTime: { dayStart: (t) => t, weekStart: (t) => t },
    ids: () => 'id',
    processWatcher: watcher,
    notifier: {
      notify(n) {
        journal.push(`notify:${n.reminderId}`);
        notified.push(n);
        extraNotify?.(n);
      },
    },
    sound: {
      playReminder(tier) {
        journal.push(`sound:${String(tier)}`);
        extraSound?.(tier);
      },
    },
    ...(demoClock === undefined
      ? {}
      : {
          demo: {
            clock: demoClock,
            startGame: () => undefined,
            stopGame: () => undefined,
            reset: () => undefined,
          },
        }),
    capabilities: { realProcessDetection: false, demoControls: demoClock !== undefined },
  };
}

function setup(
  initial: Partial<Snapshot> = {},
  extraNotify?: (n: ReminderNotification) => void,
  withDemo = false,
  extraSound?: (tier: number) => void,
) {
  const journal: string[] = [];
  const demoClock = withDemo ? makeDemoClock(journal) : undefined;
  const nowRef = { value: 9999 };
  const notified: ReminderNotification[] = [];
  const engine = makeEngine();
  engine.snapshot = { ...engine.snapshot, ...initial };
  const scheduler = makeScheduler();
  const log = makeLog(journal);
  const watcher = makeWatcher();
  const shell = createShell({
    engine,
    platform: makePlatform(journal, notified, watcher, nowRef, extraNotify, demoClock, extraSound),
    scheduler,
    log,
  });
  return { engine, scheduler, log, shell, journal, notified, watcher, nowRef, demoClock };
}

describe('shell ticker and stop', () => {
  it('registers one 1000 ms interval', () => {
    const { scheduler } = setup();
    expect(scheduler.intervalCalls).toEqual([{ ms: 1000 }]);
    expect(scheduler.timeoutCalls).toBe(0);
  });

  it('each interval fire ticks once', () => {
    const { engine, scheduler } = setup();
    scheduler.fire();
    scheduler.fire();
    scheduler.fire();
    expect(engine.tickCount).toBe(3);
  });

  it('stop clears the interval', () => {
    const { engine, scheduler, shell } = setup();
    scheduler.fire();
    shell.stop();
    scheduler.fire();
    expect(scheduler.clearCalls).toEqual(['h1']);
    expect(engine.tickCount).toBe(1);
  });
});

const doom: Game = { id: 'g1', name: 'Doom', source: 'manual', executable: 'doom.exe' };
const quake: Game = { id: 'g2', name: 'Quake', source: 'manual', executable: 'quake.exe' };
const quakeSession: Session = {
  id: 's2',
  gameId: 'g2',
  startedAt: 0,
  endedAt: null,
  lastSeenAt: 0,
};

function routeSetup() {
  const s = setup();
  s.engine.snapshot = {
    ...emptySnapshot(),
    games: [doom, quake],
    openSessions: [quakeSession],
    notificationSettings: { enabled: true, muted: false },
  };
  return s;
}

const reminder = (reminderId: string, tier: 0 | 1 | 2, at: number): OutgoingEvent => ({
  type: 'ReminderIssued',
  reminderId,
  tier,
  at,
});

describe('shell routing of tick events', () => {
  it('ReminderIssued logs then notifies', () => {
    const { engine, scheduler, journal, notified } = routeSetup();
    engine.tickResults.push([reminder('r1', 1, 5000)]);
    scheduler.fire();
    expect(journal).toEqual(['log:ReminderIssued', 'notify:r1', 'sound:1']);
    expect(notified).toEqual([{ reminderId: 'r1', tier: 1, at: 5000, gameNames: ['Quake'] }]);
  });

  it('preserves event order', () => {
    const { engine, scheduler, journal, log } = routeSetup();
    const events: OutgoingEvent[] = [
      reminder('r1', 1, 1),
      { type: 'TierChanged', from: 0, to: 1, at: 2 },
      { type: 'Warning', code: 'X', message: 'm' },
      reminder('r2', 2, 3),
    ];
    engine.tickResults.push(events);
    scheduler.fire();
    expect(journal).toEqual([
      'log:ReminderIssued',
      'notify:r1',
      'sound:1',
      'log:TierChanged',
      'log:Warning',
      'log:ReminderIssued',
      'notify:r2',
      'sound:2',
    ]);
    expect(log.events).toEqual(events);
  });

  it('TierChanged and Warning only log', () => {
    const { engine, scheduler, journal } = routeSetup();
    engine.tickResults.push([
      { type: 'TierChanged', from: 0, to: 1, at: 2 },
      { type: 'Warning', code: 'X', message: 'm' },
    ]);
    scheduler.fire();
    expect(journal).toEqual(['log:TierChanged', 'log:Warning']);
  });
});

describe('shell enabled and muted', () => {
  const tier2 = (): OutgoingEvent[] => [reminder('r1', 2, 100)];

  it('disabled: no notify, still logs, sound plays', () => {
    const { engine, scheduler, journal } = routeSetup();
    engine.snapshot.notificationSettings = { enabled: false, muted: false };
    engine.tickResults.push(tier2());
    scheduler.fire();
    expect(journal).toEqual(['log:ReminderIssued', 'sound:2']);
  });

  it('muted: no sound, still notifies and logs', () => {
    const { engine, scheduler, journal } = routeSetup();
    engine.snapshot.notificationSettings = { enabled: true, muted: true };
    engine.tickResults.push(tier2());
    scheduler.fire();
    expect(journal).toEqual(['log:ReminderIssued', 'notify:r1']);
  });

  it('reads settings at routing time', () => {
    const { engine, scheduler, journal } = routeSetup();
    engine.snapshot.notificationSettings = { enabled: true, muted: false };
    engine.tickResults.push(tier2());
    scheduler.fire();
    engine.snapshot = {
      ...engine.snapshot,
      notificationSettings: { enabled: false, muted: true },
    };
    engine.tickResults.push(tier2());
    scheduler.fire();
    expect(journal).toEqual([
      'log:ReminderIssued',
      'notify:r1',
      'sound:2',
      'log:ReminderIssued',
    ]);
  });
});

describe('shell dispatch pass-through and goals skip', () => {
  it('dispatch forwards and routes', () => {
    const { engine, shell, log } = routeSetup();
    const warning: OutgoingEvent = { type: 'Warning', code: 'W', message: 'm' };
    engine.dispatchResults.push([warning]);
    const event = { type: 'GameStarted', gameId: 'g1', at: 7000 } as const;
    shell.dispatch(event);
    expect(engine.dispatched).toEqual([event]);
    expect(log.events).toEqual([warning]);
  });

  it('equal goals skipped', () => {
    const { engine, shell, log } = routeSetup();
    shell.dispatch({
      type: 'GoalsChanged',
      goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
    });
    expect(engine.dispatched).toEqual([]);
    expect(log.events).toEqual([]);
  });

  it('changed goal forwarded', () => {
    const { engine, shell } = routeSetup();
    const changed = [
      { dailyLimitMinutes: 241, maxContinuousMinutes: 120, breakMinutes: 10 },
      { dailyLimitMinutes: 240, maxContinuousMinutes: 121, breakMinutes: 10 },
      { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 11 },
    ];
    for (const goals of changed) shell.dispatch({ type: 'GoalsChanged', goals });
    expect(engine.dispatched).toEqual(changed.map((goals) => ({ type: 'GoalsChanged', goals })));
  });
});

describe('shell settings and packs skip', () => {
  function skipSetup() {
    const s = setup();
    s.engine.snapshot = {
      ...emptySnapshot(),
      notificationSettings: { enabled: true, muted: false },
      activePackIds: ['p-default', 'p-two'],
    };
    return s;
  }

  it('settings equal skipped, differing forwarded', () => {
    const { engine, shell } = skipSetup();
    const skipped = [{}, { enabled: true }, { enabled: true, muted: false }];
    const forwarded = [{ muted: true }, { enabled: false }, { enabled: true, muted: true }];
    for (const settings of [...skipped, ...forwarded]) {
      shell.dispatch({ type: 'NotificationSettingsChanged', settings });
    }
    expect(engine.dispatched).toEqual(
      forwarded.map((settings) => ({ type: 'NotificationSettingsChanged', settings })),
    );
  });

  it('equal packs skipped', () => {
    const { engine, shell } = skipSetup();
    shell.dispatch({ type: 'ActivePacksChanged', activePackIds: ['p-default', 'p-two'] });
    expect(engine.dispatched).toEqual([]);
  });

  it('reordered packs forwarded', () => {
    const { engine, shell } = skipSetup();
    const lists = [
      ['p-two', 'p-default'],
      ['p-default'],
      ['p-default', 'p-two', 'p-x'],
    ];
    for (const activePackIds of lists) shell.dispatch({ type: 'ActivePacksChanged', activePackIds });
    expect(engine.dispatched).toEqual(
      lists.map((activePackIds) => ({ type: 'ActivePacksChanged', activePackIds })),
    );
  });
});

describe('shell watcher wiring', () => {
  it('start signal dispatches', () => {
    const { engine, watcher } = setup();
    expect(watcher.subscribeCount).toBe(1);
    watcher.emit({ type: 'GameStarted', gameId: 'g1', at: 5000 });
    expect(engine.dispatched).toEqual([{ type: 'GameStarted', gameId: 'g1', at: 5000 }]);
  });

  it('stop signal dispatches and routes', () => {
    const { engine, watcher, log } = setup();
    const warning: OutgoingEvent = { type: 'Warning', code: 'W', message: 'm' };
    engine.dispatchResults.push([warning]);
    watcher.emit({ type: 'GameStopped', gameId: 'g1', at: 9000 });
    expect(engine.dispatched).toEqual([{ type: 'GameStopped', gameId: 'g1', at: 9000 }]);
    expect(log.events).toEqual([warning]);
  });

  it('stop unsubscribes watcher', () => {
    const { engine, watcher, shell } = setup();
    shell.stop();
    expect(watcher.unsubscribeCount).toBe(1);
    watcher.emit({ type: 'GameStarted', gameId: 'g1', at: 1 });
    expect(engine.dispatched).toEqual([]);
  });
});

describe('shell setGames', () => {
  const gameA: Game = { id: 'a', name: 'A', source: 'manual', executable: 'a.exe' };
  const gameB: Game = { id: 'b', name: 'B', source: 'manual', executable: 'b.exe', removedAt: 50 };
  const gameC: Game = { id: 'c', name: 'C', source: 'manual', executable: 'c.exe' };
  const gameD: Game = { id: 'd', name: 'D', source: 'manual', executable: 'd.exe' };
  const started = { type: 'GameStarted', gameId: 'a', at: 1 } as const;

  it('setGames at creation with active games only', () => {
    const { watcher } = setup({ games: [gameA, gameB] });
    expect(watcher.setGamesCalls).toEqual([[gameA]]);
  });

  it('setGames follows list changes', () => {
    const { engine, watcher, shell, scheduler } = setup({ games: [gameA, gameB] });
    engine.nextGames.push([gameA, gameC, gameB]);
    shell.dispatch(started);
    engine.nextGames.push([gameC, gameA, gameB]);
    watcher.emit({ type: 'GameStarted', gameId: 'a', at: 2 });
    engine.nextGames.push([gameC, gameB]);
    scheduler.fire();
    engine.nextGames.push([gameD, gameB]);
    shell.dispatch(started);
    expect(watcher.setGamesCalls).toEqual([
      [gameA],
      [gameA, gameC],
      [gameC, gameA],
      [gameC],
      [gameD],
    ]);
  });

  it('setGames not called when list unchanged', () => {
    const { engine, watcher, shell, scheduler } = setup({ games: [gameA, gameB] });
    const renamed: Game[] = [{ ...gameA, name: 'A2' }, gameB];
    engine.nextGames.push(renamed);
    scheduler.fire();
    engine.nextGames.push([{ ...gameA, name: 'A3' }, gameB]);
    shell.dispatch(started);
    engine.nextGames.push([{ ...gameA, name: 'A4' }, gameB]);
    watcher.emit({ type: 'GameStarted', gameId: 'a', at: 2 });
    expect(watcher.setGamesCalls).toEqual([[gameA]]);
  });
});

describe('shell setGames after an update', () => {
  const doom: Game = { id: 'a', name: 'Doom', source: 'manual', executable: 'doom.exe' };
  const updateEvent = { type: 'GameUpdated', gameId: 'a', name: 'Doom II', executable: 'doom2.exe' } as const;
  it('a GameUpdated with a new executable tells the watcher again, with the new executable', () => {
    const { engine, watcher, shell } = setup({ games: [doom] });
    engine.nextGames.push([{ ...doom, name: 'Doom II', executable: 'doom2.exe' }]);
    shell.dispatch(updateEvent);
    expect(watcher.setGamesCalls).toHaveLength(2);
    expect(watcher.setGamesCalls[1]).toEqual([{ id: 'a', name: 'Doom II', source: 'manual', executable: 'doom2.exe' }]);
  });
  it('an update that only renames does not tell the watcher again', () => {
    const { engine, watcher, shell } = setup({ games: [doom] });
    engine.nextGames.push([{ ...doom, name: 'Doom II' }]);
    shell.dispatch({ ...updateEvent, executable: 'doom.exe' });
    expect(watcher.setGamesCalls).toHaveLength(1);
  });
  it('a case-only change of the executable counts as a change', () => {
    const { engine, watcher, shell } = setup({ games: [doom] });
    engine.nextGames.push([{ ...doom, executable: 'DOOM.EXE' }]);
    shell.dispatch({ ...updateEvent, name: 'Doom', executable: 'DOOM.EXE' });
    expect(watcher.setGamesCalls).toHaveLength(2);
  });
});
describe('shell dispatch result and GameRestored', () => {
  const doom: Game = { id: 'a', name: 'Doom', source: 'manual', executable: 'doom.exe' };
  it('dispatch returns the engine events (also logged), so a card can see MATCHES_REMOVED', () => {
    const { engine, shell, log } = setup({ games: [doom] });
    const warning: OutgoingEvent = { type: 'Warning', code: 'MATCHES_REMOVED', message: 'm', gameId: 'a' };
    engine.dispatchResults.push([warning]);
    const out = shell.dispatch({ type: 'GameAdded', game: { name: 'Doom', source: 'manual', executable: 'doom.exe' } });
    expect(out).toEqual([warning]);
    expect(log.events).toEqual([warning]);
  });
  it('a redundant event returns no events and does not reach the engine', () => {
    const { engine, shell } = setup();
    expect(shell.dispatch({ type: 'GoalsChanged', goals: engine.snapshot.goals })).toEqual([]);
    expect(engine.dispatched).toEqual([]);
  });
  it('a GameRestored puts the game back on the watcher, a restore that changes nothing does not', () => {
    const { engine, watcher, shell } = setup({ games: [{ ...doom, removedAt: 5 }] });
    expect(watcher.setGamesCalls).toEqual([[]]);
    engine.nextGames.push([doom]);
    shell.dispatch({ type: 'GameRestored', gameId: 'a' });
    expect(engine.dispatched).toEqual([{ type: 'GameRestored', gameId: 'a' }]);
    expect(watcher.setGamesCalls).toEqual([[], [doom]]);
    shell.dispatch({ type: 'GameRestored', gameId: 'a' });
    expect(watcher.setGamesCalls).toHaveLength(2);
  });
});
describe('shell onTierChanged', () => {
  const tierChanged: OutgoingEvent = { type: 'TierChanged', from: 0, to: 1, at: 10 };
  const warning: OutgoingEvent = { type: 'Warning', code: 'W', message: 'm' };

  it('listener called on TierChanged from any route', () => {
    const { engine, shell, scheduler, watcher } = setup();
    let calls = 0;
    shell.onTierChanged(() => {
      calls += 1;
    });
    engine.tickResults.push([tierChanged]);
    scheduler.fire();
    expect(calls).toBe(1);
    engine.dispatchResults.push([tierChanged]);
    shell.dispatch({ type: 'GameStarted', gameId: 'g1', at: 1 });
    expect(calls).toBe(2);
    engine.dispatchResults.push([tierChanged]);
    watcher.emit({ type: 'GameStopped', gameId: 'g1', at: 2 });
    expect(calls).toBe(3);
    engine.tickResults.push([tierChanged, tierChanged]);
    scheduler.fire();
    expect(calls).toBe(5);
  });

  it('unsubscribe works', () => {
    const { engine, shell, scheduler } = setup();
    const calls: string[] = [];
    const offFirst = shell.onTierChanged(() => calls.push('first'));
    shell.onTierChanged(() => calls.push('second'));
    engine.tickResults.push([tierChanged]);
    scheduler.fire();
    offFirst();
    engine.tickResults.push([tierChanged]);
    scheduler.fire();
    expect(calls).toEqual(['first', 'second', 'second']);
  });

  it('only TierChanged triggers listeners', () => {
    const { engine, shell, scheduler, watcher } = setup();
    let calls = 0;
    shell.onTierChanged(() => {
      calls += 1;
    });
    const reminderEvent: OutgoingEvent = { type: 'ReminderIssued', reminderId: 'r1', tier: 1, at: 1 };
    engine.tickResults.push([reminderEvent, warning]);
    scheduler.fire();
    engine.dispatchResults.push([reminderEvent, warning]);
    shell.dispatch({ type: 'GameStarted', gameId: 'g1', at: 1 });
    engine.dispatchResults.push([reminderEvent, warning]);
    watcher.emit({ type: 'GameStopped', gameId: 'g1', at: 2 });
    expect(calls).toBe(0);
    expect(engine.tickCount).toBe(1);
    expect(engine.dispatched.length).toBe(2);
  });
});

describe('shell acknowledge and dismiss', () => {
  const gameA: Game = { id: 'a', name: 'A', source: 'manual', executable: 'a.exe' };
  const gameC: Game = { id: 'c', name: 'C', source: 'manual', executable: 'c.exe' };

  it('acknowledge dispatches with clock.now', () => {
    const { engine, shell, nowRef } = setup();
    nowRef.value = 1000;
    shell.acknowledge('r7');
    nowRef.value = 2500;
    shell.acknowledge('r8');
    expect(engine.dispatched).toEqual([
      { type: 'ReminderAcknowledged', reminderId: 'r7', at: 1000 },
      { type: 'ReminderAcknowledged', reminderId: 'r8', at: 2500 },
    ]);
  });

  it('acknowledge routes returned events', () => {
    const { engine, shell, log, watcher } = setup({ games: [gameA] });
    let tierCalls = 0;
    shell.onTierChanged(() => {
      tierCalls += 1;
    });
    const events: OutgoingEvent[] = [
      { type: 'Warning', code: 'W', message: 'm' },
      { type: 'TierChanged', from: 1, to: 0, at: 5 },
    ];
    engine.dispatchResults.push(events);
    engine.nextGames.push([gameA, gameC]);
    shell.acknowledge('r1');
    expect(log.events).toEqual(events);
    expect(tierCalls).toBe(1);
    expect(watcher.setGamesCalls).toEqual([[gameA], [gameA, gameC]]);
  });

  it('dismiss dispatches no ReminderAcknowledged', () => {
    const store = createToastStore();
    const { engine, scheduler } = setup({}, (n) => store.add(n));
    engine.tickResults.push([{ type: 'ReminderIssued', reminderId: 'r1', tier: 1, at: 5 }]);
    scheduler.fire();
    expect(store.list().map((t) => t.id)).toEqual(['r1']);
    store.dismiss('r1');
    expect(store.list()).toHaveLength(0);
    expect(engine.dispatched).toEqual([]);
  });
});

describe('shell advance', () => {
  const gameA: Game = { id: 'a', name: 'A', source: 'manual', executable: 'a.exe' };
  const gameC: Game = { id: 'c', name: 'C', source: 'manual', executable: 'c.exe' };

  function journalTicks(s: ReturnType<typeof setup>): void {
    const original = s.engine.tick.bind(s.engine);
    s.engine.tick = () => {
      s.journal.push('tick');
      return original();
    };
  }

  it('advance holds, ticks once, runs the core steps, then releases', () => {
    const s = setup({}, undefined, true);
    journalTicks(s);
    s.shell.advance(300000);
    expect(s.journal).toEqual([
      'hold',
      'tick',
      'advance',
      'tick',
      'advance',
      'tick',
      'advance',
      'tick',
      'release',
    ]);
    expect(s.engine.tickCount).toBe(4);
    expect(s.demoClock?.advanceCalls).toEqual([120000, 120000, 60000]);
    expect(s.demoClock?.now()).toBe(300000);
    expect(s.demoClock?.holdCalls).toBe(1);
    expect(s.demoClock?.releaseCalls).toBe(1);
  });

  it('advance routes events in order, pre-tick first', () => {
    const { engine, shell, journal, watcher } = setup({ games: [gameA] }, undefined, true);
    let tierCalls = 0;
    shell.onTierChanged(() => {
      tierCalls += 1;
    });
    engine.tickResults.push(
      [{ type: 'Warning', code: 'PRE', message: 'pre-tick' }],
      [{ type: 'ReminderIssued', reminderId: 'r1', tier: 1, at: 1 }],
      [{ type: 'TierChanged', from: 0, to: 1, at: 2 }],
      [{ type: 'ReminderIssued', reminderId: 'r2', tier: 2, at: 3 }],
    );
    engine.nextGames.push([gameA, gameC]);
    shell.advance(300000);
    expect(journal.filter((e) => e.startsWith('log:') || e.startsWith('notify:') || e.startsWith('sound:'))).toEqual([
      'log:Warning',
      'log:ReminderIssued',
      'notify:r1',
      'sound:1',
      'log:TierChanged',
      'log:ReminderIssued',
      'notify:r2',
      'sound:2',
    ]);
    expect(tierCalls).toBe(1);
    expect(watcher.setGamesCalls).toEqual([[gameA], [gameA, gameC]]);
  });

  it('advance releases the hold when the core advance throws', () => {
    const s = setup({}, undefined, true);
    const boom = new Error('tick boom');
    let calls = 0;
    s.engine.tick = () => {
      calls += 1;
      if (calls === 2) throw boom;
      return [];
    };
    expect(() => s.shell.advance(300000)).toThrow(boom);
    expect(s.demoClock?.holdCalls).toBe(1);
    expect(s.demoClock?.releaseCalls).toBe(1);
    expect(s.journal).toEqual(['hold', 'advance', 'release']);
  });

  it('advance releases the hold when the pre-tick throws', () => {
    const s = setup({}, undefined, true);
    const boom = new Error('pre boom');
    s.engine.tick = () => {
      throw boom;
    };
    expect(() => s.shell.advance(300000)).toThrow(boom);
    expect(s.demoClock?.releaseCalls).toBe(1);
    expect(s.demoClock?.advanceCalls).toEqual([]);
  });

  it('advance ignores invalid ms and missing demo and never holds', () => {
    const withDemo = setup({}, undefined, true);
    for (const ms of [0, -1, 1.5, NaN, Infinity]) {
      expect(() => withDemo.shell.advance(ms)).not.toThrow();
    }
    expect(withDemo.engine.tickCount).toBe(0);
    expect(withDemo.demoClock?.advanceCalls).toEqual([]);
    expect(withDemo.demoClock?.holdCalls).toBe(0);
    expect(withDemo.log.events).toEqual([]);

    const noDemo = setup();
    expect(() => noDemo.shell.advance(300000)).not.toThrow();
    expect(noDemo.engine.tickCount).toBe(0);
    expect(noDemo.log.events).toEqual([]);
  });
});

describe('shell throw handling', () => {
  const issued = (reminderId: string, tier: 0 | 1 | 2): OutgoingEvent => ({
    type: 'ReminderIssued',
    reminderId,
    tier,
    at: 1,
  });
  const throwForR1 = (n: ReminderNotification): void => {
    if (n.reminderId === 'r1') throw new Error('notify boom');
  };
  const throwForTier2 = (tier: number): void => {
    if (tier === 2) throw new Error('sound boom');
  };

  it('notifier throw is logged and routing continues', () => {
    const { engine, scheduler, journal, log } = setup({}, throwForR1);
    engine.tickResults.push([issued('r1', 1), issued('r2', 2)]);
    scheduler.fire();
    expect(journal).toEqual([
      'log:ReminderIssued',
      'notify:r1',
      'log:Warning',
      'sound:1',
      'log:ReminderIssued',
      'notify:r2',
      'sound:2',
    ]);
    const warning = log.events.find((e) => e.type === 'Warning');
    expect(warning).toMatchObject({ type: 'Warning', code: 'NOTIFIER_FAILED' });
    if (warning?.type !== 'Warning') throw new Error('missing warning');
    expect(warning.message.length).toBeGreaterThan(0);
  });

  it('sound throw is logged and ticker continues', () => {
    const { engine, scheduler, journal, log } = setup({}, undefined, false, throwForTier2);
    engine.tickResults.push([issued('r1', 1), issued('r2', 2)], [issued('r3', 1)]);
    scheduler.fire();
    expect(journal.slice(-3)).toEqual(['notify:r2', 'sound:2', 'log:Warning']);
    const warning = log.events.find((e) => e.type === 'Warning');
    expect(warning).toMatchObject({ type: 'Warning', code: 'SOUND_FAILED' });
    if (warning?.type !== 'Warning') throw new Error('missing warning');
    expect(warning.message.length).toBeGreaterThan(0);
    scheduler.fire();
    expect(engine.tickCount).toBe(2);
    expect(journal.slice(-3)).toEqual(['log:ReminderIssued', 'notify:r3', 'sound:1']);
  });

  it('engine throws are not caught', () => {
    const { engine, scheduler, shell, log } = setup();
    const tickError = new Error('tick boom');
    engine.tick = () => {
      throw tickError;
    };
    expect(() => scheduler.fire()).toThrow(tickError);
    const dispatchError = new Error('dispatch boom');
    engine.dispatch = () => {
      throw dispatchError;
    };
    expect(() => shell.dispatch({ type: 'GameStarted', gameId: 'g1', at: 1 })).toThrow(
      dispatchError,
    );
    expect(log.events).toEqual([]);
  });
});
