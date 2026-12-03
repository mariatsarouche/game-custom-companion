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
    expect(view.modifiers.map((m) => m.id), 'already gentle to strong').toStrictEqual(['mild', 'intense']);
    expect(view.modifiers.map((m) => m.chosen)).toStrictEqual([true, false]);
    const other = costumeView(['imp', 'intense'], CHARACTERS, MODIFIERS);
    expect(other.characters.map((c) => c.chosen)).toStrictEqual([false, false, true]);
    expect(other.modifiers.map((m) => m.chosen)).toStrictEqual([false, true]);
  });

  it('costumeView lists the modifiers gentle to strong, whatever order the packs load in', () => {
    const intenseFirst: ModifierPack[] = [
      { id: 'intense', name: 'Intense', ceiling: 2 },
      { id: 'mild', name: 'Mild', ceiling: 1 },
    ];
    const view = costumeView(['coven', 'intense'], CHARACTERS, intenseFirst);
    expect(view.modifiers.map((m) => m.id)).toStrictEqual(['mild', 'intense']);
    expect(view.modifiers.map((m) => m.chosen), 'the chosen flag follows the pack').toStrictEqual([false, true]);
    const tie: ModifierPack[] = [
      { id: 'b', name: 'B', ceiling: 2 },
      { id: 'a', name: 'A', ceiling: 2 },
    ];
    expect(costumeView([], CHARACTERS, tie).modifiers.map((m) => m.id), 'equal ceilings keep the pack order').toStrictEqual(['b', 'a']);
    expect(intenseFirst.map((m) => m.id), 'the input is not reordered').toStrictEqual(['intense', 'mild']);
  });
  it('costumeView falls back to the default pack when a saved id is missing', () => {
    const view = costumeView(['gone', 'missing'], CHARACTERS, MODIFIERS);
    expect(view.characters.map((c) => c.chosen)).toStrictEqual([false, true, false]);
    expect(view.modifiers.map((m) => m.chosen)).toStrictEqual([false, true]);
  });

  it('costumeView survives no packs and a missing side, and has no title field', () => {
    const empty = costumeView([], [], []);
    expect(empty.characters).toStrictEqual([]);
    expect(empty.modifiers).toStrictEqual([]);
    expect(Object.keys(empty).sort(), 'the heading is fixed in the card').toStrictEqual(['characters', 'modifiers']);
    const noModifiers = costumeView(['coven'], CHARACTERS, []);
    expect(noModifiers.modifiers).toStrictEqual([]);
    expect(noModifiers.characters.map((c) => c.chosen)).toStrictEqual([false, true, false]);
  });
});

describe('costumeView rim', () => {
  it('each character carries its rim, or its tier-0 accent without one', () => {
    const withRim = { ...character('a', 'A'), rim: '#c8a24a' };
    const view = costumeView([], [withRim, character('b', 'B')], []);
    expect(view.characters.map((c) => c.rim)).toStrictEqual(['#c8a24a', '#111111']);
  });
});
