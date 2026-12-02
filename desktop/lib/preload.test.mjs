import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import validateLib from './validate.cjs';

const preloadSource = readFileSync(new URL('../preload.cjs', import.meta.url), 'utf8');
// Read from disk: vitest transforms imported files, so Function.toString() is not the file text.
const libSource = readFileSync(new URL('./validate.cjs', import.meta.url), 'utf8');

/** Runs preload.cjs against a fake electron module. Any other require throws. */
function runPreload() {
  const exposed = [];
  const listeners = new Map();
  const sent = [];
  const requires = [];
  const ipcRenderer = {
    on(channel, fn) {
      listeners.set(channel, [...(listeners.get(channel) ?? []), fn]);
    },
    removeListener(channel, fn) {
      listeners.set(channel, (listeners.get(channel) ?? []).filter((f) => f !== fn));
    },
    send(channel, ...args) {
      sent.push([channel, ...args]);
    },
  };
  const contextBridge = {
    exposeInMainWorld(name, api) {
      exposed.push([name, api]);
    },
  };
  const fakeRequire = (id) => {
    requires.push(id);
    if (id === 'electron') return { contextBridge, ipcRenderer };
    throw new Error(`a sandboxed preload cannot require ${id}`);
  };
  new Function('require', 'module', 'exports', preloadSource)(fakeRequire, { exports: {} }, {});
  const emit = (payload) => {
    for (const fn of listeners.get('processes') ?? []) fn({}, payload);
  };
  return { exposed, listeners, sent, requires, emit };
}

