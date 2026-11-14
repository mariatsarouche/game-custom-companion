import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { acknowledgeReminder, expireReminders, issueReminder, observeRun } from './reminders';
import type { ReminderState } from './reminders';
import type { Ms, Tier } from './types';

const MS_PER_MINUTE = 60_000;
const MAX_DT_MS = 45 * MS_PER_MINUTE;
const START: Ms = 1_700_000_000_000;
/** Gap inserted by the null-runStart separator tick between blocks. */
const SEPARATOR_GAP_MS = MS_PER_MINUTE;

/** Time step of a tick. Boundaries are common: exactly 0, and exact ackWindow multiples (+/- 1 ms). */
type DtSpec =
  | { kind: 'zero' }
  | { kind: 'ackMultiple'; multiple: number; offsetMs: -1 | 0 | 1 }
  | { kind: 'free'; ms: number };

interface TickSpec {
  dt: DtSpec;
  tier: Tier;
  running: boolean;
  /** Index into the pending list (taken modulo its length); null means no acknowledgment this tick. */
  ackIndex: number | null;
  expire: boolean;
}

const dtArb: fc.Arbitrary<DtSpec> = fc.oneof(
  { weight: 2, arbitrary: fc.constant<DtSpec>({ kind: 'zero' }) },
  {
    weight: 3,
    arbitrary: fc
      .tuple(fc.integer({ min: 1, max: 4 }), fc.constantFrom<-1 | 0 | 1>(-1, 0, 1))
      .map(([multiple, offsetMs]): DtSpec => ({ kind: 'ackMultiple', multiple, offsetMs })),
  },
  {
    weight: 4,
    arbitrary: fc.integer({ min: 0, max: MAX_DT_MS }).map((ms): DtSpec => ({ kind: 'free', ms })),
  },
);
const tierArb: fc.Arbitrary<Tier> = fc.constantFrom<Tier>(0, 1, 2);
const tickArb: fc.Arbitrary<TickSpec> = fc.record({
  dt: dtArb,
  tier: tierArb,
  running: fc.boolean(),
  ackIndex: fc.option(fc.nat({ max: 10 }), { nil: null }),
  expire: fc.boolean(),
});
/** One run block: 1..25 ticks that all belong to the same run. */
const blockArb: fc.Arbitrary<TickSpec[]> = fc.array(tickArb, { minLength: 1, maxLength: 25 });
/** Valid acknowledgment window: integer minutes 1..30. */
const ackWindowArb = fc.integer({ min: 1, max: 30 });

/** An issued reminder, tagged with the block it happened in and whether its tick was running. */
interface IssuedRecord {
  block: number;
  tier: Tier;
  running: boolean;
}

interface DriveResult {
  events: IssuedRecord[];
  /** Per block: the highest tier seen at a running tick (0 if none). */
  highestRunningTier: Tier[];
}

function resolveDt(dt: DtSpec, ackWindowMinutes: number): Ms {
  switch (dt.kind) {
    case 'zero':
      return 0;
    case 'ackMultiple':
      return Math.min(MAX_DT_MS, Math.max(0, dt.multiple * ackWindowMinutes * MS_PER_MINUTE + dt.offsetMs));
    case 'free':
      return dt.ms;
  }
}

/**
 * Test-local driver. Per tick: observeRun, then optional acknowledgeReminder, expireReminders, then
 * issueReminder. Blocks are separated by one tick with runStart null. Each block gets its own runStart
 * (the time of its first tick), strictly increasing because the separator advances the clock.
 */
function drive(blocks: readonly (readonly TickSpec[])[], ackWindowMinutes: number): DriveResult {
  let state: ReminderState = { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] };
  let now: Ms = START;
  let counter = 0;
  const newId = (): string => `r${counter++}`;
  const events: IssuedRecord[] = [];
  const highestRunningTier: Tier[] = [];

  blocks.forEach((block, blockIndex) => {
    if (blockIndex > 0) {
      now += SEPARATOR_GAP_MS;
      state = observeRun(state, null);
    }
    let runStart: Ms | null = null;
    let highest: Tier = 0;
    for (const tick of block) {
      now += resolveDt(tick.dt, ackWindowMinutes);
      runStart ??= now;
      state = observeRun(state, runStart);
      if (tick.ackIndex !== null && state.pending.length > 0) {
        const target = state.pending[tick.ackIndex % state.pending.length];
        if (target !== undefined) state = acknowledgeReminder(state, target.reminderId, now);
      }
      if (tick.expire) state = expireReminders(state, now);
      const result = issueReminder(state, { tier: tick.tier, running: tick.running, now }, { ackWindowMinutes }, newId);
      state = result.state;
      for (const event of result.events) {
        if (event.type === 'ReminderIssued') events.push({ block: blockIndex, tier: event.tier, running: tick.running });
      }
      if (tick.running && tick.tier > highest) highest = tick.tier;
    }
    highestRunningTier.push(highest);
  });
  return { events, highestRunningTier };
}

