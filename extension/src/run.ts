import type { Ms } from '../../src/core/types';

/**
 * The current run of coding, kept by the extension so that idle time is never continuous time.
 * A run is a chain of counted stretches whose gaps are shorter than the break length; its length
 * is the counted time only, never the gaps. Plain data, saved in globalState. Pure functions.
 */
export interface RunState {
  /** Start of the run, null when there is none yet. */
  runStart: Ms | null;
  /** Counted ms of the closed stretches of this run. */
  activeMs: number;
  /** Start of the open stretch, null while not counting. */
  openSince: Ms | null;
  /** End of the last closed stretch. */
  lastEnd: Ms | null;
  /** Last heartbeat of the open stretch (each tick). Used to close it after a reload or a sleep. */
  lastSeen: Ms | null;
}

export const EMPTY_RUN: RunState = Object.freeze({ runStart: null, activeMs: 0, openSince: null, lastEnd: null, lastSeen: null });

/** Starts counting at `at`. A gap of breakMs or more since the last stretch starts a new run. */
export function startCounting(state: RunState, at: Ms, breakMs: number): RunState {
  if (state.openSince !== null) return state;
  const newRun = state.runStart === null || state.lastEnd === null || at - state.lastEnd >= breakMs;
  if (newRun) return { runStart: at, activeMs: 0, openSince: at, lastEnd: null, lastSeen: at };
  return { ...state, openSince: at, lastSeen: at };
}

/** Stops counting at `at` (never before the stretch started). */
export function stopCounting(state: RunState, at: Ms): RunState {
  if (state.openSince === null) return state;
  const end = Math.max(at, state.openSince);
  return { ...state, activeMs: state.activeMs + (end - state.openSince), openSince: null, lastEnd: end, lastSeen: end };
}

/** Moves the heartbeat of the open stretch to `now`. */
export function heartbeat(state: RunState, now: Ms): RunState {
  if (state.openSince === null || (state.lastSeen !== null && state.lastSeen >= now)) return state;
  return { ...state, lastSeen: now };
}

/** Closes an open stretch at its last heartbeat (after a reload, a crash or a sleep). */
export function closeAtHeartbeat(state: RunState): RunState {
  if (state.openSince === null) return state;
  return stopCounting(state, state.lastSeen ?? state.openSince);
}

export interface RunView {
  /** Start of the current run, null when there is none (never started, or a break since). */
  runStart: Ms | null;
  /** Counted minutes of the current run, idle gaps excluded. 0 when there is no run. */
  activeMinutes: number;
  counting: boolean;
}

export function viewRun(state: RunState, now: Ms, breakMs: number): RunView {
  const counting = state.openSince !== null;
  const over = !counting && (state.lastEnd === null || now - state.lastEnd >= breakMs);
  if (state.runStart === null || over) return { runStart: null, activeMinutes: 0, counting: false };
  const openMs = state.openSince === null ? 0 : Math.max(0, now - state.openSince);
  return { runStart: state.runStart, activeMinutes: (state.activeMs + openMs) / 60_000, counting };
}