describe('preload: what it exposes (R3.1)', () => {
  it('requires only electron', () => {
    expect(runPreload().requires).toEqual(['electron']);
  });

  it('exposes exactly one object, desktopBridge, with exactly the two allowed functions (R3.1, D22)', () => {
    const { exposed } = runPreload();
    expect(exposed.length).toBe(1);
    const [name, api] = exposed[0];
    expect(name).toBe('desktopBridge');
    expect(Object.keys(api)).toEqual(['subscribeProcesses', 'showWindow']);
    expect(typeof api.subscribeProcesses).toBe('function');
    expect(typeof api.showWindow).toBe('function');
  });

  it('the source calls exposeInMainWorld once and does not use ipcRenderer.invoke or sendSync', () => {
    expect(preloadSource.match(/exposeInMainWorld\(/g)?.length).toBe(1);
    expect(preloadSource).not.toMatch(/\.invoke\(|sendSync\(|sendTo\(|postMessage\(/);
    expect(preloadSource.match(/ipcRenderer\.send\(/g)?.length).toBe(2);
    expect(preloadSource).toMatch(/ipcRenderer\.send\('processes:subscribe'\)/);
    expect(preloadSource).toMatch(/ipcRenderer\.send\('window:show'\)/);
  });
});

describe('preload: showWindow (R3.2, D22)', () => {
  it('sends one empty window:show message and returns nothing', () => {
    const { exposed, sent, listeners } = runPreload();
    expect(exposed[0][1].showWindow()).toBeUndefined();
    expect(sent).toEqual([['window:show']]);
    expect([...listeners.keys()]).toEqual([]);
  });

  it('ignores anything the page passes: the message stays empty', () => {
    const { exposed, sent } = runPreload();
    exposed[0][1].showWindow('x', { a: 1 }, () => {}, 5);
    exposed[0][1].showWindow(undefined);
    expect(sent).toEqual([['window:show'], ['window:show']]);
  });

  it('subscribing and showing are independent', () => {
    const { exposed, sent } = runPreload();
    exposed[0][1].subscribeProcesses(() => {});
    exposed[0][1].showWindow();
    expect(sent).toEqual([['processes:subscribe'], ['window:show']]);
  });
});

describe('preload: subscribeProcesses (R3.2, R3.3)', () => {
  it('registers a listener on processes and sends one subscribe message with no data', () => {
    const { exposed, listeners, sent } = runPreload();
    exposed[0][1].subscribeProcesses(() => {});
    expect(listeners.get('processes').length).toBe(1);
    expect(sent).toEqual([['processes:subscribe']]);
  });

  it('delivers a valid list, as a copy, and passes only the names to the callback', () => {
    const { exposed, emit } = runPreload();
    const calls = [];
    exposed[0][1].subscribeProcesses((...args) => calls.push(args));
    const list = ['a', 'b.exe'];
    emit(list);
    expect(calls).toEqual([[['a', 'b.exe']]]);
    expect(calls[0][0]).not.toBe(list);
    emit([]);
    expect(calls.length).toBe(2);
    expect(calls[1]).toEqual([[]]);
  });

  it('drops anything that is not an array of valid strings', () => {
    const { exposed, emit } = runPreload();
    const calls = [];
    exposed[0][1].subscribeProcesses((names) => calls.push(names));
    const bad = [
      undefined,
      null,
      'abc',
      7,
      {},
      { length: 1, 0: 'a' },
      [1],
      ['a', null],
      [['a']],
      ['x'.repeat(257)],
      new Array(2001).fill('a'),
    ];
    for (const payload of bad) emit(payload);
    expect(calls).toEqual([]);
    emit(['x'.repeat(256)]);
    emit(new Array(2000).fill('a'));
    expect(calls.length).toBe(2);
  });

  it('gives the same answers as lib/validate.cjs on a table of inputs', () => {
    const inputs = [
      [],
      ['a'],
      [1],
      'a',
      null,
      ['x'.repeat(256)],
      ['x'.repeat(257)],
      new Array(2000).fill('a'),
      new Array(2001).fill('a'),
      ['a', 2],
    ];
    for (const input of inputs) {
      const { exposed, emit } = runPreload();
      const calls = [];
      exposed[0][1].subscribeProcesses((names) => calls.push(names));
      emit(input);
      const expected = validateLib.validateProcessNames(input);
      expect(calls, JSON.stringify(input).slice(0, 40)).toEqual(expected === null ? [] : [expected]);
    }
  });

  it('the unsubscribe function removes the listener', () => {
    const { exposed, listeners, emit } = runPreload();
    const calls = [];
    const unsubscribe = exposed[0][1].subscribeProcesses((names) => calls.push(names));
    emit(['a']);
    unsubscribe();
    expect(listeners.get('processes')).toEqual([]);
    emit(['b']);
    expect(calls).toEqual([['a']]);
  });

  it('two subscriptions are independent', () => {
    const { exposed, emit } = runPreload();
    const one = [];
    const two = [];
    const unsubscribeOne = exposed[0][1].subscribeProcesses((n) => one.push(n));
    exposed[0][1].subscribeProcesses((n) => two.push(n));
    unsubscribeOne();
    emit(['a']);
    expect(one).toEqual([]);
    expect(two).toEqual([['a']]);
  });

  it('a callback that is not a function registers nothing and still returns a function', () => {
    const { exposed, listeners, sent } = runPreload();
    for (const bad of [undefined, null, 'x', 1, {}]) {
      const unsubscribe = exposed[0][1].subscribeProcesses(bad);
      expect(typeof unsubscribe).toBe('function');
      unsubscribe();
    }
    expect(listeners.get('processes') ?? []).toEqual([]);
    expect(sent).toEqual([]);
  });
});

describe('preload: parity with lib/validate.cjs (D9)', () => {
  const extract = (source) => {
    const match = source.match(/function validateProcessNames\(value\) \{\n[\s\S]*?\n\}\n/);
    return match === null ? null : match[0].trimEnd();
  };

  it('the validateProcessNames text in preload.cjs is identical to the one in lib/validate.cjs', () => {
    const fromPreload = extract(preloadSource);
    expect(fromPreload, 'function found in preload.cjs').not.toBeNull();
    const fromLib = extract(libSource);
    expect(fromLib, 'function found in lib/validate.cjs').not.toBeNull();
    expect(fromPreload).toBe(fromLib);
  });

  it('the limits in preload.cjs equal the limits in lib/validate.cjs', () => {
    expect(preloadSource).toContain(`const MAX_NAMES = ${validateLib.MAX_NAMES};`);
    expect(preloadSource).toContain(`const MAX_NAME_LENGTH = ${validateLib.MAX_NAME_LENGTH};`);
  });

  it('the text extractor finds the function and rejects a changed copy', () => {
    const changed = preloadSource.replace('value.length > MAX_NAMES', 'value.length >= MAX_NAMES');
    expect(extract(changed)).not.toBeNull();
    expect(extract(changed)).not.toBe(extract(libSource));
  });
});