describe('reminders properties (one run block)', () => {
  /**
   * P10: within one run, no tier is issued twice.
   * **Validates: Requirements 9.5**
   */
  it('P10: no tier is issued twice within a run', () => {
    fc.assert(
      fc.property(ackWindowArb, blockArb, (ackWindowMinutes, ticks) => {
        const { events } = drive([ticks], ackWindowMinutes);
        const tiers = events.map((e) => e.tier);
        expect(new Set(tiers).size).toBe(tiers.length);
      }),
    );
  });
  /**
   * P10: issued tiers strictly increase within a run, and every reminder is issued at a running tick.
   * **Validates: Requirements 9.5**
   */
  it('P10: issued tiers strictly increase and every event happens at a running tick', () => {
    fc.assert(
      fc.property(ackWindowArb, blockArb, (ackWindowMinutes, ticks) => {
        const { events } = drive([ticks], ackWindowMinutes);
        events.forEach((event, i) => {
          expect(event.running).toBe(true);
          const previous = events[i - 1];
          if (previous !== undefined) expect(event.tier).toBeGreaterThan(previous.tier);
        });
      }),
    );
  });
  /**
   * P10 liveness: the highest issued tier equals the highest tier seen at a running tick (0 if none).
   * **Validates: Requirements 9.5**
   */
  it('P10: liveness, the highest issued tier equals the highest running tier seen', () => {
    fc.assert(
      fc.property(ackWindowArb, blockArb, (ackWindowMinutes, ticks) => {
        const { events, highestRunningTier } = drive([ticks], ackWindowMinutes);
        const highestIssued = events.reduce<number>((max, e) => Math.max(max, e.tier), 0);
        expect(highestIssued).toBe(highestRunningTier[0]);
      }),
    );
  });
});

/** Several run blocks (1..4), separated by a null-runStart tick inside the driver. */
const blocksArb: fc.Arbitrary<TickSpec[][]> = fc.array(blockArb, { minLength: 1, maxLength: 4 });

describe('reminders properties (several run blocks)', () => {
  /**
   * P10: in every block, no tier is issued twice. Events are grouped by block index, not by runStart value.
   * **Validates: Requirements 9.5**
   */
  it('P10: no tier is issued twice within any block', () => {
    fc.assert(
      fc.property(ackWindowArb, blocksArb, (ackWindowMinutes, blocks) => {
        const { events } = drive(blocks, ackWindowMinutes);
        blocks.forEach((_, blockIndex) => {
          const tiers = events.filter((e) => e.block === blockIndex).map((e) => e.tier);
          expect(new Set(tiers).size).toBe(tiers.length);
        });
      }),
    );
  });
  /**
   * P10 liveness per block: the highest tier issued in a block equals the highest tier seen at a running
   * tick of that same block (0 if none). Because this holds for every block, the same tier is issued again
   * in a later block whenever that block's own running ticks reach it.
   * **Validates: Requirements 9.5**
   */
  it('P10: liveness holds in every block, so a tier is re-issued in a later block when its ticks reach it', () => {
    fc.assert(
      fc.property(ackWindowArb, blocksArb, (ackWindowMinutes, blocks) => {
        const { events, highestRunningTier } = drive(blocks, ackWindowMinutes);
        blocks.forEach((_, blockIndex) => {
          const highestIssued = events
            .filter((e) => e.block === blockIndex)
            .reduce<number>((max, e) => Math.max(max, e.tier), 0);
          expect(highestIssued).toBe(highestRunningTier[blockIndex]);
        });
      }),
    );
  });
});

/** The same ticks with every acknowledgment and expiry switched off. */
function withoutAckAndExpiry(blocks: readonly (readonly TickSpec[])[]): TickSpec[][] {
  return blocks.map((block) => block.map((tick) => ({ ...tick, ackIndex: null, expire: false })));
}

describe('reminders properties (acknowledge and expire)', () => {
  /**
   * P10: acknowledgments and expiries at arbitrary tick times never cause a tier to be issued twice within a
   * block, and never change what is issued: the issued tiers per block equal those of the same ticks with no
   * acknowledgment and no expiry, so per-block liveness is unchanged too.
   * **Validates: Requirements 9.5**
   */
  it('P10: acknowledge and expire never re-issue a tier or change the issued tiers per block', () => {
    fc.assert(
      fc.property(ackWindowArb, blocksArb, (ackWindowMinutes, blocks) => {
        const actual = drive(blocks, ackWindowMinutes);
        const baseline = drive(withoutAckAndExpiry(blocks), ackWindowMinutes);
        blocks.forEach((_, blockIndex) => {
          const tiers = actual.events.filter((e) => e.block === blockIndex).map((e) => e.tier);
          const baselineTiers = baseline.events.filter((e) => e.block === blockIndex).map((e) => e.tier);
          expect(new Set(tiers).size).toBe(tiers.length);
          expect(tiers).toEqual(baselineTiers);
        });
      }),
    );
  });
});
