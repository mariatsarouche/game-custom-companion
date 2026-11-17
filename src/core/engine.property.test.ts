import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { SimulatedClock } from './clock';
import { createEngine } from './engine';
import type { Engine } from './engine';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';
import type { MemoryStorage } from './test-helpers';
import type { EngineEvent, Goals, Ms, NotificationSettings, OutgoingEvent, Snapshot } from './types';

/**
 * P11: determinism (R11.1-R11.4, R12.1-R12.2). Two engines built from one factory, fed the same
 * operations in lockstep, must return the same outgoing events and the same snapshots.
 * The generated value is the operation list itself, so fast-check shrinks the list.
 */
const T0: Ms = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday
const GAP_MS = 120 * 1000; // maxTickGapSeconds (120) converted to ms inside the test only
const PACKS = ['p-default', 'p-two'];
const PROPERTY_TIMEOUT_MS = 60_000;

/** Abstract descriptors: a game or a reminder is picked by index and resolved at run time from engine A. */
type Op =
  | { kind: 'tick'; dt: Ms }
  | { kind: 'GameAdded' }
  | { kind: 'GameStarted'; game: number }
  | { kind: 'GameStopped'; game: number }
  | { kind: 'GameRemoved'; game: number }
  | { kind: 'ReminderAcknowledged'; reminder: number }
  | { kind: 'GoalsChanged'; goals: Goals }
  | { kind: 'ActivePacksChanged'; ids: string[] }
  | { kind: 'NotificationSettingsChanged'; settings: Partial<NotificationSettings> };

