import { describe, expect, it } from 'vitest';
import type { Tier } from '../core/types';
import { staleToastIds } from './staleToasts';
import type { Toast } from './toasts';

function toast(id: string, tier: Tier): Toast {
  return { id, tier, at: 0, gameNames: [] };
}

const TOASTS: readonly Toast[] = [toast('a', 2), toast('b', 0), toast('c', 1), toast('d', 2)];

describe('staleToastIds', () => {
  it('staleToastIds returns the ids of toasts above the tier, in order', () => {
    expect(staleToastIds(TOASTS, 1)).toStrictEqual(['a', 'd']);
    expect(staleToastIds(TOASTS, 0)).toStrictEqual(['a', 'c', 'd']);
  });

  it('staleToastIds keeps toasts at the tier and below', () => {
    expect(staleToastIds(TOASTS, 2)).toStrictEqual([]);
    expect(staleToastIds([toast('x', 1)], 1)).toStrictEqual([]);
  });

  it('staleToastIds returns ids not toasts, and leaves the input untouched', () => {
    const input = Object.freeze(TOASTS.map((t) => Object.freeze({ ...t, gameNames: Object.freeze([]) as unknown as string[] })));
    const result = staleToastIds(input, 0);
    expect(result.every((id) => typeof id === 'string')).toBe(true);
    expect(result).toStrictEqual(['a', 'c', 'd']);
    expect(input.map((t) => t.id)).toStrictEqual(['a', 'b', 'c', 'd']);
  });
});
