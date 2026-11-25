import { describe, expect, it } from 'vitest';
import { EMPTY_LINE_STATE, composeReminder, type ComposeInput } from './lines';
import type { Rng } from './rng';
import type { CharacterPack, ModifierPack } from './themes';
import type { Tier } from './types';

const TIER1 = ['T1 a {game}', 'T1 b {minutes}', 'T1 c', 'T1 d', 'T1 e'];
const TIER2 = ['T2 a', 'T2 b', 'T2 c', 'T2 d', 'T2 e'];

const character: CharacterPack = {
  id: 'coven',
  name: 'Coven',
  setting: 'witchy',
  tone: 'dry',
  accessory: null,
  room: null,
  pattern: null,
  tiers: {
    0: { accent: '#111111', background: null, sound: null },
    1: { accent: '#222222', background: null, sound: '/u/s1' },
    2: { accent: '#333333', background: null, sound: '/u/s2' },
  },
  lines: { tier1: TIER1, tier2: TIER2 },
};
const mild: ModifierPack = { id: 'mild', name: 'Mild', ceiling: 1 };
const intense: ModifierPack = { id: 'intense', name: 'Intense', ceiling: 2 };
const rngZero: Rng = { next: () => 0 };

function input(tier: Tier, modifier: ModifierPack, overrides: Partial<ComposeInput> = {}): ComposeInput {
  return {
    character,
    modifier,
    tier,
    state: EMPTY_LINE_STATE,
    rng: rngZero,
    gameNames: ['Halo'],
    minutes: 0,
    ...overrides,
  };
}

const emptyPools = { tier0: [], tier1: [], tier2: [], welcomeBack: [] };

describe('composeReminder', () => {
  it('t1 EMPTY_LINE_STATE has four empty pools', () => {
    expect(EMPTY_LINE_STATE).toStrictEqual(emptyPools);
  });

  it('t2 intense at tier 1 picks from tier1, fills the line and grows the tier1 history', () => {
    const out = composeReminder(input(1, intense));
    expect(out).toStrictEqual({
      tier: 1,
      message: 'T1 a Halo',
      state: { tier0: [], tier1: [0], tier2: [], welcomeBack: [] },
    });
    expect(EMPTY_LINE_STATE).toStrictEqual(emptyPools);
  });

  it('t3 mild at tier 2 uses tier1 pool, returns tier 1 and leaves tier2 history unchanged', () => {
    const out = composeReminder(input(2, mild));
    expect(out.message).toBe('T1 a Halo');
    expect(out.tier).toBe(1);
    expect(out.state.tier1).toStrictEqual([0]);
    expect(out.state.tier2).toStrictEqual([]);
  });

  it('t4 tier1 and tier2 histories stay separate over alternating calls', () => {
    const messages: Array<string | null> = [];
    let state = EMPTY_LINE_STATE;
    for (const tier of [1, 2, 1, 2] as const) {
      const out = composeReminder(input(tier, intense, { state }));
      messages.push(out.message);
      state = out.state;
    }
    expect(messages).toStrictEqual(['T1 a Halo', 'T2 a', 'T1 b 0', 'T2 b']);
    expect(state.tier1).toStrictEqual([0, 1]);
    expect(state.tier2).toStrictEqual([0, 1]);
  });
});

describe('composeReminder without a line', () => {
  const throwingRng: Rng = {
    next: () => {
      throw new Error('rng must not be called');
    },
  };
  const TIER0 = ['T0 a', 'T0 b', 'T0 c', 'T0 d', 'T0 e'];
  const history = { tier0: [1], tier1: [2], tier2: [3], welcomeBack: [4] };

  function withLines(lines: CharacterPack['lines']): CharacterPack {
    return { ...character, lines };
  }

  it('t1 a missing pool gives message null and the state unchanged', () => {
    const out = composeReminder(
      input(1, intense, { character: withLines({ tier2: TIER2 }), state: history, rng: throwingRng }),
    );
    expect(out).toStrictEqual({ tier: 1, message: null, state: history });
  });

  it('t2 an empty pool gives message null and the state unchanged', () => {
    const out = composeReminder(
      input(1, intense, { character: withLines({ tier1: [], tier2: TIER2 }), state: history, rng: throwingRng }),
    );
    expect(out).toStrictEqual({ tier: 1, message: null, state: history });
  });

  it('t3 effective tier 0 gives message null and the state unchanged', () => {
    const withTier0 = withLines({ tier0: TIER0, tier1: TIER1, tier2: TIER2 });
    for (const modifier of [intense, mild]) {
      const out = composeReminder(
        input(0, modifier, { character: withTier0, state: history, rng: throwingRng }),
      );
      expect(out, `ceiling ${modifier.ceiling}`).toStrictEqual({ tier: 0, message: null, state: history });
    }
  });
});

