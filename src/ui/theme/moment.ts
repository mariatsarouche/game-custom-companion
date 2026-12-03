import type { Tier } from '../../core/types';
import type { Scheduler } from '../../ports/Scheduler';

/** True when the tier rose to 2 while the page was open. No previous tier (first render, reload) never shakes. */
export function shouldShake(previous: Tier | null, current: Tier): boolean {
  if (previous === null) return false;
  return current === 2 && previous < current;
}

/**
 * How long after the page opens the tier is still being settled, in milliseconds. The engine evaluates the tier
 * only on a tick, so on a reload the first render is tier 0 and a resumed session shows its real tier (for example
 * 2) at the first tick, about 1000 ms later (the shell tick), plus up to 250 ms of snapshot throttle. Tiers seen in
 * this window are the baseline, not a rise: a shake there is a blocking defect (A6).
 */
export const SETTLE_MS = 1500;

export interface TierBaseline {
  /** Feed every tier the page shows, in order. True when this one is a rise to 2 that happened after the page settled. */
  observe(tier: Tier): boolean;
  dispose(): void;
}

/**
 * The baseline for the shake. Until SETTLE_MS has passed (on the injected scheduler) every tier is taken as the
 * baseline and never shakes, so a load and a resumed session are quiet. After that only a rise to 2 shakes.
 */
export function createTierBaseline(scheduler: Pick<Scheduler, 'setTimeout' | 'clearTimeout'>): TierBaseline {
  let settled = false;
  let previous: Tier | null = null;
  const handle = scheduler.setTimeout(() => {
    settled = true;
  }, SETTLE_MS);
  return {
    observe(tier) {
      const shake = settled && shouldShake(previous, tier);
      previous = tier;
      return shake;
    },
    dispose() {
      scheduler.clearTimeout(handle);
    },
  };
}
