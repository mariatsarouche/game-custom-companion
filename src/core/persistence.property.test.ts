import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { SCHEMA_VERSION, loadSavedData, parseSavedData, saveSavedData, serializeSavedData } from './persistence';
import type { ParseOptions, SavedData } from './persistence';
import { createMemoryStorage } from './test-helpers';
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

describe('P8: persistence round-trip (through Storage)', () => {
  it('P8: save then load through memory storage round-trips', async () => {
    await fc.assert(
      fc.asyncProperty(savedDataArb, async (state) => {
        const storage = createMemoryStorage();
        expect(await saveSavedData(storage, state)).toStrictEqual({ ok: true });
        const result = await loadSavedData(storage, OPTIONS);
        expect(result.state).toStrictEqual({ ...state, schemaVersion: SCHEMA_VERSION });
        expect(result.warnings).toStrictEqual([]);
        expect(result.corruptRaw).toBeNull();
      }),
    );
  });

  it('P8: storage holds one current-version document and no backup', async () => {
    await fc.assert(
      fc.asyncProperty(savedDataArb, async (state) => {
        const storage = createMemoryStorage();
        await saveSavedData(storage, state);
        await loadSavedData(storage, OPTIONS);
        expect(storage.stored()).toBe(serializeSavedData(state));
        expect(storage.stored()).not.toBeNull();
        const doc: unknown = JSON.parse(storage.stored() ?? 'null');
        expect(doc).toHaveProperty('schemaVersion', SCHEMA_VERSION);
        expect(storage.backups()).toStrictEqual([]);
      }),
    );
  });

  it('P8: a second save replaces the first', async () => {
    await fc.assert(
      fc.asyncProperty(savedDataArb, savedDataArb, async (first, second) => {
        fc.pre(serializeSavedData(first) !== serializeSavedData(second));
        const storage = createMemoryStorage();
        await saveSavedData(storage, first);
        await saveSavedData(storage, second);
        expect(storage.stored()).toBe(serializeSavedData(second));
        const result = await loadSavedData(storage, OPTIONS);
        expect(result.state).toStrictEqual({ ...second, schemaVersion: SCHEMA_VERSION });
        expect(storage.backups()).toStrictEqual([]);
      }),
    );
  });
});

/**
 * Literal cases. Every fixture is hand-written, with a literal schemaVersion of 1. The expected
 * values never come from the serializer or from SCHEMA_VERSION.
 */
