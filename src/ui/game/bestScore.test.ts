import { describe, expect, it } from 'vitest';
import { BEST_SCORE_KEY, createBestStore } from './bestScore';

function memory(initial?: string, options: { getThrows?: boolean; setThrows?: boolean } = {}) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(BEST_SCORE_KEY, initial);
  const writes: string[] = [];
  return {
    data,
    writes,
    kv: {
      getItem(key: string) {
        if (options.getThrows === true) throw new Error('blocked');
        return data.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        if (options.setThrows === true) throw new Error('full');
        writes.push(`${key}=${value}`);
        data.set(key, value);
      },
    },
  };
}

describe('createBestStore', () => {
  it('uses its own key, not the app saved data', () => {
    expect(BEST_SCORE_KEY).toBe('costume-companion.ghost-jump.best');
  });

  it('starts at 0 with nothing stored', () => {
    expect(createBestStore(memory().kv).get()).toBe(0);
  });

  it('reads a stored whole number', () => {
    expect(createBestStore(memory('42').kv).get()).toBe(42);
    expect(createBestStore(memory('0').kv).get()).toBe(0);
  });

  it('treats hostile stored values as 0', () => {
    for (const bad of ['-5', 'NaN', 'abc', '12.5', '1e99', '', ' 7', '7 ', '{"a":1}', '99999999999999999999', '0x10', '+3']) {
      expect(createBestStore(memory(bad).kv).get(), JSON.stringify(bad)).toBe(0);
    }
  });

  it('treats a throwing getItem as 0', () => {
    expect(createBestStore(memory(undefined, { getThrows: true }).kv).get()).toBe(0);
  });

  it('submit stores a higher score and returns it', () => {
    const m = memory('10');
    const store = createBestStore(m.kv);
    expect(store.submit(25)).toBe(25);
    expect(m.writes).toEqual([`${BEST_SCORE_KEY}=25`]);
    expect(store.get()).toBe(25);
  });

  it('submit does not store a lower or an equal score', () => {
    const m = memory('10');
    const store = createBestStore(m.kv);
    expect(store.submit(3)).toBe(10);
    expect(store.submit(10)).toBe(10);
    expect(m.writes).toEqual([]);
  });

  it('submit ignores scores that are not whole numbers from 0 up', () => {
    const m = memory('10');
    const store = createBestStore(m.kv);
    for (const bad of [Number.NaN, 12.5, -1, Infinity, 1e300]) {
      expect(store.submit(bad), String(bad)).toBe(10);
    }
    expect(m.writes).toEqual([]);
  });

  it('a first score of 0 stores nothing', () => {
    const m = memory();
    expect(createBestStore(m.kv).submit(0)).toBe(0);
    expect(m.writes).toEqual([]);
  });

  it('a hostile stored value is replaced by the next real score', () => {
    const m = memory('garbage');
    expect(createBestStore(m.kv).submit(4)).toBe(4);
    expect(m.data.get(BEST_SCORE_KEY)).toBe('4');
  });

  it('a throwing setItem does not throw and the score is still returned', () => {
    const store = createBestStore(memory('1', { setThrows: true }).kv);
    expect(() => store.submit(9)).not.toThrow();
    expect(store.submit(9)).toBe(9);
  });
});
