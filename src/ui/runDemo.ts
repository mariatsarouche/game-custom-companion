import type { Game } from '../core/types';
import type { Scheduler } from '../ports/Scheduler';


export type DemoStep =
  | { kind: 'stopStart' }
  | { kind: 'advance'; ms: number }
  | { kind: 'wait'; ms: number };

/**
 * The Run demo script. Under the default goals (120 min continuous) 90 minutes is tier 1 and
 * 120 minutes is tier 2, so the demo walks tiers 0, 1, 2 with a pause after each fast-forward.
 */
export function demoSteps(): readonly DemoStep[] {
  return [
    { kind: 'stopStart' },
    { kind: 'advance', ms: 5_400_000 },
    { kind: 'wait', ms: 3000 },
    { kind: 'advance', ms: 1_800_000 },
    { kind: 'wait', ms: 4000 },
  ];
}

export interface DemoActions {
  stopStart(): void;
  advance(ms: number): void;
}

export interface DemoCallbacks {
  /** Called before each action with the 1-based action number and the number of actions. Waits are not counted. */
  onStep(n: number, total: number): void;
  /** Called once after the last step. Never called after a cancel. */
  onDone(): void;
}

/**
 * Runs the steps in order. Actions run at once until the first wait; each wait is one setTimeout.
 * Returns cancel, which clears the pending timer and skips the rest without calling onDone.
 * Errors thrown by an action are not caught: they leave the run unfinished and onDone is not called.
 */
export function runDemo(
  steps: readonly DemoStep[],
  scheduler: Pick<Scheduler, 'setTimeout' | 'clearTimeout'>,
  actions: DemoActions,
  callbacks: DemoCallbacks,
): () => void {
  const total = steps.filter((step) => step.kind !== 'wait').length;
  let state: 'running' | 'done' | 'cancelled' = 'running';
  let index = 0;
  let actionNumber = 0;
  let pending: { handle: unknown } | null = null;

  function next(): void {
    while (state === 'running') {
      const step = steps[index];
      if (step === undefined) {
        state = 'done';
        callbacks.onDone();
        return;
      }
      index += 1;
      if (step.kind === 'wait') {
        const timer: { handle: unknown } = { handle: undefined };
        pending = timer;
        timer.handle = scheduler.setTimeout(() => {
          if (pending === timer) pending = null;
          next();
        }, step.ms);
        return;
      }
      actionNumber += 1;
      callbacks.onStep(actionNumber, total);
      if (step.kind === 'stopStart') actions.stopStart();
      else actions.advance(step.ms);
    }
  }

  next();

  return () => {
    if (state !== 'running') return;
    state = 'cancelled';
    if (pending !== null) {
      scheduler.clearTimeout(pending.handle);
      pending = null;
    }
  };
}

/** The id of the active game named exactly "Demo game" (case-sensitive), or null. Removed games are skipped. */
export function demoGameId(games: readonly Game[]): string | null {
  const found = games.find((game) => game.removedAt === undefined && game.name === 'Demo game');
  return found === undefined ? null : found.id;
}