const dtArb: fc.Arbitrary<Ms> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(0) },
  { weight: 1, arbitrary: fc.constant(GAP_MS - 1) },
  { weight: 3, arbitrary: fc.constant(GAP_MS) },
  { weight: 1, arbitrary: fc.constant(GAP_MS + 1) },
  { weight: 3, arbitrary: fc.integer({ min: 1, max: 60_000 }) },
  { weight: 1, arbitrary: fc.integer({ min: 3_600_000, max: 50_000_000 }) },
);
const tickArb: fc.Arbitrary<Op> = dtArb.map((dt): Op => ({ kind: 'tick', dt }));
const indexArb: fc.Arbitrary<number> = fc.nat({ max: 7 });
// Positive integer minutes. The small class makes tiers reachable within a few ticks.
const goalsArb: fc.Arbitrary<Goals> = fc.oneof(
  {
    weight: 2,
    arbitrary: fc.record({
      dailyLimitMinutes: fc.integer({ min: 1, max: 4 }),
      maxContinuousMinutes: fc.integer({ min: 1, max: 3 }),
      breakMinutes: fc.integer({ min: 1, max: 3 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      dailyLimitMinutes: fc.integer({ min: 1, max: 240 }),
      maxContinuousMinutes: fc.integer({ min: 1, max: 120 }),
      breakMinutes: fc.integer({ min: 1, max: 30 }),
    }),
  },
);
// Non-empty and duplicate-free (a subarray never repeats an element).
const packsArb: fc.Arbitrary<string[]> = fc.shuffledSubarray(PACKS, { minLength: 1 });
const settingsArb: fc.Arbitrary<Partial<NotificationSettings>> = fc.record(
  { enabled: fc.boolean(), muted: fc.boolean() },
  { requiredKeys: [] },
);
const fullOpArb: fc.Arbitrary<Op> = fc.oneof(
  { weight: 4, arbitrary: tickArb },
  { weight: 2, arbitrary: fc.constant<Op>({ kind: 'GameAdded' }) },
  { weight: 2, arbitrary: indexArb.map((game): Op => ({ kind: 'GameStarted', game })) },
  { weight: 2, arbitrary: indexArb.map((game): Op => ({ kind: 'GameStopped', game })) },
  { weight: 1, arbitrary: indexArb.map((game): Op => ({ kind: 'GameRemoved', game })) },
  { weight: 2, arbitrary: indexArb.map((reminder): Op => ({ kind: 'ReminderAcknowledged', reminder })) },
  { weight: 2, arbitrary: goalsArb.map((goals): Op => ({ kind: 'GoalsChanged', goals })) },
  { weight: 1, arbitrary: packsArb.map((ids): Op => ({ kind: 'ActivePacksChanged', ids })) },
  { weight: 1, arbitrary: settingsArb.map((settings): Op => ({ kind: 'NotificationSettingsChanged', settings })) },
);
const tickOpsArb: fc.Arbitrary<Op[]> = fc.array(tickArb, { maxLength: 30 });
const fullOpsArb: fc.Arbitrary<Op[]> = fc.array(fullOpArb, { maxLength: 40, size: 'max' });

interface Side {
  clock: SimulatedClock;
  engine: Engine;
  storage: MemoryStorage;
  seen: Snapshot[];
}
type EngineWrap = (engine: Engine) => Engine;

/** One factory for both engines: own clock, own storage, own ids counter (never module-level). */
async function makeSide(wrap: EngineWrap): Promise<Side> {
  const clock = new SimulatedClock(T0);
  const storage = createMemoryStorage();
  let n = 0;
  const real = await createEngine({
    clock,
    rng: new SeededRng(42),
    storage,
    localTime: fixedOffsetLocalTime(0),
    ids: () => `id-${++n}`,
    knownPackIds: PACKS,
    defaultPackId: 'p-default',
  });
  const engine = wrap(real);
  const seen: Snapshot[] = [];
  engine.subscribe((snapshot) => {
    seen.push(snapshot);
  });
  return { clock, engine, storage, seen };
}

/** Lets the serialized save queue finish (as in engine.persistence.test.ts). */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

interface Stats {
  notifications: number;
  snapshotChanges: number;
}

/** What a guard test may watch: every event actually dispatched and every outgoing event of engine A. */
interface Observer {
  dispatched?: (event: EngineEvent) => void;
  outputs?: (events: readonly OutgoingEvent[]) => void;
}
interface RunOptions {
  wrap?: EngineWrap;
  observer?: Observer;
}

/** Runs both engines in lockstep and compares events and snapshots after every operation. */
async function runLockstep(ops: readonly Op[], options: RunOptions = {}): Promise<Stats> {
  const wrap = options.wrap ?? ((engine: Engine) => engine);
  const a = await makeSide(wrap);
  const b = await makeSide(wrap);
  expect(a.engine).not.toBe(b.engine);
  let snapshotChanges = 0;
  let previous = a.engine.getSnapshot();
  let gamesAdded = 0; // per run: executables stay unique, so there is no EXECUTABLE_CONFLICT
  const unacknowledged: string[] = []; // reminders engine A issued and the driver has not acknowledged

  const watch = (events: readonly OutgoingEvent[]): void => {
    for (const event of events) {
      if (event.type === 'ReminderIssued') unacknowledged.push(event.reminderId);
    }
    options.observer?.outputs?.(events);
  };

  /** Resolves an abstract operation against engine A's current state. null means nothing to dispatch. */
  const resolve = (op: Exclude<Op, { kind: 'tick' }>): EngineEvent | null => {
    const activeGames = a.engine.getSnapshot().games.filter((g) => g.removedAt === undefined);
    const pick = (index: number) => (activeGames.length === 0 ? undefined : activeGames[index % activeGames.length]);
    const at = a.clock.now();
    switch (op.kind) {
      case 'GameAdded': {
        gamesAdded += 1;
        return {
          type: 'GameAdded',
          game: { name: `Game ${gamesAdded}`, source: 'manual', executable: `game-${gamesAdded}.exe` },
        };
      }
      case 'GameStarted':
      case 'GameStopped':
      case 'GameRemoved': {
        const game = pick(op.game);
        if (game === undefined) return null;
        return op.kind === 'GameRemoved'
          ? { type: 'GameRemoved', gameId: game.id }
          : { type: op.kind, gameId: game.id, at };
      }
      case 'ReminderAcknowledged': {
        if (unacknowledged.length === 0) return null;
        const [reminderId] = unacknowledged.splice(op.reminder % unacknowledged.length, 1);
        return reminderId === undefined ? null : { type: 'ReminderAcknowledged', reminderId, at };
      }
      case 'GoalsChanged':
        return { type: 'GoalsChanged', goals: op.goals };
      case 'ActivePacksChanged':
        return { type: 'ActivePacksChanged', activePackIds: op.ids };
      case 'NotificationSettingsChanged':
        return { type: 'NotificationSettingsChanged', settings: op.settings };
      default: {
        const unreachable: never = op;
        return unreachable;
      }
    }
  };

  for (const op of ops) {
    let eventsA: OutgoingEvent[];
    let eventsB: OutgoingEvent[];
    if (op.kind === 'tick') {
      a.clock.advance(op.dt);
      b.clock.advance(op.dt);
      eventsA = a.engine.tick();
      eventsB = b.engine.tick();
    } else {
      const event = resolve(op);
      if (event === null) continue;
      options.observer?.dispatched?.(event);
      eventsA = a.engine.dispatch(event);
      eventsB = b.engine.dispatch(event);
    }
    watch(eventsA);
    await settle();
    expect(eventsB).toStrictEqual(eventsA);
    const snapshotA = a.engine.getSnapshot();
    expect(b.engine.getSnapshot()).toStrictEqual(snapshotA);
    if (JSON.stringify(snapshotA) !== JSON.stringify(previous)) snapshotChanges += 1;
    previous = snapshotA;
  }
  expect(b.seen).toStrictEqual(a.seen);
  expect(b.storage.stored()).toStrictEqual(a.storage.stored());
  return { notifications: a.seen.length, snapshotChanges };
}

/** An engine that acts on nothing must not pass: something has to be notified and something has to change. */
function assertLive(stats: Stats): void {
  if (stats.notifications === 0) throw new Error('liveness: no subscriber notification occurred');
  if (stats.snapshotChanges === 0) throw new Error('liveness: no snapshot ever changed');
}

/** One fc.assert (default case count) over `arb`; returns the stats summed over all runs. */
async function runProperty(arb: fc.Arbitrary<Op[]>, observer?: Observer): Promise<Stats> {
  const total: Stats = { notifications: 0, snapshotChanges: 0 };
  await fc.assert(
    fc.asyncProperty(arb, async (ops) => {
      const stats = await runLockstep(ops, observer === undefined ? {} : { observer });
      total.notifications += stats.notifications;
      total.snapshotChanges += stats.snapshotChanges;
    }),
  );
  return total;
}

const EVENT_TYPES = [
  'GameStarted',
  'GameStopped',
  'ReminderAcknowledged',
  'GoalsChanged',
  'GameAdded',
  'GameRemoved',
  'ActivePacksChanged',
  'NotificationSettingsChanged',
] as const satisfies readonly EngineEvent['type'][];
const INVALID_CODES = ['INVALID_EVENT', 'INVALID_GOALS', 'MISSING_PACK', 'INVALID_CONFIG', 'EXECUTABLE_CONFLICT'];

describe('P11 determinism', () => {
  it('P11 tick-only: two engines agree', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    assertLive(await runProperty(tickOpsArb));
  });

  it('liveness check rejects an engine that ignores everything', async () => {
    const dead: EngineWrap = (engine) => {
      const frozen = engine.getSnapshot();
      return {
        dispatch: () => [],
        tick: () => [],
        subscribe: () => () => undefined,
        getSnapshot: () => frozen,
        startupEvents: engine.startupEvents,
        config: engine.config,
      };
    };
    const ops: Op[] = [
      { kind: 'tick', dt: 1000 },
      { kind: 'tick', dt: GAP_MS },
    ];
    const stats = await runLockstep(ops, { wrap: dead });
    expect(() => assertLive(stats)).toThrow(/liveness/);
  });

  it('driver generates all eight event types', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    const tally = new Map<string, number>(EVENT_TYPES.map((type) => [type, 0]));
    await runProperty(fullOpsArb, {
      dispatched: (event) => tally.set(event.type, (tally.get(event.type) ?? 0) + 1),
    });
    for (const type of EVENT_TYPES) {
      expect(tally.get(type), `${type} was never dispatched`).toBeGreaterThan(0);
    }
  });

  it('driver never produces an invalid event', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    const bad: string[] = [];
    await runProperty(fullOpsArb, {
      outputs: (events) => {
        for (const event of events) {
          if (event.type === 'Warning' && INVALID_CODES.includes(event.code)) bad.push(event.code);
        }
      },
    });
    expect(bad).toStrictEqual([]);
  });

  it('P11 full mix: two engines agree', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    assertLive(await runProperty(fullOpsArb));
  });
});
