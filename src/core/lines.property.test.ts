import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { fillLine, pickLine } from './lines';
import { SeededRng } from './rng';

const sizeArb = fc.oneof(fc.constantFrom(5, 12), fc.integer({ min: 5, max: 12 }));
const picksArb = fc.oneof(fc.constantFrom(5, 60), fc.integer({ min: 1, max: 60 }));
const seedArb = fc.integer();

/** Runs `count` picks on one pool and returns the picked indices (taken from the returned values). */
function runPicks(seed: number, size: number, count: number): Array<number | null> {
  const rng = new SeededRng(seed);
  let history: readonly number[] = [];
  const picks: Array<number | null> = [];
  for (let i = 0; i < count; i += 1) {
    const out = pickLine(history, size, rng);
    picks.push(out.index);
    history = out.history;
  }
  return picks;
}

describe('T2 pickLine no repeat', () => {
  it('t1 T2 a pick is never among the previous 4 picks', () => {
    fc.assert(
      fc.property(seedArb, sizeArb, picksArb, (seed, size, count) => {
        const picks = runPicks(seed, size, count);
        picks.forEach((pick, i) => {
          expect(picks.slice(Math.max(0, i - 4), i), `pick ${i}`).not.toContain(pick);
        });
      }),
    );
  });

  it('t2 T2 guard sizes 5 and 12 and long runs are generated', () => {
    let cases = 0;
    let size5 = 0;
    let size12 = 0;
    let longRuns = 0;
    let size5Long = 0;
    fc.assert(
      fc.property(seedArb, sizeArb, picksArb, (_seed, size, count) => {
        cases += 1;
        if (size === 5) size5 += 1;
        if (size === 12) size12 += 1;
        if (count > 4) longRuns += 1;
        if (size === 5 && count >= 5) size5Long += 1;
      }),
    );
    expect(size5, 'size 5').toBeGreaterThan(0);
    expect(size12, 'size 12').toBeGreaterThan(0);
    expect(longRuns / cases, 'share of runs above 4 picks').toBeGreaterThanOrEqual(0.5);
    expect(size5Long, 'size 5 with 5 or more picks').toBeGreaterThan(0);
  });

  it('t3 T2 liveness every pick is an integer in range and the window fills', () => {
    let windowFilled = 0;
    fc.assert(
      fc.property(seedArb, sizeArb, picksArb, (seed, size, count) => {
        const picks = runPicks(seed, size, count);
        expect(picks).toHaveLength(count);
        for (const pick of picks) {
          expect(pick !== null && Number.isInteger(pick) && pick >= 0 && pick < size, `pick ${pick}`).toBe(true);
        }
        if (picks.length > 4) windowFilled += 1;
      }),
    );
    expect(windowFilled, 'runs where a pick had 4 earlier picks').toBeGreaterThan(0);
  });
});

const COVERAGE_PICKS = 400;
const coverageSizeArb = fc.oneof(fc.constantFrom(5, 12), fc.integer({ min: 5, max: 12 }));

describe('T3 pickLine coverage', () => {
  it('t1 T3 every index of the pool is picked within 400 picks', () => {
    fc.assert(
      fc.property(seedArb, coverageSizeArb, (seed, size) => {
        const seen = new Set(runPicks(seed, size, COVERAGE_PICKS));
        expect([...seen].sort((a, b) => (a ?? 0) - (b ?? 0))).toStrictEqual(Array.from({ length: size }, (_, i) => i));
      }),
    );
  });

  it('t2 T3 guard sizes above 5 are generated and 30 percent are 8 or more', () => {
    let cases = 0;
    let above5 = 0;
    let eightOrMore = 0;
    fc.assert(
      fc.property(seedArb, coverageSizeArb, (_seed, size) => {
        cases += 1;
        if (size > 5) above5 += 1;
        if (size >= 8) eightOrMore += 1;
      }),
    );
    expect(above5, 'sizes above 5').toBeGreaterThan(0);
    expect(eightOrMore / cases, 'share of sizes 8 or more').toBeGreaterThanOrEqual(0.3);
  });

  it('t3 T3 liveness all 400 picks are integers in range', () => {
    fc.assert(
      fc.property(seedArb, coverageSizeArb, (seed, size) => {
        const picks = runPicks(seed, size, COVERAGE_PICKS);
        expect(picks).toHaveLength(COVERAGE_PICKS);
        for (const pick of picks) {
          expect(pick !== null && Number.isInteger(pick) && pick >= 0 && pick < size, `pick ${pick}`).toBe(true);
        }
      }),
    );
  });
});

