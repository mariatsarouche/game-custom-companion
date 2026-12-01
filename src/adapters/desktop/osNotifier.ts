import type { Notifier, ReminderNotification } from '../../ports/Notifier';
// The ghost (src/ui/ghost/ghost.svg) rendered to a 256 x 256 PNG; Vite turns the import into the asset URL.
import ghostIconUrl from './ghost-icon-256.png';

/** The title of every operating-system notification: the app name, because Mint does not show it (D21). */
export const OS_NOTIFICATION_TITLE = 'Costume Companion';
/** The icon of every operating-system notification: the plain ghost. */
export const OS_NOTIFICATION_ICON: string = ghostIconUrl;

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
  new (title: string, options?: { body?: string; icon?: string }): OsNotificationHandle;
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
  /**
   * desktopBridge.showWindow: the main process shows, restores and focuses the window (D22). window.focus()
   * alone does not bring a hidden window back. Called after focusWindow on a click. Optional.
   */
  showWindow?: () => void;
}

/**
 * The title is the app name and the body is the reminder line (D21). Without a line (no character pack)
 * the body is the names of the running games.
 */
export function buildOsNotification(n: ReminderNotification): OsNotificationContent {
  return { title: OS_NOTIFICATION_TITLE, body: n.message ?? n.gameNames.join(', ') };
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
export function createOsNotifier({ inner, notification, hasFocus, focusWindow, showWindow }: OsNotifierDeps): Notifier {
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
        const shown = new notification(title, { body, icon: OS_NOTIFICATION_ICON });
        shown.onclick = () => {
          try {
            focusWindow();
          } catch {
            // Go on: showWindow below can still bring the window back.
          }
          try {
            showWindow?.();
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
