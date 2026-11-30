import type { Notifier, ReminderNotification } from '../../ports/Notifier';
import { tierName } from '../../ui/format';

/** What an operating-system notification shows. */
export interface OsNotificationContent {
  title: string;
  body: string;
}

/** The part of a Notification object this adapter uses. */
export interface OsNotificationHandle {
  onclick: ((...args: never[]) => unknown) | null;
}

/** The part of the browser Notification constructor this adapter uses. Injected so tests need no browser. */
export interface OsNotificationCtor {
  new (title: string, options?: { body?: string }): OsNotificationHandle;
  readonly permission: string;
  requestPermission(): Promise<string>;
}

export interface OsNotifierDeps {
  /** The notifier that shows the in-page toast. It always runs first. */
  inner: Notifier;
  /** window.Notification. Without it only the toast shows. */
  notification: OsNotificationCtor | undefined;
  /** document.hasFocus(): true when the window is focused. */
  hasFocus: () => boolean;
  /** Brings the window forward (window.focus()). Called when the user clicks the notification. */
  focusWindow: () => void;
}

/**
 * The title is the tier name (the same tierName the toast shows) and the body is the reminder line.
 * Without a line (no character pack) the body is the names of the running games.
 */
export function buildOsNotification(n: ReminderNotification): OsNotificationContent {
  return { title: tierName(n.tier), body: n.message ?? n.gameNames.join(', ') };
}

/**
 * Wraps the notifier that shows the in-page toast (R6).
 * - The toast always shows (the inner notifier runs first).
 * - When the window is not focused and the permission is granted, an operating-system notification
 *   shows as well. When the window is focused, only the toast shows.
 * - Clicking the notification focuses the window.
 * - A denied permission, a missing Notification or any error leaves only the toast.
 * Permission is requested once, when the notifier is created and the permission is still undecided.
 * Muted and "notifications enabled" are handled before this point (the shell and the engine).
 */
export function createOsNotifier({ inner, notification, hasFocus, focusWindow }: OsNotifierDeps): Notifier {
  if (notification !== undefined && notification.permission === 'default') {
    try {
      notification.requestPermission().catch(() => {});
    } catch {
      // A failed request leaves only the toast.
    }
  }

  return {
    notify(n) {
      inner.notify(n);
      if (notification === undefined) return;
      try {
        if (hasFocus()) return;
        if (notification.permission !== 'granted') return;
        const { title, body } = buildOsNotification(n);
        const shown = new notification(title, { body });
        shown.onclick = () => {
          try {
            focusWindow();
          } catch {
            // Nothing else to do: the window stays as it is.
          }
        };
      } catch {
        // A failed notification never blocks the toast, which has already been shown.
      }
    },
  };
}