describe('P8: persistence round-trip (literal cases)', () => {
  const literalOptions: ParseOptions = { knownPackIds: ['p1', 'p2'], defaultPackId: 'p1' };

  it('literal: every optional field present', () => {
    const raw =
      '{"schemaVersion":1,' +
      '"games":[' +
      '{"id":"g1","name":"Chess","source":"manual","executable":"chess.exe","removedAt":0},' +
      '{"id":"g2","name":"Steamy","source":"steam","steamAppId":9007199254740991}],' +
      '"goals":{"dailyLimitMinutes":120,"maxContinuousMinutes":1,"breakMinutes":10},' +
      '"activePackIds":["p1","p1"],' +
      '"notificationSettings":{"enabled":false,"muted":true},' +
      '"sessions":[{"id":"s1","gameId":"g1","startedAt":0,"endedAt":4294967296,"lastSeenAt":4294967296}],' +
      '"reminderState":{"runStart":0,"lastReminderTier":2,"ignoredReminders":4294967296,' +
      '"pending":[{"reminderId":"r1","tier":1,"issuedAt":0,"deadline":4294967297}]}}';
    const result = parseSavedData(raw, literalOptions);
    expect(result.state).toStrictEqual({
      schemaVersion: 1,
      games: [
        { id: 'g1', name: 'Chess', source: 'manual', executable: 'chess.exe', removedAt: 0 },
        { id: 'g2', name: 'Steamy', source: 'steam', steamAppId: 9007199254740991 },
      ],
      goals: { dailyLimitMinutes: 120, maxContinuousMinutes: 1, breakMinutes: 10 },
      activePackIds: ['p1', 'p1'],
      notificationSettings: { enabled: false, muted: true },
      sessions: [{ id: 's1', gameId: 'g1', startedAt: 0, endedAt: 4294967296, lastSeenAt: 4294967296 }],
      reminderState: {
        runStart: 0,
        lastReminderTier: 2,
        ignoredReminders: 4294967296,
        pending: [{ reminderId: 'r1', tier: 1, issuedAt: 0, deadline: 4294967297 }],
      },
    });
    expect(result.warnings).toStrictEqual([]);
    expect(result.corruptRaw).toBeNull();
  });

  it('literal: every optional field absent', () => {
    const raw =
      '{"schemaVersion":1,' +
      '"games":[{"id":"g1","name":"","source":"manual"}],' +
      '"goals":{"dailyLimitMinutes":240,"maxContinuousMinutes":120,"breakMinutes":10},' +
      '"activePackIds":[],' +
      '"notificationSettings":{"enabled":true,"muted":false},' +
      '"sessions":[{"id":"s1","gameId":"g1","startedAt":5,"endedAt":null,"lastSeenAt":6}],' +
      '"reminderState":{"runStart":null,"lastReminderTier":0,"ignoredReminders":0,"pending":[]}}';
    const result = parseSavedData(raw, literalOptions);
    expect(result.state).toStrictEqual({
      schemaVersion: 1,
      games: [{ id: 'g1', name: '', source: 'manual' }],
      goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
      activePackIds: [],
      notificationSettings: { enabled: true, muted: false },
      sessions: [{ id: 's1', gameId: 'g1', startedAt: 5, endedAt: null, lastSeenAt: 6 }],
      reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
    });
    expect(result.warnings).toStrictEqual([]);
    expect(result.corruptRaw).toBeNull();
  });

  it('literal: serialized form equals the hand-written document', () => {
    const state: SavedData = {
      schemaVersion: 1,
      games: [
        { id: 'g1', name: 'Chess', source: 'manual', executable: 'chess.exe' },
        { id: 'g2', name: 'Steamy', source: 'steam', steamAppId: 42 },
      ],
      goals: { dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 5 },
      activePackIds: ['p1'],
      notificationSettings: { enabled: true, muted: true },
      sessions: [
        { id: 's1', gameId: 'g1', startedAt: 1000, endedAt: 2000, lastSeenAt: 2000 },
        { id: 's2', gameId: 'g2', startedAt: 3000, endedAt: null, lastSeenAt: 3500 },
      ],
      reminderState: {
        runStart: 3000,
        lastReminderTier: 1,
        ignoredReminders: 2,
        pending: [{ reminderId: 'r1', tier: 2, issuedAt: 3400, deadline: 3500 }],
      },
    };
    const expected: unknown = {
      schemaVersion: 1,
      games: [
        { id: 'g1', name: 'Chess', source: 'manual', executable: 'chess.exe' },
        { id: 'g2', name: 'Steamy', source: 'steam', steamAppId: 42 },
      ],
      goals: { dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 5 },
      activePackIds: ['p1'],
      notificationSettings: { enabled: true, muted: true },
      sessions: [
        { id: 's1', gameId: 'g1', startedAt: 1000, endedAt: 2000, lastSeenAt: 2000 },
        { id: 's2', gameId: 'g2', startedAt: 3000, endedAt: null, lastSeenAt: 3500 },
      ],
      reminderState: {
        runStart: 3000,
        lastReminderTier: 1,
        ignoredReminders: 2,
        pending: [{ reminderId: 'r1', tier: 2, issuedAt: 3400, deadline: 3500 }],
      },
    };
    const actual: unknown = JSON.parse(serializeSavedData(state));
    expect(actual).toStrictEqual(expected);
  });
});
