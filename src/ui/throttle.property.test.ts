import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Scheduler } from '../ports/Scheduler';
import { createThrottle } from './throttle';

type Op = { kind: 'call'; arg: number } | { kind: 'fire' };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  { weight: 3, arbitrary: fc.record({ kind: fc.constant('call' as const), arg: fc.integer({ min: 0, max: 4 }) }) },
  { weight: 2, arbitrary: fc.constant({ kind: 'fire' as const }) },
);
const opsArb = fc.array(opArb, { minLength: 0, maxLength: 40 });

interface FakeTimer {
  fn: () => void;
  fired: boolean;
}

// Fake scheduler that also records the order of deliveries ('D') and timer creations ('T').
function harness(factory: typeof createThrottle) {
  const timers: FakeTimer[] = [];
  const events: ('D' | 'T')[] = [];
  const delivered: number[] = [];
  const scheduler: Scheduler = {
    setTimeout(fn) {
      const t: FakeTimer = { fn, fired: false };
      timers.push(t);
      events.push('T');
      return t;
    },
    clearTimeout(handle) {
      (handle as FakeTimer).fired = true; // a cleared timer is no longer active
    },
    setInterval() {
      throw new Error('unused');
    },
    clearInterval() {
      throw new Error('unused');
    },
  };
  const throttle = factory(
    (a: number) => {
      delivered.push(a);
      events.push('D');
    },
    250,
    scheduler,
  );
  const activeTimer = (): FakeTimer | undefined => {
    const last = timers[timers.length - 1];
    return last !== undefined && !last.fired ? last : undefined;
  };
  return { throttle, timers, events, delivered, activeTimer };
}

// True when the throttle matches an independent model of "one delivery per window".
function obeysW3(factory: typeof createThrottle, ops: Op[]): boolean {
  const h = harness(factory);
  let timerActive = false;
  let hasPending = false;
  let pending = 0;
  const modelDelivered: number[] = [];
  let modelTimers = 0;
  for (const op of ops) {
    if (op.kind === 'call') {
      h.throttle.call(op.arg);
      if (timerActive) {
        pending = op.arg;
        hasPending = true;
      } else {
        modelDelivered.push(op.arg);
        modelTimers += 1;
        timerActive = true;
      }
    } else {
      const active = h.activeTimer();
      if ((active !== undefined) !== timerActive) return false;
      if (active === undefined) continue;
      active.fired = true;
      active.fn();
      if (hasPending) {
        modelDelivered.push(pending);
        modelTimers += 1;
        hasPending = false;
      } else {
        timerActive = false;
      }
    }
    if (h.delivered.length !== modelDelivered.length) return false;
    if (h.timers.length !== modelTimers) return false;
    if (h.delivered.some((v, i) => v !== modelDelivered[i])) return false;
  }
  // no window ever holds two deliveries: every delivery is followed by its timer creation
  for (let i = 1; i < h.events.length; i++) {
    if (h.events[i] === 'D' && h.events[i - 1] === 'D') return false;
  }
  return true;
}

// Model-only statistics, used to show the generator reaches the interesting cases.
function stats(ops: Op[]) {
  let timerActive = false;
  let hasPending = false;
  let callsInWindow = 0;
  let maxCallsInWindow = 0;
  let firesWithTimer = 0;
  let emptyFireThenCall = false;
  let equalConsecutiveCalls = false;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op === undefined) continue;
    const next = ops[i + 1];
    if (op.kind === 'call') {
      if (next?.kind === 'call' && next.arg === op.arg) equalConsecutiveCalls = true;
      if (timerActive) {
        hasPending = true;
      } else {
        timerActive = true;
        callsInWindow = 0;
      }
      callsInWindow += 1;
      maxCallsInWindow = Math.max(maxCallsInWindow, callsInWindow);
    } else if (timerActive) {
      firesWithTimer += 1;
      if (hasPending) {
        hasPending = false;
        callsInWindow = 0;
      } else {
        timerActive = false;
        if (next?.kind === 'call') emptyFireThenCall = true;
      }
    }
  }
  return { maxCallsInWindow, firesWithTimer, emptyFireThenCall, equalConsecutiveCalls, endsActive: timerActive };
}

describe('throttle W3: at most one delivery per window', () => {
  it('W3 at most one per window', () => {
    fc.assert(fc.property(opsArb, (ops) => obeysW3(createThrottle, ops)));
  });

  it('W3 generator coverage', () => {
    const sample = fc.sample(opsArb, 500).map(stats);
    expect(sample.some((s) => s.maxCallsInWindow >= 3)).toBe(true);
    expect(sample.some((s) => s.firesWithTimer >= 2)).toBe(true);
    expect(sample.some((s) => s.equalConsecutiveCalls)).toBe(true);
    expect(sample.some((s) => s.emptyFireThenCall)).toBe(true);
    expect(sample.some((s) => s.endsActive)).toBe(true);
  });

  it('W3 liveness', () => {
    // a throttle that never delivers must be caught by the same property
    const silent: typeof createThrottle = (_fn, ms, scheduler) =>
      createThrottle(() => undefined, ms, scheduler);
    const caught = fc.check(
      fc.property(opsArb, (ops) => obeysW3(silent, ops)),
      { numRuns: 100 },
    );
    expect(caught.failed).toBe(true);

    // and the real property really runs sequences that deliver something
    let withDeliveries = 0;
    fc.assert(
      fc.property(opsArb, (ops) => {
        const h = harness(createThrottle);
        for (const op of ops) {
          if (op.kind === 'call') h.throttle.call(op.arg);
          else {
            const t = h.activeTimer();
            if (t !== undefined) {
              t.fired = true;
              t.fn();
            }
          }
        }
        if (h.delivered.length > 0) withDeliveries += 1;
        return obeysW3(createThrottle, ops);
      }),
    );
    expect(withDeliveries).toBeGreaterThan(0);
  });
});

