import { describe, expect, it } from 'vitest';
import type { OutgoingEvent } from '../core/types';
import { createLogStore } from './logStore';

function warn(message: string): OutgoingEvent {
  return { type: 'Warning', code: 'INVALID_EVENT', message };
}

describe('createLogStore', () => {
  it('list keeps order and returns a copy', () => {
    const store = createLogStore();
    const a = warn('A');
    const b = warn('B');
    const c = warn('C');
    store.append(a);
    store.append(b);
    store.append(c);
    expect(store.list()).toStrictEqual([a, b, c]);
    store.list().push(warn('X'));
    expect(store.list()).toHaveLength(3);
  });

  it('subscribers are called once per append until unsubscribed', () => {
    const store = createLogStore();
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    store.append(warn('A'));
    store.append(warn('B'));
    expect(calls).toBe(2);
    unsubscribe();
    store.append(warn('C'));
    expect(calls).toBe(2);
  });

  it('keeps the newest 200 entries and drops the oldest', () => {
    const store = createLogStore();
    for (let i = 0; i < 200; i += 1) {
      store.append(warn(`w${i}`));
    }
    expect(store.list()).toHaveLength(200);
    expect(store.list()[0]).toStrictEqual(warn('w0'));
    store.append(warn('w200'));
    const after = store.list();
    expect(after).toHaveLength(200);
    expect(after[0]).toStrictEqual(warn('w1'));
    expect(after[199]).toStrictEqual(warn('w200'));
  });
});
