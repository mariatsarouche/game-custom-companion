import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { SCHEMA_VERSION, parseSavedData, serializeSavedData } from './persistence';
import type { ParseOptions, SavedData } from './persistence';
import type { Tier } from './types';

/**
 * P8: persistence round-trip (R10.1, R10.2). The generator draws every field independently:
 * no relation between games and sessions, endedAt and startedAt, or deadline and issuedAt.
 * Optional keys are omitted (never set to undefined), so toStrictEqual can tell the difference.
 */

const POOL = ['pack-a', 'pack-b', 'pack-c'] as const;
const OPTIONS: ParseOptions = { knownPackIds: POOL, defaultPackId: POOL[0] };

const textArb: fc.Arbitrary<string> = fc.oneof(
  fc.string(),
  fc.constant(''),
  fc.string({ unit: 'binary' }),
);

const instantArb: fc.Arbitrary<number> = fc.oneof(
  fc.constant(0),
  fc.constant(Number.MAX_SAFE_INTEGER),
  fc.integer({ min: 0, max: 2 ** 32 + 5 }),
  fc.maxSafeNat(),
);

const goalArb: fc.Arbitrary<number> = fc.oneof(
  fc.constant(1),
  fc.integer({ min: 1, max: 10000 }),
  fc.constant(Number.MAX_SAFE_INTEGER),
);

const steamAppIdArb: fc.Arbitrary<number> = fc.oneof(
  fc.constant(1),
  fc.integer({ min: 1, max: 2 ** 32 + 5 }),
  fc.constant(Number.MAX_SAFE_INTEGER),
);

const ignoredArb: fc.Arbitrary<number> = fc.oneof(
  fc.constant(0),
  fc.integer({ min: 0, max: 2 ** 32 + 5 }),
  fc.maxSafeNat(),
);

const tierArb: fc.Arbitrary<Tier> = fc.constantFrom<Tier[]>(0, 1, 2);

const gameArb = fc.record(
  {
    id: textArb,
    name: textArb,
    source: fc.constantFrom('manual' as const, 'steam' as const),
    executable: textArb,
    steamAppId: steamAppIdArb,
    removedAt: instantArb,
  },
  { requiredKeys: ['id', 'name', 'source'], noNullPrototype: true },
);

const sessionArb = fc.record({
  id: textArb,
  gameId: textArb,
  startedAt: instantArb,
  endedAt: fc.oneof(instantArb, fc.constant(null)),
  lastSeenAt: instantArb,
}, { noNullPrototype: true });

const pendingArb = fc.record({
  reminderId: textArb,
  tier: tierArb,
  issuedAt: instantArb,
  deadline: instantArb,
}, { noNullPrototype: true });

const savedDataArb: fc.Arbitrary<SavedData> = fc.record({
  schemaVersion: fc.oneof(fc.constant(SCHEMA_VERSION), fc.integer()),
  games: fc.array(gameArb, { maxLength: 6 }),
  goals: fc.record({
    dailyLimitMinutes: goalArb,
    maxContinuousMinutes: goalArb,
    breakMinutes: goalArb,
  }, { noNullPrototype: true }),
  activePackIds: fc.array(fc.constantFrom(...POOL), { maxLength: 6 }),
  notificationSettings: fc.record({ enabled: fc.boolean(), muted: fc.boolean() }, { noNullPrototype: true }),
  sessions: fc.array(sessionArb, { maxLength: 6 }),
  reminderState: fc.record({
    runStart: fc.oneof(instantArb, fc.constant(null)),
    lastReminderTier: tierArb,
    ignoredReminders: ignoredArb,
    pending: fc.array(pendingArb, { maxLength: 4 }),
  }, { noNullPrototype: true }),
}, { noNullPrototype: true });

describe('P8: persistence round-trip (pure)', () => {
  it('P8: parse(serialize(state)) equals state with schemaVersion 1', () => {
    fc.assert(
      fc.property(savedDataArb, (state) => {
        const result = parseSavedData(serializeSavedData(state), OPTIONS);
        expect(result.state).toStrictEqual({ ...state, schemaVersion: SCHEMA_VERSION });
      }),
    );
  });

  it('P8: round trip yields no warnings and no corrupt raw', () => {
    fc.assert(
      fc.property(savedDataArb, (state) => {
        const result = parseSavedData(serializeSavedData(state), OPTIONS);
        expect(result.warnings).toStrictEqual([]);
        expect(result.corruptRaw).toBeNull();
      }),
    );
  });

  it('P8: serialize stamps schemaVersion 1 whatever the input carries', () => {
    fc.assert(
      fc.property(savedDataArb, (state) => {
        const doc: unknown = JSON.parse(serializeSavedData(state));
        expect(doc).toHaveProperty('schemaVersion', SCHEMA_VERSION);
      }),
    );
  });
});
