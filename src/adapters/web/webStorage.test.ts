import { describe, expect, it, vi } from 'vitest';
import type { KeyValueStore } from './keyValueStore';
import { STORAGE_KEYS, createWebStorage } from './webStorage';

function fakeStore(
  initial: Record<string, string> = {},
  fail: { get?: boolean; set?: boolean } = {},
): KeyValueStore & {
  reads: string[];
  writes: [string, string][];
  removes: string[];
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  const reads: string[] = [];
  const writes: [string, string][] = [];
  const removes: string[] = [];
  return {
    reads,
    writes,
    removes,
    data,
    getItem(k) {
      reads.push(k);
      if (fail.get === true) throw new Error('get failed');
      return data.get(k) ?? null;
    },
    setItem(k, v) {
      writes.push([k, v]);
      if (fail.set === true) throw new Error('set failed');
      data.set(k, v);
    },
    removeItem(k) {
      removes.push(k);
      data.delete(k);
    },
  };
}

describe('createWebStorage load', () => {
  it('load returns null when nothing saved', async () => {
    const storage = createWebStorage({ store: fakeStore() });
    expect(await storage.load()).toBeNull();
  });

  it('load reads gcc.data', async () => {
    const store = fakeStore({ 'gcc.data': 'd', 'gcc.backup': 'b' });
    const storage = createWebStorage({ store });
    expect(await storage.load()).toBe('d');
    expect(store.reads).toEqual(['gcc.data']);
    expect(STORAGE_KEYS).toStrictEqual({ data: 'gcc.data', backup: 'gcc.backup' });
  });
});

describe('createWebStorage save', () => {
  it('round trip', async () => {
    const storage = createWebStorage({ store: fakeStore() });
    await storage.save('x');
    expect(await storage.load()).toBe('x');
  });

  it('save writes gcc.data', async () => {
    const store = fakeStore();
    const storage = createWebStorage({ store });
    await storage.save('x');
    expect(store.writes).toEqual([['gcc.data', 'x']]);
  });
});

describe('createWebStorage backup', () => {
  it('backup uses its own key', async () => {
    const store = fakeStore({ 'gcc.data': 'a' });
    const storage = createWebStorage({ store });
    await storage.backup('b');
    expect(store.data.get('gcc.backup')).toBe('b');
    expect(store.data.get('gcc.data')).toBe('a');
    expect(store.removes).toEqual([]);
  });

  it('backup does not change load', async () => {
    const storage = createWebStorage({ store: fakeStore() });
    await storage.save('a');
    await storage.backup('b');
    expect(await storage.load()).toBe('a');
  });

  it('second backup overwrites the first', async () => {
    const store = fakeStore();
    const storage = createWebStorage({ store });
    await storage.save('a');
    await storage.backup('b1');
    await storage.backup('b2');
    expect(store.data.get('gcc.backup')).toBe('b2');
    expect([...store.data.keys()].sort()).toEqual(['gcc.backup', 'gcc.data']);
  });
});

describe('createWebStorage fallback', () => {
  it('throwing getItem falls back once', async () => {
    const onFallback = vi.fn();
    const storage = createWebStorage({ store: fakeStore({}, { get: true }), onFallback });
    expect(await storage.load()).toBeNull();
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(onFallback).toHaveBeenCalledWith();
  });

  it('throwing setItem keeps data in memory', async () => {
    const onFallback = vi.fn();
    const storage = createWebStorage({ store: fakeStore({}, { set: true }), onFallback });
    await expect(storage.save('v')).resolves.toBeUndefined();
    expect(await storage.load()).toBe('v');
    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it('onFallback only once', async () => {
    const onFallback = vi.fn();
    const storage = createWebStorage({ store: fakeStore({}, { get: true, set: true }), onFallback });
    await storage.load();
    await storage.save('v');
    await storage.backup('b');
    expect(onFallback).toHaveBeenCalledTimes(1);
  });
});

describe('createWebStorage fallback lasts for the page load', () => {
  it('no store calls after fallback', async () => {
    const onFallback = vi.fn();
    const store = fakeStore({}, { get: true });
    const storage = createWebStorage({ store, onFallback });
    await storage.load();
    expect(store.reads).toHaveLength(1);
    await storage.load();
    await storage.save('a');
    await storage.backup('b');
    expect(store.reads).toHaveLength(1);
    expect(store.writes).toHaveLength(0);
    expect(store.removes).toHaveLength(0);

    const store2 = fakeStore({}, { set: true });
    const storage2 = createWebStorage({ store: store2 });
    await storage2.save('a');
    expect(store2.writes).toHaveLength(1);
    await storage2.load();
    await storage2.save('c');
    await storage2.backup('b');
    expect(store2.writes).toHaveLength(1);
    expect(store2.removes).toHaveLength(0);
  });

  it('backup falls back', async () => {
    const onFallback = vi.fn();
    const data = new Map<string, string>();
    const store: KeyValueStore = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => {
        if (k === 'gcc.backup') throw new Error('quota');
        data.set(k, v);
      },
      removeItem: (k) => {
        data.delete(k);
      },
    };
    const storage = createWebStorage({ store, onFallback });
    await storage.save('a');
    await expect(storage.backup('b')).resolves.toBeUndefined();
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(await storage.load()).toBe('a');
  });

  it('load after a setItem failure returns null if the store read throws', async () => {
    let armed = false;
    const store: KeyValueStore = {
      getItem: () => {
        if (armed) throw new Error('read failed');
        return null;
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    const storage = createWebStorage({ store });
    await storage.backup('b');
    armed = true;
    await expect(storage.load()).resolves.toBeNull();
  });

  it('missing onFallback does not crash', async () => {
    const storage = createWebStorage({ store: fakeStore({}, { get: true }) });
    await expect(storage.load()).resolves.toBeNull();
  });
});

describe('createWebStorage memory first and custom keys', () => {
  it('save after a getItem failure is served from memory', async () => {
    const storage = createWebStorage({ store: fakeStore({}, { get: true }) });
    expect(await storage.load()).toBeNull();
    await storage.save('v');
    expect(await storage.load()).toBe('v');
  });

  it('custom keys are used and default keys are never touched', async () => {
    const store = fakeStore({ 'x.d': 'old' });
    const storage = createWebStorage({ store, keys: { data: 'x.d', backup: 'x.b' } });
    expect(await storage.load()).toBe('old');
    await storage.save('s');
    await storage.backup('b');
    expect(await storage.load()).toBe('s');
    expect(store.data.get('x.d')).toBe('s');
    expect(store.data.get('x.b')).toBe('b');
    expect([...store.data.keys()].sort()).toEqual(['x.b', 'x.d']);
    expect(store.reads.every((k) => k === 'x.d')).toBe(true);
    expect(store.writes).toEqual([
      ['x.d', 's'],
      ['x.b', 'b'],
    ]);
    expect(store.removes).toEqual([]);
  });
});
