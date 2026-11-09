import { describe, it, expect } from 'vitest';

import { DEFAULT_GOALS, validateGoals, updateGoals } from './goals';
import type { Goals } from './types';

const VALID: Goals = {
  dailyLimitMinutes: 300,
  maxContinuousMinutes: 90,
  breakMinutes: 15,
};

const GOAL_FIELDS = ['dailyLimitMinutes', 'maxContinuousMinutes', 'breakMinutes'] as const;

describe('DEFAULT_GOALS (R6.2)', () => {
  it('uses daily 240, continuous 120, break 10', () => {
    expect(DEFAULT_GOALS).toEqual({
      dailyLimitMinutes: 240,
      maxContinuousMinutes: 120,
      breakMinutes: 10,
    });
  });
});

describe('validateGoals (R6.1)', () => {
  it('accepts a valid complete goals object', () => {
    const result = validateGoals(VALID);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.goals).toEqual(VALID);
    }
  });

  it('returns a fresh object containing only the three known fields', () => {
    const withExtra = { ...VALID, bogus: 999, nested: { x: 1 } };
    const result = validateGoals(withExtra);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.goals).toEqual(VALID);
      expect(Object.keys(result.goals).sort()).toEqual([...GOAL_FIELDS].sort());
      expect(result.goals).not.toBe(withExtra);
    }
  });

  // Per-field independent rejection for each invalid kind.
  for (const field of GOAL_FIELDS) {
    describe(`field ${field}`, () => {
      const invalidValues: Array<[string, unknown]> = [
        ['zero', 0],
        ['negative', -5],
        ['non-integer', 1.5],
        ['NaN', NaN],
        ['Infinity', Infinity],
        ['wrong type (string)', '60'],
      ];

      for (const [label, value] of invalidValues) {
        it(`rejects ${label}`, () => {
          const candidate = { ...VALID, [field]: value };
          const result = validateGoals(candidate);
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(result.errors.length).toBeGreaterThan(0);
            expect(result.errors.some((e) => e.includes(field))).toBe(true);
          }
        });
      }

      it('rejects a missing field and reports it', () => {
        const candidate: Record<string, unknown> = { ...VALID };
        delete candidate[field];
        const result = validateGoals(candidate);
        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.errors.some((e) => e.includes(field))).toBe(true);
        }
      });
    });
  }

  it('collects an error for each invalid field at once', () => {
    const result = validateGoals({
      dailyLimitMinutes: 0,
      maxContinuousMinutes: -1,
      breakMinutes: 2.5,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBe(3);
    }
  });

  it('rejects null', () => {
    expect(validateGoals(null).ok).toBe(false);
  });

  it('rejects undefined', () => {
    expect(validateGoals(undefined).ok).toBe(false);
  });

  it('rejects a number', () => {
    expect(validateGoals(42).ok).toBe(false);
  });

  it('rejects an array', () => {
    expect(validateGoals([240, 120, 10]).ok).toBe(false);
  });
});

describe('updateGoals (R6.3)', () => {
  it('returns the new goals on valid input', () => {
    const next = updateGoals(DEFAULT_GOALS, VALID);
    expect(next).toEqual(VALID);
  });

  const invalidInputs: Array<[string, unknown]> = [
    ['zero field', { ...VALID, dailyLimitMinutes: 0 }],
    ['negative field', { ...VALID, maxContinuousMinutes: -10 }],
    ['non-integer field', { ...VALID, breakMinutes: 1.5 }],
    ['NaN field', { ...VALID, dailyLimitMinutes: NaN }],
    ['Infinity field', { ...VALID, breakMinutes: Infinity }],
    ['wrong type field', { ...VALID, maxContinuousMinutes: '90' }],
    ['missing field', { dailyLimitMinutes: 300, breakMinutes: 15 }],
    ['null', null],
    ['undefined', undefined],
    ['number', 42],
    ['array', [1, 2, 3]],
  ];

  for (const [label, candidate] of invalidInputs) {
    it(`keeps the previous goals unchanged on ${label}`, () => {
      const previous: Goals = { ...DEFAULT_GOALS };
      const snapshot = { ...previous };
      const result = updateGoals(previous, candidate);
      expect(result).toEqual(snapshot);
      // previous is not mutated.
      expect(previous).toEqual(snapshot);
    });
  }

  it('does not mutate previous when returning it on failure', () => {
    const previous: Goals = { dailyLimitMinutes: 100, maxContinuousMinutes: 50, breakMinutes: 5 };
    const result = updateGoals(previous, { dailyLimitMinutes: -1 });
    expect(result).toBe(previous);
    expect(previous).toEqual({ dailyLimitMinutes: 100, maxContinuousMinutes: 50, breakMinutes: 5 });
  });
});
