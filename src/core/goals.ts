import type { Goals } from './types';

/**
 * User-facing play goals (R6). All three are positive-integer minute counts.
 * Kept separate from EngineConfig tuning knobs so the settings UI exposes only
 * these. Pure: validation never reads time, randomness, or external state.
 */

/**
 * Defaults applied when goals are missing (R6.2): daily limit 240 minutes,
 * max continuous 120 minutes, break 10 minutes.
 */
export const DEFAULT_GOALS: Goals = {
  dailyLimitMinutes: 240,
  maxContinuousMinutes: 120,
  breakMinutes: 10,
};

/**
 * Result of validating a goals submission. A submission is all-three-or-reject:
 * on success it yields a fresh Goals with only the three known fields; on
 * failure it yields a human-readable error per invalid or missing field.
 */
export type GoalsValidation =
  | { ok: true; goals: Goals }
  | { ok: false; errors: string[] };

const GOAL_FIELDS = [
  'dailyLimitMinutes',
  'maxContinuousMinutes',
  'breakMinutes',
] as const;

/** A value is a valid goal only if it is a positive integer (R6.1). */
function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Validate an untrusted goals candidate at runtime (R6.1). Accepts `unknown`
 * rather than a compiler-trusted Goals, because the value may come from user
 * input or storage. Rejects zero, negative, non-integer, NaN, Infinity,
 * missing fields, non-number types, null, and non-object input, collecting a
 * readable error string per offending field. On success returns a fresh Goals
 * containing only the three known fields (no extras copied through).
 */
export function validateGoals(candidate: unknown): GoalsValidation {
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    return { ok: false, errors: ['goals must be an object with the three goal fields'] };
  }

  const record = candidate as Record<string, unknown>;
  const errors: string[] = [];

  for (const field of GOAL_FIELDS) {
    const value = record[field];
    if (value === undefined) {
      errors.push(`${field} is missing; expected a positive integer`);
    } else if (!isPositiveInteger(value)) {
      errors.push(`${field} must be a positive integer, got ${String(value)}`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    goals: {
      dailyLimitMinutes: record.dailyLimitMinutes as number,
      maxContinuousMinutes: record.maxContinuousMinutes as number,
      breakMinutes: record.breakMinutes as number,
    },
  };
}

/**
 * Pure goals update (R6.3). Validate `candidate`; on success return the
 * validated goals, on any failure return `previous` unchanged. Never mutates
 * `previous`.
 */
export function updateGoals(previous: Goals, candidate: unknown): Goals {
  const result = validateGoals(candidate);
  return result.ok ? result.goals : previous;
}
