import type { Tier } from '../../core/types';

/** Eye scale factors, unitless. Ghost.tsx writes them as --eye-sx and --eye-sy. */
export interface EyeState {
  scaleX: number;
  scaleY: number;
}

const EYES: Readonly<Record<Tier, EyeState>> = {
  0: { scaleX: 1, scaleY: 1 },
  1: { scaleX: 1, scaleY: 0.45 },
  2: { scaleX: 1.15, scaleY: 1.35 },
};

/** Relaxed, narrowed and wide eyes for tiers 0, 1 and 2. Returns a fresh object each call. */
export function eyeState(tier: Tier): EyeState {
  const row = EYES[tier];
  return { scaleX: row.scaleX, scaleY: row.scaleY };
}

/** The id of the lantern flame group shown at a tier: full, small, out. */
export function flameId(tier: Tier): string {
  return `flame-${tier}`;
}

/**
 * viewBox of the head only, in the user units of ghost.svg (viewBox 0 0 200 260). Estimated from the
 * path coordinates: the body starts at about y 86 and spans x 14 to 197, the eyes span x 52 to 124 and
 * y 125 to 166. The hat does not exist yet, so the box has no room above the head for it. Adjust it
 * after the hat exists (checked by eye in Task 13).
 */
export const HEAD_BOX = '15 80 180 120';
