import { useEffect, useRef, useState } from 'react';
import type { Scheduler } from '../../ports/Scheduler';
import { createCostumeSwap } from './costumeSwap';
import type { CostumeSwap, SwapPhase, SwapState } from './costumeSwap';

/** True when the visitor asked for less motion. No matchMedia (a test, an old browser) counts as no preference. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The accessory to draw on the room ghost, and the step of the costume change. The accessory lags the pack by
 * the first half of the animation, so the old hat stays until the ghost is invisible. Reduced motion: no lag.
 */
export function useCostumeSwap(
  scheduler: Scheduler,
  characterId: string | null,
  accessorySvg: string | undefined,
): { accessory: string | undefined; phase: SwapPhase | null } {
  const [state, setState] = useState<SwapState>({ phase: null, accessory: accessorySvg });
  const swap = useRef<CostumeSwap | null>(null);
  if (swap.current === null) {
    // The character on the page at the first render is recorded, so a load or reload never animates.
    swap.current = createCostumeSwap(scheduler, setState, { characterId, accessory: accessorySvg });
  }
  useEffect(() => {
    swap.current?.update(characterId, accessorySvg, prefersReducedMotion());
  }, [characterId, accessorySvg]);
  useEffect(() => () => swap.current?.dispose(), []);
  const reduced = prefersReducedMotion();
  return { accessory: reduced ? accessorySvg : state.accessory, phase: reduced ? null : state.phase };
}
