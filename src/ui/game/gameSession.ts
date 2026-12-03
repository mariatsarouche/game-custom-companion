import type { DemoControls } from '../../ports/Platform';

/**
 * The link between the game overlay and the "Demo game" session. Opening starts the session only
 * when none is open yet; closing, or the page going away for good, stops it only if the game
 * started it. A game over never reaches this module, and a tab that merely turns hidden does not
 * either. A start or stop that throws is swallowed so the overlay can always close.
 */
export interface GameSessionOptions {
  demo: Pick<DemoControls, 'startGame' | 'stopGame'>;
  gameId: string;
  page: { onPageHide(listener: () => void): () => void };
}

export interface GameSession {
  /** `alreadyRunning` is true when the Demo game has an open session at the moment of the click. */
  open(alreadyRunning: boolean): void;
  close(): void;
  isOpen(): boolean;
  /** True while the overlay is open and the game itself started the session. */
  startedByGame(): boolean;
}

export function createGameSession({ demo, gameId, page }: GameSessionOptions): GameSession {
  let opened = false;
  let started = false;
  let unsubscribe: (() => void) | null = null;

  function attempt(action: () => void): void {
    try {
      action();
    } catch {
      // Fail soft: the overlay must still open and close.
    }
  }

  function open(alreadyRunning: boolean): void {
    if (opened) return;
    opened = true;
    started = !alreadyRunning;
    unsubscribe = page.onPageHide(close);
    if (started) attempt(() => demo.startGame(gameId));
  }

  function close(): void {
    if (!opened) return;
    opened = false;
    if (unsubscribe !== null) {
      unsubscribe();
      unsubscribe = null;
    }
    const owned = started;
    started = false;
    if (owned) attempt(() => demo.stopGame(gameId));
  }

  return { open, close, isOpen: () => opened, startedByGame: () => started };
}
