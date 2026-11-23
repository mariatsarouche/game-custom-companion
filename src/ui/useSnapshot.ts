import { useEffect, useState } from 'react';
import type { Engine } from '../core/engine';
import type { Snapshot } from '../core/types';
import type { Scheduler } from '../ports/Scheduler';
import type { Shell } from './shell';
import { createThrottle } from './throttle';

const THROTTLE_MS = 250;

export function connectSnapshot(
  engine: Pick<Engine, 'subscribe'>,
  shell: Pick<Shell, 'onTierChanged'>,
  scheduler: Scheduler,
  onSnapshot: (snapshot: Snapshot) => void,
): () => void {
  let disposed = false;
  const throttle = createThrottle(
    (snapshot: Snapshot) => {
      if (!disposed) onSnapshot(snapshot);
    },
    THROTTLE_MS,
    scheduler,
  );
  const unsubscribeEngine = engine.subscribe((snapshot) => {
    if (!disposed) throttle.call(snapshot);
  });
  const unsubscribeTier = shell.onTierChanged(() => {
    if (!disposed) throttle.flush();
  });
  return () => {
    disposed = true;
    unsubscribeEngine();
    unsubscribeTier();
  };
}

export function useSnapshot(
  engine: Pick<Engine, 'getSnapshot' | 'subscribe'>,
  shell: Pick<Shell, 'onTierChanged'>,
  scheduler: Scheduler,
): Snapshot {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => engine.getSnapshot());
  useEffect(() => {
    return connectSnapshot(engine, shell, scheduler, setSnapshot);
  }, [engine, shell, scheduler]);
  return snapshot;
}
