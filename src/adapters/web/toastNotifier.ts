import type { Notifier } from '../../ports/Notifier';
import type { ToastStore } from '../../ui/toasts';

export function createToastNotifier(store: ToastStore): Notifier {
  return {
    notify(n) {
      store.add(n);
    },
  };
}
