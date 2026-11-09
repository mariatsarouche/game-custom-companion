import { describe, it, expect } from 'vitest';

import { SimulatedClock, SystemClock } from './clock';

describe('SimulatedClock', () => {
  describe('construction', () => {
    it('defaults to instant 0 when no initial value is given', () => {
      expect(new SimulatedClock().now()).toBe(0);
    });

    it('returns the explicit initial instant from now()', () => {
      expect(new SimulatedClock(1_700_000_000_000).now()).toBe(1_700_000_000_000);
    });
  });

  describe('advance', () => {
    it('moves time forward by the given amount', () => {
      const clock = new SimulatedClock(5_000);
      clock.advance(1_000);
      expect(clock.now()).toBe(6_000);
    });

    it('accumulates multiple advances', () => {
      const clock = new SimulatedClock();
      clock.advance(100);
      clock.advance(250);
      clock.advance(650);
      expect(clock.now()).toBe(1_000);
    });

    it('treats advance(0) as a no-op and does not throw', () => {
      const clock = new SimulatedClock(42);
      expect(() => clock.advance(0)).not.toThrow();
      expect(clock.now()).toBe(42);
    });

    it('throws on a negative duration and leaves the clock state unchanged', () => {
      const clock = new SimulatedClock(999);
      expect(() => clock.advance(-1)).toThrow(
        'SimulatedClock.advance: ms must be >= 0, got -1',
      );
      expect(clock.now()).toBe(999);
    });

    it('throws on a non-integer duration and leaves the clock state unchanged', () => {
      const clock = new SimulatedClock(100);
      expect(() => clock.advance(1.5)).toThrow('non-negative integer');
      expect(clock.now()).toBe(100);
    });

    it('throws on NaN and leaves the clock state unchanged', () => {
      const clock = new SimulatedClock(100);
      expect(() => clock.advance(NaN)).toThrow('non-negative integer');
      expect(clock.now()).toBe(100);
    });

    it('throws on Infinity and leaves the clock state unchanged', () => {
      const clock = new SimulatedClock(100);
      expect(() => clock.advance(Infinity)).toThrow('non-negative integer');
      expect(clock.now()).toBe(100);
    });
  });

  describe('set', () => {
    it('jumps to an absolute instant in the future', () => {
      const clock = new SimulatedClock(1_000);
      clock.set(10_000);
      expect(clock.now()).toBe(10_000);
    });

    it('can move the clock backward (set is unrestricted)', () => {
      const clock = new SimulatedClock(10_000);
      clock.set(2_000);
      expect(clock.now()).toBe(2_000);
    });

    it('composes with advance: set(X) then advance(Y) yields X + Y', () => {
      const clock = new SimulatedClock();
      clock.set(5_000);
      clock.advance(1_500);
      expect(clock.now()).toBe(6_500);
    });

    it('throws on a negative instant and leaves the clock state unchanged', () => {
      const clock = new SimulatedClock(500);
      expect(() => clock.set(-100)).toThrow('non-negative integer');
      expect(clock.now()).toBe(500);
    });

    it('throws on a non-integer instant and leaves the clock state unchanged', () => {
      const clock = new SimulatedClock(500);
      expect(() => clock.set(1.5)).toThrow('non-negative integer');
      expect(clock.now()).toBe(500);
    });
  });

  describe('fast-forward (large safe-integer ranges)', () => {
    it('advances exactly across repeated weekly jumps without precision loss', () => {
      const weekMs = 7 * 24 * 60 * 60 * 1_000; // 604_800_000
      const clock = new SimulatedClock();
      for (let i = 0; i < 52; i++) {
        clock.advance(weekMs);
      }
      expect(clock.now()).toBe(weekMs * 52);
    });

    it('advances a single large safe-integer value exactly', () => {
      const start = 1_700_000_000_000;
      const jump = Number.MAX_SAFE_INTEGER - start;
      const clock = new SimulatedClock(start);
      clock.advance(jump);
      expect(clock.now()).toBe(Number.MAX_SAFE_INTEGER);
      expect(Number.isSafeInteger(clock.now())).toBe(true);
    });
  });
});

describe('SystemClock', () => {
  it('now() returns a finite positive instant', () => {
    const t = new SystemClock().now();
    expect(Number.isFinite(t)).toBe(true);
    expect(t).toBeGreaterThan(0);
  });
});
