import { DEFAULT_GOALS } from '../../src/core/goals';
import { DEFAULT_CHARACTER_ID } from '../../src/core/themes';
import type { Goals } from '../../src/core/types';
import { DEFAULT_IDLE_MINUTES } from './activity';

export const SETTINGS_SECTION = 'costumeCompanion';
export const SCARE_LEVELS = ['mild', 'intense'] as const;
export type ScareLevel = (typeof SCARE_LEVELS)[number];
export const DEFAULT_SCARE_LEVEL: ScareLevel = 'intense';
export const MIN_IDLE_MINUTES = 1;
export const MAX_IDLE_MINUTES = 60;

/** The part of vscode.WorkspaceConfiguration we read. */
export interface ConfigReader {
  get<T>(key: string): T | undefined;
}

export interface Settings {
  costume: string;
  goals: Goals;
  scareLevel: ScareLevel;
  /** Minutes without activity after which counting pauses (1 to 60). */
  idleMinutes: number;
  /** Valid hex override or null. */
  colour: string | null;
  /** Pack ids for the engine: the costume, then the scare level modifier. */
  packIds: [string, ScareLevel];
}

const HEX_COLOUR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isHexColour(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOUR.test(value);
}

function positiveInteger(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback;
}

function idleMinutesOf(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_IDLE_MINUTES && value <= MAX_IDLE_MINUTES
    ? value
    : DEFAULT_IDLE_MINUTES;
}

/**
 * Turns raw configuration into valid settings. Every field falls back to its default on its own,
 * so one bad value never blocks the others. Unknown costumes fall back to the default costume.
 */
export function resolveSettings(config: ConfigReader, availableCostumes: readonly string[]): Settings {
  const costumeRaw = config.get<unknown>('costume');
  const costume =
    typeof costumeRaw === 'string' && availableCostumes.includes(costumeRaw) ? costumeRaw : DEFAULT_CHARACTER_ID;
  const scareRaw = config.get<unknown>('scareLevel');
  const scareLevel = SCARE_LEVELS.find((level) => level === scareRaw) ?? DEFAULT_SCARE_LEVEL;
  const colourRaw = config.get<unknown>('colour');
  return {
    costume,
    goals: {
      dailyLimitMinutes: positiveInteger(config.get<unknown>('dailyLimit'), DEFAULT_GOALS.dailyLimitMinutes),
      maxContinuousMinutes: positiveInteger(config.get<unknown>('maxContinuous'), DEFAULT_GOALS.maxContinuousMinutes),
      breakMinutes: positiveInteger(config.get<unknown>('breakLength'), DEFAULT_GOALS.breakMinutes),
    },
    scareLevel,
    idleMinutes: idleMinutesOf(config.get<unknown>('idleMinutes')),
    colour: isHexColour(colourRaw) ? colourRaw : null,
    packIds: [costume, scareLevel],
  };
}
