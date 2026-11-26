import { describe, expect, it } from 'vitest';
import type { Tier } from '../../core/types';
import { tierAtmosphere } from './atmosphere';

const TIERS: readonly Tier[] = [0, 1, 2];

describe('tierAtmosphere', () => {
  it('tierAtmosphere returns the design table for each tier', () => {
    const expected: Record<Tier, { glow: number; ghostScale: number }> = {
      0: { glow: 0.25, ghostScale: 1 },
      1: { glow: 0.4, ghostScale: 1 },
      2: { glow: 0.6, ghostScale: 1.12 },
    };
    for (const tier of TIERS) {
      expect(tierAtmosphere(tier), `tier ${tier}`).toStrictEqual(expected[tier]);
    }
  });

  it('tierAtmosphere returns exactly two keys for each tier', () => {
    for (const tier of TIERS) {
      expect(Object.keys(tierAtmosphere(tier)).sort(), `tier ${tier}`).toStrictEqual(['ghostScale', 'glow']);
    }
  });
});
