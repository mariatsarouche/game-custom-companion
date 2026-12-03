import { describe, expect, it } from 'vitest';
import type { Tier } from '../../core/types';
import type { Scheduler } from '../../ports/Scheduler';
import { createTierBaseline, SETTLE_MS, shouldShake } from './moment';

const TIERS: readonly Tier[] = [0, 1, 2];

describe('shouldShake', () => {
  it('shakes on 0 to 2 and 1 to 2', () => {
    expect(shouldShake(0, 2)).toBe(true);
    expect(shouldShake(1, 2)).toBe(true);
  });

  it('never shakes when previous is null', () => {
    for (const tier of TIERS) expect(shouldShake(null, tier), `null to ${tier}`).toBe(false);
  });

  it('no shake on 2 to 2, falls, 1 to 1, 0 to 1, 0 to 0', () => {
    const cases: ReadonlyArray<readonly [Tier, Tier]> = [
      [2, 2],
      [2, 1],
      [2, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ];
    for (const [previous, current] of cases) expect(shouldShake(previous, current), `${previous} to ${current}`).toBe(false);
  });
});

/** A scheduler that only moves when told: tick(ms) runs the timers that fall due. */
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

describe('createTierBaseline (A6: no shake on reload or session resume)', () => {
  it('mount at 0, a resumed session shows 2 at the first tick: no shake; then 1 and a live rise to 2: one shake', () => {
    const clock = manual();
    const baseline = createTierBaseline(clock.scheduler);
    const shakes: string[] = [];
    const see = (label: string, tier: Tier): void => {
      if (baseline.observe(tier)) shakes.push(label);
    };
    see('first render 0', 0);
    clock.tick(1000);
    see('resumed 2 at the first tick', 2);
    clock.tick(SETTLE_MS - 1000);
    see('still 2 once settled', 2);
    clock.tick(10_000);
    see('break: 1', 1);
    see('live rise: 2', 2);
    expect(shakes).toStrictEqual(['live rise: 2']);
  });

  it('the resume lands any time inside the settle window and is still the baseline', () => {
    for (const at of [0, 250, 1000, 1250, SETTLE_MS - 1]) {
      const clock = manual();
      const baseline = createTierBaseline(clock.scheduler);
      expect(baseline.observe(0)).toBe(false);
      clock.tick(at);
      expect(baseline.observe(2), `resume at ${at} ms`).toBe(false);
    }
  });

  it('a rise to 2 after the window shakes, 0 to 2 as well; a rise to 1 or a fall never does', () => {
    const clock = manual();
    const baseline = createTierBaseline(clock.scheduler);
    baseline.observe(0);
    clock.tick(SETTLE_MS);
    expect(baseline.observe(1)).toBe(false);
    expect(baseline.observe(2)).toBe(true);
    expect(baseline.observe(2)).toBe(false);
    expect(baseline.observe(0)).toBe(false);
    expect(baseline.observe(2)).toBe(true);
  });

  it('dispose cancels the settle timer', () => {
    const clock = manual();
    const baseline = createTierBaseline(clock.scheduler);
    expect(clock.pending()).toBe(1);
    baseline.dispose();
    expect(clock.pending()).toBe(0);
  });

  it('SETTLE_MS covers the shell tick (1000 ms) and the snapshot throttle (250 ms)', () => {
    expect(SETTLE_MS).toBeGreaterThanOrEqual(1000 + 250);
  });
});
