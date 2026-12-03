import type { Scheduler } from '../../ports/Scheduler';

/** The steps of the costume change on the room ghost, in order. null means no change is running. */
export type SwapPhase = 'rise' | 'out' | 'hidden' | 'in';

export interface SwapState {
  phase: SwapPhase | null;
  /** The accessory svg text on show. It changes only while the ghost is hidden. */
  accessory: string | undefined;
}

/** Milliseconds: rise and lean, fly out, hidden, fly back in and settle. About 600 in all. */
export const RISE_MS = 120;
export const OUT_MS = 200;
export const HIDDEN_MS = 80;
export const IN_MS = 200;
/** When each step starts, counted from the change. The accessory swaps at SWAP_AT, when the ghost is invisible. */
export const OUT_AT = RISE_MS;
export const SWAP_AT = RISE_MS + OUT_MS;
export const IN_AT = SWAP_AT + HIDDEN_MS;
export const DONE_AT = IN_AT + IN_MS;

export interface CostumeSwap {
  /**
   * The active character and its accessory, as of now. The first call only records them (a load or reload
   * never animates). A later call with another character id starts the change, or restarts it from the top
   * when one is running; the accessory shown at the midpoint is always the latest one given. With reduced
   * motion the accessory swaps at once and no phase is shown.
   */
  update(characterId: string | null, accessory: string | undefined, reducedMotion: boolean): void;
  /** Stops the timers. The state stays as it is. */
  dispose(): void;
  state(): SwapState;
}

/**
 * initial: the character and accessory already on the page when the controller is made (a load). Without it the
 * first update call records them.
 */
export function createCostumeSwap(
  scheduler: Scheduler,
  onState: (state: SwapState) => void,
  initial?: { characterId: string | null; accessory: string | undefined },
): CostumeSwap {
  let state: SwapState = { phase: null, accessory: initial?.accessory };
  let started = initial !== undefined;
  let currentId: string | null = initial?.characterId ?? null;
  let latest: string | undefined = initial?.accessory;
  let handles: unknown[] = [];

  const emit = (next: SwapState): void => {
    state = next;
    onState(next);
  };
  const clear = (): void => {
    for (const handle of handles) scheduler.clearTimeout(handle);
    handles = [];
  };
  const at = (ms: number, fn: () => void): void => {
    handles.push(scheduler.setTimeout(fn, ms));
  };

  return {
    update(characterId, accessory, reducedMotion) {
      latest = accessory;
      if (!started) {
        started = true;
        currentId = characterId;
        emit({ phase: null, accessory });
        return;
      }
      if (characterId === currentId) {
        // Same character: no change to show. A new accessory text waits for the midpoint when one is running.
        if (state.phase === null && state.accessory !== accessory) emit({ phase: null, accessory });
        return;
      }
      currentId = characterId;
      clear();
      if (reducedMotion) {
        emit({ phase: null, accessory });
        return;
      }
      emit({ phase: 'rise', accessory: state.accessory });
      at(OUT_AT, () => emit({ phase: 'out', accessory: state.accessory }));
      at(SWAP_AT, () => emit({ phase: 'hidden', accessory: latest }));
      at(IN_AT, () => emit({ phase: 'in', accessory: state.accessory }));
      at(DONE_AT, () => {
        handles = [];
        emit({ phase: null, accessory: state.accessory });
      });
    },
    dispose: clear,
    state: () => state,
  };
}
