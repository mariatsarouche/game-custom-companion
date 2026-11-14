import { describe, expect, it } from 'vitest';
import { SimulatedClock } from './clock';
import { computeContinuousMinutes, computeRunStart } from './continuous';
import { computeTier } from './escalation';
import { sumMinutes, toIntervals } from './totals';
import type { Goals, OutgoingEvent, Session, Tier } from './types';
import { acknowledgeReminder, expireReminders, issueReminder, observeRun, type ReminderState } from './reminders';

const MIN = 60_000;
const NOW = 5 * 60 * MIN;
const CONFIG = { ackWindowMinutes: 10 };
const EMPTY: ReminderState = { runStart: 1000, lastReminderTier: 0, ignoredReminders: 0, pending: [] };
const ids = (): (() => string) => {
  let n = 0;
  return () => `r${++n}`;
};

describe('issueReminder (R9.1, R9.5)', () => {
  it('a tier above lastReminderTier while running emits one ReminderIssued and a pending deadline', () => {
    const { state, events } = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, ids());
    expect(events).toEqual([{ type: 'ReminderIssued', reminderId: 'r1', tier: 1, at: NOW }]);
    expect(state.lastReminderTier).toBe(1);
    expect(state.pending).toEqual([{ reminderId: 'r1', tier: 1, issuedAt: NOW, deadline: NOW + 10 * MIN }]);
    expect(state.runStart).toBe(1000);
    expect(state.ignoredReminders).toBe(0);
  });

  it('converts ackWindowMinutes to ms once (a 2.5 minute window is 150_000 ms)', () => {
    const { state } = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, { ackWindowMinutes: 2.5 }, ids());
    expect(state.pending[0]?.deadline).toBe(NOW + 150_000);
  });

  it('emits nothing for the same tier, a lower tier, tier 0, or when not running', () => {
    const at1: ReminderState = { ...EMPTY, lastReminderTier: 1 };
    const at2: ReminderState = { ...EMPTY, lastReminderTier: 2 };
    expect(issueReminder(at1, { tier: 1, running: true, now: NOW }, CONFIG, ids())).toEqual({ state: at1, events: [] });
    expect(issueReminder(at2, { tier: 1, running: true, now: NOW }, CONFIG, ids())).toEqual({ state: at2, events: [] });
    expect(issueReminder(EMPTY, { tier: 0, running: true, now: NOW }, CONFIG, ids())).toEqual({ state: EMPTY, events: [] });
    expect(issueReminder(EMPTY, { tier: 1, running: false, now: NOW }, CONFIG, ids())).toEqual({ state: EMPTY, events: [] });
    expect(issueReminder(EMPTY, { tier: 2, running: false, now: NOW }, CONFIG, ids())).toEqual({ state: EMPTY, events: [] });
  });

  it('does not consume an id when nothing is issued', () => {
    let calls = 0;
    const newId = (): string => `x${++calls}`;
    issueReminder(EMPTY, { tier: 0, running: true, now: NOW }, CONFIG, newId);
    issueReminder(EMPTY, { tier: 2, running: false, now: NOW }, CONFIG, newId);
    expect(calls).toBe(0);
  });

  it('the same tier twice emits once', () => {
    const newId = ids();
    const first = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, newId);
    const second = issueReminder(first.state, { tier: 1, running: true, now: NOW + MIN }, CONFIG, newId);
    expect(first.events).toHaveLength(1);
    expect(second.events).toEqual([]);
    expect(second.state.pending).toHaveLength(1);
  });

  it('a jump from 0 to 2 emits one tier-2 reminder, and tier 1 afterwards stays silent', () => {
    const newId = ids();
    const jump = issueReminder(EMPTY, { tier: 2, running: true, now: NOW }, CONFIG, newId);
    expect(jump.events).toEqual([{ type: 'ReminderIssued', reminderId: 'r1', tier: 2, at: NOW }]);
    expect(jump.state.lastReminderTier).toBe(2);
    const later = issueReminder(jump.state, { tier: 1, running: true, now: NOW + MIN }, CONFIG, newId);
    expect(later.events).toEqual([]);
  });

  it('a rise 1 to 2 adds a second pending reminder; the first stays', () => {
    const newId = ids();
    const a = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, newId);
    const b = issueReminder(a.state, { tier: 2, running: true, now: NOW + 3 * MIN }, CONFIG, newId);
    expect(b.state.pending.map((p) => [p.reminderId, p.tier, p.deadline])).toEqual([
      ['r1', 1, NOW + 10 * MIN],
      ['r2', 2, NOW + 13 * MIN],
    ]);
  });

  it('does not mutate the input state', () => {
    const input: ReminderState = { ...EMPTY, pending: [] };
    const snapshot = JSON.stringify(input);
    issueReminder(input, { tier: 2, running: true, now: NOW }, CONFIG, ids());
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('acknowledgeReminder (R9.2)', () => {
  const pendingState = (): ReminderState => {
    const newId = ids();
    const a = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, newId);
    return issueReminder(a.state, { tier: 2, running: true, now: NOW + 3 * MIN }, CONFIG, newId).state;
  }; // r1 deadline NOW + 10 min, r2 deadline NOW + 13 min

  it('a pending id acknowledged before its deadline is removed from pending; the others stay', () => {
    const state = pendingState();
    const next = acknowledgeReminder(state, 'r1', NOW + 10 * MIN - 1);
    expect(next.pending.map((p) => p.reminderId)).toEqual(['r2']);
    expect(next.lastReminderTier).toBe(state.lastReminderTier);
    expect(next.ignoredReminders).toBe(state.ignoredReminders);
    expect(next.runStart).toBe(state.runStart);
  });

  it('does not reset ignoredReminders', () => {
    const state: ReminderState = { ...pendingState(), ignoredReminders: 2 };
    expect(acknowledgeReminder(state, 'r2', NOW + 4 * MIN).ignoredReminders).toBe(2);
  });

  it('an unknown id leaves the state unchanged', () => {
    const state = pendingState();
    expect(acknowledgeReminder(state, 'nope', NOW + MIN)).toBe(state);
    expect(acknowledgeReminder(EMPTY, 'r1', NOW)).toBe(EMPTY);
  });

  it('an already-acknowledged id leaves the state unchanged', () => {
    const once = acknowledgeReminder(pendingState(), 'r1', NOW + MIN);
    const twice = acknowledgeReminder(once, 'r1', NOW + 2 * MIN);
    expect(twice).toBe(once);
    expect(twice.pending.map((p) => p.reminderId)).toEqual(['r2']);
  });

  it('at >= deadline is late: the reminder stays pending', () => {
    const state = pendingState();
    expect(acknowledgeReminder(state, 'r1', NOW + 10 * MIN)).toBe(state);
    expect(acknowledgeReminder(state, 'r1', NOW + 11 * MIN)).toBe(state);
    expect(state.pending.map((p) => p.reminderId)).toEqual(['r1', 'r2']);
  });

  it('does not mutate the input state', () => {
    const state = pendingState();
    const snapshot = JSON.stringify(state);
    acknowledgeReminder(state, 'r1', NOW + MIN);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('expireReminders (R9.3)', () => {
  const issueTwo = (): ReminderState => {
    const newId = ids();
    const a = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, newId);
    return issueReminder(a.state, { tier: 2, running: true, now: NOW + 3 * MIN }, CONFIG, newId).state;
  }; // r1 deadline NOW + 10 min, r2 deadline NOW + 13 min

  it('now >= deadline counts the reminder as ignored (+1) and removes it; exactly at the deadline expires', () => {
    const state = issueTwo();
    const next = expireReminders(state, NOW + 10 * MIN);
    expect(next.ignoredReminders).toBe(1);
    expect(next.pending.map((p) => p.reminderId)).toEqual(['r2']);
    expect(next.lastReminderTier).toBe(state.lastReminderTier);
    expect(next.runStart).toBe(state.runStart);
  });

  it('before the deadline the reminder stays pending and the state is unchanged', () => {
    const state = issueTwo();
    expect(expireReminders(state, NOW + 10 * MIN - 1)).toBe(state);
    expect(expireReminders(state, NOW)).toBe(state);
    expect(state.ignoredReminders).toBe(0);
  });

  it('several reminders expiring together each add 1', () => {
    const state = issueTwo();
    const next = expireReminders(state, NOW + 13 * MIN);
    expect(next.ignoredReminders).toBe(2);
    expect(next.pending).toEqual([]);
  });

  it('adds to an existing ignoredReminders count', () => {
    const state: ReminderState = { ...issueTwo(), ignoredReminders: 3 };
    expect(expireReminders(state, NOW + 13 * MIN).ignoredReminders).toBe(5);
  });

  it('an acknowledged reminder is never counted', () => {
    const acked = acknowledgeReminder(issueTwo(), 'r1', NOW + MIN);
    const next = expireReminders(acked, NOW + 60 * MIN);
    expect(next.ignoredReminders).toBe(1);
    expect(next.pending).toEqual([]);
  });

  it('expiring twice at the same time counts once (idempotent)', () => {
    const once = expireReminders(issueTwo(), NOW + 13 * MIN);
    expect(expireReminders(once, NOW + 13 * MIN)).toBe(once);
    expect(once.ignoredReminders).toBe(2);
  });

  it('does not mutate the input state', () => {
    const state = issueTwo();
    const snapshot = JSON.stringify(state);
    expireReminders(state, NOW + 13 * MIN);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('observeRun (R9.4, R9.5)', () => {
  const busy = (): ReminderState => {
    const newId = ids();
    const a = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, newId);
    const b = issueReminder(a.state, { tier: 2, running: true, now: NOW + 3 * MIN }, CONFIG, newId).state;
    return { ...b, ignoredReminders: 2 };
  }; // runStart 1000, lastReminderTier 2, ignoredReminders 2, two pending
  const CLEARED = { lastReminderTier: 0, ignoredReminders: 0, pending: [] };

  it('a changed runStart resets lastReminderTier, ignoredReminders and pending and stores the new runStart', () => {
    const next = observeRun(busy(), 9000);
    expect(next).toEqual({ runStart: 9000, ...CLEARED });
  });

  it('a runStart of null resets everything and stores null', () => {
    const next = observeRun(busy(), null);
    expect(next).toEqual({ runStart: null, ...CLEARED });
  });

  it('the same runStart returns the same state object (short idle gap keeps the run)', () => {
    const state = busy();
    expect(observeRun(state, 1000)).toBe(state);
    expect(state.lastReminderTier).toBe(2);
    expect(state.ignoredReminders).toBe(2);
    expect(state.pending).toHaveLength(2);
  });

  it('a first call from the initial state (runStart null) with a non-null runStart only sets runStart', () => {
    const initial: ReminderState = { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] };
    expect(observeRun(initial, 5000)).toEqual({ runStart: 5000, ...CLEARED });
    expect(observeRun(initial, null)).toBe(initial);
  });

  it('after a reset the same tier can be issued again', () => {
    const newId = ids();
    const first = issueReminder(EMPTY, { tier: 1, running: true, now: NOW }, CONFIG, newId);
    expect(issueReminder(first.state, { tier: 1, running: true, now: NOW + MIN }, CONFIG, newId).events).toEqual([]);
    const fresh = observeRun(first.state, 9000);
    const again = issueReminder(fresh, { tier: 1, running: true, now: NOW + 2 * MIN }, CONFIG, newId);
    expect(again.events).toEqual([{ type: 'ReminderIssued', reminderId: 'r2', tier: 1, at: NOW + 2 * MIN }]);
    expect(again.state.runStart).toBe(9000);
  });

  it('after a reset through null the same tier can be issued again', () => {
    const newId = ids();
    const first = issueReminder(EMPTY, { tier: 2, running: true, now: NOW }, CONFIG, newId);
    const afterNull = observeRun(first.state, null);
    expect(afterNull).toEqual({ runStart: null, ...CLEARED });
    // Reset by the null step alone: the same tier is issued again before any later runStart change.
    const again = issueReminder(afterNull, { tier: 2, running: true, now: NOW + 30 * MIN }, CONFIG, newId);
    expect(again.events).toEqual([{ type: 'ReminderIssued', reminderId: 'r2', tier: 2, at: NOW + 30 * MIN }]);
    // A later runStart change resets again, so the same tier is issued once more.
    const afterNewRun = observeRun(again.state, 20_000);
    const third = issueReminder(afterNewRun, { tier: 2, running: true, now: NOW + 60 * MIN }, CONFIG, newId);
    expect(third.events).toHaveLength(1);
  });

  it('does not mutate the input state', () => {
    const state = busy();
    const snapshot = JSON.stringify(state);
    observeRun(state, null);
    observeRun(state, 9000);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('walkthrough with a SimulatedClock (R9.1-R9.5)', () => {
  const GOALS: Goals = { maxContinuousMinutes: 60, dailyLimitMinutes: 100_000, breakMinutes: 10 };
  const WALK_CONFIG = { ackWindowMinutes: 10 };

  interface Tick {
    minute: number;
    runStart: number | null;
    tier: Tier;
    state: ReminderState;
    events: OutgoingEvent[];
  }

  /**
   * Local stand-in for the engine tick (Task 12), in the order fixed by the Task 9 decisions:
   * observeRun, expireReminders, computeTier, issueReminder. Not exported on purpose.
   */
  function walk(untilMinute: number): Tick[] {
    const clock = new SimulatedClock(0);
    const newId = ids();
    let sessions: Session[] = [];
    let state: ReminderState = { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] };
    const log: Tick[] = [];

    const startGame = (at: number): void => {
      sessions = [...sessions, { id: `s${sessions.length}`, gameId: 'g', startedAt: at, endedAt: null, lastSeenAt: at }];
    };
    const stopGame = (at: number): void => {
      sessions = sessions.map((x) => (x.endedAt === null ? { ...x, endedAt: at, lastSeenAt: at } : x));
    };

    for (let minute = 0; minute <= untilMinute; minute++) {
      clock.set(minute * MIN);
      const now = clock.now();
      if (minute === 0 || minute === 100) startGame(now);
      if (minute === 75) stopGame(now);

      const runStart = computeRunStart(sessions, now, GOALS.breakMinutes);
      state = observeRun(state, runStart);
      state = expireReminders(state, now);
      const tier = computeTier(
        {
          continuousMinutes: computeContinuousMinutes(sessions, now, GOALS.breakMinutes),
          todayMinutes: sumMinutes(toIntervals(sessions, now)),
          ignoredReminders: state.ignoredReminders,
        },
        GOALS,
      );
      const issued = issueReminder(state, { tier, running: sessions.some((x) => x.endedAt === null), now }, WALK_CONFIG, newId);
      state = issued.state;
      log.push({ minute, runStart, tier, state, events: issued.events });
    }
    return log;
  }
  const at = (log: Tick[], minute: number): Tick => {
    const t = log[minute];
    if (t === undefined) throw new Error(`no tick at minute ${minute}`);
    return t;
  };

  it('tier 1 reminder r1 at minute 45 is ignored by minute 55; tier 2 reminder r2 at minute 60 is ignored by minute 70', () => {
    const log = walk(70);
    const issued = log.filter((t) => t.events.length > 0).map((t) => [t.minute, t.events]);
    expect(issued).toEqual([
      [45, [{ type: 'ReminderIssued', reminderId: 'r1', tier: 1, at: 45 * MIN }]],
      [60, [{ type: 'ReminderIssued', reminderId: 'r2', tier: 2, at: 60 * MIN }]],
    ]);
    expect(at(log, 44).tier).toBe(0);
    expect(at(log, 45).tier).toBe(1);
    expect(at(log, 45).state.pending.map((p) => [p.reminderId, p.deadline])).toEqual([['r1', 55 * MIN]]);
    expect(at(log, 54).state.ignoredReminders).toBe(0);
    expect(at(log, 55).state.ignoredReminders).toBe(1);
    expect(at(log, 59).state.ignoredReminders).toBe(1);
    expect(at(log, 60).state.pending.map((p) => [p.reminderId, p.deadline])).toEqual([['r2', 70 * MIN]]);
    expect(at(log, 69).state.ignoredReminders).toBe(1);
    expect(at(log, 70).state.ignoredReminders).toBe(2);
    expect(at(log, 70).state.pending).toEqual([]);
  });

  it('the ignored-reminder bump changes nothing in a normal run: at minute 70 the tier is 2 with ignoredReminders 2 and with 0', () => {
    // Two ignored reminders need two issued reminders (tier 1, then tier 2). By the time the second
    // one has expired, the run is already at tier 2, which is the maximum, so the bump has nothing
    // left to raise. The bump only matters when ignoredReminders reaches 2 while the tier is still 1.
    const log = walk(70);
    expect(at(log, 70).state.ignoredReminders).toBe(2);
    const sessions: Session[] = [{ id: 's0', gameId: 'g', startedAt: 0, endedAt: null, lastSeenAt: 0 }];
    const input = (ignoredReminders: number) => ({
      continuousMinutes: computeContinuousMinutes(sessions, 70 * MIN, GOALS.breakMinutes),
      todayMinutes: sumMinutes(toIntervals(sessions, 70 * MIN)),
      ignoredReminders,
    });
    expect(computeTier(input(2), GOALS)).toBe(2);
    expect(computeTier(input(0), GOALS)).toBe(2);
    expect(at(log, 70).tier).toBe(2);
    // With one ignored reminder at minute 55 the tier is still 1: no bump below 2.
    expect(at(log, 55).tier).toBe(1);
  });

  it('a break (stop at 75, idle 10 min at 85) resets the run; a new game at 100 gets a tier 1 reminder at 145', () => {
    const log = walk(145);
    // Idle 9 minutes is still the same run; the state is kept and no reminder is issued while stopped.
    expect(at(log, 84).runStart).toBe(0);
    expect(at(log, 84).state.lastReminderTier).toBe(2);
    expect(at(log, 84).state.ignoredReminders).toBe(2);
    // Idle exactly 10 minutes: computeRunStart is null and observeRun resets the reminder state.
    expect(at(log, 85).runStart).toBeNull();
    expect(at(log, 85).state).toEqual({ runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] });
    expect(at(log, 85).events).toEqual([]);
    // The new game starts a new run at minute 100.
    expect(at(log, 100).runStart).toBe(100 * MIN);
    expect(at(log, 100).state.lastReminderTier).toBe(0);
    // Nothing is issued between the stop and 45 minutes into the new run.
    const between = log.filter((t) => t.minute > 70 && t.minute < 145 && t.events.length > 0);
    expect(between).toEqual([]);
    expect(at(log, 144).tier).toBe(0);
    expect(at(log, 145).tier).toBe(1);
    expect(at(log, 145).events).toEqual([{ type: 'ReminderIssued', reminderId: 'r3', tier: 1, at: 145 * MIN }]);
    expect(at(log, 145).state.pending.map((p) => [p.reminderId, p.deadline])).toEqual([['r3', 155 * MIN]]);
  });
});
