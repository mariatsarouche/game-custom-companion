import { describe, expect, it } from 'vitest';
import { FAST_FORWARD_STEPS, parseGameForm, parseGoalsForm } from './forms';

describe('parseGameForm', () => {
  it('parseGameForm trims and accepts a valid game', () => {
    expect(parseGameForm({ name: '  Doom ', executable: ' doom.exe ' })).toStrictEqual({
      ok: true,
      game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
    });
  });

  it('parseGameForm rejects a blank name and names the field', () => {
    expect(parseGameForm({ name: '   ', executable: 'doom.exe' })).toStrictEqual({
      ok: false,
      errors: ['name must be a non-empty string'],
    });
  });

  it('parseGameForm rejects a blank executable and names the field', () => {
    expect(parseGameForm({ name: 'Doom', executable: '  ' })).toStrictEqual({
      ok: false,
      errors: ['executable must be a non-empty string for a manual game'],
    });
  });
});

describe('parseGoalsForm', () => {
  it('parseGoalsForm maps trimmed digit strings to the right goals', () => {
    expect(
      parseGoalsForm({ dailyLimitMinutes: ' 60 ', maxContinuousMinutes: '30', breakMinutes: '5' }),
    ).toStrictEqual({
      ok: true,
      goals: { dailyLimitMinutes: 60, maxContinuousMinutes: 30, breakMinutes: 5 },
    });
  });

  it('parseGoalsForm rejects 0, 1.5, empty, text, 1e2, 0x10, -1 and +5', () => {
    for (const bad of ['0', '1.5', '', 'abc', '1e2', '0x10', '-1', '+5']) {
      const result = parseGoalsForm({
        dailyLimitMinutes: bad,
        maxContinuousMinutes: '30',
        breakMinutes: '5',
      });
      expect(result.ok, `value '${bad}'`).toBe(false);
    }
  });

  it('parseGoalsForm errors name each offending field', () => {
    for (const bad of ['1.5', '0']) {
      const result = parseGoalsForm({
        dailyLimitMinutes: bad,
        maxContinuousMinutes: bad,
        breakMinutes: bad,
      });
      if (result.ok) throw new Error(`value '${bad}' was accepted`);
      expect(result.errors).toHaveLength(3);
      expect(result.errors[0]).toContain('dailyLimitMinutes');
      expect(result.errors[1]).toContain('maxContinuousMinutes');
      expect(result.errors[2]).toContain('breakMinutes');
    }
  });
});

describe('FAST_FORWARD_STEPS', () => {
  it('FAST_FORWARD_STEPS lists 15 min, 1 h and 3 h in ms, in order', () => {
    expect(FAST_FORWARD_STEPS).toStrictEqual([
      { label: '15 min', ms: 900_000 },
      { label: '1 h', ms: 3_600_000 },
      { label: '3 h', ms: 10_800_000 },
    ]);
  });
});
