import { describe, expect, it } from 'vitest';
import { advance, createEngine } from '../../core/engine';
import { SeededRng } from '../../core/rng';
import { createMemoryStorage, fixedOffsetLocalTime } from '../../core/test-helpers';
import { OFFSET_KEY, createDemoClock } from './demoClock';
import type { KeyValueStore } from './keyValueStore';

function fakeStore(initial: Record<string, string> = {}): KeyValueStore & { reads: string[]; writes: [string, string][] } {
  const data = new Map(Object.entries(initial));
  const reads: string[] = [];
  const writes: [string, string][] = [];
  return {
    reads,
    writes,
    getItem(k) {
      reads.push(k);
      return data.get(k) ?? null;
    },
    setItem(k, v) {
      writes.push([k, v]);
      data.set(k, v);
    },
    removeItem(k) {
      data.delete(k);
    },
  };
}

// compile-time only: the browser's localStorage must satisfy KeyValueStore
const typeCheck = (): KeyValueStore => localStorage;
void typeCheck;

describe('createDemoClock now()', () => {
  it('now equals realNow when nothing saved', () => {
    const clock = createDemoClock({ realNow: () => 1_700_000_000_000, store: fakeStore() });
    expect(clock.now()).toBe(1_700_000_000_000);
  });

  it('now tracks realNow', () => {
    let real = 1_700_000_000_000;
    const clock = createDemoClock({ realNow: () => real, store: fakeStore() });
    real = 5;
    expect(clock.now()).toBe(5);
    real = 9;
    expect(clock.now()).toBe(9);
  });

  it('reads the given key', () => {
    const store = fakeStore({ k: '7' });
    const clock = createDemoClock({ realNow: () => 1_000, store, key: 'k' });
    expect(clock.now()).toBe(1_007);
    expect(store.reads).toEqual(['k']);
  });
});

describe('createDemoClock unreadable store', () => {
  it('throwing getItem gives offset 0', () => {
    const store: KeyValueStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    let clock: ReturnType<typeof createDemoClock> | undefined;
    expect(() => {
      clock = createDemoClock({ realNow: () => 1_000_000, store });
    }).not.toThrow();
    expect(clock?.now()).toBe(1_000_000);
  });
});

describe('createDemoClock saved offset', () => {
  const REAL = 1_000_000;
  const clockWith = (saved: string) =>
    createDemoClock({ realNow: () => REAL, store: fakeStore({ k: saved }), key: 'k' });

  it('valid saved offset', () => {
    expect(clockWith('5000').now()).toBe(1_005_000);
  });

  it.each(['abc', 'NaN', '-1', '1.5', 'Infinity', '315360000001'])(
    'invalid saved offset gives 0: %s',
    (saved) => {
      expect(clockWith(saved).now()).toBe(REAL);
    },
  );

  it('boundary offsets accepted', () => {
    expect(clockWith('315360000000').now()).toBe(315_361_000_000);
    expect(clockWith('0').now()).toBe(REAL);
  });
});

describe('createDemoClock advance', () => {
  const REAL = 1_000_000;

  it('advance adds to offset', () => {
    const clock = createDemoClock({ realNow: () => REAL, store: fakeStore() });
    clock.advance(1000);
    expect(clock.now()).toBe(1_001_000);
  });

  it('advance persists cumulative offset', () => {
    const store = fakeStore();
    const clock = createDemoClock({ realNow: () => REAL, store, key: 'k' });
    clock.advance(1000);
    clock.advance(2500);
    expect(store.writes).toEqual([
      ['k', '1000'],
      ['k', '3500'],
    ]);
    expect(clock.now()).toBe(1_003_500);
  });

  it('advance of 1 ms uses the default key', () => {
    const store = fakeStore();
    const clock = createDemoClock({ realNow: () => REAL, store });
    clock.advance(1);
    expect(store.writes).toEqual([['gcc.offset', '1']]);
    expect(clock.now()).toBe(1_000_001);
    expect(OFFSET_KEY).toBe('gcc.offset');
  });
});

