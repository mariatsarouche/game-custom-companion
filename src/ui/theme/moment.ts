import type { Tier } from '../../core/types';

/** True when the tier rose to 2 while the page was open. No previous tier (first render, reload) never shakes. */
export function shouldShake(previous: Tier | null, current: Tier): boolean {
  if (previous === null) return false;
  return current === 2 && previous < current;
}
