import { describe, expect, it } from 'vitest';
import lib from './validate.cjs';

const { validateProcessNames, MAX_NAMES, MAX_NAME_LENGTH } = lib;

describe('validateProcessNames', () => {
  it('has the limits from the design', () => {
    expect(MAX_NAMES).toBe(2000);
    expect(MAX_NAME_LENGTH).toBe(256);
  });

  it('accepts an empty array and arrays of strings', () => {
    expect(validateProcessNames([])).toEqual([]);
    expect(validateProcessNames(['a', 'b.exe', ''])).toEqual(['a', 'b.exe', '']);
  });

  it('returns a copy, not the same array', () => {
    const input = ['a'];
    const out = validateProcessNames(input);
    expect(out).toEqual(input);
    expect(out).not.toBe(input);
  });

  it('drops values that are not arrays', () => {
    for (const bad of [undefined, null, 0, 1, 'abc', true, {}, { length: 1, 0: 'a' }, () => ['a'], new Set(['a'])]) {
      expect(validateProcessNames(bad), String(bad)).toBeNull();
    }
  });

  it('drops arrays with a non-string item, wherever it is', () => {
    for (const bad of [
      [1],
      ['a', 2],
      [3, 'a'],
      ['a', null, 'b'],
      ['a', undefined],
      [['a']],
      [{ name: 'a' }],
      ['a', true],
      [new String('a')],
    ]) {
      expect(validateProcessNames(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('accepts exactly 2000 names and drops 2001', () => {
    expect(validateProcessNames(new Array(2000).fill('a'))?.length).toBe(2000);
    expect(validateProcessNames(new Array(2001).fill('a'))).toBeNull();
  });

  it('accepts a name of exactly 256 characters and drops 257', () => {
    expect(validateProcessNames(['x'.repeat(256)])?.length).toBe(1);
    expect(validateProcessNames(['x'.repeat(257)])).toBeNull();
  });

  it('drops the whole message when only the last item is too long', () => {
    expect(validateProcessNames(['a', 'b', 'x'.repeat(257)])).toBeNull();
  });

  it('drops the whole message when a bad item follows many good ones', () => {
    const list = new Array(1999).fill('a');
    list.push(5);
    expect(validateProcessNames(list)).toBeNull();
  });
});
