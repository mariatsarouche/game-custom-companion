import { describe, expect, it } from 'vitest';
import { createWebIds } from './webIds';

describe('createWebIds with randomUUID', () => {
  it('uses randomUUID', () => {
    expect(createWebIds({ randomUUID: () => 'u-1' })()).toBe('u-1');
  });

  it('two calls differ', () => {
    const queue = ['u-1', 'u-2'];
    const ids = createWebIds({ randomUUID: () => queue.shift() ?? 'none' });
    expect(ids()).toBe('u-1');
    expect(ids()).toBe('u-2');
  });
});

describe('createWebIds fallback', () => {
  const NOW = 1_700_000_000_000;

  it('fallback id format', () => {
    const ids = createWebIds({ now: () => NOW, random: () => 0.5 });
    expect(ids()).toBe('1700000000000-zik0zk-1');
  });

  it('fallback differs across calls', () => {
    const ids = createWebIds({ now: () => NOW, random: () => 0.5 });
    expect(ids()).toBe('1700000000000-zik0zk-1');
    expect(ids()).toBe('1700000000000-zik0zk-2');
  });

  it('fallback differs across loads', () => {
    const a = createWebIds({ now: () => NOW, random: () => 0.5 })();
    const b = createWebIds({ now: () => NOW, random: () => 0.25 })();
    expect(a).toBe('1700000000000-zik0zk-1');
    expect(b).toBe('1700000000000-hra0hs-1');
    expect(a).not.toBe(b);
  });
});
