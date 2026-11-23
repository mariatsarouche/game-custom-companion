import { describe, expect, it } from 'vitest';
import { floorMinutes, tierName } from './format';

describe('tierName', () => {
  it('tierName maps 0, 1, 2 to spooky, scary, nightmare', () => {
    expect(tierName(0)).toBe('spooky');
    expect(tierName(1)).toBe('scary');
    expect(tierName(2)).toBe('nightmare');
  });
});

describe('floorMinutes', () => {
  it('floorMinutes rounds fractions down', () => {
    expect(floorMinutes(59.9)).toBe(59);
    expect(floorMinutes(0.99)).toBe(0);
    expect(floorMinutes(60)).toBe(60);
    expect(floorMinutes(90.5)).toBe(90);
  });
});
