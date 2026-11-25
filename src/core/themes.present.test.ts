import { describe, expect, it } from 'vitest';
import { effectiveTier, presentationFor, type CharacterPack, type ModifierPack } from './themes';
import type { Tier } from './types';

const mild: ModifierPack = { id: 'mild', name: 'Mild', ceiling: 1 };
const intense: ModifierPack = { id: 'intense', name: 'Intense', ceiling: 2 };

describe('effectiveTier', () => {
  it('t1 effective tier table for every tier and both ceilings', () => {
    const table: Array<[Tier, ModifierPack, Tier]> = [
      [0, mild, 0],
      [1, mild, 1],
      [2, mild, 1],
      [0, intense, 0],
      [1, intense, 1],
      [2, intense, 2],
    ];
    for (const [tier, modifier, expected] of table) {
      expect(effectiveTier(tier, modifier), `tier ${tier} ceiling ${modifier.ceiling}`).toBe(expected);
    }
  });

  it('t2 mild modifier at tier 2 gives tier 1', () => {
    expect(effectiveTier(2, mild)).toBe(1);
  });

  it('t3 a null modifier means ceiling 2', () => {
    expect([0, 1, 2].map((tier) => effectiveTier(tier as Tier, null))).toStrictEqual([0, 1, 2]);
  });
});

function makePack(overrides: Partial<CharacterPack> = {}): CharacterPack {
  return {
    id: 'coven',
    name: 'Coven',
    setting: 'witchy',
    tone: 'dry',
    accessory: 'acc',
    room: 'room',
    pattern: 'pat',
    tiers: {
      0: { accent: '#111111', background: '/u/bg0', sound: '/u/s0' },
      1: { accent: '#222222', background: '/u/bg1', sound: '/u/s1' },
      2: { accent: '#333333', background: '/u/bg2', sound: '/u/s2' },
    },
    lines: {},
    ...overrides,
  };
}

describe('presentationFor', () => {
  it('t1 intense modifier presents the look of each tier', () => {
    const pack = makePack();
    const expected = [
      { tier: 0, accent: '#111111', background: '/u/bg0', sound: '/u/s0' },
      { tier: 1, accent: '#222222', background: '/u/bg1', sound: '/u/s1' },
      { tier: 2, accent: '#333333', background: '/u/bg2', sound: '/u/s2' },
    ];
    for (const tier of [0, 1, 2] as const) {
      const got = presentationFor(pack, intense, tier);
      expect(
        { tier: got.tier, accent: got.accent, background: got.background, sound: got.sound },
        `tier ${tier}`,
      ).toStrictEqual(expected[tier]);
    }
  });

  it('t2 mild modifier presents tier 1 at tier 2', () => {
    const pack = makePack();
    const at0 = presentationFor(pack, mild, 0);
    expect([at0.tier, at0.accent, at0.background, at0.sound]).toStrictEqual([0, '#111111', '/u/bg0', '/u/s0']);
    const at1 = presentationFor(pack, mild, 1);
    expect([at1.tier, at1.accent, at1.background, at1.sound]).toStrictEqual([1, '#222222', '/u/bg1', '/u/s1']);
    const at2 = presentationFor(pack, mild, 2);
    expect([at2.tier, at2.accent, at2.background, at2.sound]).toStrictEqual([1, '#222222', '/u/bg1', '/u/s1']);
  });

  it('t3 accessory room and pattern come back as given or null', () => {
    const given = presentationFor(makePack(), intense, 1);
    expect([given.accessory, given.room, given.pattern]).toStrictEqual(['acc', 'room', 'pat']);
    const none = presentationFor(makePack({ accessory: null, room: null, pattern: null }), intense, 1);
    expect(none.accessory).toBeNull();
    expect(none.room).toBeNull();
    expect(none.pattern).toBeNull();
  });

  it('t4 a missing background gives null', () => {
    const pack = makePack({
      tiers: {
        0: { accent: '#111111', background: '/u/bg0', sound: '/u/s0' },
        1: { accent: '#222222', background: '/u/bg1', sound: '/u/s1' },
        2: { accent: '#333333', background: null, sound: '/u/s2' },
      },
    });
    expect(presentationFor(pack, intense, 2).background).toBeNull();
    expect(presentationFor(pack, intense, 0).background).toBe('/u/bg0');
    expect(presentationFor(pack, intense, 1).background).toBe('/u/bg1');
  });

  it('t5 a missing tier 0 sound gives null', () => {
    const pack = makePack({
      tiers: {
        0: { accent: '#111111', background: '/u/bg0', sound: null },
        1: { accent: '#222222', background: '/u/bg1', sound: '/u/s1' },
        2: { accent: '#333333', background: '/u/bg2', sound: '/u/s2' },
      },
    });
    expect(presentationFor(pack, intense, 0).sound).toBeNull();
    expect(presentationFor(pack, intense, 1).sound).toBe('/u/s1');
  });
});

