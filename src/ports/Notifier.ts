import type { Ms, Tier } from '../core/types';

export interface ReminderNotification {
  reminderId: string; tier: Tier; at: Ms; gameNames: string[];
}

export interface Notifier { notify(n: ReminderNotification): void }
