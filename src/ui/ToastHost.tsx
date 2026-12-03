import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Tier } from '../core/types';
import { Ghost } from './ghost/Ghost';
import type { Shell } from './shell';
import { createToastActions } from './toastActions';
import { toastView } from './toastView';
import type { Toast, ToastStore } from './toasts';

export interface ToastHostProps {
  shell: Pick<Shell, 'acknowledge'>;
  store: ToastStore;
  /** The pack accent for a tier. Toasts carry the presentation tier already, so it is looked up as given. */
  lookFor: (tier: Tier) => string;
  accessorySvg?: string;
  /** True while the Ghost jump overlay is open: the heading and the empty line are hidden, the toasts stay. */
  gameOpen?: boolean;
}

type ToastStyle = CSSProperties & Record<'--toast-accent', string>;

export function ToastHost({ shell, store, lookFor, accessorySvg, gameOpen }: ToastHostProps) {
  const [toasts, setToasts] = useState<Toast[]>(() => store.list());
  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      setToasts(store.list());
    });
    return unsubscribe;
  }, [store]);
  const actions = useMemo(() => createToastActions({ shell, store }), [shell, store]);

  return (
    <>
      {/* The heading and the empty line are outside the live region (it stays on the toast host). CSS shows them from 900 px. */}
      <aside className="toast-column" aria-label="Whispers" data-game-open={gameOpen === true ? '' : undefined}>
        <h2 className="toast-column-title">Whispers</h2>
        {toasts.length === 0 && <p className="toast-column-empty">Your ghost will whisper here when it's time for a break.</p>}
      </aside>
      <div className="toast-host" role="status" aria-live="polite">
        {toasts.map((toast) => {
          const view = toastView(toast, lookFor);
          const style: ToastStyle = { '--toast-accent': view.accent };
          return (
            <section key={toast.id} className="toast" style={style}>
              <div className="toast-avatar">
                <Ghost tier={toast.tier} crop="head" accessorySvg={accessorySvg} />
              </div>
              <div>
                <h2 className="toast-title">{view.tierName}</h2>
                <span className="toast-badge">{view.badge}</span>
                {view.message !== null && <p className="toast-line">{view.message}</p>}
                <p>{view.games}</p>
              </div>
              <div className="toast-actions">
                <button type="button" className="glass-button" onClick={() => actions.acknowledge(toast.id)}>
                  I'm taking a break
                </button>
                <button type="button" className="glass-button" onClick={() => actions.dismiss(toast.id)}>
                  Dismiss
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
