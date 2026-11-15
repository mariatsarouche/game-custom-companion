import { z } from 'zod';
import { DEFAULT_GOALS, validateGoals } from './goals';
import type { PersistenceWarningCode, Storage } from './types';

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
  notificationSettings: z.object({ enabled: z.boolean(), muted: z.boolean() }),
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

export interface PersistenceWarning {
  type: 'Warning';
  code: PersistenceWarningCode;
  message: string;
}

export interface LoadResult {
  state: SavedData;
  warnings: PersistenceWarning[];
  /** The raw document that was rejected and must be backed up, or null when nothing was rejected. */
  corruptRaw: string | null;
}

export interface ParseOptions {
  knownPackIds: readonly string[];
  defaultPackId: string;
}

/** Clean-start state. Built fresh on every call so callers never share arrays or objects. */
function defaultState(defaultPackId: string): SavedData {
  return {
    schemaVersion: SCHEMA_VERSION,
    games: [],
    goals: { ...DEFAULT_GOALS },
    activePackIds: [defaultPackId],
    notificationSettings: { enabled: true, muted: false },
    sessions: [],
    reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
  };
}

/** One result for any corrupt document: fresh defaults, one STORAGE_CORRUPT warning, the raw string kept for backup. */
function corruptResult(raw: string, defaultPackId: string): LoadResult {
  return {
    state: defaultState(defaultPackId),
    warnings: [
      {
        type: 'Warning',
        code: 'STORAGE_CORRUPT',
        message: 'Saved data was unreadable or invalid. A backup was kept and defaults are in use.',
      },
    ],
    corruptRaw: raw,
  };
}

/**
 * Parses a saved document. `null` is a clean first start (defaults, no warning).
 * Invalid JSON, a document that fails the schema, or any schemaVersion other than
 * SCHEMA_VERSION is corrupt: defaults, one STORAGE_CORRUPT warning, `corruptRaw` = raw.
 * Order: JSON.parse, then the schema, then the version comparison, then validateGoals,
 * then the pack check (unknown pack ids become the default pack with one MISSING_PACK warning).
 */
export function parseSavedData(raw: string | null, options: ParseOptions): LoadResult {
  if (raw === null) {
    return { state: defaultState(options.defaultPackId), warnings: [], corruptRaw: null };
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return corruptResult(raw, options.defaultPackId);
  }
  const parsed = savedDataSchema.safeParse(json);
  if (!parsed.success) {
    return corruptResult(raw, options.defaultPackId);
  }
  if (parsed.data.schemaVersion !== SCHEMA_VERSION) {
    return corruptResult(raw, options.defaultPackId);
  }
  // The schema checks shape only; validateGoals is the authority on goal values.
  const goals = validateGoals(parsed.data.goals);
  if (!goals.ok) {
    return corruptResult(raw, options.defaultPackId);
  }
  // Unknown pack ids fall back to the default pack in place (no de-duplication). This is not corruption.
  const known = new Set(options.knownPackIds);
  let missingPack = false;
  const activePackIds = parsed.data.activePackIds.map((id) => {
    if (known.has(id)) return id;
    missingPack = true;
    return options.defaultPackId;
  });
  const warnings: PersistenceWarning[] = missingPack
    ? [
        {
          type: 'Warning',
          code: 'MISSING_PACK',
          message: 'A saved theme pack is missing. The default pack is used in its place.',
        },
      ]
    : [];
  return { state: { ...parsed.data, goals: goals.goals, activePackIds }, warnings, corruptRaw: null };
}

/**
 * Loads and parses the saved document from storage.
 * - A corrupt document is backed up (awaited, once, raw string unchanged) before the corrupt result is returned.
 * - A failing backup() is swallowed: the corrupt result is still returned, with no extra warning.
 * - A failing load() (rejection or synchronous throw) returns the same defaults as a clean start, with no warning.
 *   Known limitation, accepted for v1: a later save may overwrite data that was unreadable.
 * Never throws.
 */
export async function loadSavedData(storage: Storage, options: ParseOptions): Promise<LoadResult> {
  let raw: string | null;
  try {
    raw = await storage.load();
  } catch {
    return parseSavedData(null, options);
  }
  const result = parseSavedData(raw, options);
  if (result.corruptRaw !== null) {
    try {
      await storage.backup(result.corruptRaw);
    } catch {
      // Soft failure: keep running with the corrupt result.
    }
  }
  return result;
}

/**
 * Writes the full document built from `state` (always stamped with SCHEMA_VERSION).
 * Never throws: a rejecting or synchronously throwing save returns { ok: false }.
 * No queue and no cached state: the caller retries by calling again with its latest state.
 */
export async function saveSavedData(storage: Storage, state: SavedData): Promise<{ ok: boolean }> {
  try {
    await storage.save(serializeSavedData(state));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
