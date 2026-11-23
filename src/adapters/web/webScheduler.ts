import type { Scheduler } from '../../ports/Scheduler';

export interface WebTimers {
  setInterval(fn: () => void, ms: number): number;
  clearInterval(handle: number): void;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(handle: number): void;
}

export function createWebScheduler(timers: WebTimers): Scheduler {
  return {
    setInterval(fn, ms) {
      return timers.setInterval(fn, ms);
    },
    clearInterval(handle) {
      timers.clearInterval(handle as number);
    },
    setTimeout(fn, ms) {
      return timers.setTimeout(fn, ms);
    },
    clearTimeout(handle) {
      timers.clearTimeout(handle as number);
    },
  };
}
