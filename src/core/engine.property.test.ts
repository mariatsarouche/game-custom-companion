import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { SimulatedClock } from './clock';
import { advance, createEngine } from './engine';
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
const T0: Ms = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday (fixed start for the non-property controls)
const DAY_MS = 86_400_000; // local day length with localTime offset 0
const MIDNIGHT: Ms = 604_800_000; // 1970-01-08 00:00 UTC, a Thursday; not a Monday, so no week boundary
/** Property start instant: a local midnight minus 0 to 59 minutes, so a run can cross midnight (12.1e). */
const startArb: fc.Arbitrary<Ms> = fc.integer({ min: 0, max: 59 }).map((minutes) => MIDNIGHT - minutes * 60_000);
const GAP_MS = 120 * 1000; // maxTickGapSeconds (120) converted to ms inside the test only
const PACKS = ['p-default', 'p-two'];
const PROPERTY_TIMEOUT_MS = 60_000;

/** Abstract descriptors: a game or a reminder is picked by index and resolved at run time from engine A. */
type Op =
  | { kind: 'tick'; dt: Ms }
  | { kind: 'GameAdded' }
  | { kind: 'advance'; ms: Ms }
  | { kind: 'GameStarted'; game: number; lag: Ms }
  | { kind: 'GameStopped'; game: number; lag: Ms }
  | { kind: 'GameRemoved'; game: number }
  | { kind: 'GameRestored'; game: number }
  | { kind: 'ReminderAcknowledged'; reminder: number; lag: Ms }
  | { kind: 'GoalsChanged'; goals: Goals }
  | { kind: 'ActivePacksChanged'; ids: string[] }
  | { kind: 'NotificationSettingsChanged'; settings: Partial<NotificationSettings> };

const dtArb: fc.Arbitrary<Ms> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(0) },
  { weight: 1, arbitrary: fc.constant(GAP_MS - 1) },
  { weight: 3, arbitrary: fc.constant(GAP_MS) },
  { weight: 1, arbitrary: fc.constant(GAP_MS + 1) },
  { weight: 3, arbitrary: fc.integer({ min: 1, max: 119_998 }) },
  { weight: 1, arbitrary: fc.integer({ min: 3_600_000, max: 43_200_000 }) },
);
/**
 * Hand-computed classes (not derived from GAP_MS), so a wrong unit conversion is caught.
 * 120 s * 1000 = 120000 ms. A tick is a suspend gap when dt is strictly greater than 120000.
 */
function dtClass(dt: Ms): string {
  if (dt === 0) return 'zero';
  if (dt === 119_999) return 'gap-1';
  if (dt === 120_000) return 'gap';
  if (dt === 120_001) return 'gap+1';
  if (dt >= 1 && dt <= 119_998) return 'small';
  if (dt >= 3_600_000 && dt <= 43_200_000) return 'multi-hour';
  return 'other';
}
const DT_CLASSES = ['zero', 'gap-1', 'gap', 'gap+1', 'small', 'multi-hour'] as const;
/**
 * Fixed fraction of out-of-order events: about 1 in 8 of the events that carry `at`
 * (GameStarted, GameStopped, ReminderAcknowledged) get `at` = now minus 1 to 60000 ms.
 * lag 0 means on time. The weights 7 and 1 make the fraction 1/8.
 */
