import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// zod is imported only dynamically in this file, after Function is replaced by a recording proxy,
// so the test sees every `Function(...)` / `new Function(...)` zod makes from its first evaluation on.
// Vitest runs each test file in its own process, so zod's one-time eval probe has not run yet here.

type Call = unknown[];
const RealFunction = globalThis.Function;
let calls: Call[] = [];

/** Calls that are zod's eval probe (`Function('')`) or a compiled zod parser (`... return function (`). */
function zodCalls(): Call[] {
  return calls.filter(
    (args) =>
      (args.length === 1 && args[0] === '') ||
      args.some((a) => typeof a === 'string' && a.includes('return function (')),
  );
}

beforeEach(() => {
  calls = [];
  globalThis.Function = new Proxy(RealFunction, {
    apply(target, thisArg, args: unknown[]) {
      calls.push(args);
      return Reflect.apply(target, thisArg, args);
    },
    construct(target, args: unknown[]) {
      calls.push(args);
      return Reflect.construct(target, args) as object;
    },
  });
});

afterEach(() => {
  globalThis.Function = RealFunction;
});

describe('zodJitless (desktop entry, R2.5 with the strict CSP)', () => {
  it('with the module imported first, zod never calls Function: no eval probe and no compiled parser', async () => {
    await import('./zodJitless');
    const { z, config } = await import('zod');
    expect(config().jitless).toBe(true);
    const schema = z.object({ a: z.string(), n: z.number().int(), nested: z.object({ b: z.boolean() }) });
    for (let i = 0; i < 3; i++) {
      expect(schema.parse({ a: 'x', n: i, nested: { b: true } })).toStrictEqual({ a: 'x', n: i, nested: { b: true } });
    }
    expect(() => schema.parse({ a: 1 })).toThrow();
    expect(zodCalls()).toEqual([]);
  });

  it('the app schemas (packs and saved data) parse without any zod Function call', async () => {
    await import('./zodJitless');
    const { collectPacks } = await import('../../app/collectPacks');
    const { loadPacks } = await import('../../core/themes');
    const packs = collectPacks();
    const loaded = loadPacks(packs.raw, packs.assets);
    expect(loaded.warnings).toEqual([]);
    expect(loaded.characters.length).toBeGreaterThan(0);
    const { parseSavedData, serializeSavedData } = await import('../../core/persistence');
    const options = { knownPackIds: ['coven'], defaultPackId: 'coven' };
    const fresh = parseSavedData(null, options);
    const again = parseSavedData(serializeSavedData(fresh.state), options);
    expect(again.state).toStrictEqual(fresh.state);
    expect(again.corruptRaw).toBeNull();
    expect(zodCalls()).toEqual([]);
  });
});
