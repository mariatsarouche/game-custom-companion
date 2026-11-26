import type { Ms, Tier } from '../core/types';

export interface ReminderNotification {
  reminderId: string; tier: Tier; at: Ms; gameNames: string[]; message?: string;
}

export interface Notifier { notify(n: ReminderNotification): void }
