import { describe, expect, it } from 'vitest';
import { fillLine, pickLine } from './lines';
import { SeededRng, type Rng } from './rng';

const game = (gameNames: string[]) => fillLine('{game}', { gameNames, minutes: 0 });

describe('fillLine', () => {
  it('t1 game names join with commas and and', () => {
    expect(game(['Halo'])).toBe('Halo');
    expect(game(['A', 'B'])).toBe('A and B');
    expect(game(['A', 'B', 'C'])).toBe('A, B and C');
    expect(game(['A', 'B', 'C', 'D'])).toBe('A, B, C and D');
  });

  it('t2 names are trimmed, blank names dropped, duplicates kept', () => {
    expect(game([' A ', '', '   ', 'B', 'B'])).toBe('A, B and B');
    expect(game([' A '])).toBe('A');
  });

  it('t3 no usable name gives your game', () => {
    expect(game([])).toBe('your game');
    expect(game(['', ' '])).toBe('your game');
  });

  it('t4 minutes are rounded down', () => {
    const cases: Array<[number, string]> = [
      [59.9, 'Played 59'],
      [0.9, 'Played 0'],
      [60, 'Played 60'],
      [1.999, 'Played 1'],
    ];
    for (const [minutes, expected] of cases) {
      expect(fillLine('Played {minutes}', { gameNames: [], minutes }), `minutes ${minutes}`).toBe(expected);
    }
  });

  it('t5 a repeated token is replaced each time and a line without tokens is unchanged', () => {
    expect(fillLine('Hi {game}, {game}! {minutes} and {minutes}', { gameNames: ['A'], minutes: 5 })).toBe(
      'Hi A, A! 5 and 5',
    );
    expect(fillLine('no tokens here', { gameNames: ['A'], minutes: 5 })).toBe('no tokens here');
  });
});

describe('fillLine guards', () => {
  it('t1 minutes that are NaN, negative or infinite become 0', () => {
    for (const minutes of [NaN, -1, -0.5, Infinity, -Infinity, -0, 0, 0.5]) {
      expect(fillLine('M={minutes}', { gameNames: [], minutes }), `minutes ${minutes}`).toBe('M=0');
    }
  });

  it('t2 a game name containing the minutes token is not re-scanned', () => {
    expect(fillLine('{game} for {minutes}', { gameNames: ['{minutes}'], minutes: 5 })).toBe('{minutes} for 5');
  });

  it('t3 a game name with dollar patterns is inserted literally', () => {
    for (const name of ['a$&b', '$1', "$'", '$`', '$$']) {
      expect(fillLine('x {game} y', { gameNames: [name], minutes: 1 }), name).toBe(`x ${name} y`);
    }
  });

  it('t4 a game name containing the game token is not re-scanned', () => {
    expect(fillLine('{game}', { gameNames: ['{game}', 'x'], minutes: 1 })).toBe('{game} and x');
  });

  it('t5 huge minutes are capped at 999999', () => {
    const cases: Array<[number, string]> = [
      [1e21, '999999'],
      [1234567.8, '999999'],
      [999999.9, '999999'],
      [999999, '999999'],
      [999998.9, '999998'],
    ];
    for (const [minutes, expected] of cases) {
      expect(fillLine('{minutes}', { gameNames: [], minutes }), `minutes ${minutes}`).toBe(expected);
    }
  });
});

const stub = (value: number): Rng => ({ next: () => value });

