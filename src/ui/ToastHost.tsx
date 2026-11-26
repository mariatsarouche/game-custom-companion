import { useEffect, useMemo, useState } from 'react';
import { tierName } from './format';
import type { Shell } from './shell';
import { createToastActions } from './toastActions';
import type { Toast, ToastStore } from './toasts';

export interface ToastHostProps {
  shell: Pick<Shell, 'acknowledge'>;
  store: ToastStore;
}

export function ToastHost({ shell, store }: ToastHostProps) {
  const [toasts, setToasts] = useState<Toast[]>(() => store.list());
  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      setToasts(store.list());
    });
    return unsubscribe;
  }, [store]);
  const actions = useMemo(() => createToastActions({ shell, store }), [shell, store]);

  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((toast) => (
        <section key={toast.id} className="toast">
          <h2>{tierName(toast.tier)}</h2>
          {toast.message !== undefined && <p>{toast.message}</p>}
          <span className="toast-badge">Tier {toast.tier}</span>
          <p>{toast.gameNames.join(', ')}</p>
          <button type="button" onClick={() => actions.acknowledge(toast.id)}>
            I'm taking a break
          </button>
          <button type="button" onClick={() => actions.dismiss(toast.id)}>
            Dismiss
          </button>
        </section>
      ))}
    </div>
  );
}