// ---- T4 fillLine ----

type Part = { kind: 'text'; value: string } | { kind: 'game' } | { kind: 'minutes' };

/** Brace-free text: spaces, dollar signs, digits and non-ASCII letters, 0 to 8 characters. */
const textArb = fc
  .array(fc.constantFrom('a', 'b', 'z', ' ', 'é', 'ß', '日', '$', '-', '1'), { maxLength: 8 })
  .map((chars) => chars.join(''));

const partArb: fc.Arbitrary<Part> = fc.oneof(
  { weight: 2, arbitrary: textArb.map((value): Part => ({ kind: 'text', value })) },
  { weight: 3, arbitrary: fc.constant<Part>({ kind: 'game' }) },
  { weight: 3, arbitrary: fc.constant<Part>({ kind: 'minutes' }) },
);
const partsArb = fc.array(partArb, { minLength: 1, maxLength: 8 });

const nameArb = fc.oneof(
  fc.constant(''),
  fc.constant('$&'),
  fc.constant('$1'),
  fc.constant('game'),
  fc.constant('minutes'),
  fc.constantFrom('Ünï', '日本'),
  textArb,
);
const namesArb = fc.array(nameArb, { maxLength: 4 });

/** Seven equally likely classes, so every class shows up in a run of 100 cases. */
const minutesArb = fc.oneof(
  fc.constant(NaN),
  fc.constant(Infinity),
  fc.constant(-Infinity),
  fc.oneof(fc.constantFrom(-1, -0.5), fc.double({ min: -1e9, max: -1e-9, noNaN: true })),
  fc.oneof(fc.constantFrom(0.5, 59.9, 999999.9), fc.double({ min: 0, max: 1e6, noNaN: true })),
  fc.constantFrom(1e21, 1234567.8, 999999),
  fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 5000 })),
);

function lineOf(parts: readonly Part[]): string {
  return parts.map((part) => (part.kind === 'text' ? part.value : `{${part.kind}}`)).join('');
}

function expectedMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '0';
  return String(Math.min(999_999, Math.floor(minutes)));
}

describe('T4 fillLine placeholders', () => {
  it('t1 T4 no token from the line remains and fragments keep their order', () => {
    fc.assert(
      fc.property(partsArb, namesArb, minutesArb, (parts, gameNames, minutes) => {
        const out = fillLine(lineOf(parts), { gameNames, minutes });
        expect(out).not.toMatch(/[{}]/);
        let position = 0;
        for (const part of parts) {
          if (part.kind !== 'text' || part.value === '') continue;
          const found = out.indexOf(part.value, position);
          expect(found, `fragment "${part.value}" after ${position} in "${out}"`).toBeGreaterThanOrEqual(0);
          position = found + part.value.length;
        }
      }),
    );
  });

  it('t2 T4 guard line shapes names and minutes are all generated', () => {
    const seen: Record<string, number> = {};
    const count = (key: string, condition: boolean): void => {
      if (condition) seen[key] = (seen[key] ?? 0) + 1;
    };
    fc.assert(
      fc.property(partsArb, namesArb, minutesArb, (parts, gameNames, minutes) => {
        const games = parts.filter((part) => part.kind === 'game').length;
        const mins = parts.filter((part) => part.kind === 'minutes').length;
        count('line game only', games > 0 && mins === 0);
        count('line minutes only', mins > 0 && games === 0);
        count('line both', games > 0 && mins > 0);
        count('line repeated game', games > 1);
        count('line repeated minutes', mins > 1);
        count('names empty', gameNames.length === 0);
        count('name $&', gameNames.includes('$&'));
        count('name game', gameNames.includes('game'));
        count('name minutes', gameNames.includes('minutes'));
        count('name unicode', gameNames.some((name) => /[^ -~]/.test(name)));
        count('minutes NaN', Number.isNaN(minutes));
        count('minutes Infinity', minutes === Infinity);
        count('minutes -Infinity', minutes === -Infinity);
        count('minutes negative', Number.isFinite(minutes) && minutes < 0);
        count('minutes float', Number.isFinite(minutes) && minutes >= 0 && !Number.isInteger(minutes));
        count('minutes above the cap', Number.isFinite(minutes) && minutes >= 1_000_000);
        count('minutes 0', minutes === 0);
      }),
    );
    for (const key of [
      'line game only',
      'line minutes only',
      'line both',
      'line repeated game',
      'line repeated minutes',
      'names empty',
      'name $&',
      'name game',
      'name minutes',
      'name unicode',
      'minutes NaN',
      'minutes Infinity',
      'minutes -Infinity',
      'minutes negative',
      'minutes float',
      'minutes above the cap',
      'minutes 0',
    ]) {
      expect(seen[key] ?? 0, key).toBeGreaterThan(0);
    }
  });

  it('t3 T4 liveness a line with a token changes and matches the exact text', () => {
    let withToken = 0;
    const nonBlankNameArb = nameArb.filter((name) => name.trim() !== '');
    fc.assert(
      fc.property(partsArb, nonBlankNameArb, minutesArb, (parts, name, minutes) => {
        const line = lineOf(parts);
        const out = fillLine(line, { gameNames: [name], minutes });
        const expected = parts
          .map((part) =>
            part.kind === 'text' ? part.value : part.kind === 'game' ? name.trim() : expectedMinutes(minutes),
          )
          .join('');
        expect(out).toBe(expected);
        if (parts.some((part) => part.kind !== 'text')) {
          withToken += 1;
          expect(out).not.toBe(line);
        }
      }),
    );
    expect(withToken, 'cases with a token').toBeGreaterThan(0);
  });
});

