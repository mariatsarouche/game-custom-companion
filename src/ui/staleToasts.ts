import type { Tier } from '../core/types';
import type { Toast } from './toasts';

/** The ids of the toasts shown above the given tier, in list order. Toasts at the tier or below stay. */
export function staleToastIds(toasts: readonly Toast[], tier: Tier): string[] {
  return toasts.filter((toast) => toast.tier > tier).map((toast) => toast.id);
}

/**
 * The toasts to remove from the page after a theme change. A change of the active character removes every
 * toast (their look belonged to the old pack). Otherwise only the toasts above the presentation tier go, as
 * for a Mild/Intense change. previousCharacterId is null on the first render, which is not a change.
 * UI only: the caller dismisses from the toast store and dispatches nothing, so nothing counts as ignored or acknowledged.
 */
export function toastIdsToClear(
  toasts: readonly Toast[],
  tier: Tier,
  previousCharacterId: string | null,
  characterId: string | null,
): string[] {
  if (previousCharacterId !== null && characterId !== previousCharacterId) return toasts.map((toast) => toast.id);
  return staleToastIds(toasts, tier);
}
