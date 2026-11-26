import { describe, expect, it, vi } from 'vitest';
import type { ReminderNotification } from '../../ports/Notifier';
import { createToastStore } from '../../ui/toasts';
import type { ToastStore } from '../../ui/toasts';
import { createToastNotifier } from './toastNotifier';

describe('createToastNotifier', () => {
  it('notify adds toast', () => {
    const store = createToastStore();
    createToastNotifier(store).notify({ reminderId: 'r1', tier: 1, at: 5, gameNames: ['G'] });
    expect(store.list()).toStrictEqual([{ id: 'r1', tier: 1, at: 5, gameNames: ['G'] }]);
  });

  it('notify keeps issue order', () => {
    const store = createToastStore();
    const notifier = createToastNotifier(store);
    notifier.notify({ reminderId: 'r2', tier: 0, at: 2, gameNames: [] });
    notifier.notify({ reminderId: 'r1', tier: 0, at: 1, gameNames: [] });
    expect(store.list().map((t) => t.id)).toEqual(['r2', 'r1']);
  });

  it('notifier uses only store.add', () => {
    const boom = (name: string) => () => {
      throw new Error(`${name} must not be called`);
    };
    const add = vi.fn<(n: ReminderNotification) => void>();
    const store: ToastStore = {
      add,
      list: boom('list'),
      dismiss: boom('dismiss'),
      acknowledged: boom('acknowledged'),
      subscribe: boom('subscribe'),
    };
    const n: ReminderNotification = { reminderId: 'r1', tier: 2, at: 9, gameNames: ['G'] };
    createToastNotifier(store).notify(n);
    expect(add).toHaveBeenCalledTimes(1);
    expect(add).toHaveBeenCalledWith(n);
    expect(createToastNotifier.length).toBe(1);
  });

  it('a notification with a message reaches store add unchanged', () => {
    const boom = (name: string) => () => {
      throw new Error(`${name} must not be called`);
    };
    const add = vi.fn<(n: ReminderNotification) => void>();
    const store: ToastStore = {
      add,
      list: boom('list'),
      dismiss: boom('dismiss'),
      acknowledged: boom('acknowledged'),
      subscribe: boom('subscribe'),
    };
    const n: ReminderNotification = {
      reminderId: 'r1', tier: 1, at: 1000, gameNames: ['Doom'], message: 'boo',
    };
    createToastNotifier(store).notify(n);
    expect(add).toHaveBeenCalledWith({
      reminderId: 'r1', tier: 1, at: 1000, gameNames: ['Doom'], message: 'boo',
    });
  });
});
