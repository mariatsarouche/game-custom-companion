import { describe, expect, it } from 'vitest';
import { createToastStore } from './toasts';

describe('createToastStore add and list', () => {
  it('empty store', () => {
    expect(createToastStore().list()).toEqual([]);
  });

  it('add keeps id tier gameNames at', () => {
    const store = createToastStore();
    store.add({ reminderId: 'r1', tier: 2, at: 123_456, gameNames: ['G1', 'G2'] });
    expect(store.list()).toStrictEqual([
      { id: 'r1', tier: 2, at: 123_456, gameNames: ['G1', 'G2'] },
    ]);
  });

  it('list returns copies', () => {
    const store = createToastStore();
    const names = ['G1', 'G2'];
    store.add({ reminderId: 'r1', tier: 2, at: 123_456, gameNames: names });
    const first = store.list();
    first.push({ id: 'x', tier: 0, at: 0, gameNames: [] });
    const toast = first[0];
    if (toast === undefined) throw new Error('missing toast');
    toast.tier = 0;
    toast.gameNames.push('G3');
    names.push('G4');
    expect(store.list()).toStrictEqual([
      { id: 'r1', tier: 2, at: 123_456, gameNames: ['G1', 'G2'] },
    ]);
  });
});

describe('createToastStore ordering and duplicates', () => {
  const note = (reminderId: string, at: number, tier: 0 | 1 | 2 = 0) => ({
    reminderId,
    tier,
    at,
    gameNames: ['G'],
  });
  const ids = (store: ReturnType<typeof createToastStore>) => store.list().map((t) => t.id);

  it('issue order', () => {
    const store = createToastStore();
    store.add(note('r1', 1));
    store.add(note('r2', 2));
    store.add(note('r3', 3));
    expect(ids(store)).toEqual(['r1', 'r2', 'r3']);
  });

  it('not sorted', () => {
    const store = createToastStore();
    store.add(note('r3', 300));
    store.add(note('r1', 100));
    store.add(note('r2', 200));
    expect(ids(store)).toEqual(['r3', 'r1', 'r2']);
  });

  it('duplicate reminderId is ignored', () => {
    const store = createToastStore();
    store.add(note('r1', 1, 0));
    store.add(note('r1', 2, 2));
    const list = store.list();
    expect(list).toHaveLength(1);
    expect(list[0]?.tier).toBe(0);
    expect(list[0]?.at).toBe(1);
  });
});

describe('createToastStore dismiss', () => {
  const note = (reminderId: string) => ({ reminderId, tier: 0 as const, at: 1, gameNames: ['G'] });
  const ids = (store: ReturnType<typeof createToastStore>) => store.list().map((t) => t.id);

  it('dismiss removes one', () => {
    const store = createToastStore();
    store.add(note('r1'));
    store.add(note('r2'));
    store.add(note('r3'));
    store.dismiss('r2');
    expect(ids(store)).toEqual(['r1', 'r3']);
  });

  it('dismiss unknown id', () => {
    const store = createToastStore();
    store.add(note('r1'));
    store.add(note('r2'));
    const before = store.list();
    expect(() => store.dismiss('zz')).not.toThrow();
    expect(store.list()).toStrictEqual(before);
  });

  it('store needs no dispatch dependency', () => {
    expect(createToastStore.length).toBe(0);
    const store = createToastStore();
    store.add(note('r1'));
    store.dismiss('r1');
    expect(store.list()).toEqual([]);
  });
});

describe('createToastStore acknowledged', () => {
  const note = (reminderId: string) => ({ reminderId, tier: 0 as const, at: 1, gameNames: ['G'] });
  const ids = (store: ReturnType<typeof createToastStore>) => store.list().map((t) => t.id);

  it('acknowledged removes', () => {
    const store = createToastStore();
    store.add(note('r1'));
    store.add(note('r2'));
    store.acknowledged('r1');
    expect(ids(store)).toEqual(['r2']);
  });

  it('acknowledged unknown id', () => {
    const store = createToastStore();
    store.add(note('r1'));
    store.add(note('r2'));
    expect(() => store.acknowledged('zz')).not.toThrow();
    expect(ids(store)).toEqual(['r1', 'r2']);
  });
});

describe('createToastStore subscribe', () => {
  const note = (reminderId: string) => ({ reminderId, tier: 0 as const, at: 1, gameNames: ['G'] });

  it('subscribe notified', () => {
    const store = createToastStore();
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });
    store.add(note('r1'));
    expect(calls).toBe(1);
    store.add(note('r2'));
    expect(calls).toBe(2);
    store.dismiss('r1');
    expect(calls).toBe(3);
    store.acknowledged('r2');
    expect(calls).toBe(4);
  });

  it('unsubscribe stops', () => {
    const store = createToastStore();
    let a = 0;
    let b = 0;
    const unsubscribeA = store.subscribe(() => {
      a += 1;
    });
    store.subscribe(() => {
      b += 1;
    });
    unsubscribeA();
    store.add(note('r1'));
    expect(a).toBe(0);
    expect(b).toBe(1);
  });

  it('no notify on no-op', () => {
    const store = createToastStore();
    store.add(note('r1'));
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });
    store.dismiss('zz');
    store.acknowledged('zz');
    store.add(note('r1'));
    expect(calls).toBe(0);
  });
});

describe('createToastStore message', () => {
  const a = { reminderId: 'a', tier: 1 as const, at: 1000, gameNames: ['Doom'], message: 'boo' };
  const b = { reminderId: 'a', tier: 1 as const, at: 1000, gameNames: ['Doom'] };
  const first = (store: ReturnType<typeof createToastStore>) => {
    const t = store.list()[0];
    if (t === undefined) throw new Error('missing toast');
    return t;
  };

  it('add keeps the message', () => {
    const store = createToastStore();
    store.add(a);
    expect(store.list()).toStrictEqual([
      { id: 'a', tier: 1, at: 1000, gameNames: ['Doom'], message: 'boo' },
    ]);
  });

  it('add without a message gives no message key', () => {
    const store = createToastStore();
    store.add(b);
    expect(store.list()).toStrictEqual([{ id: 'a', tier: 1, at: 1000, gameNames: ['Doom'] }]);
    expect('message' in first(store)).toBe(false);
  });

  it('list returns copies that keep the message', () => {
    const store = createToastStore();
    store.add(a);
    first(store).message = 'x';
    expect(first(store).message).toBe('boo');
  });

  it('an empty string message is kept', () => {
    const store = createToastStore();
    store.add({ ...a, message: '' });
    expect(first(store).message).toBe('');
    expect('message' in first(store)).toBe(true);
  });
});
