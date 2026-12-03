import { describe, expect, it } from 'vitest';
import type { Scheduler } from '../../ports/Scheduler';
import { createCostumeSwap, DONE_AT, IN_AT, OUT_AT, SWAP_AT } from './costumeSwap';
import type { SwapState } from './costumeSwap';

/** A scheduler that only moves when told: tick(ms) runs the timers that fall due, in time order. */
function manual() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const scheduler: Scheduler = {
    setTimeout: (fn, ms) => {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout: (handle) => void timers.delete(handle as number),
    setInterval: () => 0,
    clearInterval: () => undefined,
  };
  return {
    scheduler,
    pending: () => timers.size,
    tick(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (due === undefined) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
  };
}

function setup(initial?: { characterId: string | null; accessory: string | undefined }) {
  const clock = manual();
  const seen: SwapState[] = [];
  const swap = createCostumeSwap(clock.scheduler, (s) => seen.push(s), initial);
  return { ...clock, swap, seen };
}

describe('costume swap timing', () => {
  it('about 600 ms in all: rise 120, out 200, hidden 80, in 200', () => {
    expect([OUT_AT, SWAP_AT, IN_AT, DONE_AT]).toStrictEqual([120, 320, 400, 600]);
  });

  it('a pack change walks rise, out, hidden, in, done on the scheduler', () => {
    const t = setup({ characterId: 'coven', accessory: 'OLD' });
    t.swap.update('prism', 'NEW', false);
    expect(t.swap.state().phase).toBe('rise');
    t.tick(119);
    expect(t.swap.state().phase).toBe('rise');
    t.tick(1);
    expect(t.swap.state().phase).toBe('out');
    t.tick(199);
    expect(t.swap.state().phase).toBe('out');
    t.tick(1);
    expect(t.swap.state().phase).toBe('hidden');
    t.tick(79);
    expect(t.swap.state().phase).toBe('hidden');
    t.tick(1);
    expect(t.swap.state().phase).toBe('in');
    t.tick(199);
    expect(t.swap.state().phase).toBe('in');
    t.tick(1);
    expect(t.swap.state()).toStrictEqual({ phase: null, accessory: 'NEW' });
    expect(t.pending(), 'no timers left').toBe(0);
  });

  it('the old accessory stays until the midpoint, and the new one shows from the hidden step on', () => {
    const u = setup({ characterId: 'coven', accessory: 'OLD' });
    u.swap.update('prism', 'NEW', false);
    u.tick(SWAP_AT - 1);
    expect(u.swap.state().accessory, 'just before the midpoint').toBe('OLD');
    expect(u.seen.every((s) => s.accessory === 'OLD'), 'never new before the midpoint').toBe(true);
    u.tick(1);
    expect(u.swap.state()).toStrictEqual({ phase: 'hidden', accessory: 'NEW' });
  });

  it('a load does not animate: the first update only records, and the same character later is no change', () => {
    const fresh = setup();
    fresh.swap.update('coven', 'HAT', false);
    expect(fresh.swap.state()).toStrictEqual({ phase: null, accessory: 'HAT' });
    expect(fresh.pending()).toBe(0);
    const loaded = setup({ characterId: 'coven', accessory: 'HAT' });
    loaded.swap.update('coven', 'HAT', false);
    loaded.tick(1000);
    expect(loaded.seen, 'nothing emitted').toStrictEqual([]);
    expect(loaded.swap.state().phase).toBeNull();
  });

  it('reduced motion swaps the accessory at once, with no phase and no timers', () => {
    const t = setup({ characterId: 'coven', accessory: 'OLD' });
    t.swap.update('prism', 'NEW', true);
    expect(t.swap.state()).toStrictEqual({ phase: null, accessory: 'NEW' });
    expect(t.pending()).toBe(0);
    expect(t.seen.map((s) => s.phase)).toStrictEqual([null]);
  });

  it('a quick double change restarts, ends visible (phase null) with the latest accessory, and leaves no timer', () => {
    const t = setup({ characterId: 'coven', accessory: 'A' });
    t.swap.update('prism', 'B', false);
    t.tick(350); // hidden, with B already swapped in
    expect(t.swap.state()).toStrictEqual({ phase: 'hidden', accessory: 'B' });
    t.swap.update('xmas', 'C', false);
    expect(t.swap.state().phase, 'restarts from the top').toBe('rise');
    t.tick(SWAP_AT - 1);
    expect(t.swap.state().accessory, 'C is not shown before the second midpoint').toBe('B');
    t.tick(1 + (DONE_AT - SWAP_AT));
    expect(t.swap.state()).toStrictEqual({ phase: null, accessory: 'C' });
    t.tick(5000);
    expect(t.swap.state()).toStrictEqual({ phase: null, accessory: 'C' });
    expect(t.pending()).toBe(0);
  });

  it('a second change before the first midpoint shows only the latest accessory, never the skipped one', () => {
    const t = setup({ characterId: 'coven', accessory: 'A' });
    t.swap.update('prism', 'B', false);
    t.tick(150);
    t.swap.update('xmas', 'C', false);
    t.tick(2000);
    expect(t.seen.map((s) => s.accessory).includes('B'), 'B never shown').toBe(false);
    expect(t.swap.state()).toStrictEqual({ phase: null, accessory: 'C' });
  });

  it('a change under reduced motion during a running animation ends the animation at once', () => {
    const t = setup({ characterId: 'coven', accessory: 'A' });
    t.swap.update('prism', 'B', false);
    t.tick(100);
    t.swap.update('xmas', 'C', true);
    expect(t.swap.state()).toStrictEqual({ phase: null, accessory: 'C' });
    expect(t.pending()).toBe(0);
  });

  it('dispose stops the timers', () => {
    const t = setup({ characterId: 'coven', accessory: 'A' });
    t.swap.update('prism', 'B', false);
    t.swap.dispose();
    expect(t.pending()).toBe(0);
  });
});
