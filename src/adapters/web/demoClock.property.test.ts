import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AdvanceableClock } from '../../core/engine';
import { MAX_OFFSET_MS, createDemoClock } from './demoClock';
import type { KeyValueStore } from './keyValueStore';

function mapStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

interface Step {
  real: number;
  advance: number;
}

const advanceArb = fc.oneof(
  { weight: 3, arbitrary: fc.integer({ min: 1, max: 5 }) },
  { weight: 3, arbitrary: fc.constantFrom(120_000, 2 ** 32, 2 ** 32 + 1) },
  { weight: 2, arbitrary: fc.integer({ min: 1, max: MAX_OFFSET_MS }) },
  { weight: 1, arbitrary: fc.constant(MAX_OFFSET_MS) },
);
const realStepArb = fc.oneof(
  fc.constant(0),
  fc.integer({ min: 0, max: 10_000 }),
  fc.integer({ min: 0, max: 2 ** 40 }),
);

// Keeps the longest prefix whose running sum of advances stays at or below the cap.
function trimToCap(steps: Step[]): Step[] {
  const kept: Step[] = [];
  let sum = 0;
  for (const s of steps) {
    if (sum + s.advance > MAX_OFFSET_MS) break;
    sum += s.advance;
    kept.push(s);
  }
  return kept;
}

const stepsArb = fc
  .array(fc.record({ real: realStepArb, advance: advanceArb }), { maxLength: 30 })
  .map(trimToCap);
const startArb = fc.integer({ min: 0, max: 2 ** 41 });
const scenarioArb = fc.record({ start: startArb, steps: stepsArb });

type Scenario = { start: number; steps: Step[] };

const total = (steps: Step[]): number => steps.reduce((a, s) => a + s.advance, 0);

// Returns true when the clock obeys W1 for this scenario.
function obeysW1(make: (realNow: () => number, store: KeyValueStore) => AdvanceableClock, sc: Scenario): boolean {
  let real = sc.start;
  const clock = make(() => real, mapStore());
  let previous = clock.now();
  let sum = 0;
  for (const step of sc.steps) {
    real += step.real;
    clock.advance(step.advance);
    sum += step.advance;
    const now = clock.now();
    if (now < previous) return false;
    if (now !== real + sum) return false;
    previous = now;
  }
  return true;
}

const realClock = (realNow: () => number, store: KeyValueStore): AdvanceableClock =>
  createDemoClock({ realNow, store });

describe('demo clock W1: never decreases and equals real plus sum', () => {
  it('W1', () => {
    fc.assert(fc.property(scenarioArb, (sc) => obeysW1(realClock, sc)));
  });

  it('W1 generator coverage', () => {
    const sample = fc.sample(scenarioArb, 500);
    const has = (pred: (sc: Scenario) => boolean) => sample.some(pred);
    expect(has((sc) => sc.steps.length === 0)).toBe(true);
    expect(has((sc) => sc.steps.length === 1)).toBe(true);
    expect(has((sc) => sc.steps.length >= 10)).toBe(true);
    expect(
      has((sc) => sc.steps.some((s, i) => i > 0 && s.real === 0 && sc.steps[i - 1]?.real === 0)),
    ).toBe(true);
    expect(has((sc) => total(sc.steps) > 2 ** 32)).toBe(true);
    expect(has((sc) => total(sc.steps) === MAX_OFFSET_MS)).toBe(true);
  });

  it('W1 liveness', () => {
    // a clock whose advance does nothing must be caught by the same property
    const inert = (realNow: () => number, store: KeyValueStore): AdvanceableClock => ({
      now: createDemoClock({ realNow, store }).now,
      advance: () => undefined,
    });
    const caught = fc.check(
      fc.property(scenarioArb, (sc) => obeysW1(inert, sc)),
      { numRuns: 100 },
    );
    expect(caught.failed).toBe(true);

    // and the real property really runs scenarios with a total above 0
    let withAdvances = 0;
    fc.assert(
      fc.property(scenarioArb, (sc) => {
        if (total(sc.steps) > 0) withAdvances += 1;
        return obeysW1(realClock, sc);
      }),
    );
    expect(withAdvances).toBeGreaterThan(0);
  });
});

