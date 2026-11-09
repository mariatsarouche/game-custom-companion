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

  /** Move time forward by `ms`. Negative values are rejected (time never goes backwards). */
  advance(ms: number): void {
    if (ms < 0) {
      throw new Error(`SimulatedClock.advance: ms must be >= 0, got ${ms}`);
    }
    this.current += ms;
  }

  /** Set the clock to an absolute instant. */
  set(ms: Ms): void {
    this.current = ms;
  }
}
