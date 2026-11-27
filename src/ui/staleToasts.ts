import type { Tier } from '../core/types';
import type { Toast } from './toasts';

/** The ids of the toasts shown above the given tier, in list order. Toasts at the tier or below stay. */
export function staleToastIds(toasts: readonly Toast[], tier: Tier): string[] {
  return toasts.filter((toast) => toast.tier > tier).map((toast) => toast.id);
}
