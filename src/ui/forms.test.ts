import { describe, expect, it } from 'vitest';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Session } from '../core/types';
import { FAST_FORWARD_STEPS, isGameRunning, nextActiveIds, parseGameForm, parseGoalsForm } from './forms';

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

describe('nextActiveIds', () => {
  const character = (id: string): CharacterPack => ({
    id,
    name: id,
    setting: 'test',
    tone: 'test',
    accessory: null,
    room: null,
    pattern: null,
    tiers: {
      0: { background: null, accent: '#112233', sound: null },
      1: { background: null, accent: '#112233', sound: null },
      2: { background: null, accent: '#112233', sound: null },
    },
    lines: {},
  });
  const modifier = (id: string, ceiling: 1 | 2): ModifierPack => ({ id, name: id, ceiling });
  const characters = [character('coven'), character('moth')];
  const modifiers = [modifier('mild', 1), modifier('intense', 2)];

  it('changing the modifier keeps the resolved character', () => {
    expect(
      nextActiveIds(['moth', 'mild'], characters, modifiers, { kind: 'modifier', id: 'intense' }),
    ).toStrictEqual(['moth', 'intense']);
  });

  it('changing the character keeps the resolved modifier', () => {
    expect(
      nextActiveIds(['moth', 'mild'], characters, modifiers, { kind: 'character', id: 'coven' }),
    ).toStrictEqual(['coven', 'mild']);
  });

  it('a saved reversed list resolves both kinds', () => {
    expect(
      nextActiveIds(['mild', 'moth'], characters, modifiers, { kind: 'modifier', id: 'intense' }),
    ).toStrictEqual(['moth', 'intense']);
  });

  it('a missing kind uses the default pack', () => {
    expect(
      nextActiveIds(['moth'], characters, modifiers, { kind: 'character', id: 'coven' }),
    ).toStrictEqual(['coven', 'intense']);
  });

  it('equal ids are de-duplicated and the character comes first', () => {
    const both = nextActiveIds(
      ['dup'],
      [...characters, character('dup')],
      [...modifiers, modifier('dup', 2)],
      { kind: 'character', id: 'dup' },
    );
    expect(both).toStrictEqual(['dup']);
  });
});
describe('isGameRunning', () => {
  const open = (gameId: string): Session => ({ id: `s-${gameId}`, gameId, startedAt: 1, endedAt: null, lastSeenAt: 1 });
  it('isGameRunning is true only for the game with an open session', () => {
    expect(isGameRunning([open('a')], 'a')).toBe(true);
    expect(isGameRunning([open('a'), open('b')], 'b')).toBe(true);
    expect(isGameRunning([open('a')], 'b'), 'another game is open').toBe(false);
    expect(isGameRunning([], 'a'), 'no open session').toBe(false);
  });
  it('isGameRunning ignores a session that has ended', () => {
    expect(isGameRunning([{ ...open('a'), endedAt: 5 }], 'a')).toBe(false);
  });
});
const cardSources = import.meta.glob<string>('./cards/{LibraryCard,GoalsCard}.tsx', { query: '?raw', import: 'default', eager: true });
describe('form labels', () => {
  it('form labels are short so they stay on one line: Process name and goals in min', () => {
    const labels = Object.values(cardSources).flatMap((source) => [...source.matchAll(/<label>\s*<span>([^<]+)<\/span>/g)].map((m) => m[1] ?? ''));
    expect(labels.slice().sort(), 'the exact labels').toStrictEqual(
      ['Break length (min)', 'Daily limit (min)', 'Max continuous (min)', 'Name', 'Process name'],
    );
    for (const label of labels) expect(label.length, `${label} is short`).toBeLessThanOrEqual(22);
  });
});
