import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// The control for zodJitless.test.ts: WITHOUT the jitless module, zod does call Function('') (its eval
// probe) when it builds and uses an object schema. That is what the desktop CSP blocks and reports. If a
// future zod drops the probe, this test fails and the jitless module can be reviewed.
// zod is imported only dynamically, after Function is replaced by a recording proxy. Vitest runs each test
// file in its own process, so this file does not see the jitless setting of the other file.

const RealFunction = globalThis.Function;
let calls: unknown[][] = [];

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

describe('zod eval probe (control, no jitless)', () => {
  it('zod calls Function("") once it builds an object schema', async () => {
    const { z, config } = await import('zod');
    expect(config().jitless).not.toBe(true);
    const schema = z.object({ a: z.string() });
    expect(schema.parse({ a: 'x' })).toStrictEqual({ a: 'x' });
    expect(calls.some((args) => args.length === 1 && args[0] === '')).toBe(true);
  });
});
