import type { Clock, Ms } from '../../src/core/types';

/** Coding counts while the window is focused and the last edit is younger than this. */
export const ACTIVITY_WINDOW_MS = 2 * 60_000;

export interface ActivityTracker {
  /** Call on every text edit. */
  onEdit(): void;
  /** Call when the window gains or loses focus. */
  setFocused(focused: boolean): void;
  /** True when the window is focused AND an edit happened less than the window ago. */
  isActive(): boolean;
}

export interface ActivityDeps {
  clock: Clock;
  /** Focus at start. Default true. */
  focused?: boolean;
  /** Default ACTIVITY_WINDOW_MS. */
  windowMs?: number;
}

export function createActivityTracker(deps: ActivityDeps): ActivityTracker {
  const windowMs = deps.windowMs ?? ACTIVITY_WINDOW_MS;
  let focused = deps.focused ?? true;
  let lastEditAt: Ms | null = null;
  return {
    onEdit() {
      lastEditAt = deps.clock.now();
    },
    setFocused(value) {
      focused = value;
    },
    isActive() {
      if (!focused || lastEditAt === null) return false;
      return deps.clock.now() - lastEditAt < windowMs;
    },
  };
}
