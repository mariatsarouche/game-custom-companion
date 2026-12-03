import { z } from 'zod';
import type { ReminderState } from '../../src/core/reminders';
import type { MementoLike } from './globalStateStorage';
import { EMPTY_RUN } from './run';
import type { RunState } from './run';

export const RUN_KEY = 'costumeCompanion.run';

const ms = z.number().int().nonnegative();
const tier = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const schema = z.object({
  version: z.literal(1),
  run: z.object({
    runStart: ms.nullable(),
    activeMs: z.number().nonnegative(),
    openSince: ms.nullable(),
    lastEnd: ms.nullable(),
    lastSeen: ms.nullable(),
  }),
  reminders: z.object({
    runStart: ms.nullable(),
    lastReminderTier: tier,
    ignoredReminders: z.number().int().nonnegative(),
    pending: z.array(z.object({ reminderId: z.string(), tier, issuedAt: ms, deadline: ms })),
  }),
});

export const EMPTY_REMINDERS: ReminderState = Object.freeze({
  runStart: null,
  lastReminderTier: 0,
  ignoredReminders: 0,
  pending: [],
});

export interface StoredRun {
  run: RunState;
  reminders: ReminderState;
}

/** Reads the run and its reminder state. Missing or invalid data gives an empty run. */
export function loadRun(memento: MementoLike): StoredRun & { invalid: boolean } {
  const raw = memento.get<unknown>(RUN_KEY);
  if (raw === undefined) return { run: EMPTY_RUN, reminders: EMPTY_REMINDERS, invalid: false };
  try {
    const parsed = schema.safeParse(typeof raw === 'string' ? JSON.parse(raw) : raw);
    if (parsed.success) return { run: parsed.data.run, reminders: parsed.data.reminders, invalid: false };
  } catch {
    // fall through
  }
  return { run: EMPTY_RUN, reminders: EMPTY_REMINDERS, invalid: true };
}

export function saveRun(memento: MementoLike, stored: StoredRun): PromiseLike<void> {
  return memento.update(RUN_KEY, JSON.stringify({ version: 1, run: stored.run, reminders: stored.reminders }));
}