// --- 7.1b: the last argument is delivered -------------------------------------------------

interface DrainInput {
  ops: Op[];
  useFlush: boolean;
}

const drainArb: fc.Arbitrary<DrainInput> = fc.record({
  ops: opsArb.filter((ops) => ops.some((o) => o.kind === 'call')),
  useFlush: fc.boolean(),
});

// Inline copy of the throttle with one optional, deliberate bug.
type Bug = 'none' | 'dropTrailing' | 'firstPending' | 'flushNoDeliver';
function bugged(bug: Bug): typeof createThrottle {
  return <A,>(fn: (arg: A) => void, ms: number, scheduler: Scheduler) => {
    let timer: unknown = null;
    let hasPending = false;
    let pending: A | undefined;
    const open = (): void => {
      timer = scheduler.setTimeout(onFire, ms);
    };
    function onFire(): void {
      if (hasPending && bug !== 'dropTrailing') {
        const a = pending as A;
        hasPending = false;
        pending = undefined;
        fn(a);
        open();
      } else {
        timer = null;
      }
    }
    return {
      call(arg: A) {
        if (timer === null) {
          fn(arg);
          open();
        } else {
          if (!(bug === 'firstPending' && hasPending)) pending = arg;
          hasPending = true;
        }
      },
      flush() {
        if (!hasPending) return;
        scheduler.clearTimeout(timer);
        timer = null;
        const a = pending as A;
        hasPending = false;
        pending = undefined;
        if (bug !== 'flushNoDeliver') fn(a);
      },
    };
  };
}

// True when, after draining, the last delivered argument is the last call's argument.
function deliversLast(factory: typeof createThrottle, input: DrainInput): boolean {
  const h = harness(factory);
  let lastCall: number | undefined;
  for (const op of input.ops) {
    if (op.kind === 'call') {
      h.throttle.call(op.arg);
      lastCall = op.arg;
    } else {
      const t = h.activeTimer();
      if (t !== undefined) {
        t.fired = true;
        t.fn();
      }
    }
  }
  if (input.useFlush) {
    h.throttle.flush();
  } else {
    let guard = 0;
    for (let t = h.activeTimer(); t !== undefined; t = h.activeTimer()) {
      if (++guard > 10) return false;
      t.fired = true;
      t.fn();
    }
  }
  return h.delivered[h.delivered.length - 1] === lastCall;
}

// Model-only facts about the end of a sequence.
function endState(ops: Op[]) {
  let timerActive = false;
  let hasPending = false;
  let callsInWindow = 0;
  let lastCallDeferred = false;
  let firstArg: number | undefined;
  let lastArg: number | undefined;
  for (const op of ops) {
    if (op.kind === 'call') {
      firstArg ??= op.arg;
      lastArg = op.arg;
      if (timerActive) {
        hasPending = true;
        lastCallDeferred = true;
      } else {
        timerActive = true;
        callsInWindow = 0;
        lastCallDeferred = false;
      }
      callsInWindow += 1;
    } else if (timerActive) {
      lastCallDeferred = false;
      if (hasPending) {
        hasPending = false;
        callsInWindow = 0;
      } else {
        timerActive = false;
      }
    }
  }
  return { hasPending, callsInWindow, lastCallDeferred, differentArgs: firstArg !== lastArg };
}

describe('throttle W3: the last argument is delivered', () => {
  it('W3 last argument delivered', () => {
    fc.assert(fc.property(drainArb, (input) => deliversLast(createThrottle, input)));
  });

  it('W3 last-arg coverage', () => {
    const sample = fc.sample(drainArb, 500).map((i) => ({ ...endState(i.ops), useFlush: i.useFlush }));
    expect(sample.some((s) => s.lastCallDeferred)).toBe(true);
    expect(sample.some((s) => s.useFlush && !s.hasPending)).toBe(true);
    expect(sample.some((s) => s.differentArgs)).toBe(true);
    expect(sample.some((s) => s.callsInWindow >= 3)).toBe(true);
  });

  it('W3 mutants detected', () => {
    const property = (factory: typeof createThrottle) =>
      fc.property(drainArb, (input) => deliversLast(factory, input));
    const failedSeeds = (bug: Bug): number => {
      let failed = 0;
      for (let seed = 1; seed <= 20; seed++) {
        if (fc.check(property(bugged(bug)), { seed }).failed) failed += 1;
      }
      return failed;
    };
    // the inline copy is faithful: with no bug it passes on every seed
    expect(failedSeeds('none')).toBe(0);
    expect(failedSeeds('dropTrailing')).toBeGreaterThanOrEqual(18);
    expect(failedSeeds('firstPending')).toBeGreaterThanOrEqual(18);
    expect(failedSeeds('flushNoDeliver')).toBeGreaterThanOrEqual(18);
  });
});
