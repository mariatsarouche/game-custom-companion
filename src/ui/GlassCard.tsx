import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Scheduler } from '../ports/Scheduler';
import { createSavedFlag, motionAllowed, savedFadeMs } from './forms';
import type { SavedState } from './forms';

export interface GlassCardProps {
  title: string;
  defaultOpen: boolean;
  children: ReactNode;
}

/**
 * One collapsible glass card, built on details and summary so the keyboard and screen readers work.
 * The open attribute comes from defaultOpen only. There is no state and nothing is saved, so React
 * does not reset the user's choice and a reload starts from defaultOpen again.
 */
export function GlassCard({ title, defaultOpen, children }: GlassCardProps) {
  return (
    <details className="glass-card" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="glass-card-body">{children}</div>
    </details>
  );
}
/**
 * A small status next to a Save button (the text defaults to "Saved ✓"; Library Add passes "Added ✓"). It is always in the page (so a screen reader announces the change)
 * and empty when idle. Each time `saves` goes up it shows "Saved ✓" for about two seconds (`ms` changes that wait, read when the
 * note flashes), fades out over
 * 300 ms (the text stays until the fade ends; under reduced motion it goes at once), and then clears. The
 * time comes from the scheduler; a pending step is cancelled when the card goes away or saves again.
 * An optional `action` adds a button (Library Remove: Undo) that is there while the note is shown or fading.
 */
export function SavedNote({
  scheduler,
  saves,
  text = 'Saved ✓',
  ms,
  action,
}: {
  scheduler: Scheduler;
  saves: number;
  text?: string;
  ms?: number;
  action?: { label: string; onClick: () => void };
}) {
  const [state, setState] = useState<SavedState>('idle');
  const holdMs = useRef(ms);
  // Runs before the effect below on every render, so the flash reads the current wait.
  useEffect(() => {
    holdMs.current = ms;
  });
  useEffect(() => {
    if (saves === 0) return undefined;
    const flag = createSavedFlag(scheduler, setState, () => savedFadeMs(motionAllowed()), holdMs.current);
    flag.flash();
    return () => flag.dispose();
  }, [saves, scheduler]);
  return (
    <>
      <span role="status" className="saved-note" data-visible={state === 'visible' ? 'true' : 'false'}>
        {state === 'idle' ? '' : text}
      </span>
      {action !== undefined && state !== 'idle' && (
        <button type="button" className="glass-button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </>
  );
}
