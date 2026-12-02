import type { OutgoingEvent } from '../../core/types';

/** The part of the log store this helper reads. */
export interface WarningSource {
  list(): OutgoingEvent[];
  subscribe(listener: () => void): () => void;
}

/**
 * Writes every Warning of the log to `warn` (console.warn in the desktop entry), once each: the ones
 * already in the log, then each new one. The desktop page has no Demo card, so without this a warning
 * such as SOUND_FAILED or STORAGE_FALLBACK would not be visible anywhere; with it, it shows in the
 * devtools console. Returns the unsubscribe function.
 */
export function forwardWarnings(log: WarningSource, warn: (message: string) => void): () => void {
  const seen = new WeakSet<object>();
  const flush = (): void => {
    for (const entry of log.list()) {
      if (seen.has(entry)) continue;
      seen.add(entry);
      if (entry.type === 'Warning') warn(`[Costume Companion] ${entry.code}: ${entry.message}`);
    }
  };
  flush();
  return log.subscribe(flush);
}
