import type { LocalTime, Ms, Storage } from './types';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * Pure fixed-offset LocalTime for tests (no Date, no timezone database).
 * `offsetMinutes` is the local offset from UTC (e.g. +120 for UTC+2).
 * Weeks start Monday; 1970-01-01 was a Thursday, so Monday = 0 gives ((d + 3) mod 7).
 */
export function fixedOffsetLocalTime(offsetMinutes: number): LocalTime {
  const offset = offsetMinutes * MS_PER_MINUTE;
  const localDay = (t: Ms): number => Math.floor((t + offset) / MS_PER_DAY);
  return {
    dayStart: (t) => localDay(t) * MS_PER_DAY - offset,
    weekStart: (t) => {
      const d = localDay(t);
      const weekday = (((d + 3) % 7) + 7) % 7;
      return (d - weekday) * MS_PER_DAY - offset;
    },
  };
}

/** Which operations of a memory storage should reject. Each switch is independent. */
export interface MemoryStorageFailures {
  load: boolean;
  save: boolean;
  backup: boolean;
}

/** In-memory Storage for tests, with failure injection and inspection of what it holds. */
export interface MemoryStorage extends Storage {
  /** Set a switch to true to make that operation reject without changing anything. */
  failures: MemoryStorageFailures;
  /** The main document as currently stored, or null if nothing was saved. */
  stored(): string | null;
  /** Every backup, oldest first. Kept apart from the main document. */
  backups(): string[];
}

/** `initial` is the main document the storage starts with (null: nothing saved yet). */
export function createMemoryStorage(initial: string | null = null): MemoryStorage {
  let main: string | null = initial;
  const kept: string[] = [];
  const failures: MemoryStorageFailures = { load: false, save: false, backup: false };
  return {
    failures,
    stored: () => main,
    backups: () => [...kept],
    load: () => (failures.load ? Promise.reject(new Error('load failed')) : Promise.resolve(main)),
    save: (data: string) => {
      if (failures.save) return Promise.reject(new Error('save failed'));
      main = data;
      return Promise.resolve();
    },
    backup: (data: string) => {
      if (failures.backup) return Promise.reject(new Error('backup failed'));
      kept.push(data);
      return Promise.resolve();
    },
  };
}
