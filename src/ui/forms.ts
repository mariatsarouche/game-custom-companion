import { validateGoals } from '../core/goals';
import { addGame } from '../core/library';
import { resolveActive } from '../core/themes';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Goals, OutgoingEvent, Session } from '../core/types';
import type { Scheduler } from '../ports/Scheduler';

/** How long the "Saved" note stays fully visible after a save, in milliseconds. */
export const SAVED_NOTE_MS = 2000;
/** How long the "Removed <name>" note, with its Undo button, stays fully visible, in milliseconds. */
export const UNDO_NOTE_MS = 5000;
/** How long it fades out, in milliseconds. It is the same 300 ms as the opacity transition in glass.css. */
export const SAVED_FADE_MS = 300;
/** The fade time to use: the full fade when motion is allowed, 0 (clear at once) under reduced motion. */
export function savedFadeMs(motionAllowed: boolean): number {
  return motionAllowed ? SAVED_FADE_MS : 0;
}
/** True when the page may animate (the same condition as the no-preference block in glass.css). With no matchMedia it is false. */
export function motionAllowed(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
}
/** 'visible': shown. 'fading': text kept, opacity going to 0. 'idle': nothing shown, text cleared. */
export type SavedState = 'idle' | 'visible' | 'fading';
/**
 * The timing of the "Saved" note. flash() shows it ('visible') and, after `ms`, fades it ('fading'), keeps
 * the text for `fadeMs()` and then clears it ('idle'). A `fadeMs()` of 0 clears it at once. Flashing again
 * at any point (also during the fade) cancels the pending step and shows it again; dispose() cancels the
 * pending step. Time comes from the injected scheduler only.
 */
export function createSavedFlag(
  scheduler: Pick<Scheduler, 'setTimeout' | 'clearTimeout'>,
  onChange: (state: SavedState) => void,
  fadeMs: () => number = () => SAVED_FADE_MS,
  ms: number = SAVED_NOTE_MS,
): { flash(): void; dispose(): void } {
  let pending: { handle: unknown } | null = null;
  function cancel(): void {
    if (pending !== null) scheduler.clearTimeout(pending.handle);
    pending = null;
  }
  function later(step: () => void, delay: number): void {
    const timer: { handle: unknown } = { handle: null };
    timer.handle = scheduler.setTimeout(() => {
      if (pending === timer) pending = null;
      step();
    }, delay);
    pending = timer;
  }
  return {
    flash() {
      cancel();
      onChange('visible');
      later(() => {
        const fade = fadeMs();
        if (fade <= 0) {
          onChange('idle');
          return;
        }
        onChange('fading');
        later(() => onChange('idle'), fade);
      }, ms);
    },
    dispose: cancel,
  };
}
/** True when a session of the game is open, so the row shows Stop instead of Start. */
export function isGameRunning(openSessions: readonly Session[], gameId: string): boolean {
  return openSessions.some((session) => session.gameId === gameId && session.endedAt === null);
}
export type GameFormResult =
  | { ok: true; game: { name: string; source: 'manual'; executable: string } }
  | { ok: false; errors: string[] };

/** The form's own words for the two library errors the user can cause. Core keeps its technical messages; anything else passes through. */
const FORM_ERROR_WORDS: ReadonlyMap<string, string> = new Map([
  ['name must be a non-empty string', 'Enter a game name.'],
  ['executable must be a non-empty string for a manual game', 'Enter a process name, for example game.exe.'],
]);
export function plainFormError(message: string): string {
  return FORM_ERROR_WORDS.get(message) ?? message;
}

export function parseGameForm(input: { name: string; executable: string }): GameFormResult {
  const name = input.name.trim();
  const executable = input.executable.trim();
  const checked = addGame([], { name, source: 'manual', executable }, () => 'form-check');
  if (!checked.ok) return { ok: false, errors: checked.errors.map(plainFormError) };
  return { ok: true, game: { name, source: 'manual', executable } };
}

/** The id of the removed game an add matched (a MATCHES_REMOVED warning), or null (R1.6). */
export function matchedRemovedId(events: readonly OutgoingEvent[]): string | null {
  for (const event of events) {
    if (event.type === 'Warning' && event.code === 'MATCHES_REMOVED' && event.gameId !== undefined) return event.gameId;
  }
  return null;
}
/** The messages of the INVALID_EVENT warnings: the engine ignored the event (for example a restore of an active game). */
export function rejectedMessages(events: readonly OutgoingEvent[]): string[] {
  return events.flatMap((event) => (event.type === 'Warning' && event.code === 'INVALID_EVENT' ? [event.message] : []));
}
export type GoalsFormResult = { ok: true; goals: Goals } | { ok: false; errors: string[] };

const GOAL_FIELDS = ['dailyLimitMinutes', 'maxContinuousMinutes', 'breakMinutes'] as const;
/** The names the Goals card shows for its fields, used in the error lines. */
const GOAL_LABELS: Readonly<Record<(typeof GOAL_FIELDS)[number], string>> = {
  dailyLimitMinutes: 'Daily limit',
  maxContinuousMinutes: 'Max continuous',
  breakMinutes: 'Break length',
};
/** A core goals error ("dailyLimitMinutes must be a positive integer, got 0") in the form's own words. Anything else passes through. */
export function plainGoalsError(message: string): string {
  const match = /^(dailyLimitMinutes|maxContinuousMinutes|breakMinutes) (?:must be a positive integer, got .*|is missing; expected a positive integer)$/.exec(message);
  const field = match?.[1] as (typeof GOAL_FIELDS)[number] | undefined;
  return field === undefined ? message : `${GOAL_LABELS[field]} must be at least 1 minute.`;
}

export function parseGoalsForm(input: Record<(typeof GOAL_FIELDS)[number], string>): GoalsFormResult {
  const errors: string[] = [];
  const numbers: Record<(typeof GOAL_FIELDS)[number], number> = {
    dailyLimitMinutes: 0,
    maxContinuousMinutes: 0,
    breakMinutes: 0,
  };
  for (const field of GOAL_FIELDS) {
    const raw = input[field];
    const text = raw.trim();
    if (/^\d+$/.test(text)) {
      numbers[field] = Number(text);
    } else {
      errors.push(`Enter a whole number of minutes for ${GOAL_LABELS[field]}.`);
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  const checked = validateGoals(numbers);
  if (!checked.ok) return { ok: false, errors: checked.errors.map(plainGoalsError) };
  return { ok: true, goals: checked.goals };
}

export const FAST_FORWARD_STEPS: readonly { label: string; ms: number }[] = [
  { label: '15 min', ms: 15 * 60 * 1000 },
  { label: '1 h', ms: 60 * 60 * 1000 },
  { label: '3 h', ms: 180 * 60 * 1000 },
];

export type PackChange = { kind: 'character' | 'modifier'; id: string };

/**
 * The new active pack ids after one dropdown change. The kind that did not change keeps the value
 * it resolves to now. The character comes first, a kind that resolves to nothing is left out,
 * and an id that both kinds share appears once.
 */
export function nextActiveIds(
  current: readonly string[],
  characters: readonly CharacterPack[],
  modifiers: readonly ModifierPack[],
  change: PackChange,
): string[] {
  const resolved = resolveActive(current, characters, modifiers);
  const characterId = change.kind === 'character' ? change.id : (resolved.character?.id ?? null);
  const modifierId = change.kind === 'modifier' ? change.id : (resolved.modifier?.id ?? null);
  const next: string[] = [];
  for (const id of [characterId, modifierId]) {
    if (id !== null && !next.includes(id)) next.push(id);
  }
  return next;
}
