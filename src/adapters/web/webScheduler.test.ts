import { describe, expect, it } from 'vitest';
import { createWebScheduler } from './webScheduler';
import type { WebTimers } from './webScheduler';

function setup() {
  const calls: Array<[string, number]> = [];
  const received: Array<() => void> = [];
  const timers: WebTimers = {
    setInterval(fn, ms) {
      calls.push(['setInterval', ms]);
      received.push(fn);
      return 7;
    },
    setTimeout(fn, ms) {
      calls.push(['setTimeout', ms]);
      received.push(fn);
      return 9;
    },
    clearInterval(handle) {
      calls.push(['clearInterval', handle]);
    },
    clearTimeout(handle) {
      calls.push(['clearTimeout', handle]);
    },
  };
  return { calls, received, scheduler: createWebScheduler(timers) };
}

describe('createWebScheduler', () => {
  it('setInterval and setTimeout forward their arguments and return the handle', () => {
    const { calls, received, scheduler } = setup();
    const fn = (): void => {};
    expect(scheduler.setInterval(fn, 1000)).toBe(7);
    expect(scheduler.setTimeout(fn, 250)).toBe(9);
    expect(calls).toStrictEqual([
      ['setInterval', 1000],
      ['setTimeout', 250],
    ]);
    expect(received).toHaveLength(2);
    expect(received[0]).toBe(fn);
    expect(received[1]).toBe(fn);
  });

  it('clearInterval and clearTimeout pass the handle to the matching timer', () => {
    const { calls, scheduler } = setup();
    scheduler.clearInterval(7);
    scheduler.clearTimeout(9);
    expect(calls).toStrictEqual([
      ['clearInterval', 7],
      ['clearTimeout', 9],
    ]);
  });
});
