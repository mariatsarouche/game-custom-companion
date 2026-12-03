import type { CharacterPack } from '../core/themes';

/** The two welcome notes a pack may carry. */
export type WelcomeKind = 'firstOpen' | 'afterBreak';

/** The two keys the page keeps in the browser store: the local day of the last visit and the last time a session was running. */
export const WELCOME_KEYS = { day: 'gcc.welcome.day', active: 'gcc.welcome.active' } as const;

/** What the page needs from the browser store. */
export interface WelcomeStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Reads a saved millisecond value. Anything that is not a finite number counts as nothing saved. */
export function readStamp(store: WelcomeStore, key: string): number | null {
  const raw = store.getItem(key);
  if (raw === null) return null;
  const value = Number(raw);
  return raw.trim() !== '' && Number.isFinite(value) ? value : null;
}

/**
 * The page was opened. The first open of a local day gets firstOpen. lastDay is the day start of the last
 * visit (null if never), dayStart the start of today.
 */
export function welcomeOnOpen(lastDay: number | null, dayStart: number): WelcomeKind | null {
  return lastDay === null || lastDay < dayStart ? 'firstOpen' : null;
}

/**
 * A session just started while the page is open. It gets afterBreak when the last time any session was
 * running is at least breakMinutes ago. Nothing saved (lastActive null) means no earlier session: no note.
 */
export function welcomeOnSessionStart(lastActive: number | null, now: number, breakMinutes: number): WelcomeKind | null {
  if (lastActive === null) return null;
  return now - lastActive >= breakMinutes * 60_000 ? 'afterBreak' : null;
}

/** The note text of a pack, or null when the pack has none. */
export function welcomeLine(pack: Pick<CharacterPack, 'welcome'> | null, kind: WelcomeKind): string | null {
  return pack?.welcome?.[kind] ?? null;
}

export interface WelcomeStep {
  store: WelcomeStore;
  /** Whether a session was running at the last step; null on the first step (the page was just opened). */
  before: boolean | null;
  running: boolean;
  now: number;
  /** Start of the local day containing now. */
  dayStart: number;
  breakMinutes: number;
}

/**
 * One step of the welcome logic: decides the note, then updates the store. The first step is the open (the
 * day is saved). A later step where a session started is the start of a session. While a session runs, and
 * on the step where it stops, the time is saved as the last activity.
 */
export function stepWelcome(step: WelcomeStep): WelcomeKind | null {
  const { store, before, running, now } = step;
  let kind: WelcomeKind | null = null;
  if (before === null) {
    kind = welcomeOnOpen(readStamp(store, WELCOME_KEYS.day), step.dayStart);
    store.setItem(WELCOME_KEYS.day, String(step.dayStart));
  } else if (!before && running) {
    kind = welcomeOnSessionStart(readStamp(store, WELCOME_KEYS.active), now, step.breakMinutes);
  }
  if (running || before === true) store.setItem(WELCOME_KEYS.active, String(now));
  return kind;
}
