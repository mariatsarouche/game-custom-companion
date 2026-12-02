import { describe, it, expect } from 'vitest';

import { SeededRng } from './rng';

function draw(rng: SeededRng, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(rng.next());
  }
  return out;
}

describe('SeededRng', () => {
  describe('range', () => {
    it('every value is in the half-open interval [0, 1)', () => {
      const rng = new SeededRng(12345);
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < 100_000; i++) {
        const v = rng.next();
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
        if (v < min) min = v;
        if (v > max) max = v;
      }
      expect(min).toBeGreaterThanOrEqual(0);
      expect(max).toBeLessThan(1);
    }, 20_000); // 100,000 expect calls: slow on a loaded machine, so this test alone gets 20 s
  });

  describe('determinism', () => {
    it('two instances with the same seed produce identical sequences', () => {
      const SEED = 987654321;
      const a = draw(new SeededRng(SEED), 1000);
      const b = draw(new SeededRng(SEED), 1000);
      expect(a).toEqual(b);
    });

    it('fixed different seeds 1 and 2 produce different sequences', () => {
      // Asserted on these SPECIFIC fixed seeds, not as a universal property,
      // to avoid rare-collision flakiness.
      const seqA = draw(new SeededRng(1), 1000);
      const seqB = draw(new SeededRng(2), 1000);
      expect(seqA).not.toEqual(seqB);
    });
  });

  describe('distribution', () => {
    it('spreads values across [0, 1) rather than clustering', () => {
      // Loose sanity check with a fixed seed so it is deterministic and never
      // flaky. Bucket a large sample into 10 bins and assert each is non-empty,
      // and that we see both a low (< 0.1) and a high (> 0.9) value.
      const rng = new SeededRng(424242);
      const bins = new Array<number>(10).fill(0);
      let sawLow = false;
      let sawHigh = false;
      for (let i = 0; i < 100_000; i++) {
        const v = rng.next();
        bins[Math.min(9, Math.floor(v * 10))]++;
        if (v < 0.1) sawLow = true;
        if (v > 0.9) sawHigh = true;
      }
      expect(sawLow).toBe(true);
      expect(sawHigh).toBe(true);
      for (const count of bins) {
        expect(count).toBeGreaterThan(0);
      }
    });
  });

  describe('seed coercion contract (>>> 0)', () => {
    // These tests pin the `seed >>> 0` coercion in the constructor. The seed is
    // intentionally permissive: any number is coerced to a uint32, so
    // 1.5 >>> 0 === 1 and -1 >>> 0 === 4294967295. Changing this coercion would
    // break reproducibility of saved seeds, so these must not be silently broken.
    it('seed 1.5 behaves identically to seed 1 (1.5 >>> 0 === 1)', () => {
      expect(1.5 >>> 0).toBe(1);
      const fromFloat = draw(new SeededRng(1.5), 1000);
      const fromInt = draw(new SeededRng(1), 1000);
      expect(fromFloat).toEqual(fromInt);
    });

    it('seed -1 is reproducible (-1 >>> 0 === 4294967295)', () => {
      expect(-1 >>> 0).toBe(4294967295);
      const a = draw(new SeededRng(-1), 1000);
      const b = draw(new SeededRng(-1), 1000);
      expect(a).toEqual(b);
    });
  });
});