// W2: a clock built later from the same store sees the same offset.
const invalidAdvanceArb = fc.constantFrom(0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_OFFSET_MS + 1);
const mixedAdvanceArb = fc.oneof(
  { weight: 3, arbitrary: advanceArb },
  { weight: 2, arbitrary: invalidAdvanceArb },
);
const w2ScenarioArb = fc.record({
  start: startArb,
  advances: fc.array(mixedAdvanceArb, { maxLength: 20 }),
});
type W2Scenario = { start: number; advances: number[] };

const isValidAdvance = (ms: number): boolean => Number.isInteger(ms) && ms > 0;

// True when a second clock from the same store agrees with the first one.
function obeysW2(wrapStore: (store: KeyValueStore) => KeyValueStore, sc: W2Scenario): boolean {
  const store = wrapStore(mapStore());
  const real = sc.start;
  const a = createDemoClock({ realNow: () => real, store });
  for (const ms of sc.advances) a.advance(ms);
  const b = createDemoClock({ realNow: () => real, store });
  const offset = a.now() - real;
  return b.now() === a.now() && offset >= 0 && offset <= MAX_OFFSET_MS;
}

describe('demo clock W2: a new clock from the same store has the same offset', () => {
  it('W2', () => {
    fc.assert(fc.property(w2ScenarioArb, (sc) => obeysW2((s) => s, sc)));
  });

  it('W2 generator coverage', () => {
    const sample = fc.sample(w2ScenarioArb, 500);
    const has = (pred: (sc: W2Scenario) => boolean) => sample.some(pred);
    const validCount = (sc: W2Scenario) => sc.advances.filter(isValidAdvance).length;
    const passesCap = (sc: W2Scenario) => {
      let offset = 0;
      for (const ms of sc.advances) {
        if (!isValidAdvance(ms)) continue;
        if (offset + ms > MAX_OFFSET_MS) return true;
        offset += ms;
      }
      return false;
    };
    const validTotal = (sc: W2Scenario) => sc.advances.filter(isValidAdvance).reduce((a, b) => a + b, 0);
    expect(has((sc) => sc.advances.length === 0)).toBe(true);
    expect(has((sc) => sc.advances.length >= 10)).toBe(true);
    expect(has((sc) => validTotal(sc) > 2 ** 32)).toBe(true);
    expect(has((sc) => sc.advances.some((ms) => !isValidAdvance(ms)) && validCount(sc) >= 1)).toBe(true);
    expect(has(passesCap)).toBe(true);
    expect(has((sc) => validCount(sc) >= 2)).toBe(true);
  });

  it('W2 liveness', () => {
    // a clock that never persists must be caught by the same property
    const dropWrites = (store: KeyValueStore): KeyValueStore => ({
      getItem: (k) => store.getItem(k),
      setItem: () => undefined,
      removeItem: (k) => store.removeItem(k),
    });
    const caught = fc.check(
      fc.property(w2ScenarioArb, (sc) => obeysW2(dropWrites, sc)),
      { numRuns: 100 },
    );
    expect(caught.failed).toBe(true);

    // and the real property really runs scenarios where clock A has a non-zero offset
    let withOffset = 0;
    fc.assert(
      fc.property(w2ScenarioArb, (sc) => {
        const probe = createDemoClock({ realNow: () => sc.start, store: mapStore() });
        for (const ms of sc.advances) probe.advance(ms);
        if (probe.now() - sc.start > 0) withOffset += 1;
        return obeysW2((s) => s, sc);
      }),
    );
    expect(withOffset).toBeGreaterThan(0);
  });
});
