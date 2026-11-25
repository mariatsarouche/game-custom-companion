import type { Rng } from './rng';
import { effectiveTier, type CharacterPack, type ModifierPack, type PoolName } from './themes';
import type { Tier } from './types';

const PLACEHOLDER = /\{(game|minutes)\}/g;
const NO_GAME_TEXT = 'your game';
const MAX_MINUTES = 999_999;
const RECENT_WINDOW = 4; // a line is not picked again until this many other lines were shown

/** Trimmed, non-blank names in order. Duplicates are kept. */
function usableNames(gameNames: readonly string[]): string[] {
  return gameNames.map((name) => name.trim()).filter((name) => name !== '');
}

/** "A", "A and B", "A, B and C"; "your game" when there is no usable name. */
function joinNames(names: readonly string[]): string {
  if (names.length === 0) return NO_GAME_TEXT;
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Whole minutes as text. NaN, negative and infinite values give 0. Capped at 999999. */
function minutesText(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '0';
  return String(Math.min(MAX_MINUTES, Math.floor(minutes)));
}

/**
 * Replaces {game} and {minutes} in one pass, so inserted text is never scanned again.
 * Minutes are rounded down, never negative, and capped.
 */
export function fillLine(line: string, values: { gameNames: readonly string[]; minutes: number }): string {
  const game = joinNames(usableNames(values.gameNames));
  const minutes = minutesText(values.minutes);
  return line.replace(PLACEHOLDER, (_match, token: string) => (token === 'game' ? game : minutes));
}

/**
 * Picks a line index of a pool, avoiding the last picks of the same pool. history holds the
 * latest picked indices (at most 4). A pool smaller than 5 lines uses a window of size - 1,
 * so a candidate always exists. An invalid size (not a non-negative integer) or 0 gives a null index.
 */
export function pickLine(
  history: readonly number[],
  size: number,
  rng: Rng,
): { index: number | null; history: readonly number[] } {
  if (!Number.isInteger(size) || size <= 0) return { index: null, history };
  const window = Math.min(RECENT_WINDOW, size - 1);
  const valid = history.filter((entry) => Number.isInteger(entry) && entry >= 0 && entry < size);
  const recent = new Set(valid.slice(Math.max(0, valid.length - window)));
  const candidates: number[] = [];
  for (let index = 0; index < size; index += 1) {
    if (!recent.has(index)) candidates.push(index);
  }
  // A value that is not below 1 picks the last candidate; negative and NaN values pick the first.
  const unit = rng.next();
  const position = Number.isNaN(unit) || unit < 0 ? 0 : Math.min(candidates.length - 1, Math.floor(unit * candidates.length));
  const index = candidates[position];
  return { index, history: [...history, index].slice(-RECENT_WINDOW) };
}

/** The last picked indices of each line pool. Lives in memory only. */
export type LineState = Record<PoolName, readonly number[]>;

export const EMPTY_LINE_STATE: LineState = Object.freeze({ tier0: [], tier1: [], tier2: [], welcomeBack: [] });

export interface ComposeInput {
  character: CharacterPack;
  modifier: ModifierPack;
  tier: Tier;
  state: LineState;
  rng: Rng;
  gameNames: readonly string[];
  minutes: number;
}

export interface ComposeResult {
  tier: Tier; // the effective tier
  message: string | null;
  state: LineState;
}

/** Only tier 1 and tier 2 have a line pool; tier 0 shows no line. */
function poolFor(tier: Tier): PoolName | null {
  if (tier === 1) return 'tier1';
  if (tier === 2) return 'tier2';
  return null;
}

/**
 * Chooses and fills the line for a reminder. The tier is capped by the modifier ceiling and
 * the line comes from the pool of that effective tier. No pool, an empty pool or tier 0 gives
 * a null message and the same state.
 */
export function composeReminder(input: ComposeInput): ComposeResult {
  const tier = effectiveTier(input.tier, input.modifier);
  const poolName = poolFor(tier);
  const pool = poolName === null ? undefined : input.character.lines[poolName];
  if (poolName === null || pool === undefined || pool.length === 0) {
    return { tier, message: null, state: input.state };
  }
  const picked = pickLine(input.state[poolName], pool.length, input.rng);
  if (picked.index === null) return { tier, message: null, state: input.state };
  return {
    tier,
    message: fillLine(pool[picked.index], { gameNames: input.gameNames, minutes: input.minutes }),
    state: { ...input.state, [poolName]: picked.history },
  };
}
