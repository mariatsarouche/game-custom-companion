import { describe, expect, it } from 'vitest';
import { createWebLocalTime } from './webLocalTime';

// The app tsconfig has no Node types, so reach `process` through a typed cast to pin the time zone.
(globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env.TZ =
  'Europe/Helsinki';

// Helsinki in July is EEST (UTC+3). Literals computed independently with Python zoneinfo.
const JUL_01_MIDNIGHT = 1_782_853_200_000;
const JUN_30_MIDNIGHT = 1_782_766_800_000;
const JUL_01_NOON = 1_782_896_400_000;

describe('createWebLocalTime dayStart', () => {
  it('TZ guard', () => {
    expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(-180);
  });

  it('dayStart midday', () => {
    expect(createWebLocalTime().dayStart(JUL_01_NOON)).toBe(JUL_01_MIDNIGHT);
  });

  it('dayStart at midnight', () => {
    expect(createWebLocalTime().dayStart(JUL_01_MIDNIGHT)).toBe(JUL_01_MIDNIGHT);
  });

  it('dayStart 1 ms before midnight', () => {
    expect(createWebLocalTime().dayStart(JUL_01_MIDNIGHT - 1)).toBe(JUN_30_MIDNIGHT);
  });
});

describe('createWebLocalTime weekStart', () => {
  // Mondays at local midnight, and Wednesday 2026-07-01 12:00 (JUL_01_NOON).
  const MON_JUN_29 = 1_782_680_400_000;
  const MON_JUL_06 = 1_783_285_200_000;

  it('weekStart Monday midnight', () => {
    expect(createWebLocalTime().weekStart(MON_JUN_29)).toBe(MON_JUN_29);
  });

  it('weekStart Sunday to Monday', () => {
    const lt = createWebLocalTime();
    expect(lt.weekStart(MON_JUL_06 - 1)).toBe(MON_JUN_29);
    expect(lt.weekStart(MON_JUL_06)).toBe(MON_JUL_06);
  });

  it('weekStart midweek', () => {
    expect(createWebLocalTime().weekStart(JUL_01_NOON)).toBe(MON_JUN_29);
  });
});

describe('createWebLocalTime across daylight-saving changes (Europe/Helsinki)', () => {
  // Spring forward Sun 2026-03-29 (23 h day), fall back Sun 2026-10-25 (25 h day).
  // Literals computed independently with Python zoneinfo.
  const SPRING_MIDNIGHT = 1_774_735_200_000;
  const SPRING_NOON = 1_774_774_800_000;
  const SPRING_NEXT_MIDNIGHT = 1_774_818_000_000; // Monday 2026-03-30
  const SPRING_MONDAY = 1_774_216_800_000; // Monday 2026-03-23
  const FALL_MIDNIGHT = 1_792_875_600_000;
  const FALL_NEXT_MIDNIGHT = 1_792_965_600_000; // Monday 2026-10-26
  const FALL_MONDAY = 1_792_357_200_000; // Monday 2026-10-19

  it('dayStart spring forward day', () => {
    const lt = createWebLocalTime();
    expect(lt.dayStart(SPRING_NOON)).toBe(SPRING_MIDNIGHT);
    expect(lt.dayStart(SPRING_NEXT_MIDNIGHT - 1)).toBe(SPRING_MIDNIGHT);
    expect(lt.dayStart(SPRING_NEXT_MIDNIGHT)).toBe(SPRING_NEXT_MIDNIGHT);
  });

  it('dayStart fall back day', () => {
    const lt = createWebLocalTime();
    expect(lt.dayStart(FALL_NEXT_MIDNIGHT - 1)).toBe(FALL_MIDNIGHT);
    expect(lt.dayStart(FALL_NEXT_MIDNIGHT)).toBe(FALL_NEXT_MIDNIGHT);
  });

  it('weekStart across DST changes', () => {
    const lt = createWebLocalTime();
    expect(lt.weekStart(SPRING_NOON)).toBe(SPRING_MONDAY);
    expect(lt.weekStart(SPRING_NEXT_MIDNIGHT - 1)).toBe(SPRING_MONDAY);
    expect(lt.weekStart(SPRING_NEXT_MIDNIGHT)).toBe(SPRING_NEXT_MIDNIGHT);
    expect(lt.weekStart(FALL_NEXT_MIDNIGHT - 1)).toBe(FALL_MONDAY);
    expect(lt.weekStart(FALL_NEXT_MIDNIGHT)).toBe(FALL_NEXT_MIDNIGHT);
  });
});
