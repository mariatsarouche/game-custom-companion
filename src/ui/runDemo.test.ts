import { describe, expect, it } from 'vitest';
import { computeTier } from '../core/escalation';
import { DEFAULT_GOALS } from '../core/goals';
import type { Game, Tier } from '../core/types';
import type { Scheduler } from '../ports/Scheduler';
import type { DemoStep } from './runDemo';
import { demoGameId, demoSteps, runDemo } from './runDemo';

describe('demoSteps', () => {
  it('demoSteps lists stopStart, advance 5400000, wait 3000, advance 1800000, wait 4000', () => {
    expect(demoSteps()).toStrictEqual([
      { kind: 'stopStart' },
      { kind: 'advance', ms: 5_400_000 },
      { kind: 'wait', ms: 3000 },
      { kind: 'advance', ms: 1_800_000 },
      { kind: 'wait', ms: 4000 },
    ]);
  });

  it('demoSteps walks tiers 0, 1, 2 under the default goals', () => {
    const tiers: Tier[] = [];
    let minutes = 0;
    for (const step of demoSteps()) {
      if (step.kind === 'wait') continue;
      minutes = step.kind === 'stopStart' ? 0 : minutes + step.ms / 60_000;
      tiers.push(computeTier({ continuousMinutes: minutes, todayMinutes: minutes, ignoredReminders: 0 }, DEFAULT_GOALS));
    }
    expect(tiers).toStrictEqual([0, 1, 2]);
  });
});

interface FakeTimer {
  id: number;
  fn: () => void;
  ms: number;
}

/** setTimeout and clearTimeout are recorded. setInterval and clearInterval throw. fire() runs the earliest pending timer. */
function fakeScheduler() {
  const pending: FakeTimer[] = [];
  const everSet: FakeTimer[] = [];
  const cleared: unknown[] = [];
  let nextId = 100;
  const scheduler: Scheduler = {
    setTimeout(fn, ms) {
      nextId += 1;
      const timer = { id: nextId, fn, ms };
      pending.push(timer);
      everSet.push(timer);
      return timer.id;
    },
    clearTimeout(handle) {
      cleared.push(handle);
      const at = pending.findIndex((t) => t.id === handle);
      if (at !== -1) pending.splice(at, 1);
    },
    setInterval() {
      throw new Error('setInterval is not allowed');
    },
    clearInterval() {
      throw new Error('clearInterval is not allowed');
    },
  };
  function fire(): void {
    const timer = pending.shift();
    if (timer === undefined) throw new Error('no pending timer');
    timer.fn();
  }
  return { scheduler, pending, everSet, cleared, fire };
}

function recordingActions(log: string[]) {
  return {
    stopStart: () => {
      log.push('stopStart');
    },
    advance: (ms: number) => {
      log.push(`advance ${String(ms)}`);
    },
  };
}

describe('runDemo', () => {
  it('runDemo runs actions in order and waits with setTimeout 3000 then 4000', () => {
    const fake = fakeScheduler();
    const log: string[] = [];
    runDemo(demoSteps(), fake.scheduler, recordingActions(log), {
      onStep: () => {},
      onDone: () => {
        log.push('done');
      },
    });
    expect(log, 'the first actions run before any timer fires').toStrictEqual(['stopStart', 'advance 5400000']);
    expect(fake.pending.map((t) => t.ms)).toStrictEqual([3000]);
    fake.fire();
    expect(log).toStrictEqual(['stopStart', 'advance 5400000', 'advance 1800000']);
    expect(fake.pending.map((t) => t.ms)).toStrictEqual([4000]);
    fake.fire();
    expect(log).toStrictEqual(['stopStart', 'advance 5400000', 'advance 1800000', 'done']);
    expect(fake.everSet.map((t) => t.ms)).toStrictEqual([3000, 4000]);
    expect(fake.pending).toStrictEqual([]);
  });

  it('runDemo reports step n of total and ignores waits in the count', () => {
    const fake = fakeScheduler();
    const log: string[] = [];
    const actions = recordingActions(log);
    const callbacks = {
      onStep: (n: number, total: number) => {
        log.push(`step ${String(n)} of ${String(total)}`);
      },
      onDone: () => {},
    };
    runDemo(demoSteps(), fake.scheduler, actions, callbacks);
    fake.fire();
    fake.fire();
    expect(log).toStrictEqual([
      'step 1 of 3',
      'stopStart',
      'step 2 of 3',
      'advance 5400000',
      'step 3 of 3',
      'advance 1800000',
    ]);
    const custom: DemoStep[] = [{ kind: 'advance', ms: 1 }, { kind: 'wait', ms: 5 }, { kind: 'stopStart' }];
    const other = fakeScheduler();
    const customLog: string[] = [];
    runDemo(custom, other.scheduler, recordingActions(customLog), {
      onStep: (n, total) => {
        customLog.push(`step ${String(n)} of ${String(total)}`);
      },
      onDone: () => {},
    });
    other.fire();
    expect(customLog).toStrictEqual(['step 1 of 2', 'advance 1', 'step 2 of 2', 'stopStart']);
  });

  it('runDemo with no steps calls onDone at once and sets no timer', () => {
    const fake = fakeScheduler();
    let done = 0;
    let steps = 0;
    runDemo([], fake.scheduler, recordingActions([]), {
      onStep: () => {
        steps += 1;
      },
      onDone: () => {
        done += 1;
      },
    });
    expect(done).toBe(1);
    expect(steps).toBe(0);
    expect(fake.everSet).toStrictEqual([]);
  });
});

