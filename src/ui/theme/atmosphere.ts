import type { Tier } from '../../core/types';

/** The tier-driven part of the page lighting. glow is a 0 to 1 opacity; ghostScale is a unitless multiplier. */
export interface Atmosphere {
  glow: number;
  ghostScale: number;
}

const TABLE: Readonly<Record<Tier, Atmosphere>> = {
  0: { glow: 0.25, ghostScale: 1 },
  1: { glow: 0.4, ghostScale: 1 },
  2: { glow: 0.6, ghostScale: 1.12 },
};

/** Per-tier glow and ghost scale (design table). Returns a fresh object each call. */
export function tierAtmosphere(tier: Tier): Atmosphere {
  const row = TABLE[tier];
  return { glow: row.glow, ghostScale: row.ghostScale };
}
