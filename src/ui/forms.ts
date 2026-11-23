import { validateGoals } from '../core/goals';
import { addGame } from '../core/library';
import type { Goals } from '../core/types';

export type GameFormResult =
  | { ok: true; game: { name: string; source: 'manual'; executable: string } }
  | { ok: false; errors: string[] };

export function parseGameForm(input: { name: string; executable: string }): GameFormResult {
  const name = input.name.trim();
  const executable = input.executable.trim();
  const checked = addGame([], { name, source: 'manual', executable }, () => 'form-check');
  if (!checked.ok) return { ok: false, errors: checked.errors };
  return { ok: true, game: { name, source: 'manual', executable } };
}

export type GoalsFormResult = { ok: true; goals: Goals } | { ok: false; errors: string[] };

const GOAL_FIELDS = ['dailyLimitMinutes', 'maxContinuousMinutes', 'breakMinutes'] as const;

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
      errors.push(`${field} must be a whole number of minutes, got '${raw}'`);
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  const checked = validateGoals(numbers);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  return { ok: true, goals: checked.goals };
}

export const FAST_FORWARD_STEPS: readonly { label: string; ms: number }[] = [
  { label: '15 min', ms: 15 * 60 * 1000 },
  { label: '1 h', ms: 60 * 60 * 1000 },
  { label: '3 h', ms: 180 * 60 * 1000 },
];