describe('runDemo cancel', () => {
  function start() {
    const fake = fakeScheduler();
    const log: string[] = [];
    const cancel = runDemo(demoSteps(), fake.scheduler, recordingActions(log), {
      onStep: () => {},
      onDone: () => {
        log.push('done');
      },
    });
    return { fake, log, cancel };
  }

  it('runDemo cancel during a wait clears the timer and skips the rest', () => {
    for (const firstFires of [0, 1]) {
      const { fake, log, cancel } = start();
      for (let i = 0; i < firstFires; i += 1) fake.fire();
      const pendingTimer = fake.pending[0];
      if (pendingTimer === undefined) throw new Error('no pending timer');
      const logBefore = [...log];
      cancel();
      expect(fake.cleared, `case ${String(firstFires)}: one clearTimeout with the pending id`).toStrictEqual([pendingTimer.id]);
      expect(fake.pending, `case ${String(firstFires)}: no timer is left`).toStrictEqual([]);
      const timersBefore = fake.everSet.length;
      pendingTimer.fn();
      expect(log, `case ${String(firstFires)}: a stale timer runs nothing and onDone is not called`).toStrictEqual(logBefore);
      expect(fake.everSet.length, `case ${String(firstFires)}: no new timer`).toBe(timersBefore);
    }
  });

  it('runDemo cancel after completion does nothing', () => {
    const { fake, log, cancel } = start();
    fake.fire();
    fake.fire();
    expect(log[log.length - 1]).toBe('done');
    cancel();
    expect(fake.cleared).toStrictEqual([]);
    expect(log.filter((entry) => entry === 'done')).toHaveLength(1);
  });

  it('runDemo a second cancel does nothing', () => {
    const { fake, cancel } = start();
    cancel();
    cancel();
    expect(fake.cleared).toHaveLength(1);
  });
});

describe('runDemo errors', () => {
  it('runDemo does not catch action errors', () => {
    // Case 0: the first action throws. Case 1: the second advance throws inside a timer callback.
    for (const failAt of [0, 1]) {
      const fake = fakeScheduler();
      let done = 0;
      let advances = 0;
      const actions = {
        stopStart: () => {
          if (failAt === 0) throw new Error('boom');
        },
        advance: () => {
          advances += 1;
          if (failAt === 1 && advances === 2) throw new Error('boom');
        },
      };
      const callbacks = {
        onStep: () => {},
        onDone: () => {
          done += 1;
        },
      };
      if (failAt === 0) {
        expect(() => runDemo(demoSteps(), fake.scheduler, actions, callbacks), 'runDemo throws').toThrow('boom');
        expect(fake.everSet, 'case 0: no timer is set').toStrictEqual([]);
      } else {
        runDemo(demoSteps(), fake.scheduler, actions, callbacks);
        expect(() => {
          fake.fire();
        }, 'fire throws').toThrow('boom');
        expect(fake.everSet.map((t) => t.ms), 'case 1: no later timer').toStrictEqual([3000]);
      }
      expect(done, `case ${String(failAt)}: onDone is not called`).toBe(0);
    }
  });
});

function game(id: string, name: string, over: Partial<Game> = {}): Game {
  return { id, name, source: 'manual', executable: 'x.exe', ...over };
}

describe('demoGameId', () => {
  it('demoGameId returns the id of the active game named Demo game', () => {
    const games = [game('a', 'Other', { executable: 'demodemo' }), game('target', 'Demo game')];
    expect(demoGameId(games)).toBe('target');
  });

  it('demoGameId returns null when there is no such game or it is removed', () => {
    expect(demoGameId([])).toBeNull();
    const games = [
      game('a', 'Demo game 2'),
      game('b', 'demo game'),
      game('c', 'Demo game', { removedAt: 5 }),
      game('d', 'Doom', { executable: 'demodemo' }),
      game('e', 'demodemo'),
    ];
    expect(demoGameId(games)).toBeNull();
  });

  it('demoGameId skips a removed Demo game and finds an active one with the same name', () => {
    const games = [game('old', 'Demo game', { removedAt: 5 }), game('new', 'Demo game')];
    expect(demoGameId(games)).toBe('new');
  });
});
