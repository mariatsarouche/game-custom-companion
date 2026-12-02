import { SeededRng } from '../../core/rng';
import type { Rng } from '../../core/rng';
import { createGame } from './jumpGame';
import type { GameState } from './jumpGame';

export interface Round {
  state: GameState;
  /** Obstacles. */
  rng: SeededRng;
  /** Wind streaks: their own sequence, so they never change the obstacles. */
  streakRng: SeededRng;
}

/**
 * A new round: a fresh game from a fresh seed. Reduced motion is asked at this moment, so a change of
 * the setting between two rounds shows in the second one. `motionAllowed` is the page's
 * (prefers-reduced-motion: no-preference) test.
 */
export function startRound(seedSource: Rng, motionAllowed: () => boolean): Round {
  return {
    state: createGame({ reduced: !motionAllowed() }),
    rng: new SeededRng(Math.floor(seedSource.next() * 4294967296)),
    streakRng: new SeededRng(Math.floor(seedSource.next() * 4294967296)),
  };
}
