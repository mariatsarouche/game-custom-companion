import { z } from 'zod';

/** Current version of the saved document. Any other version is treated as corrupt (no migration in v1). */
export const SCHEMA_VERSION = 1;

const gameSchema = z.object({
  id: z.string(),
  name: z.string(),
  source: z.enum(['manual', 'steam']),
  executable: z.string().optional(),
  steamAppId: z.number().int().positive().optional(),
  removedAt: z.number().int().nonnegative().optional(),
});

const sessionSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  startedAt: z.number().int().nonnegative(),
  endedAt: z.number().int().nonnegative().nullable(),
  lastSeenAt: z.number().int().nonnegative(),
});

/** Goal fields accept any number here; validateGoals is the only authority on their values. */
const goalsSchema = z.object({
  dailyLimitMinutes: z.number(),
  maxContinuousMinutes: z.number(),
  breakMinutes: z.number(),
});

const tierSchema = z.union([z.literal(0), z.literal(1), z.literal(2)]);

const pendingReminderSchema = z.object({
  reminderId: z.string(),
  tier: tierSchema,
  issuedAt: z.number().int().nonnegative(),
  deadline: z.number().int().nonnegative(),
});

const reminderStateSchema = z.object({
  runStart: z.number().int().nonnegative().nullable(),
  lastReminderTier: tierSchema,
  ignoredReminders: z.number().int().nonnegative(),
  pending: z.array(pendingReminderSchema),
});

/** The saved document. Unknown keys are stripped (zod default). */
export const savedDataSchema = z.object({
  schemaVersion: z.number().int(),
  games: z.array(gameSchema),
  goals: goalsSchema,
  activePackIds: z.array(z.string()),
  notificationSettings: z.object({ enabled: z.boolean() }),
  sessions: z.array(sessionSchema),
  reminderState: reminderStateSchema,
});

export type SavedData = z.infer<typeof savedDataSchema>;

/** Serialises state to the saved document. Always stamps the current SCHEMA_VERSION, whatever the input carries. */
export function serializeSavedData(state: SavedData): string {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    games: state.games,
    goals: state.goals,
    activePackIds: state.activePackIds,
    notificationSettings: state.notificationSettings,
    sessions: state.sessions,
    reminderState: state.reminderState,
  });
}
