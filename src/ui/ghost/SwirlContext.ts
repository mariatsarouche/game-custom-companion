import { createContext } from 'react';
import type { SwapPhase } from '../theme/costumeSwap';

/** The step of the costume change, read by the room ghost (crop 'full') only. null: not changing. */
export const SwirlContext = createContext<SwapPhase | null>(null);
