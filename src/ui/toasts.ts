import type { Ms, Tier } from '../core/types';
import type { ReminderNotification } from '../ports/Notifier';

export interface Toast {
  id: string;
  tier: Tier;
  at: Ms;
  gameNames: string[];
}

export interface ToastStore {
  add(n: ReminderNotification): void;
  list(): Toast[];
  dismiss(id: string): void;
  acknowledged(id: string): void;
  subscribe(listener: () => void): () => void;
}

function copy(t: Toast): Toast {
  return { id: t.id, tier: t.tier, at: t.at, gameNames: [...t.gameNames] };
}

export function createToastStore(): ToastStore {
  let toasts: Toast[] = [];
  return {
    add(n) {
      if (toasts.some((t) => t.id === n.reminderId)) return;
      toasts.push({ id: n.reminderId, tier: n.tier, at: n.at, gameNames: [...n.gameNames] });
    },
    list: () => toasts.map(copy),
    dismiss(id) {
      toasts = toasts.filter((t) => t.id !== id);
    },
    acknowledged() {
      // implemented in 8d
    },
    subscribe() {
      // implemented in 8e
      return () => undefined;
    },
  };
}
