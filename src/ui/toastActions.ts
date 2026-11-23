import type { Shell } from './shell';
import type { ToastStore } from './toasts';

export interface ToastActionsDeps {
  shell: Pick<Shell, 'acknowledge'>;
  store: Pick<ToastStore, 'acknowledged' | 'dismiss'>;
}

export interface ToastActions {
  acknowledge(id: string): void;
  dismiss(id: string): void;
}

export function createToastActions(deps: ToastActionsDeps): ToastActions {
  const { shell, store } = deps;
  return {
    acknowledge(id) {
      shell.acknowledge(id);
      store.acknowledged(id);
    },
    dismiss(id) {
      store.dismiss(id);
    },
  };
}