const lagArb: fc.Arbitrary<Ms> = fc.oneof(
  { weight: 7, arbitrary: fc.constant(0) },
  { weight: 1, arbitrary: fc.integer({ min: 1, max: 60_000 }) },
);
const advanceArb: fc.Arbitrary<Op> = fc.integer({ min: 1, max: 600_000 }).map((ms): Op => ({ kind: 'advance', ms }));
const tickArb: fc.Arbitrary<Op> = dtArb.map((dt): Op => ({ kind: 'tick', dt }));
const indexArb: fc.Arbitrary<number> = fc.nat({ max: 7 });
// Positive integer minutes, small enough that tiers climb inside a run (12.1d).
// The plan's ranges are one class; a tiny class (kept from 12.1b) keeps reminders frequent enough
// for the acknowledgment guard to pass on the unmutated engine.
const goalsArb: fc.Arbitrary<Goals> = fc.oneof(
  {
    weight: 1,
    arbitrary: fc.record({
      dailyLimitMinutes: fc.integer({ min: 1, max: 4 }),
      maxContinuousMinutes: fc.integer({ min: 1, max: 3 }),
      breakMinutes: fc.integer({ min: 1, max: 3 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      dailyLimitMinutes: fc.integer({ min: 10, max: 120 }),
      maxContinuousMinutes: fc.integer({ min: 5, max: 60 }),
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
  { weight: 1, arbitrary: advanceArb },
  {
    weight: 2,
    arbitrary: fc.tuple(indexArb, lagArb).map(([game, lag]): Op => ({ kind: 'GameStarted', game, lag })),
  },
  {
    weight: 2,
    arbitrary: fc.tuple(indexArb, lagArb).map(([game, lag]): Op => ({ kind: 'GameStopped', game, lag })),
  },
  { weight: 1, arbitrary: indexArb.map((game): Op => ({ kind: 'GameRemoved', game })) },
  { weight: 1, arbitrary: indexArb.map((game): Op => ({ kind: 'GameRestored', game })) },
  {
    weight: 2,
    arbitrary: fc
      .tuple(indexArb, lagArb)
      .map(([reminder, lag]): Op => ({ kind: 'ReminderAcknowledged', reminder, lag })),
  },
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
type EngineWrap = (engine: Engine, side: 'a' | 'b') => Engine;
/** Builds the ids function for one side (default: a fresh counter per side). */
type IdsFor = (side: 'a' | 'b') => () => string;
/** Replaces a side's storage before its engine is built (controls only). */
type StorageWrap = (side: 'a' | 'b', storage: MemoryStorage) => MemoryStorage;

/** One factory for both engines: own clock, own storage, own ids counter (never module-level). */
async function makeSide(
  wrap: EngineWrap,
  start: Ms,
  side: 'a' | 'b',
  storageWrap: StorageWrap = (_side, storage) => storage,
  idsFor?: IdsFor,
): Promise<Side> {
  const clock = new SimulatedClock(start);
  const storage = storageWrap(side, createMemoryStorage());
  let n = 0;
  const ids = idsFor?.(side) ?? (() => `id-${++n}`);
  const real = await createEngine({
    clock,
    rng: new SeededRng(42),
    storage,
    localTime: fixedOffsetLocalTime(0),
    ids,
    knownPackIds: PACKS,
    defaultPackId: 'p-default',
  });
  const engine = wrap(real, side);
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
  /** `now` is engine A's clock when the event is dispatched. */
  dispatched?: (event: EngineEvent, now: Ms) => void;
  ticked?: (dt: Ms) => void;
  /**
   * Every clock move (tick or advance): engine A's clock before and after, whether A had an open
   * session before, whether the setup session (the one the setup game opened) was still open on A
   * before, and whether this is the engine's first tick (lastTickAt still null).
   */
  clockStep?: (step: {
    kind: 'tick' | 'advance';
    from: Ms;
    to: Ms;
    running: boolean;
    setupSessionOpen: boolean;
    firstTick: boolean;
  }) => void;
  advanced?: (ms: Ms) => void;
  /** Engine A's snapshot after every operation. */
  snapshots?: (snapshot: Snapshot) => void;
  outputs?: (events: readonly OutgoingEvent[]) => void;
}
interface RunOptions {
  wrap?: EngineWrap;
  observer?: Observer;
  /** Dispatched as a GoalsChanged to both engines before the operation list (see runProperty). */
  initialGoals?: Goals;
  /** After the initial goals: add one game and start it, so a run begins with a game running. */
  startGame?: boolean;
  /** Start instant of both clocks (default T0). */
  start?: Ms;
  storageWrap?: StorageWrap;
  idsFor?: IdsFor;
}

/** Runs both engines in lockstep and compares events and snapshots after every operation. */
async function runLockstep(ops: readonly Op[], options: RunOptions = {}): Promise<Stats> {
  const wrap = options.wrap ?? ((engine: Engine) => engine);
  const start = options.start ?? T0;
  const a = await makeSide(wrap, start, 'a', options.storageWrap, options.idsFor);
  const b = await makeSide(wrap, start, 'b', options.storageWrap, options.idsFor);
  expect(a.engine).not.toBe(b.engine);
  let snapshotChanges = 0;
  let previous = a.engine.getSnapshot();
  let gamesAdded = 0; // per run: executables stay unique, so there is no EXECUTABLE_CONFLICT
  const unacknowledged: string[] = []; // reminders engine A issued and the driver has not acknowledged
  let hasTicked = false; // driver-side mirror of "the engine has a lastTickAt"
  let setupSessionId: string | null = null; // the session the setup game opened; later sessions never match

  const watch = (events: readonly OutgoingEvent[]): void => {
    for (const event of events) {
      if (event.type === 'ReminderIssued') unacknowledged.push(event.reminderId);
    }
    options.observer?.outputs?.(events);
  };

  /** Resolves an abstract operation against engine A's current state. null means nothing to dispatch. */
  const resolve = (op: Exclude<Op, { kind: 'tick' | 'advance' }>): EngineEvent | null => {
    const activeGames = a.engine.getSnapshot().games.filter((g) => g.removedAt === undefined);
    const pick = (index: number) => (activeGames.length === 0 ? undefined : activeGames[index % activeGames.length]);
    const now = a.clock.now();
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
          : { type: op.kind, gameId: game.id, at: Math.max(0, now - op.lag) };
      }
      case 'GameRestored': {
        // Only a removed game is restored, so the driver never sends an invalid event.
        const removed = a.engine.getSnapshot().games.filter((g) => g.removedAt !== undefined);
        const game = removed[op.game % Math.max(1, removed.length)];
        return game === undefined ? null : { type: 'GameRestored', gameId: game.id };
      }
      case 'ReminderAcknowledged': {
        if (unacknowledged.length === 0) return null;
        const [reminderId] = unacknowledged.splice(op.reminder % unacknowledged.length, 1);
        return reminderId === undefined ? null : { type: 'ReminderAcknowledged', reminderId, at: Math.max(0, now - op.lag) };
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

  /**
   * Compares B with A and, on a difference, throws a message naming where (the step index in the
   * operation list and the operation as JSON) and the field that diverged (R12.1).
   */
  const check = (where: string, field: string, actual: unknown, expected: unknown): void => {
    try {
      expect(actual).toStrictEqual(expected);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`P11 divergence at ${where}, field ${field}: ${detail}`, { cause: error });
    }
  };

  /** Compares one step: settle the save queue, then the returned events and the snapshots, field by field. */
  const compare = async (where: string, eventsA: OutgoingEvent[], eventsB: OutgoingEvent[]): Promise<void> => {
    watch(eventsA);
    await settle();
    check(where, 'events', eventsB, eventsA);
    const snapshotA = a.engine.getSnapshot();
    options.observer?.snapshots?.(snapshotA);
    const snapshotB = b.engine.getSnapshot();
    const fieldsA: Record<string, unknown> = { ...snapshotA };
    const fieldsB: Record<string, unknown> = { ...snapshotB };
    for (const key of new Set([...Object.keys(fieldsA), ...Object.keys(fieldsB)])) {
      check(where, `snapshot.${key}`, fieldsB[key], fieldsA[key]);
    }
    check(where, 'snapshot', snapshotB, snapshotA);
    if (JSON.stringify(snapshotA) !== JSON.stringify(previous)) snapshotChanges += 1;
    previous = snapshotA;
  };

  if (options.initialGoals !== undefined) {
    // Not reported to observer.dispatched, so the event-type tally counts only the operation list.
    const event: EngineEvent = { type: 'GoalsChanged', goals: options.initialGoals };
    await compare(`setup, operation ${JSON.stringify(event)}`, a.engine.dispatch(event), b.engine.dispatch(structuredClone(event)));
  }
  if (options.startGame === true) {
    // Setup as in the plan's 12.1a: GameAdded then GameStarted, resolved like any operation,
    // compared like any operation, and not reported to observer.dispatched.
    for (const setupOp of [{ kind: 'GameAdded' }, { kind: 'GameStarted', game: 0, lag: 0 }] as const) {
      const event = resolve(setupOp);
      if (event === null) throw new Error(`setup operation ${setupOp.kind} resolved to nothing`);
      await compare(`setup, operation ${JSON.stringify(event)}`, a.engine.dispatch(event), b.engine.dispatch(structuredClone(event)));
      if (event.type === 'GameStarted') {
        // Found by the setup game's id, then tracked by session id.
        const opened = a.engine.getSnapshot().openSessions.find((x) => x.gameId === event.gameId);
        setupSessionId = opened?.id ?? null;
      }
    }
  }

  for (const [step, op] of ops.entries()) {
    let eventsA: OutgoingEvent[];
    let eventsB: OutgoingEvent[];
    const from = a.clock.now();
    const openBefore = a.engine.getSnapshot().openSessions;
    const running = openBefore.length > 0;
    const setupSessionOpen = setupSessionId !== null && openBefore.some((x) => x.id === setupSessionId);
    if (op.kind === 'tick') {
      options.observer?.ticked?.(op.dt);
      a.clock.advance(op.dt);
      b.clock.advance(op.dt);
      eventsA = a.engine.tick();
      eventsB = b.engine.tick();
    } else if (op.kind === 'advance') {
      options.observer?.advanced?.(op.ms);
      // Each engine gets its own clock object (advance needs the one given to createEngine).
      eventsA = advance(a.engine, a.clock, op.ms);
      eventsB = advance(b.engine, b.clock, op.ms);
    } else {
      const event = resolve(op);
      if (event === null) continue;
      options.observer?.dispatched?.(event, a.clock.now());
      eventsA = a.engine.dispatch(event);
      // B gets its own copy, so the engines never share an event, goals, settings or pack-id object.
      eventsB = b.engine.dispatch(structuredClone(event));
    }
    if (op.kind === 'tick' || op.kind === 'advance') {
      // advance ticks at least once for any ms it accepts (generated ms is a positive integer).
      options.observer?.clockStep?.({
        kind: op.kind,
        from,
        to: a.clock.now(),
        running,
        setupSessionOpen,
        firstTick: !hasTicked,
      });
      hasTicked = true;
    }
    await compare(`step ${step}, operation ${JSON.stringify(op)}`, eventsA, eventsB);
  }
  check('end of run', 'subscriber snapshots', b.seen, a.seen);
  check('end of run', 'stored document', b.storage.stored(), a.storage.stored());
  return { notifications: a.seen.length, snapshotChanges };
}

/** An engine that acts on nothing must not pass: something has to be notified and something has to change. */
function assertLive(stats: Stats): void {
  if (stats.notifications === 0) throw new Error('liveness: no subscriber notification occurred');
  if (stats.snapshotChanges === 0) throw new Error('liveness: no snapshot ever changed');
}

/**
 * One fc.assert (default case count) over `arb`; returns the stats summed over all runs.
 * The initial goals are generated (goalsArb) and dispatched first in every run, so the default
 * goals (240/120/10 minutes) never decide whether a tier is reached.
 * Every run then starts one game: without it most runs never had a game running, so a tier was
 * reached in about 17% of runs and tier 1 in about 3% (measured over 500 runs), and the tier-1 guard was flaky.
 */
async function runProperty(arb: fc.Arbitrary<Op[]>, observer?: Observer): Promise<Stats> {
  const total: Stats = { notifications: 0, snapshotChanges: 0 };
  await fc.assert(
    fc.asyncProperty(startArb, goalsArb, arb, async (start, initialGoals, ops) => {
      const stats = await runLockstep(
        ops,
        observer === undefined
          ? { start, initialGoals, startGame: true }
          : { start, initialGoals, startGame: true, observer },
      );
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
  'GameRestored',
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

  it('break lowers the tier', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    // A GameStopped that leaves A with no open session starts an idle period; it lasts until a
    // snapshot shows an open session again. A TierChanged down during that period is a break.
    let stopping = false;
    let idleAfterStop = false;
    let lowered = 0;
    await runProperty(fullOpsArb, {
      dispatched: (event) => {
        stopping = event.type === 'GameStopped';
      },
      outputs: (events) => {
        if (!idleAfterStop) return;
        lowered += events.filter((event) => event.type === 'TierChanged' && event.to < event.from).length;
      },
      snapshots: (snapshot) => {
        if (snapshot.openSessions.length > 0) idleAfterStop = false;
        else if (stopping) idleAfterStop = true;
        stopping = false;
      },
    });
    expect(lowered).toBeGreaterThan(0);
  });

  it('stored documents are compared', async () => {
    // B's storage writes a changed document; the engines and their snapshots stay identical, so only
    // the end-of-run stored-document comparison can see it.
    const tamper: StorageWrap = (side, storage) =>
      side === 'a' ? storage : { ...storage, save: (data: string) => storage.save(data.replace('{', '{"tampered":true,')) };
    const ops: Op[] = [{ kind: 'tick', dt: 1000 }];
    const goals: Goals = { dailyLimitMinutes: 60, maxContinuousMinutes: 30, breakMinutes: 5 };
    await expect(runLockstep(ops, { initialGoals: goals, storageWrap: tamper })).rejects.toThrow(/tampered/);
    // Control: the same run without tampering passes.
    await expect(runLockstep(ops, { initialGoals: goals })).resolves.toBeDefined();
  });

  it('shared module-level id counter is detected', async () => {
    // One counter outside the factory, used by both engines: A gets id-1, B gets id-2.
    let shared = 0;
    const sharedIds: IdsFor = () => () => `id-${++shared}`;
    const ops: Op[] = [{ kind: 'GameAdded' }];
    await expect(runLockstep(ops, { idsFor: sharedIds })).rejects.toThrow();
    // Control: the default per-side counters agree on the same operations.
    await expect(runLockstep(ops)).resolves.toBeDefined();
  });

  it('hidden call counter is detected', async () => {
    // B's wrapper counts its tick() calls and embeds the parity in getSnapshot(). After the first
    // tick B differs; after the second it matches again, so only a per-step compare sees it.
    const hidden: EngineWrap = (engine, side) => {
      if (side === 'a') return engine;
      let ticks = 0;
      return {
        ...engine,
        tick: () => {
          ticks += 1;
          return engine.tick();
        },
        getSnapshot: () => {
          const snapshot = engine.getSnapshot();
          return { ...snapshot, ignoredReminders: snapshot.ignoredReminders + (ticks % 2) };
        },
      };
    };
    const ops: Op[] = [
      { kind: 'tick', dt: 1000 },
      { kind: 'tick', dt: 1000 },
    ];
    await expect(runLockstep(ops, { wrap: hidden })).rejects.toThrow();
    await expect(runLockstep(ops)).resolves.toBeDefined();
  });

  it('different event list is detected', async () => {
    // B's tick returns its events in reverse order: same length, different list.
    const reversed: EngineWrap = (engine, side) =>
      side === 'a' ? engine : { ...engine, tick: () => [...engine.tick()].reverse() };
    // maxContinuousMinutes 1 and one 60000 ms tick with the setup game running: tier 0 -> 2, so the
    // tick returns TierChanged and ReminderIssued together.
    const goals: Goals = { dailyLimitMinutes: 60, maxContinuousMinutes: 1, breakMinutes: 5 };
    const ops: Op[] = [{ kind: 'tick', dt: 60_000 }];
    const lists: string[][] = [];
    const observer: Observer = { outputs: (events) => lists.push(events.map((event) => event.type)) };
    await expect(runLockstep(ops, { initialGoals: goals, startGame: true, wrap: reversed })).rejects.toThrow();
    await expect(runLockstep(ops, { initialGoals: goals, startGame: true, observer })).resolves.toBeDefined();
    expect(lists).toContainEqual(['TierChanged', 'ReminderIssued']);
  });

  it('divergence message names step and operation', async () => {
    // A shared ids counter makes the GameAdded at step 1 give B a different game id.
    let shared = 0;
    const sharedIds: IdsFor = () => () => `id-${++shared}`;
    const ops: Op[] = [{ kind: 'tick', dt: 1000 }, { kind: 'GameAdded' }];
    const failure = await runLockstep(ops, { idsFor: sharedIds }).then(
      () => null,
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    );
    expect(failure).not.toBeNull();
    expect(failure).toContain('step 1,');
    expect(failure).toContain(`operation ${JSON.stringify({ kind: 'GameAdded' })}`);
    expect(failure).toContain('field snapshot.games');
  });

  it('a failing property shrinks to a single operation', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    // B's getSnapshot differs from its first call. An empty list never compares a snapshot, so it
    // passes; the minimal counterexample is one operation that the driver actually performs.
    const diverging: EngineWrap = (engine, side) =>
      side === 'a'
        ? engine
        : {
            ...engine,
            getSnapshot: () => {
              const snapshot = engine.getSnapshot();
              return { ...snapshot, ignoredReminders: snapshot.ignoredReminders + 1 };
            },
          };
    const details = await fc.check(
      fc.asyncProperty(fullOpsArb, async (ops) => {
        await runLockstep(ops, { wrap: diverging });
      }),
    );
    expect(details.failed).toBe(true);
    const [shrunk] = details.counterexample ?? [[]];
    expect(shrunk).toHaveLength(1);
    const message = details.errorInstance instanceof Error ? details.errorInstance.message : String(details.errorInstance);
    expect(message).toContain('step 0,');
  });

  it('driver generates all nine event types', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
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

  it('dt classes all occur', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    const tally = new Map<string, number>(DT_CLASSES.map((name) => [name, 0]));
    await runProperty(fullOpsArb, {
      ticked: (dt) => tally.set(dtClass(dt), (tally.get(dtClass(dt)) ?? 0) + 1),
    });
    for (const name of DT_CLASSES) {
      expect(tally.get(name), `dt class ${name} never occurred`).toBeGreaterThan(0);
    }
    expect(tally.get('other') ?? 0).toBe(0);
  });

  it('out-of-order at occurs in a small fraction', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let carrying = 0;
    let outOfOrder = 0;
    await runProperty(fullOpsArb, {
      dispatched: (event, now) => {
        if (event.type !== 'GameStarted' && event.type !== 'GameStopped' && event.type !== 'ReminderAcknowledged') return;
        carrying += 1;
        if (event.at < now) outOfOrder += 1;
      },
    });
    expect(outOfOrder).toBeGreaterThan(0);
    expect(outOfOrder / carrying).toBeGreaterThanOrEqual(1 / 16);
    expect(outOfOrder / carrying).toBeLessThanOrEqual(1 / 4);
  });

  it('advance operations occur', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let longest = 0;
    await runProperty(fullOpsArb, { advanced: (ms) => (longest = Math.max(longest, ms)) });
    expect(longest).toBeGreaterThan(GAP_MS); // more than one step of at most 120000 ms
  });

  it('tier 1 is reached', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let reached = 0;
    await runProperty(fullOpsArb, { snapshots: (snapshot) => (reached += snapshot.tier === 1 ? 1 : 0) });
    expect(reached).toBeGreaterThan(0);
  });

  it('tier 2 is reached', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let reached = 0;
    await runProperty(fullOpsArb, { snapshots: (snapshot) => (reached += snapshot.tier === 2 ? 1 : 0) });
    expect(reached).toBeGreaterThan(0);
  });

  it('reminders are issued', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let issued = 0;
    await runProperty(fullOpsArb, {
      outputs: (events) => {
        issued += events.filter((event) => event.type === 'ReminderIssued').length;
      },
    });
    expect(issued).toBeGreaterThan(0);
  });

  it('tier changes are issued', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let changes = 0;
    await runProperty(fullOpsArb, {
      outputs: (events) => {
        changes += events.filter((event) => event.type === 'TierChanged').length;
      },
    });
    expect(changes).toBeGreaterThan(0);
  });

  it('suspend gap occurs while a game runs', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let gaps = 0;
    await runProperty(fullOpsArb, {
      // 120 s * 1000 = 120000 ms, hand-written: a suspend gap is strictly greater.
      clockStep: (step) => (gaps += step.kind === 'tick' && step.running && step.to - step.from > 120_000 ? 1 : 0),
    });
    expect(gaps).toBeGreaterThan(0);
  });

  it('midnight crossing occurs', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    let crossings = 0;
    await runProperty(fullOpsArb, {
      // The near-midnight start exists so the run's first session (the setup session) crosses
      // midnight through short steps. A gap above the limit (120000 ms) is a suspend and closes the
      // session, so only an advance, a tick with dt <= 120000, or the engine's first tick (no
      // lastTickAt, so never a suspend) can carry it across. A session opened later, after a suspend,
      // that happens to cross midnight is a coincidence and does not count.
      clockStep: (step) => {
        const notSuspend = step.kind === 'advance' || step.to - step.from <= 120_000 || step.firstTick;
        const crosses = Math.floor(step.from / DAY_MS) !== Math.floor(step.to / DAY_MS);
        if (step.setupSessionOpen && crosses && notSuspend) crossings += 1;
      },
    });
    expect(crossings).toBeGreaterThan(0);
  });

  it('P11 full mix: two engines agree', { timeout: PROPERTY_TIMEOUT_MS }, async () => {
    assertLive(await runProperty(fullOpsArb));
  });
});
// ---- GameUpdated: ids, sessions and totals survive any update; invalid updates change nothing ----
describe('GameUpdated property', () => {
  const U_T0: Ms = 640_800_000;
  const U_MIN = 60_000;
  const EXES = ['doom.exe', 'Quake.EXE', 'a', ' doom.exe '] as const;
  interface Scenario {
    games: { name: string; exe: string }[];
    plans: { kind: 'none' | 'open' | 'closed'; minutes: number }[];
    removed: number;
    updates: { target: number; name: string; exe: string; useOtherExe: boolean }[];
  }
  const nameArb = fc.oneof(
    fc.constantFrom('Doom', ' Quake ', 'A', 'Zed Zed'),
    fc.string({ minLength: 1, maxLength: 8 }).filter((s) => s.trim() !== ''),
    fc.constantFrom('', ' ', '   ', '\t'),
  );
  const exeArb = fc.oneof(
    fc.constantFrom(...EXES),
    fc.string({ minLength: 1, maxLength: 8 }).filter((s) => s.trim() !== ''),
    fc.constantFrom('', ' ', '  '),
  );
  const scenarioArb: fc.Arbitrary<Scenario> = fc.integer({ min: 1, max: 4 }).chain((n) =>
    fc.record({
      games: fc.array(fc.record({ name: nameArb.filter((s) => s.trim() !== ''), exe: fc.constantFrom(...EXES) }), { minLength: n, maxLength: n }),
      plans: fc.array(
        fc.record({ kind: fc.constantFrom('none', 'open', 'closed'), minutes: fc.integer({ min: 0, max: 90 }) }),
        { minLength: n, maxLength: n },
      ),
      removed: fc.integer({ min: -1, max: n - 1 }),
      updates: fc.array(
        fc.record({ target: fc.integer({ min: 0, max: n }), name: nameArb, exe: exeArb, useOtherExe: fc.boolean() }),
        { minLength: 1, maxLength: 6 },
      ),
    }),
  );
  interface Step {
    before: Snapshot;
    after: Snapshot;
    out: OutgoingEvent[];
    targetId: string;
    name: string;
    exe: string;
    valid: boolean;
    conflict: boolean;
    targetOpen: boolean;
    targetRemoved: boolean;
  }
  async function runScenario(s: Scenario): Promise<Step[]> {
    const clock = new SimulatedClock(U_T0);
    let n = 0;
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage: createMemoryStorage(),
      localTime: fixedOffsetLocalTime(0),
      ids: () => `id-${++n}`,
      knownPackIds: ['p-default'],
      defaultPackId: 'p-default',
    });
    for (const g of s.games) engine.dispatch({ type: 'GameAdded', game: { name: g.name, source: 'manual', executable: g.exe } });
    s.plans.forEach((plan, i) => {
      const id = `id-${i + 1}`;
      if (plan.kind === 'none') return;
      engine.dispatch({ type: 'GameStarted', gameId: id, at: U_T0 });
      clock.set(U_T0 + plan.minutes * U_MIN);
      if (plan.kind === 'closed') engine.dispatch({ type: 'GameStopped', gameId: id, at: U_T0 + plan.minutes * U_MIN });
    });
    if (s.removed >= 0) engine.dispatch({ type: 'GameRemoved', gameId: `id-${s.removed + 1}` });
    const steps: Step[] = [];
    for (const u of s.updates) {
      const before = engine.getSnapshot();
      const targetId = u.target < s.games.length ? `id-${u.target + 1}` : 'unknown-id';
      const others = before.games.filter((g) => g.id !== targetId && g.removedAt === undefined);
      const exe = u.useOtherExe && others[0]?.executable !== undefined ? others[0].executable.toUpperCase() : u.exe;
      const out = engine.dispatch({ type: 'GameUpdated', gameId: targetId, name: u.name, executable: exe });
      const after = engine.getSnapshot();
      const target = before.games.find((g) => g.id === targetId);
      const valid = target !== undefined && target.removedAt === undefined && u.name.trim() !== '' && exe.trim() !== '';
      const key = exe.trim().toLowerCase();
      const conflict = valid && others.some((g) => (g.executable ?? '').trim().toLowerCase() === key);
      steps.push({
        before,
        after,
        out,
        targetId,
        name: u.name,
        exe,
        valid,
        conflict,
        targetOpen: before.openSessions.some((o) => o.gameId === targetId),
        targetRemoved: target?.removedAt !== undefined,
      });
    }
    return steps;
  }
  /** Throws when the step breaks an invariant. The generator and the engine both feed it. */
  function checkStep(step: Step): void {
    const { before, after, out } = step;
    expect(after.games.map((g) => g.id), 'ids and their order survive').toStrictEqual(before.games.map((g) => g.id));
    expect(after.openSessions, 'open sessions survive').toStrictEqual(before.openSessions);
    expect(after.totals, 'totals survive').toStrictEqual(before.totals);
    expect(after.continuousMinutes).toBe(before.continuousMinutes);
    expect(after.tier).toBe(before.tier);
    const warnings = out.filter((e) => e.type === 'Warning').map((e) => (e.type === 'Warning' ? e.code : ''));
    if (!step.valid) {
      expect(after.games, 'an invalid update changes nothing').toStrictEqual(before.games);
      expect(warnings, 'and warns').toStrictEqual(['INVALID_EVENT']);
      return;
    }
    const target = after.games.find((g) => g.id === step.targetId);
    expect(target?.name, 'trimmed name').toBe(step.name.trim());
    expect(target?.executable, 'trimmed executable').toBe(step.exe.trim());
    expect(target?.source, 'source kept').toBe('manual');
    expect(
      after.games.filter((g) => g.id !== step.targetId),
      'the other games are untouched',
    ).toStrictEqual(before.games.filter((g) => g.id !== step.targetId));
    expect(warnings, 'a shared executable is reported, nothing else is').toStrictEqual(step.conflict ? ['EXECUTABLE_CONFLICT'] : []);
  }
  it('ids, sessions and totals survive any update, and an invalid update changes nothing', async () => {
    await fc.assert(
      fc.asyncProperty(scenarioArb, async (scenario) => {
        for (const step of await runScenario(scenario)) checkStep(step);
      }),
      { numRuns: 200 },
    );
  }, PROPERTY_TIMEOUT_MS);
  it('guard: hostile and boundary updates are all generated', async () => {
    const seen: Record<string, number> = {};
    const count = (key: string, condition: boolean): void => {
      if (condition) seen[key] = (seen[key] ?? 0) + 1;
    };
    const scenarios = fc.sample(scenarioArb, { numRuns: 300, seed: 7 });
    for (const scenario of scenarios) {
      for (const step of await runScenario(scenario)) {
        count('valid', step.valid);
        count('valid and renamed', step.valid && step.after.games.some((g) => g.id === step.targetId && g.name !== step.before.games.find((b) => b.id === step.targetId)?.name));
        count('blank name', step.name.trim() === '');
        count('blank executable', step.exe.trim() === '');
        count('unknown id', step.targetId === 'unknown-id');
        count('removed target', step.targetRemoved);
        count('shared executable', step.conflict);
        count('target has an open session', step.targetOpen && step.valid);
        count('totals above zero', step.before.totals.todayMinutes > 0);
        count('name with outer spaces', step.name !== step.name.trim() && step.name.trim() !== '');
        count('executable with other case', step.valid && step.exe !== step.exe.toLowerCase());
      }
    }
    for (const key of ['valid', 'valid and renamed', 'blank name', 'blank executable', 'unknown id', 'removed target', 'shared executable', 'target has an open session', 'totals above zero', 'name with outer spaces', 'executable with other case']) {
      expect(seen[key] ?? 0, key).toBeGreaterThan(0);
    }
  }, PROPERTY_TIMEOUT_MS);
  it('liveness: an engine that ignores GameUpdated is caught', async () => {
    let caught = 0;
    let valid = 0;
    for (const scenario of fc.sample(scenarioArb, { numRuns: 100, seed: 11 })) {
      for (const step of await runScenario(scenario)) {
        if (!step.valid) continue;
        valid += 1;
        const nothing: Step = { ...step, after: step.before, out: [] };
        try {
          checkStep(nothing);
        } catch {
          caught += 1;
        }
      }
    }
    expect(valid, 'valid updates ran').toBeGreaterThan(20);
    expect(caught, 'a do-nothing engine fails most valid updates').toBeGreaterThan(valid * 0.8);
  }, PROPERTY_TIMEOUT_MS);
  it('detection: five broken engines are each caught in at least 18 of 20 seeded runs', async () => {
    const mutations: Record<string, (step: Step) => Step | null> = {
      'new id for the target': (step) =>
        step.valid ? { ...step, after: { ...step.after, games: step.after.games.map((g) => (g.id === step.targetId ? { ...g, id: 'changed' } : g)) } } : null,
      'open sessions dropped': (step) => (step.before.openSessions.length > 0 ? { ...step, after: { ...step.after, openSessions: [] } } : null),
      'totals reset': (step) => (step.before.totals.todayMinutes > 0 ? { ...step, after: { ...step.after, totals: { todayMinutes: 0, weekMinutes: 0, perGame: {} } } } : null),
      'invalid update still applied': (step) =>
        !step.valid && step.targetId !== 'unknown-id'
          ? { ...step, after: { ...step.after, games: step.after.games.map((g) => (g.id === step.targetId ? { ...g, name: 'broken' } : g)) } }
          : null,
      'name not trimmed': (step) =>
        step.valid && step.name !== step.name.trim()
          ? { ...step, after: { ...step.after, games: step.after.games.map((g) => (g.id === step.targetId ? { ...g, name: step.name } : g)) } }
          : null,
    };
    for (const [label, mutate] of Object.entries(mutations)) {
      let detected = 0;
      for (let seed = 0; seed < 20; seed += 1) {
        let caught = false;
        for (const scenario of fc.sample(scenarioArb, { numRuns: 25, seed })) {
          for (const step of await runScenario(scenario)) {
            const broken = mutate(step);
            if (broken === null) continue;
            try {
              checkStep(broken);
            } catch {
              caught = true;
            }
          }
        }
        if (caught) detected += 1;
      }
      expect(detected, `${label}: detected in ${detected} of 20 runs`).toBeGreaterThanOrEqual(18);
    }
  }, PROPERTY_TIMEOUT_MS * 4);
});
