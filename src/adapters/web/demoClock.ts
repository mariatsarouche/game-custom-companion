import type { Ms } from '../../core/types';
import type { HoldableClock } from '../../ports/Platform';
import type { KeyValueStore } from './keyValueStore';

export const MAX_OFFSET_MS = 315_360_000_000;
export const OFFSET_KEY = 'gcc.offset';

function parseOffset(raw: string | null): number {
  if (raw === null) return 0;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 && n <= MAX_OFFSET_MS ? n : 0;
}

export function createDemoClock({
  realNow,
  store,
  key = OFFSET_KEY,
}: {
  realNow: () => Ms;
  store: KeyValueStore;
  key?: string;
}): HoldableClock {
  let offsetMs = 0;
  try {
    offsetMs = parseOffset(store.getItem(key));
  } catch {
    // storage unreadable: start from no offset
  }
  let heldRealMs: Ms | null = null;
  return {
    now: () => (heldRealMs ?? realNow()) + offsetMs,
    hold() {
      if (heldRealMs !== null) return () => {};
      heldRealMs = realNow();
      return () => {
        heldRealMs = null;
      };
    },
    advance(ms) {
      if (!Number.isInteger(ms) || ms <= 0 || offsetMs + ms > MAX_OFFSET_MS) return;
      offsetMs += ms;
      try {
        store.setItem(key, String(offsetMs));
      } catch {
        // storage unavailable: the offset still applies in memory
      }
    },
  };
}
