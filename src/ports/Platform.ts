import type { Clock, LocalTime } from '../core/types';
import type { Rng } from '../core/rng';
import type { AdvanceableClock } from '../core/engine';
import type { Storage } from './Storage';
import type { ProcessWatcher } from './ProcessWatcher';
import type { Notifier } from './Notifier';
import type { SoundPlayer } from './SoundPlayer';

/** Demo clock whose real-time part can be frozen while a fast-forward runs. */
export type HoldableClock = AdvanceableClock & { hold(): () => void };

export interface DemoControls {          // present only when capabilities.demoControls
  clock: HoldableClock;                  // the same object given to the engine
  startGame(gameId: string): void;
  stopGame(gameId: string): void;
  reset(): void;
}

export interface Platform {
  clock: Clock; rng: Rng; storage: Storage; localTime: LocalTime; ids: () => string;
  processWatcher: ProcessWatcher; notifier: Notifier; sound: SoundPlayer;
  demo?: DemoControls;
  capabilities: { realProcessDetection: boolean; demoControls: boolean };
}
