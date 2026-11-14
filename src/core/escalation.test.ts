import { describe, it, expect } from 'vitest';
import { ESCALATION_CONFIG, computeTier } from './escalation';
import type { Goals } from './types';

const GOALS: Goals = { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 };

describe('ESCALATION_CONFIG (R8.1)', () => {
  it('equals the design values', () => {
    expect(ESCALATION_CONFIG).toEqual({
      tier1Ratio: 0.75,
      tier2Ratio: 1.0,
      ignoreBumpAt: 2,
      maxTier: 2,
    });
  });
});

describe('computeTier, continuous axis (R8.1, R8.2)', () => {
  const tier = (continuousMinutes: number, goals: Goals = GOALS) =>
    computeTier({ continuousMinutes, todayMinutes: 0, ignoredReminders: 0 }, goals);

  it('just below 75% gives 0', () => {
    expect(tier(89.99)).toBe(0);
  });
  it('exactly 75% gives 1', () => {
    expect(tier(90)).toBe(1);
  });
  it('just below 100% gives 1', () => {
    expect(tier(119.99)).toBe(1);
  });
  it('exactly 100% gives 2', () => {
    expect(tier(120)).toBe(2);
  });
  it('fractional minutes land exactly on 75% and 100%', () => {
    const goals: Goals = { dailyLimitMinutes: 240, maxContinuousMinutes: 90, breakMinutes: 10 };
    expect(tier(67.49, goals)).toBe(0);
    expect(tier(67.5, goals)).toBe(1);
    expect(tier(89.5, goals)).toBe(1);
    expect(tier(90, goals)).toBe(2);
  });
});

describe('computeTier, daily axis (R8.1, R8.2)', () => {
  const tier = (todayMinutes: number) =>
    computeTier({ continuousMinutes: 0, todayMinutes, ignoredReminders: 0 }, GOALS);

  it('just below 75% gives 0', () => {
    expect(tier(179.99)).toBe(0);
  });
  it('exactly 75% gives 1', () => {
    expect(tier(180)).toBe(1);
  });
  it('just below 100% gives 1', () => {
    expect(tier(239.99)).toBe(1);
  });
  it('exactly 100% gives 2', () => {
    expect(tier(240)).toBe(2);
  });
});

describe('computeTier, ignored-reminder bump (R8.4)', () => {
  const tier = (continuousMinutes: number, ignoredReminders: number) =>
    computeTier({ continuousMinutes, todayMinutes: 0, ignoredReminders }, GOALS);

  it('ignoredReminders >= 2 raises tier 1 to 2', () => {
    expect(tier(90, 2)).toBe(2);
    expect(tier(119.99, 2)).toBe(2);
    expect(tier(90, 3)).toBe(2);
  });
  it('ignoredReminders = 1 does not bump tier 1', () => {
    expect(tier(90, 1)).toBe(1);
  });
  it('does not bump tier 0, even with a large count', () => {
    expect(tier(89.99, 0)).toBe(0);
    expect(tier(89.99, 1)).toBe(0);
    expect(tier(89.99, 2)).toBe(0);
    expect(tier(0, 1000)).toBe(0);
  });
  it('tier 2 stays 2 with a large count', () => {
    expect(tier(120, 2)).toBe(2);
    expect(tier(120, 1000)).toBe(2);
    expect(tier(500, 1000)).toBe(2);
  });
});

describe('computeTier, max of the two ratios (R8.2)', () => {
  it('uses the continuous ratio when it is larger', () => {
    // continuous 108/120 = 0.9 (tier 1), daily 60/240 = 0.25 (tier 0)
    expect(computeTier({ continuousMinutes: 108, todayMinutes: 60, ignoredReminders: 0 }, GOALS)).toBe(1);
    // continuous 120/120 = 1.0 (tier 2), daily 180/240 = 0.75 (tier 1)
    expect(computeTier({ continuousMinutes: 120, todayMinutes: 180, ignoredReminders: 0 }, GOALS)).toBe(2);
  });
  it('uses the daily ratio when it is larger', () => {
    // daily 216/240 = 0.9 (tier 1), continuous 12/120 = 0.1 (tier 0)
    expect(computeTier({ continuousMinutes: 12, todayMinutes: 216, ignoredReminders: 0 }, GOALS)).toBe(1);
    // daily 240/240 = 1.0 (tier 2), continuous 90/120 = 0.75 (tier 1)
    expect(computeTier({ continuousMinutes: 90, todayMinutes: 240, ignoredReminders: 0 }, GOALS)).toBe(2);
  });
});

describe('computeTier, zero and negative minutes (R8.2)', () => {
  const isTier = (t: number) => t === 0 || t === 1 || t === 2;

  it('zero minutes give tier 0', () => {
    const t = computeTier({ continuousMinutes: 0, todayMinutes: 0, ignoredReminders: 0 }, GOALS);
    expect(t).toBe(0);
    expect(Number.isFinite(t)).toBe(true);
  });
  it('negative minutes give tier 0, finite, no NaN', () => {
    const t = computeTier({ continuousMinutes: -500, todayMinutes: -500, ignoredReminders: 0 }, GOALS);
    expect(t).toBe(0);
    expect(Number.isNaN(t)).toBe(false);
    expect(Number.isFinite(t)).toBe(true);
    expect(isTier(t)).toBe(true);
  });
  it('negative minutes stay tier 0 even with many ignored reminders', () => {
    expect(computeTier({ continuousMinutes: -500, todayMinutes: -500, ignoredReminders: 1000 }, GOALS)).toBe(0);
  });
  it('a negative axis does not inflate the tier (not its absolute value)', () => {
    expect(computeTier({ continuousMinutes: -500, todayMinutes: 0, ignoredReminders: 0 }, GOALS)).toBe(0);
    expect(computeTier({ continuousMinutes: 0, todayMinutes: -500, ignoredReminders: 0 }, GOALS)).toBe(0);
  });
  it('a negative axis is ignored when the other axis is positive', () => {
    // daily 200/240 = 0.83 -> tier 1; continuous -500 must not win via abs
    expect(computeTier({ continuousMinutes: -500, todayMinutes: 200, ignoredReminders: 0 }, GOALS)).toBe(1);
    expect(computeTier({ continuousMinutes: 100, todayMinutes: -500, ignoredReminders: 0 }, GOALS)).toBe(1);
  });
});