describe('createDemoClock advance edge cases', () => {
  const REAL = 1_000_000;

  it.each([0, -5, 1.5, NaN, Infinity, -Infinity])('advance ignores invalid values: %s', (ms) => {
    const store = fakeStore();
    const clock = createDemoClock({ realNow: () => REAL, store });
    expect(() => clock.advance(ms)).not.toThrow();
    expect(clock.now()).toBe(REAL);
    expect(store.writes).toHaveLength(0);
  });

  it('advance respects the cap', () => {
    const store = fakeStore({ 'gcc.offset': '315359999999' });
    const clock = createDemoClock({ realNow: () => REAL, store });
    clock.advance(1);
    expect(store.writes).toEqual([['gcc.offset', '315360000000']]);
    expect(clock.now()).toBe(315_361_000_000);
    clock.advance(1);
    expect(store.writes).toHaveLength(1);
    expect(clock.now()).toBe(315_361_000_000);

    const fresh = fakeStore();
    const clock2 = createDemoClock({ realNow: () => REAL, store: fresh });
    clock2.advance(315_360_000_001);
    clock2.advance(Number.MAX_SAFE_INTEGER);
    expect(clock2.now()).toBe(REAL);
    expect(fresh.writes).toHaveLength(0);
  });

  it('throwing setItem is swallowed', () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    const clock = createDemoClock({ realNow: () => REAL, store });
    expect(() => clock.advance(1000)).not.toThrow();
    expect(clock.now()).toBe(1_001_000);
    clock.advance(500);
    expect(clock.now()).toBe(1_001_500);
  });
});

describe('core advance with the demo clock', () => {
  const REAL = 1_700_000_000_000;

  async function setup() {
    const store = fakeStore();
    const clock = createDemoClock({ realNow: () => REAL, store });
    const engine = await createEngine({
      clock,
      rng: new SeededRng(1),
      storage: createMemoryStorage(),
      localTime: fixedOffsetLocalTime(0),
      ids: (() => {
        let n = 0;
        return () => `id-${++n}`;
      })(),
      knownPackIds: ['p-default'],
      defaultPackId: 'p-default',
    });
    let notifications = 0;
    engine.subscribe(() => {
      notifications += 1;
    });
    return { store, clock, engine, count: () => notifications };
  }

  it('core advance reaches target', async () => {
    const { engine, clock } = await setup();
    advance(engine, clock, 3_600_000);
    expect(clock.now()).toBe(REAL + 3_600_000);
  });

  it('tick count matches step size', async () => {
    const a = await setup();
    advance(a.engine, a.clock, 10_800_000);
    expect(a.count()).toBe(90);
    const b = await setup();
    advance(b.engine, b.clock, 130_000);
    expect(b.count()).toBe(2);
  });

  it('persistence call per step', async () => {
    const { engine, clock, store } = await setup();
    advance(engine, clock, 130_000);
    expect(store.writes).toEqual([
      ['gcc.offset', '120000'],
      ['gcc.offset', '130000'],
    ]);
  });
});

describe('createDemoClock hold', () => {
  it('hold freezes the real part of now', () => {
    let real = 1_000;
    const clock = createDemoClock({ realNow: () => real, store: fakeStore({ k: '500' }), key: 'k' });
    clock.hold();
    real = 9_000;
    expect(clock.now()).toBe(1_500);
    real = 12_345;
    expect(clock.now()).toBe(1_500);
  });

  it('advance while held still moves now and persists', () => {
    let real = 1_000;
    const store = fakeStore();
    const clock = createDemoClock({ realNow: () => real, store, key: 'k' });
    clock.hold();
    real = 5_000;
    clock.advance(2_000);
    expect(clock.now()).toBe(3_000);
    expect(store.writes).toEqual([['k', '2000']]);
  });

  it('release restores live time and keeps the offset', () => {
    let real = 1_000;
    const clock = createDemoClock({ realNow: () => real, store: fakeStore() });
    const release = clock.hold();
    clock.advance(2_000);
    real = 5_000;
    expect(clock.now()).toBe(3_000);
    release();
    expect(clock.now()).toBe(7_000);
    real = 6_000;
    expect(clock.now()).toBe(8_000);
  });

  it('a second hold while held is a no-op and its release does not unfreeze', () => {
    let real = 1_000;
    const clock = createDemoClock({ realNow: () => real, store: fakeStore() });
    const first = clock.hold();
    real = 2_000;
    const second = clock.hold();
    real = 3_000;
    second();
    expect(clock.now()).toBe(1_000);
    first();
    expect(clock.now()).toBe(3_000);
  });

  it('hold and release write nothing to the store', () => {
    const store = fakeStore({ k: '500' });
    const clock = createDemoClock({ realNow: () => 1_000, store, key: 'k' });
    const release = clock.hold();
    clock.hold();
    release();
    expect(store.writes).toEqual([]);
  });
});