// ---- T5 same seed, same sequence ----

const poolSizesArb = fc.array(fc.oneof(fc.constantFrom(5, 12), fc.integer({ min: 5, max: 12 })), {
  minLength: 1,
  maxLength: 4,
});
const poolPicksArb = fc.integer({ min: 20, max: 60 });

/** Picks from the pools in turn with one shared rng and one history per pool. */
function runSequence(seed: number, sizes: readonly number[], count: number): Array<number | null> {
  const rng = new SeededRng(seed);
  const histories: Array<readonly number[]> = sizes.map(() => []);
  const sequence: Array<number | null> = [];
  for (let i = 0; i < count; i += 1) {
    const pool = i % sizes.length;
    const out = pickLine(histories[pool], sizes[pool], rng);
    histories[pool] = out.history;
    sequence.push(out.index);
  }
  return sequence;
}

describe('T5 pickLine same seed same sequence', () => {
  it('t1 T5 the same seed gives the same sequence', () => {
    fc.assert(
      fc.property(seedArb, poolSizesArb, poolPicksArb, (seed, sizes, count) => {
        expect(runSequence(seed, sizes, count)).toStrictEqual(runSequence(seed, sizes, count));
      }),
    );
  });

  it('t2 T5 control different seeds give different sequences', () => {
    const bigSizesArb = fc.array(fc.integer({ min: 8, max: 12 }), { minLength: 1, maxLength: 4 });
    fc.assert(
      fc.property(
        seedArb,
        seedArb.filter((b) => b !== 0),
        bigSizesArb,
        (a, delta, sizes) => {
          const b = a + delta;
          fc.pre(a >>> 0 !== b >>> 0);
          expect(runSequence(a, sizes, 30)).not.toStrictEqual(runSequence(b, sizes, 30));
        },
      ),
    );
  });

  it('t3 T5 guard sizes runs and non-trivial sequences are generated', () => {
    let cases = 0;
    let size5 = 0;
    let size12 = 0;
    let picksInRange = 0;
    let varied = 0;
    fc.assert(
      fc.property(seedArb, poolSizesArb, poolPicksArb, (seed, sizes, count) => {
        cases += 1;
        if (sizes.includes(5)) size5 += 1;
        if (sizes.includes(12)) size12 += 1;
        if (count >= 20 && count <= 60) picksInRange += 1;
        if (new Set(runSequence(seed, sizes, count)).size > 1) varied += 1;
      }),
    );
    expect(size5, 'pools of size 5').toBeGreaterThan(0);
    expect(size12, 'pools of size 12').toBeGreaterThan(0);
    expect(picksInRange, 'pick counts 20 to 60').toBe(cases);
    expect(varied / cases, 'share of sequences with more than one distinct index').toBeGreaterThanOrEqual(0.9);
  });
});

