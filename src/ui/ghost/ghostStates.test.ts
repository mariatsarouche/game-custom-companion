import { describe, expect, it } from 'vitest';
import type { Tier } from '../../core/types';
import { eyeState, flameId } from './ghostStates';

const TIERS: readonly Tier[] = [0, 1, 2];

describe('eyeState', () => {
  it('eyeState gives relaxed, narrowed and wide for tiers 0, 1 and 2', () => {
    expect(eyeState(0), 'tier 0').toStrictEqual({ scaleX: 1, scaleY: 1 });
    expect(eyeState(1), 'tier 1').toStrictEqual({ scaleX: 1, scaleY: 0.45 });
    expect(eyeState(2), 'tier 2').toStrictEqual({ scaleX: 1.15, scaleY: 1.35 });
  });

  it('eyeState returns exactly scaleX and scaleY', () => {
    for (const tier of TIERS) {
      expect(Object.keys(eyeState(tier)).sort(), `tier ${tier}`).toStrictEqual(['scaleX', 'scaleY']);
    }
  });
});

describe('flameId', () => {
  it('flameId gives flame-0, flame-1 and flame-2', () => {
    expect(flameId(0)).toBe('flame-0');
    expect(flameId(1)).toBe('flame-1');
    expect(flameId(2)).toBe('flame-2');
  });

  it('flameId results are distinct and match the flame-n pattern', () => {
    const ids = TIERS.map((tier) => flameId(tier));
    expect(new Set(ids).size, 'distinct').toBe(3);
    for (const id of ids) expect(id).toMatch(/^flame-[0-9]+$/);
  });
});
