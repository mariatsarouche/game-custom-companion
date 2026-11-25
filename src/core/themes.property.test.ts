import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { effectiveTier, type ModifierPack } from './themes';
import type { Tier } from './types';

const tierArb: fc.Arbitrary<Tier> = fc.constantFrom<Tier>(0, 1, 2);
const ceilingArb = fc.constantFrom<1 | 2>(1, 2);
const modifierArb: fc.Arbitrary<ModifierPack> = ceilingArb.map((ceiling) => ({
  id: `m${ceiling}`,
  name: `M${ceiling}`,
  ceiling,
}));

describe('T1 effectiveTier', () => {
  it('t1 T1 the result is at most the tier and at most the ceiling', () => {
    fc.assert(
      fc.property(tierArb, modifierArb, (tier, modifier) => {
        const result = effectiveTier(tier, modifier);
        expect(result).toBeLessThanOrEqual(tier);
        expect(result).toBeLessThanOrEqual(modifier.ceiling);
      }),
    );
  });

  it('t2 T1 the result equals the tier when the ceiling is 2 and is lowered otherwise', () => {
    fc.assert(
      fc.property(tierArb, modifierArb, (tier, modifier) => {
        const expected = modifier.ceiling === 2 ? tier : tier === 2 ? 1 : tier;
        expect(effectiveTier(tier, modifier)).toBe(expected);
        expect(effectiveTier(tier, null)).toBe(tier);
      }),
    );
  });

  it('t3 T1 guard all six combinations are generated and tier above ceiling really lowers', () => {
    const seen = new Map<string, number>();
    let loweredCorrectly = 0;
    fc.assert(
      fc.property(tierArb, modifierArb, (tier, modifier) => {
        const key = `${tier},${modifier.ceiling}`;
        seen.set(key, (seen.get(key) ?? 0) + 1);
        if (tier === 2 && modifier.ceiling === 1 && effectiveTier(tier, modifier) === 1) loweredCorrectly += 1;
      }),
    );
    for (const tier of [0, 1, 2]) {
      for (const ceiling of [1, 2]) {
        expect(seen.get(`${tier},${ceiling}`) ?? 0, `pair ${tier},${ceiling}`).toBeGreaterThan(0);
      }
    }
    expect(loweredCorrectly, 'pairs (2,1) lowered to 1').toBe(seen.get('2,1'));
    expect(loweredCorrectly).toBeGreaterThan(0);
  });
});
