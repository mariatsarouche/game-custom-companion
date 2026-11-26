import type { Ms, Tier } from '../core/types';
import type { ReminderNotification } from '../ports/Notifier';

export interface Toast {
  id: string;
  tier: Tier;
  at: Ms;
  gameNames: string[];
  message?: string;
}

export interface ToastStore {
  add(n: ReminderNotification): void;
  list(): Toast[];
  dismiss(id: string): void;
  acknowledged(id: string): void;
  subscribe(listener: () => void): () => void;
}

function copy(t: Toast): Toast {
  const c: Toast = { id: t.id, tier: t.tier, at: t.at, gameNames: [...t.gameNames] };
  if (t.message !== undefined) c.message = t.message;
  return c;
}

export function createToastStore(): ToastStore {
  let toasts: Toast[] = [];
  const listeners = new Set<{ fn: () => void }>();

  function notify(): void {
    for (const l of [...listeners]) l.fn();
  }

  return {
    add(n) {
      if (toasts.some((t) => t.id === n.reminderId)) return;
      const toast: Toast = { id: n.reminderId, tier: n.tier, at: n.at, gameNames: [...n.gameNames] };
      if (n.message !== undefined) toast.message = n.message;
      toasts.push(toast);
      notify();
    },
    list: () => toasts.map(copy),
    dismiss(id) {
      if (!toasts.some((t) => t.id === id)) return;
      toasts = toasts.filter((t) => t.id !== id);
      notify();
    },
    acknowledged(id) {
      if (!toasts.some((t) => t.id === id)) return;
      toasts = toasts.filter((t) => t.id !== id);
      notify();
    },
    subscribe(listener) {
      const entry = { fn: listener };
      listeners.add(entry);
      return () => {
        listeners.delete(entry);
      };
    },
  };
}
