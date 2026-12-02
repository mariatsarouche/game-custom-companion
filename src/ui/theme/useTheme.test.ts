import { describe, expect, it } from 'vitest';
import type { CharacterPack, ModifierPack } from '../../core/themes';
import type { Tier } from '../../core/types';
import { resolveTheme } from './useTheme';

const MILD: ModifierPack = { id: 'mild', name: 'Mild', ceiling: 1 };
const INTENSE: ModifierPack = { id: 'intense', name: 'Intense', ceiling: 2 };

function character(over: Partial<CharacterPack> = {}): CharacterPack {
  return {
    id: 'coven',
    name: 'Coven',
    setting: 's',
    tone: 't',
    accessory: '/a/hat.svg',
    room: '/a/room.svg',
    pattern: '/a/pattern.svg',
    tiers: {
      0: { background: null, accent: '#111111', sound: null },
      1: { background: null, accent: '#222222', sound: null },
      2: { background: null, accent: '#333333', sound: null },
    },
    lines: {},
    ...over,
  };
}

const TIERS: readonly Tier[] = [0, 1, 2];

describe('resolveTheme tier and accent', () => {
  it('resolveTheme with no packs gives the token accent and no room, pattern or accessory', () => {
    const theme = resolveTheme({ tier: 1, activePackIds: [] }, { characters: [], modifiers: [] });
    expect(theme.accent).toBe('#8a63d2');
    expect(theme.roomUrl).toBeNull();
    expect(theme.patternUrl).toBeNull();
    expect(theme.accessoryUrl).toBeNull();
  });

  it('resolveTheme tier is the engine tier capped by the modifier ceiling', () => {
    const cases: ReadonlyArray<{ label: string; ids: string[]; modifiers: ModifierPack[]; expected: Tier[] }> = [
      { label: 'none', ids: ['coven'], modifiers: [], expected: [0, 1, 2] },
      { label: 'mild', ids: ['coven', 'mild'], modifiers: [MILD, INTENSE], expected: [0, 1, 1] },
      { label: 'intense', ids: ['coven', 'intense'], modifiers: [MILD, INTENSE], expected: [0, 1, 2] },
    ];
    for (const { label, ids, modifiers, expected } of cases) {
      const shown = TIERS.map((tier) => resolveTheme({ tier, activePackIds: ids }, { characters: [character()], modifiers }).tier);
      expect(shown, label).toStrictEqual(expected);
    }
  });

  it('resolveTheme accent is the same at every tier and equals the tier 0 accent', () => {
    const pack = character();
    expect(new Set(TIERS.map((tier) => pack.tiers[tier].accent)).size, 'fixture accents differ').toBe(3);
    const accents = TIERS.map(
      (tier) => resolveTheme({ tier, activePackIds: ['coven'] }, { characters: [pack], modifiers: [] }).accent,
    );
    expect(accents).toStrictEqual(['#111111', '#111111', '#111111']);
  });
});

describe('resolveTheme pictures, names and lookFor', () => {
  const MOTH = character({
    id: 'moth',
    name: 'Moth',
    accessory: '/m/lantern.svg',
    room: '/m/room.svg',
    pattern: '/m/pattern.svg',
    tiers: {
      0: { background: null, accent: '#444444', sound: null },
      1: { background: null, accent: '#555555', sound: null },
      2: { background: null, accent: '#666666', sound: null },
    },
  });

  it('resolveTheme returns room, pattern, accessory and names from the active pack', () => {
    const themes = { characters: [character(), MOTH], modifiers: [MILD, INTENSE] };
    const theme = resolveTheme({ tier: 0, activePackIds: ['moth', 'mild'] }, themes);
    expect(theme.roomUrl).toBe('/m/room.svg');
    expect(theme.patternUrl).toBe('/m/pattern.svg');
    expect(theme.accessoryUrl).toBe('/m/lantern.svg');
    expect(theme.characterName).toBe('Moth');
    expect(theme.modifierName).toBe('Mild');
    const bare = resolveTheme(
      { tier: 0, activePackIds: ['coven'] },
      { characters: [character({ accessory: null, room: null, pattern: null })], modifiers: [] },
    );
    expect([bare.roomUrl, bare.patternUrl, bare.accessoryUrl, bare.modifierName]).toStrictEqual([null, null, null, null]);
  });

  it('resolveTheme lookFor returns the pack accent for the raw tier without capping', () => {
    const themes = { characters: [character()], modifiers: [MILD, INTENSE] };
    const mild = resolveTheme({ tier: 2, activePackIds: ['coven', 'mild'] }, themes);
    expect(mild.tier, 'the page tier is capped').toBe(1);
    expect(TIERS.map((tier) => mild.lookFor(tier))).toStrictEqual(['#111111', '#222222', '#333333']);
    const other = resolveTheme({ tier: 0, activePackIds: ['coven', 'mild'] }, themes);
    expect(other.lookFor(2), 'lookFor does not depend on the engine tier').toBe('#333333');
  });

  it('resolveTheme lookFor falls back to the token accent when no character is loaded', () => {
    const theme = resolveTheme({ tier: 2, activePackIds: ['coven'] }, { characters: [], modifiers: [MILD] });
    expect(TIERS.map((tier) => theme.lookFor(tier))).toStrictEqual(['#8a63d2', '#8a63d2', '#8a63d2']);
  });
});

describe('resolveTheme rim and backdrop', () => {
  const themes = (c: CharacterPack) => ({ characters: [c], modifiers: [MILD, INTENSE] });
  it('rim is the pack rim, else the tier-0 accent, else the token rim', () => {
    expect(resolveTheme({ tier: 0, activePackIds: ['coven'] }, themes(character({ rim: '#c8a24a' }))).rim).toBe('#c8a24a');
    expect(resolveTheme({ tier: 0, activePackIds: ['coven'] }, themes(character())).rim).toBe('#111111');
    expect(resolveTheme({ tier: 0, activePackIds: [] }, { characters: [], modifiers: [] }).rim).toBe('#cfd8ee');
  });
  it('rim and backdrop do not change with the tier', () => {
    const pack = character({ rim: '#c8a24a', backdrop: '/a/back.webp' });
    for (const tier of TIERS) {
      const theme = resolveTheme({ tier, activePackIds: ['coven', 'intense'] }, themes(pack));
      expect(theme.rim, `tier ${tier}`).toBe('#c8a24a');
      expect(theme.backdropUrl, `tier ${tier}`).toBe('/a/back.webp');
    }
    expect(resolveTheme({ tier: 0, activePackIds: ['coven'] }, themes(character())).backdropUrl).toBeNull();
  });
});
