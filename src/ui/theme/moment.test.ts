import { describe, expect, it } from 'vitest';
import type { Tier } from '../../core/types';
import { shouldShake } from './moment';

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