describe('pickLine', () => {
  it('t1 size 0 gives a null index and the history unchanged', () => {
    let calls = 0;
    const rng: Rng = {
      next: () => {
        calls += 1;
        return 0;
      },
    };
    expect(pickLine([2, 3], 0, rng)).toStrictEqual({ index: null, history: [2, 3] });
    expect(calls).toBe(0);
  });

  it('t2 an invalid size gives a null index and the history unchanged', () => {
    for (const size of [NaN, -1, 2.5, Infinity, -Infinity]) {
      expect(pickLine([1], size, stub(0)), `size ${size}`).toStrictEqual({ index: null, history: [1] });
    }
  });

  it('t3 a pool of 5 never repeats within 4 picks over 40 seeded picks', () => {
    const rng = new SeededRng(42);
    let history: readonly number[] = [];
    const picks: number[] = [];
    for (let i = 0; i < 40; i += 1) {
      const out = pickLine(history, 5, rng);
      expect(out.index, `pick ${i}`).not.toBeNull();
      const index = out.index as number;
      expect(Number.isInteger(index) && index >= 0 && index <= 4, `pick ${i} in range`).toBe(true);
      expect(picks.slice(-4), `pick ${i} not among the previous 4`).not.toContain(index);
      picks.push(index);
      history = out.history;
    }
    expect(picks).toHaveLength(40);
  });

  it('t4 history keeps the last 4 entries and the input history is not mutated', () => {
    const input = Object.freeze([0, 1, 2, 3]);
    expect(pickLine(input, 6, stub(0))).toStrictEqual({ index: 4, history: [1, 2, 3, 4] });
    expect(input).toStrictEqual([0, 1, 2, 3]);
    expect(pickLine([], 5, stub(0))).toStrictEqual({ index: 0, history: [0] });
  });

  it('t5 pools of 1 to 4 lines use a window of size minus 1', () => {
    const cases: Array<[number, number[], number]> = [
      [1, [], 0],
      [1, [0], 0],
      [2, [], 0],
      [2, [0], 1],
      [2, [0, 1], 0],
      [3, [0, 1], 2],
      [3, [0, 1, 2], 0],
      [4, [0, 1, 2], 3],
      [4, [0, 1, 2, 3], 0],
    ];
    for (const [size, history, expected] of cases) {
      expect(pickLine(history, size, stub(0)).index, `size ${size} history ${JSON.stringify(history)}`).toBe(expected);
    }
  });
});

describe('pickLine rng and history entries', () => {
  const history = [0, 1]; // size 5: candidates are 2, 3, 4

  it('t1 rng 0 picks the first candidate and just below 1 picks the last', () => {
    const cases: Array<[number, number]> = [
      [0, 2],
      [0.33, 2],
      [0.34, 3],
      [0.5, 3],
      [0.999999, 4],
    ];
    for (const [value, expected] of cases) {
      expect(pickLine(history, 5, stub(value)).index, `rng ${value}`).toBe(expected);
    }
  });

  it('t2 an rng value of 1, negative, NaN or infinite is clamped', () => {
    const cases: Array<[number, number]> = [
      [1, 4],
      [5, 4],
      [Infinity, 4],
      [-0.5, 2],
      [-Infinity, 2],
      [NaN, 2],
    ];
    for (const [value, expected] of cases) {
      expect(pickLine(history, 5, stub(value)).index, `rng ${value}`).toBe(expected);
    }
  });

  it('t3 each pick calls only next, exactly once', () => {
    const cases: Array<[number, number[]]> = [
      [1, []],
      [3, [0]],
      [5, [0, 1]],
      [12, [3, 4, 5, 6]],
    ];
    for (const [size, hist] of cases) {
      let calls = 0;
      const rng = new Proxy({} as Rng, {
        get(_target, property) {
          if (property !== 'next') throw new Error(`unexpected rng property ${String(property)}`);
          return () => {
            calls += 1;
            return 0;
          };
        },
      });
      const out = pickLine(hist, size, rng);
      expect(out.index, `size ${size}`).not.toBeNull();
      expect(calls, `size ${size} calls to next`).toBe(1);
    }
  });

  it('t4 history entries at or above size or repeated are ignored', () => {
    for (const hist of [[7, 9, 1, 1], [1, 1, 1, 1]]) {
      expect(pickLine(hist, 5, stub(0)).index, JSON.stringify(hist)).toBe(0);
      expect(pickLine(hist, 5, stub(0.999999)).index, JSON.stringify(hist)).toBe(4);
    }
    // An out-of-range entry does not use up a slot of the window: size 3 has a window of 2.
    expect(pickLine([0, 9, 9], 3, stub(0)).index).toBe(1);
  });
});

