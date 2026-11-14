import type { EngineConfig, Ms, OutgoingEvent, Tier } from './types';

const MS_PER_MINUTE = 60_000;

/** A reminder waiting for acknowledgment. Plain data so it can be persisted. */
export interface PendingReminder {
  reminderId: string;
  tier: Tier;
  issuedAt: Ms;
  deadline: Ms;
}

/** Reminder state for the current run (R9). Plain serialisable data. */
export interface ReminderState {
  runStart: Ms | null;
  lastReminderTier: Tier;
  ignoredReminders: number;
  pending: readonly PendingReminder[];
}

export interface ReminderResult {
  state: ReminderState;
  events: OutgoingEvent[];
}

/**
 * Issues a reminder when `tier` is above `lastReminderTier` and a game is running (R9.1, R9.5).
 * The deadline is `now + ackWindowMinutes` (minutes converted once). A jump over a tier issues one
 * reminder for the new tier. Same or lower tier, tier 0, or no running game changes nothing.
 * `newId` supplies the reminder id. The input state is not mutated.
 */
export function issueReminder(
  state: ReminderState,
  input: { tier: Tier; running: boolean; now: Ms },
  config: Pick<EngineConfig, 'ackWindowMinutes'>,
  newId: () => string,
): ReminderResult {
  const { tier, running, now } = input;
  if (!running || tier <= state.lastReminderTier) return { state, events: [] };

  const reminderId = newId();
  const deadline = now + config.ackWindowMinutes * MS_PER_MINUTE;
  return {
    state: {
      ...state,
      lastReminderTier: tier,
      pending: [...state.pending, { reminderId, tier, issuedAt: now, deadline }],
    },
    events: [{ type: 'ReminderIssued', reminderId, tier, at: now }],
  };
}

/**
 * Acknowledges a pending reminder (R9.2). It counts only when `at < deadline`; the reminder is then
 * removed from `pending` and never counted as ignored. An unknown or already-acknowledged id, or a
 * late acknowledgment (`at >= deadline`), returns the same state object. Does not touch
 * `ignoredReminders`. The input state is not mutated.
 */
export function acknowledgeReminder(state: ReminderState, reminderId: string, at: Ms): ReminderState {
  const target = state.pending.find((p) => p.reminderId === reminderId);
  if (target === undefined || !(at < target.deadline)) return state;
  return { ...state, pending: state.pending.filter((p) => p.reminderId !== reminderId) };
}

/**
 * Expires pending reminders whose deadline has passed (R9.3). A reminder with `now >= deadline`
 * is removed from `pending` and adds 1 to `ignoredReminders`, so several expiring together each
 * add 1. Acknowledged reminders are no longer pending, so they are never counted. Returns the same
 * state object when nothing expires. The input state is not mutated.
 */
export function expireReminders(state: ReminderState, now: Ms): ReminderState {
  const expired = state.pending.filter((p) => now >= p.deadline);
  if (expired.length === 0) return state;
  return {
    ...state,
    ignoredReminders: state.ignoredReminders + expired.length,
    pending: state.pending.filter((p) => !(now >= p.deadline)),
  };
}

/**
 * Break detector (R9.4, R9.5). When `runStart` differs from `state.runStart`, including a change to
 * or from null, the run is new: `lastReminderTier`, `ignoredReminders` and `pending` are reset and
 * `runStart` is stored. The same `runStart` returns the same state object, so a short idle gap
 * inside one run keeps everything. The input state is not mutated.
 */
export function observeRun(state: ReminderState, runStart: Ms | null): ReminderState {
  if (runStart === state.runStart) return state;
  return { runStart, lastReminderTier: 0, ignoredReminders: 0, pending: [] };
}
