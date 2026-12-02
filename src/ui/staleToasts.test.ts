import { describe, expect, it } from 'vitest';
import type { Tier } from '../core/types';
import { staleToastIds, toastIdsToClear } from './staleToasts';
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

const appSource = Object.values(import.meta.glob<string>('./App.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';

describe('toastIdsToClear', () => {
  it('a change of character clears every toast, whatever the tier', () => {
    expect(toastIdsToClear(TOASTS, 2, 'coven', 'prism')).toStrictEqual(['a', 'b', 'c', 'd']);
    expect(toastIdsToClear(TOASTS, 0, 'prism', 'coven')).toStrictEqual(['a', 'b', 'c', 'd']);
    expect(toastIdsToClear(TOASTS, 2, 'coven', null)).toStrictEqual(['a', 'b', 'c', 'd']);
  });
  it('the same character (a Mild/Intense change) clears only toasts above the tier', () => {
    expect(toastIdsToClear(TOASTS, 1, 'coven', 'coven')).toStrictEqual(['a', 'd']);
    expect(toastIdsToClear(TOASTS, 2, 'coven', 'coven')).toStrictEqual([]);
  });
  it('the first render is not a change', () => {
    expect(toastIdsToClear(TOASTS, 2, null, 'coven')).toStrictEqual([]);
    expect(toastIdsToClear(TOASTS, 1, null, 'coven')).toStrictEqual(['a', 'd']);
  });
  it('App dismisses from the toast store only: the clearing effect dispatches nothing', () => {
    const start = appSource.indexOf('toastIdsToClear(');
    expect(start, 'App uses the helper').toBeGreaterThan(-1);
    const effect = appSource.slice(appSource.lastIndexOf('useEffect(', start), appSource.indexOf('}, [', start));
    expect(effect).toContain('toasts.dismiss(id)');
    expect(effect).not.toMatch(/dispatch|acknowledge|Acknowledged/);
  });
});
