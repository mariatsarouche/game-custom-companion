import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { computeTier, ESCALATION_CONFIG } from './escalation';
import type { Goals } from './types';

/** Positive integer limits; the extremes 1 and 10_000 are always in the mix. */
const limitMinutesArb = fc.oneof(fc.constant(1), fc.constant(10_000), fc.integer({ min: 1, max: 10_000 }));
/** Break length in whole minutes. */
const breakMinutesArb = fc.integer({ min: 1, max: 240 });
/** Valid goals only: positive integers. */
const goalsArb: fc.Arbitrary<Goals> = fc.record({
  dailyLimitMinutes: limitMinutesArb,
  maxContinuousMinutes: limitMinutesArb,
  breakMinutes: breakMinutesArb,
});
/** Fraction of a goal that has been played. Hits 0, the thresholds 0.75 and 1, and far beyond. */
const ratioArb = fc.oneof(
  { weight: 1, arbitrary: fc.constant(0) },
  { weight: 1, arbitrary: fc.constantFrom(0.75, 1, 2, 3) },
  { weight: 5, arbitrary: fc.double({ min: 0, max: 3, noNaN: true, noDefaultInfinity: true }) },
  { weight: 1, arbitrary: fc.constant(1e6) },
);
/** Ignored reminders: non-negative integers. */
const ignoredArb = fc.integer({ min: 0, max: 10 });
/** Valid tier input, with minutes derived from the goals so thresholds are crossed often. */
const tierCaseArb = fc
  .record({ goals: goalsArb, continuousRatio: ratioArb, todayRatio: ratioArb, ignoredReminders: ignoredArb })
  .map(({ goals, continuousRatio, todayRatio, ignoredReminders }) => ({
    goals,
    input: {
      continuousMinutes: continuousRatio * goals.maxContinuousMinutes,
      todayMinutes: todayRatio * goals.dailyLimitMinutes,
      ignoredReminders,
    },
  }));
/** Ratios on the thresholds and between them, for the axis under test. */
const thresholdRatioArb = fc.oneof(
  { weight: 2, arbitrary: fc.constantFrom(0, 0.75, 1, 1.5, 2, 2.5, 3) },
  { weight: 4, arbitrary: fc.double({ min: 0, max: 3, noNaN: true, noDefaultInfinity: true }) },
);
/** The axis NOT under test: mostly 0, so it rarely masks the raised axis. */
const otherRatioArb = fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, { weight: 1, arbitrary: ratioArb });
/** Ignored reminders for the minute-axis P2 tests: mostly 0, so the bump rarely masks the raised axis. */
const mostlyZeroIgnoredArb = fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, { weight: 1, arbitrary: ignoredArb });
/** Case for a minute-axis P2 test: two ratios for the axis under test (ordered in the test), the rest fixed. */
const axisCaseArb = fc.record({
  goals: goalsArb,
  ratioA: thresholdRatioArb,
  ratioB: thresholdRatioArb,
  otherRatio: otherRatioArb,
  ignoredReminders: mostlyZeroIgnoredArb,
});
/** Ratios spread evenly over the three tier bands (below 0.75, 0.75 to below 1, 1 and above). */
const tierBandRatioArb = fc.oneof(
  fc.double({ min: 0, max: 0.74, noNaN: true, noDefaultInfinity: true }),
  fc.double({ min: 0.75, max: 0.99, noNaN: true, noDefaultInfinity: true }),
  fc.double({ min: 1, max: 3, noNaN: true, noDefaultInfinity: true }),
);
/** Ignored-reminder counts around the bump threshold, plus the full 0..10 range. */
const boundaryIgnoredArb = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.constantFrom(
      ESCALATION_CONFIG.ignoreBumpAt - 1,
      ESCALATION_CONFIG.ignoreBumpAt,
      ESCALATION_CONFIG.ignoreBumpAt + 1,
    ),
  },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 10 }) },
);
/** Case for the ignored-reminders P2 test: all three tier bands are common, two counts ordered in the test. */
const ignoredCaseArb = fc.record({
  goals: goalsArb,
  continuousRatio: tierBandRatioArb,
  todayRatio: tierBandRatioArb,
  ignoredA: boundaryIgnoredArb,
  ignoredB: boundaryIgnoredArb,
});

describe('escalation properties', () => {
  /**
   * P1: computeTier always returns 0, 1 or 2 for valid input.
   * **Validates: Requirements 8.1**
   */
  it('P1: tier is always 0, 1 or 2', () => {
    fc.assert(
      fc.property(tierCaseArb, ({ goals, input }) => {
        expect([0, 1, 2]).toContain(computeTier(input, goals));
      }),
    );
  });

  /**
   * P2 (continuous axis): raising only continuousMinutes (lo ratio to hi ratio) never lowers the tier.
   * **Validates: Requirements 8.6**
   */
  it('P2: raising continuousMinutes alone never lowers the tier', () => {
    fc.assert(
      fc.property(axisCaseArb, ({ goals, ratioA, ratioB, otherRatio, ignoredReminders }) => {
        const lo = Math.min(ratioA, ratioB);
        const hi = Math.max(ratioA, ratioB);
        const rest = { todayMinutes: otherRatio * goals.dailyLimitMinutes, ignoredReminders };
        const base = { ...rest, continuousMinutes: lo * goals.maxContinuousMinutes };
        const raised = { ...rest, continuousMinutes: hi * goals.maxContinuousMinutes };
        expect(computeTier(raised, goals)).toBeGreaterThanOrEqual(computeTier(base, goals));
      }),
    );
  });

  /**
   * P2 (today axis): raising only todayMinutes (lo ratio to hi ratio) never lowers the tier.
   * **Validates: Requirements 8.6**
   */
  it('P2: raising todayMinutes alone never lowers the tier', () => {
    fc.assert(
      fc.property(axisCaseArb, ({ goals, ratioA, ratioB, otherRatio, ignoredReminders }) => {
        const lo = Math.min(ratioA, ratioB);
        const hi = Math.max(ratioA, ratioB);
        const rest = { continuousMinutes: otherRatio * goals.maxContinuousMinutes, ignoredReminders };
        const base = { ...rest, todayMinutes: lo * goals.dailyLimitMinutes };
        const raised = { ...rest, todayMinutes: hi * goals.dailyLimitMinutes };
        expect(computeTier(raised, goals)).toBeGreaterThanOrEqual(computeTier(base, goals));
      }),
    );
  });

  /**
   * P2 (ignored axis): raising only ignoredReminders (lo count to hi count) never lowers the tier.
   * **Validates: Requirements 8.6**
   */
  it('P2: raising ignoredReminders alone never lowers the tier', () => {
    fc.assert(
      fc.property(ignoredCaseArb, ({ goals, continuousRatio, todayRatio, ignoredA, ignoredB }) => {
        const minutes = {
          continuousMinutes: continuousRatio * goals.maxContinuousMinutes,
          todayMinutes: todayRatio * goals.dailyLimitMinutes,
        };
        const base = { ...minutes, ignoredReminders: Math.min(ignoredA, ignoredB) };
        const raised = { ...minutes, ignoredReminders: Math.max(ignoredA, ignoredB) };
        expect(computeTier(raised, goals)).toBeGreaterThanOrEqual(computeTier(base, goals));
      }),
    );
  });
});
