import type { Game } from '../../core/types';

export interface PresenceChange {
  started: string[];
  stopped: string[];
}

export interface PresenceTracker {
  /** Feed the latest process names and the current Library. Returns the game ids that started and stopped. */
  update(names: readonly string[], games: readonly Game[]): PresenceChange;
}

/** Lower case, trailing .exe removed. Used for both process names and executables. */
export function normalizeName(name: string): string {
  const lower = name.toLowerCase();
  return lower.endsWith('.exe') ? lower.slice(0, -4) : lower;
}

/**
 * Pure presence tracker (R5.2 to R5.4).
 * - A game matches when its executable equals a reported name after normalizeName.
 *   A game without an executable never matches.
 * - A matching game that is not running becomes started.
 * - A running game whose name is missing for `missingLimit` updates in a row becomes
 *   stopped. A reappearing name resets the count.
 * - A running game that is no longer in the Library is stopped at the next update.
 */
export function createPresenceTracker(missingLimit = 2): PresenceTracker {
  /** Running game id -> consecutive updates in which its name was missing. */
  const running = new Map<string, number>();

  return {
    update(names, games) {
      const present = new Set<string>();
      for (const name of names) present.add(normalizeName(name));

      const started: string[] = [];
      const stopped: string[] = [];
      const inLibrary = new Set<string>();

      for (const game of games) {
        if (inLibrary.has(game.id)) continue;
        inLibrary.add(game.id);
        const key = game.executable === undefined ? '' : normalizeName(game.executable);
        const matched = key !== '' && present.has(key);
        const misses = running.get(game.id);
        if (misses === undefined) {
          if (matched) {
            running.set(game.id, 0);
            started.push(game.id);
          }
        } else if (matched) {
          running.set(game.id, 0);
        } else if (misses + 1 >= missingLimit) {
          running.delete(game.id);
          stopped.push(game.id);
        } else {
          running.set(game.id, misses + 1);
        }
      }

      for (const id of [...running.keys()]) {
        if (!inLibrary.has(id)) {
          running.delete(id);
          stopped.push(id);
        }
      }

      return { started, stopped };
    },
  };
}
