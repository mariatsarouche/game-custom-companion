import { describe, expect, it } from 'vitest';
import type { CharacterPack, ModifierPack } from '../../core/themes';
import { costumeView } from './costumeView';

function character(id: string, name: string): CharacterPack {
  return {
    id,
    name,
    setting: 's',
    tone: 't',
    accessory: null,
    room: null,
    pattern: null,
    tiers: {
      0: { background: null, accent: '#111111', sound: null },
      1: { background: null, accent: '#222222', sound: null },
      2: { background: null, accent: '#333333', sound: null },
    },
    lines: {},
  };
}

// Ids and names differ on purpose, and the saved order is not the default order.
const CHARACTERS = [character('moth', 'Night Moth'), character('coven', 'Coven'), character('imp', 'Imp')];
const MODIFIERS: ModifierPack[] = [
  { id: 'mild', name: 'Mild', ceiling: 1 },
  { id: 'intense', name: 'Intense', ceiling: 2 },
];

describe('costumeView', () => {
  it('costumeView marks exactly one chosen character and one chosen modifier', () => {
    const view = costumeView(['moth', 'mild'], CHARACTERS, MODIFIERS);
    expect(view.characters.map((c) => c.id), 'input order is kept').toStrictEqual(['moth', 'coven', 'imp']);
    expect(view.characters.map((c) => c.chosen)).toStrictEqual([true, false, false]);
    expect(view.modifiers.map((m) => m.id), 'input order is kept').toStrictEqual(['mild', 'intense']);
    expect(view.modifiers.map((m) => m.chosen)).toStrictEqual([true, false]);
    const other = costumeView(['imp', 'intense'], CHARACTERS, MODIFIERS);
    expect(other.characters.map((c) => c.chosen)).toStrictEqual([false, false, true]);
    expect(other.modifiers.map((m) => m.chosen)).toStrictEqual([false, true]);
  });

  it('costumeView falls back to the default pack when a saved id is missing', () => {
    const view = costumeView(['gone', 'missing'], CHARACTERS, MODIFIERS);
    expect(view.characters.map((c) => c.chosen)).toStrictEqual([false, true, false]);
    expect(view.modifiers.map((m) => m.chosen)).toStrictEqual([false, true]);
  });

  it('costumeView builds the title and survives no packs', () => {
    expect(costumeView(['coven', 'intense'], CHARACTERS, MODIFIERS).title).toBe('Coven · Intense');
    expect(costumeView(['moth', 'mild'], CHARACTERS, MODIFIERS).title).toBe('Night Moth · Mild');
    const empty = costumeView([], [], []);
    expect(empty.characters).toStrictEqual([]);
    expect(empty.modifiers).toStrictEqual([]);
    expect(empty.title).not.toMatch(/null|undefined/);
    expect(empty.title.length).toBeGreaterThan(0);
    expect(costumeView(['coven'], CHARACTERS, []).title, 'one side missing').toBe('Coven');
  });
});
