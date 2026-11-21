import { describe, expect, it } from 'vitest';
import type { Scheduler } from '../ports/Scheduler';
import { createThrottle } from './throttle';

interface FakeTimer {
  handle: number;
  fn: () => void;
  ms: number;
  cleared: boolean;
}

function fakeScheduler() {
  const timers: FakeTimer[] = [];
  const clearCalls: unknown[] = [];
  const scheduler: Scheduler = {
    setTimeout(fn, ms) {
      const t: FakeTimer = { handle: timers.length + 1, fn, ms, cleared: false };
      timers.push(t);
      return t.handle;
    },
    clearTimeout(handle) {
      clearCalls.push(handle);
      const t = timers.find((x) => x.handle === handle);
      if (t !== undefined) t.cleared = true;
    },
    setInterval() {
      throw new Error('setInterval is not used by the throttle');
    },
    clearInterval() {
      throw new Error('clearInterval is not used by the throttle');
    },
  };
  return {
    scheduler,
    timers,
    clearCalls,
    fire(handle: number) {
      const t = timers.find((x) => x.handle === handle);
      if (t !== undefined && !t.cleared) t.fn();
    },
  };
}

function setup() {
  const sched = fakeScheduler();
  const delivered: string[] = [];
  const throttle = createThrottle((a: string) => delivered.push(a), 250, sched.scheduler);
  return { ...sched, delivered, throttle };
}

describe('createThrottle first call', () => {
  it('first call delivers immediately', () => {
    const { throttle, delivered } = setup();
    throttle.call('a');
    expect(delivered).toEqual(['a']);
  });

  it('schedules window timer', () => {
    const { throttle, timers } = setup();
    throttle.call('a');
    expect(timers).toHaveLength(1);
    expect(timers[0]?.ms).toBe(250);
  });
});

describe('createThrottle burst and trailing', () => {
  function burst() {
    const ctx = setup();
    for (const a of ['a', 'b', 'c', 'd']) ctx.throttle.call(a);
    return ctx;
  }

  it('burst deferred', () => {
    const { delivered, timers } = burst();
    expect(delivered).toEqual(['a']);
    expect(timers).toHaveLength(1);
  });

  it('trailing latest argument', () => {
    const { delivered, fire, timers } = burst();
    fire(timers[0]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'd']);
  });

  it('one trailing delivery', () => {
    const { delivered, fire, timers } = burst();
    fire(timers[0]?.handle ?? -1);
    expect(delivered).toHaveLength(2);
  });
});

describe('createThrottle after the window', () => {
  it('no pending, no delivery', () => {
    const { throttle, delivered, fire, timers } = setup();
    throttle.call('a');
    throttle.call('b');
    fire(timers[0]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'b']);
    fire(timers[1]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'b']);
  });

  it('call after window is immediate', () => {
    const { throttle, delivered, fire, timers } = setup();
    throttle.call('a');
    fire(timers[0]?.handle ?? -1);
    throttle.call('b');
    expect(delivered).toEqual(['a', 'b']);
    expect(timers).toHaveLength(2);
  });

  it('trailing delivery starts a new window', () => {
    const { throttle, delivered, fire, timers } = setup();
    throttle.call('a');
    throttle.call('b');
    fire(timers[0]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'b']);
    expect(timers).toHaveLength(2);
    expect(timers[1]?.ms).toBe(250);
    throttle.call('c');
    expect(delivered).toEqual(['a', 'b']);
    fire(timers[1]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'b', 'c']);
  });
});

describe('createThrottle flush', () => {
  it('flush delivers pending', () => {
    const ab = setup();
    ab.throttle.call('a');
    ab.throttle.call('b');
    ab.throttle.flush();
    expect(ab.delivered).toEqual(['a', 'b']);

    // three calls tell the newest pending argument from the oldest
    const abc = setup();
    for (const a of ['a', 'b', 'c']) abc.throttle.call(a);
    abc.throttle.flush();
    expect(abc.delivered).toEqual(['a', 'c']);
  });

  it('flush cancels timer', () => {
    const { throttle, delivered, fire, timers, clearCalls } = setup();
    for (const a of ['a', 'b', 'c']) throttle.call(a);
    const oldHandle = timers[0]?.handle ?? -1;
    throttle.flush();
    expect(clearCalls).toEqual([oldHandle]);
    // the window is over: a new call delivers at once and opens a second window
    throttle.call('d');
    expect(delivered).toEqual(['a', 'c', 'd']);
    expect(timers).toHaveLength(2);
    // the next window closes with nothing pending: a stale pending value must not be redelivered
    fire(timers[1]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'c', 'd']);
    throttle.call('e');
    throttle.call('f');
    expect(delivered).toEqual(['a', 'c', 'd', 'e']);
    // firing the old (cleared) timer must add nothing
    fire(oldHandle);
    expect(delivered).toEqual(['a', 'c', 'd', 'e']);
    // the newest window still delivers 'f'
    fire(timers[2]?.handle ?? -1);
    expect(delivered).toEqual(['a', 'c', 'd', 'e', 'f']);
  });

  it('flush with nothing pending', () => {
    const { throttle, delivered, timers, clearCalls } = setup();
    throttle.call('a');
    throttle.flush();
    expect(delivered).toEqual(['a']);
    expect(clearCalls).toEqual([]);
    // the window stays open: the next call is deferred
    throttle.call('b');
    expect(delivered).toEqual(['a']);
    expect(timers).toHaveLength(1);

    const fresh = setup();
    expect(() => fresh.throttle.flush()).not.toThrow();
    expect(fresh.delivered).toEqual([]);
    expect(fresh.clearCalls).toEqual([]);
  });
});
