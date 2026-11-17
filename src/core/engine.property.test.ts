import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { SimulatedClock } from './clock';
import { createEngine } from './engine';
import type { Engine } from './engine';
import { SeededRng } from './rng';
import { createMemoryStorage, fixedOffsetLocalTime } from './test-helpers';
import type { Ms, Snapshot } from './types';

/**
 * P11: determinism (R11.1-R11.4, R12.1-R12.2). Two engines built from one factory, fed the same
 * operations in lockstep, must return the same outgoing events and the same snapshots.
 * The generated value is the operation list itself, so fast-check shrinks the list.
 */
const T0: Ms = 640_800_000; // 1970-01-08 10:00 UTC, a Thursday
const GAP_MS = 120 * 1000; // maxTickGapSeconds (120) converted to ms inside the test only

type Op = { kind: 'tick'; dt: Ms };

const dtArb: fc.Arbitrary<Ms> = fc.oneof(
  fc.constant(0),
  fc.constant(GAP_MS - 1),
  fc.constant(GAP_MS),
  fc.constant(GAP_MS + 1),
  fc.integer({ min: 1, max: 60_000 }),
  fc.integer({ min: 3_600_000, max: 50_000_000 }),
);
const opArb: fc.Arbitrary<Op> = dtArb.map((dt): Op => ({ kind: 'tick', dt }));
const opsArb: fc.Arbitrary<Op[]> = fc.array(opArb, { maxLength: 30 });

interface Side {
  clock: SimulatedClock;
  engine: Engine;
  seen: Snapshot[];
}
type EngineWrap = (engine: Engine) => Engine;

/** One factory for both engines: own clock, own storage, own ids counter (never module-level). */
async function makeSide(wrap: EngineWrap): Promise<Side> {
  const clock = new SimulatedClock(T0);
  let n = 0;
  const real = await createEngine({
    clock,
    rng: new SeededRng(42),
    storage: createMemoryStorage(),
    localTime: fixedOffsetLocalTime(0),
    ids: () => `id-${++n}`,
    knownPackIds: ['p-default', 'p-two'],
    defaultPackId: 'p-default',
  });
  const engine = wrap(real);
  const seen: Snapshot[] = [];
  engine.subscribe((snapshot) => {
    seen.push(snapshot);
  });
  return { clock, engine, seen };
}

/** Lets the serialized save queue finish (as in engine.persistence.test.ts). */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

interface Stats {
  notifications: number;
  snapshotChanges: number;
}

/** Runs both engines in lockstep and compares events and snapshots after every operation. */
async function runLockstep(ops: readonly Op[], wrap: EngineWrap = (e) => e): Promise<Stats> {
  const a = await makeSide(wrap);
  const b = await makeSide(wrap);
  let snapshotChanges = 0;
  let previous = a.engine.getSnapshot();
  for (const op of ops) {
    a.clock.advance(op.dt);
    b.clock.advance(op.dt);
    const eventsA = a.engine.tick();
    const eventsB = b.engine.tick();
    await settle();
    expect(eventsB).toStrictEqual(eventsA);
    const snapshotA = a.engine.getSnapshot();
    expect(b.engine.getSnapshot()).toStrictEqual(snapshotA);
    if (JSON.stringify(snapshotA) !== JSON.stringify(previous)) snapshotChanges += 1;
    previous = snapshotA;
  }
  expect(b.seen).toStrictEqual(a.seen);
  return { notifications: a.seen.length, snapshotChanges };
}

/** An engine that acts on nothing must not pass: something has to be notified and something has to change. */
function assertLive(stats: Stats): void {
  if (stats.notifications === 0) throw new Error('liveness: no subscriber notification occurred');
  if (stats.snapshotChanges === 0) throw new Error('liveness: no snapshot ever changed');
}

describe('P11 determinism', () => {
  it('P11 tick-only: two engines agree', async () => {
    const total: Stats = { notifications: 0, snapshotChanges: 0 };
    await fc.assert(
      fc.asyncProperty(opsArb, async (ops) => {
        const stats = await runLockstep(ops);
        total.notifications += stats.notifications;
        total.snapshotChanges += stats.snapshotChanges;
      }),
    );
    assertLive(total);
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
    const stats = await runLockstep(ops, dead);
    expect(() => assertLive(stats)).toThrow(/liveness/);
  });
});
