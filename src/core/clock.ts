import type { Clock, Ms } from './types';

/**
 * Real-time clock. This is the ONLY place in the codebase permitted to read
 * wall-clock time. Everything else in src/core must take a Clock and call now().
 */
export class SystemClock implements Clock {
  now(): Ms {
    return Date.now();
  }
}

/**
 * Controllable clock for tests and the web demo's fast-forward. Pure: it never
 * reads real time. Time is monotonic and may not move backwards.
 */
export class SimulatedClock implements Clock {
  private current: Ms;

  constructor(initial: Ms = 0) {
    this.current = initial;
  }

  now(): Ms {
    return this.current;
  }

  /**
   * Move time forward by `ms`. `ms` must be a non-negative integer. Negative
   * values are rejected (time never goes backwards) and non-integer values
   * (including NaN and Infinity) are rejected. The guards run before any
   * mutation, so a rejected call leaves the clock state unchanged.
   */
  advance(ms: number): void {
    if (ms < 0) {
      throw new Error(`SimulatedClock.advance: ms must be >= 0, got ${ms}`);
    }
    if (!Number.isInteger(ms)) {
      throw new Error(`SimulatedClock.advance: ms must be a non-negative integer, got ${ms}`);
    }
    this.current += ms;
  }

  /**
   * Set the clock to an absolute instant. `ms` must be a non-negative integer.
   * Unlike advance, set may move the clock backward to any valid non-negative
   * instant; only the input value is validated, never compared to the current
   * time. The guard runs before assignment, so a rejected call leaves state
   * unchanged.
   */
  set(ms: Ms): void {
    if (ms < 0 || !Number.isInteger(ms)) {
      throw new Error(`SimulatedClock.set: ms must be a non-negative integer, got ${ms}`);
    }
    this.current = ms;
  }
}
