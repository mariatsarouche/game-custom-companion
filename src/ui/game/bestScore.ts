/**
 * The optional best score. It lives under its own key, outside the app's saved data. Every
 * failure (no storage, full storage, a value that is not a whole number from 0 up) leaves the
 * best at 0 or unchanged and never throws.
 */
export const BEST_SCORE_KEY = 'costume-companion.ghost-jump.best';

export interface ScoreKeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface BestStore {
  /** The stored best, or 0. */
  get(): number;
  /** Stores the score when it beats the best. Returns the best after the call. */
  submit(score: number): number;
}

export function createBestStore(kv: ScoreKeyValue): BestStore {
  function get(): number {
    let raw: string | null;
    try {
      raw = kv.getItem(BEST_SCORE_KEY);
    } catch {
      return 0;
    }
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return 0;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : 0;
  }

  function submit(score: number): number {
    const best = get();
    if (!Number.isSafeInteger(score) || score <= best) return best;
    try {
      kv.setItem(BEST_SCORE_KEY, String(score));
    } catch {
      // Fail soft: the score still shows for this round.
    }
    return score;
  }

  return { get, submit };
}
