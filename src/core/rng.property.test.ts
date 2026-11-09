import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

import { SeededRng } from './rng';

describe('SeededRng properties', () => {
  // P11 Determinism (design.md): the same seed must reproduce the same
  // sequence. Here we pin the generator-level half of that property: for any
  // integer seed, two SeededRng instances draw an identical first-N sequence.
  it('P11: same seed yields identical sequence for any integer seed', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const n = 50;
        const a = new SeededRng(seed);
        const b = new SeededRng(seed);
        for (let i = 0; i < n; i++) {
          expect(a.next()).toBe(b.next());
        }
      }),
    );
  });
});
