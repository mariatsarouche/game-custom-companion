import type { Clock, Ms } from '../../src/core/types';

export const DEFAULT_IDLE_MINUTES = 5;
const MS_PER_MINUTE = 60_000;

export interface ActivityTracker {
  /** Call on any sign of life: an edit, a save, a cursor move, a scroll, a tab or terminal change, focus gained. */
  onActivity(): void;
  /** Call when the window gains or loses focus. */
  setFocused(focused: boolean): void;
  /** Changes the idle cut-off, in minutes. Applies to the last activity straight away. */
  setIdleMinutes(minutes: number): void;
  /** True when the window is focused AND the last activity is less than idleMinutes ago. */
  isActive(): boolean;
  /**
   * The instant counting ends (or ended): last activity plus idleMinutes, or the moment focus was
   * lost if that came first. Null before any activity.
   */
  activeUntil(): Ms | null;
}

export interface ActivityDeps {
  clock: Clock;
  /** Focus at start. Default true. */
  focused?: boolean;
  /** Default DEFAULT_IDLE_MINUTES. */
  idleMinutes?: number;
}

export function createActivityTracker(deps: ActivityDeps): ActivityTracker {
  let idleMs = (deps.idleMinutes ?? DEFAULT_IDLE_MINUTES) * MS_PER_MINUTE;
  let focused = deps.focused ?? true;
  let lastActivityAt: Ms | null = null;
  let focusLostAt: Ms | null = focused ? null : deps.clock.now();
  const activeUntil = (): Ms | null => {
    if (lastActivityAt === null) return null;
    const idleEnd = lastActivityAt + idleMs;
    return focusLostAt === null ? idleEnd : Math.min(idleEnd, focusLostAt);
  };
  return {
    onActivity() {
      lastActivityAt = deps.clock.now();
    },
    setFocused(value) {
      if (focused && !value) focusLostAt = deps.clock.now();
      if (value) focusLostAt = null;
      focused = value;
    },
    setIdleMinutes(minutes) {
      idleMs = minutes * MS_PER_MINUTE;
    },
    isActive() {
      if (!focused || lastActivityAt === null) return false;
      return deps.clock.now() - lastActivityAt < idleMs;
    },
    activeUntil,
  };
}
