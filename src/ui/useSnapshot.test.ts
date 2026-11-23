import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../core/types';
import type { Scheduler } from '../ports/Scheduler';
import { connectSnapshot } from './useSnapshot';

interface Timer {
  handle: number;
  at: number;
  fn: () => void;
  cleared: boolean;
}

function fakeScheduler() {
  let now = 0;
  const timers: Timer[] = [];
  const scheduler: Scheduler = {
    setTimeout(fn, ms) {
      const t: Timer = { handle: timers.length + 1, at: now + ms, fn, cleared: false };
      timers.push(t);
      return t.handle;
    },
    clearTimeout(handle) {
      const t = timers.find((x) => x.handle === handle);
      if (t !== undefined) t.cleared = true;
    },
    setInterval() {
      throw new Error('setInterval is not used');
    },
    clearInterval() {
      throw new Error('clearInterval is not used');
    },
  };
  function advance(ms: number): void {
    const target = now + ms;
    for (;;) {
      const due = timers
        .filter((t) => !t.cleared && t.at <= target)
        .sort((a, b) => a.at - b.at || a.handle - b.handle)[0];
      if (due === undefined) break;
      now = due.at;
      due.cleared = true;
      due.fn();
    }
    now = target;
  }
  return { scheduler, advance };
}

function snap(now: number): Snapshot {
  return {
    now,
    games: [],
    openSessions: [],
    totals: { todayMinutes: 0, weekMinutes: 0, perGame: {} },
    continuousMinutes: 0,
    tier: 0,
    ignoredReminders: 0,
    goals: { dailyLimitMinutes: 120, maxContinuousMinutes: 60, breakMinutes: 10 },
    activePackIds: [],
    notificationSettings: { enabled: true, muted: false },
  };
}

function setup() {
  const sched = fakeScheduler();
  let engineListener: ((s: Snapshot) => void) | null = null;
  let tierListener: (() => void) | null = null;
  const counts = { engineSubscribe: 0, tierSubscribe: 0, engineUnsubscribe: 0, tierUnsubscribe: 0 };
  const engine = {
    subscribe(listener: (s: Snapshot) => void) {
      counts.engineSubscribe += 1;
      engineListener = listener;
      return () => {
        counts.engineUnsubscribe += 1;
      };
    },
  };
  const shell = {
    onTierChanged(listener: () => void) {
      counts.tierSubscribe += 1;
      tierListener = listener;
      return () => {
        counts.tierUnsubscribe += 1;
      };
    },
  };
  const delivered: number[] = [];
  const disconnect = connectSnapshot(engine, shell, sched.scheduler, (s) => delivered.push(s.now));
  return {
    ...sched,
    counts,
    delivered,
    disconnect,
    push(now: number) {
      if (engineListener === null) throw new Error('engine listener missing');
      engineListener(snap(now));
    },
    tierChange() {
      if (tierListener === null) throw new Error('tier listener missing');
      tierListener();
    },
  };
}

describe('connectSnapshot', () => {
  it('subscribes once and registers one tier listener', () => {
    const { push, counts } = setup();
    for (let i = 1; i <= 5; i += 1) push(i);
    expect(counts.engineSubscribe).toBe(1);
    expect(counts.tierSubscribe).toBe(1);
  });

  it('delivers the first snapshot at once, then only the latest after 250 ms', () => {
    const { push, advance, delivered } = setup();
    push(1);
    push(2);
    push(3);
    expect(delivered).toStrictEqual([1]);
    advance(249);
    expect(delivered).toStrictEqual([1]);
    advance(1);
    expect(delivered).toStrictEqual([1, 3]);
  });

  it('a tier change flushes the pending snapshot at once', () => {
    const { push, tierChange, advance, delivered } = setup();
    push(1);
    push(2);
    expect(delivered).toStrictEqual([1]);
    tierChange();
    expect(delivered).toStrictEqual([1, 2]);
    advance(1000);
    expect(delivered).toStrictEqual([1, 2]);
  });

  it('unsubscribe releases the engine and tier listeners once each', () => {
    const { disconnect, counts } = setup();
    disconnect();
    expect(counts.engineUnsubscribe).toBe(1);
    expect(counts.tierUnsubscribe).toBe(1);
  });

  it('nothing is delivered after unsubscribe', () => {
    const { push, tierChange, advance, disconnect, delivered } = setup();
    push(1);
    push(2);
    expect(delivered).toStrictEqual([1]);
    disconnect();
    advance(250);
    tierChange();
    push(3);
    expect(delivered).toStrictEqual([1]);
  });
});
