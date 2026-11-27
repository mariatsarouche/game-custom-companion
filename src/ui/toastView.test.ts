import { describe, expect, it } from 'vitest';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Tier } from '../core/types';
import { tierName } from './format';
import { eyeState } from './ghost/ghostStates';
import { resolveTheme } from './theme/useTheme';
import { toastView } from './toastView';
import type { Toast } from './toasts';

const TIERS: readonly Tier[] = [0, 1, 2];
const ACCENTS: Readonly<Record<Tier, string>> = { 0: '#111111', 1: '#222222', 2: '#333333' };
const MILD: ModifierPack = { id: 'mild', name: 'Mild', ceiling: 1 };

function toast(tier: Tier, over: Partial<Toast> = {}): Toast {
  return { id: 't1', tier, at: 1000, gameNames: ['Doom'], ...over };
}
function lookup(tier: Tier): string {
  return ACCENTS[tier];
}
function character(): CharacterPack {
  return {
    id: 'coven',
    name: 'Coven',
    setting: 's',
    tone: 't',
    accessory: null,
    room: null,
    pattern: null,
    tiers: {
      0: { background: null, accent: ACCENTS[0], sound: null },
      1: { background: null, accent: ACCENTS[1], sound: null },
      2: { background: null, accent: ACCENTS[2], sound: null },
    },
    lines: {},
  };
}

describe('toastView', () => {
  it('tier name and badge come from toast tier', () => {
    const views = TIERS.map((tier) => toastView(toast(tier), lookup));
    expect(views.map((v) => v.tier)).toStrictEqual([0, 1, 2]);
    expect(views.map((v) => v.tierName)).toStrictEqual(['spooky', 'scary', 'nightmare']);
    expect(views.map((v) => v.badge)).toStrictEqual(['Tier 0', 'Tier 1', 'Tier 2']);
  });

  it('accent is lookFor of the exact toast tier, called once', () => {
    expect(new Set(Object.values(ACCENTS)).size, 'fixture accents differ').toBe(3);
    for (const tier of TIERS) {
      const calls: Tier[][] = [];
      const view = toastView(toast(tier), (t) => {
        calls.push([t]);
        return ACCENTS[t];
      });
      expect(calls, `lookFor calls at tier ${tier}`).toStrictEqual([[tier]]);
      expect(view.accent).toBe(ACCENTS[tier]);
    }
    const theme = resolveTheme({ tier: 2, activePackIds: ['coven', 'mild'] }, { characters: [character()], modifiers: [MILD] });
    expect(theme.tier, 'mild caps the page tier').toBe(1);
    expect(toastView(toast(2), theme.lookFor).accent, 'no second cap').toBe(ACCENTS[2]);
  });

  it('message null stays null, games joined with comma space, input untouched', () => {
    const without = toastView(toast(1, { gameNames: ['Doom', 'Quake'] }), lookup);
    expect(without.message).toBeNull();
    expect(without.games).toBe('Doom, Quake');
    expect(toastView(toast(1, { message: 'Boo' }), lookup).message).toBe('Boo');
    const input = Object.freeze(toast(2, { message: 'Hi', gameNames: Object.freeze(['A', 'B']) as string[] }));
    const snapshot = JSON.stringify(input);
    toastView(input, lookup);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it('tier name, badge and eye state differ across all three tiers', () => {
    const views = TIERS.map((tier) => toastView(toast(tier), lookup));
    expect(new Set(views.map((v) => v.tierName)).size, 'tier names').toBe(3);
    expect(new Set(views.map((v) => v.badge)).size, 'badges').toBe(3);
    expect(views.map((v) => v.tierName), 'tier name is the shared tierName').toStrictEqual(TIERS.map((tier) => tierName(tier)));
    expect(new Set(TIERS.map((tier) => JSON.stringify(eyeState(tier)))).size, 'eye states').toBe(3);
  });
});
