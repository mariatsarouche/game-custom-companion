import type { Tier } from '../core/types';
import { tierName } from './format';
import type { Toast } from './toasts';

export interface ToastView {
  tier: Tier;
  tierName: string;
  badge: string;
  accent: string;
  message: string | null;
  games: string;
}

/** What one toast shows. The tier is already the presentation tier, so it is used as given. */
export function toastView(toast: Toast, lookFor: (tier: Tier) => string): ToastView {
  return {
    tier: toast.tier,
    tierName: tierName(toast.tier),
    badge: `Tier ${toast.tier}`,
    accent: lookFor(toast.tier),
    message: toast.message ?? null,
    games: toast.gameNames.join(', '),
  };
}
