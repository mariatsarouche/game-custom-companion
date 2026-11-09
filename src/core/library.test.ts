import { describe, expect, it } from 'vitest';
import { addGame, editGame, removeGame } from './library';
import type { IdGenerator, LibraryResult } from './library';
import type { Game } from './types';

function counter(prefix = 'g'): IdGenerator {
  let n = 0;
  return () => `${prefix}${++n}`;
}

function must(result: LibraryResult) {
  if (!result.ok) throw new Error(`expected ok, got ${result.errors.join('; ')}`);
  return result;
}

const manual = (name: string, executable: string) => ({ source: 'manual', name, executable });

describe('addGame', () => {
  it('adds a valid manual game with an injected id (R1.1)', () => {
    const r = must(addGame([], manual('  Doom ', ' doom.exe '), () => 'id-1'));
    expect(r.game).toEqual({ id: 'id-1', name: 'Doom', source: 'manual', executable: 'doom.exe' });
    expect(r.library).toEqual([r.game]);
    expect(r.conflicts).toEqual([]);
  });

  it('adds a valid steam game (R1.4)', () => {
    const r = must(addGame([], { source: 'steam', name: 'Half', steamAppId: 70 }, () => 's1'));
    expect(r.game).toEqual({ id: 's1', name: 'Half', source: 'steam', steamAppId: 70 });
  });

  it('gives two adds different ids', () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'a.exe'), gen));
    const b = must(addGame(a.library, manual('B', 'b.exe'), gen));
    expect(b.library.map((g) => g.id)).toEqual(['g1', 'g2']);
  });

  it('rejects a colliding generated id and leaves library unchanged', () => {
    const a = must(addGame([], manual('A', 'a.exe'), () => 'dup'));
    const r = addGame(a.library, manual('B', 'b.exe'), () => 'dup');
    expect(r.ok).toBe(false);
    expect(a.library).toHaveLength(1);
  });

  it.each([
    ['empty name', manual('', 'a.exe')],
    ['whitespace name', manual('   ', 'a.exe')],
    ['empty executable', manual('A', '')],
    ['whitespace executable', manual('A', '   ')],
    ['missing executable', { source: 'manual', name: 'A' }],
    ['missing steamAppId', { source: 'steam', name: 'A' }],
    ['zero steamAppId', { source: 'steam', name: 'A', steamAppId: 0 }],
    ['negative steamAppId', { source: 'steam', name: 'A', steamAppId: -5 }],
    ['fractional steamAppId', { source: 'steam', name: 'A', steamAppId: 1.5 }],
    ['NaN steamAppId', { source: 'steam', name: 'A', steamAppId: NaN }],
    ['string steamAppId', { source: 'steam', name: 'A', steamAppId: '70' }],
    ['unknown source', { source: 'epic', name: 'A', executable: 'a.exe' }],
    ['missing source', { name: 'A', executable: 'a.exe' }],
    ['null input', null],
    ['array input', []],
    ['number input', 42],
  ])('rejects %s and leaves library unchanged (R1.2, R1.4)', (_label, input) => {
    const existing: Game[] = [{ id: 'x', name: 'X', source: 'manual', executable: 'x.exe' }];
    const snapshot = structuredClone(existing);
    const r = addGame(existing, input, counter());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
    expect(existing).toEqual(snapshot);
  });

  it('collects one error per problem', () => {
    const r = addGame([], manual('', ''), counter());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(2);
  });

  it('adds a game with a shared executable and reports the conflict (R1.5)', () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'Game.exe'), gen));
    const b = must(addGame(a.library, manual('B', '  game.EXE '), gen));
    expect(b.library).toHaveLength(2);
    expect(b.conflicts).toEqual([a.game]);
  });

  it('strips fields that do not apply to the source', () => {
    const m = must(addGame([], { ...manual('A', 'a.exe'), steamAppId: 5 }, counter()));
    expect(m.game).not.toHaveProperty('steamAppId');

    const s1 = must(addGame([], { source: 'steam', name: 'S', steamAppId: 5, executable: '  s.exe ' }, counter()));
    expect(s1.game.executable).toBe('s.exe');
    const s2 = must(addGame([], { source: 'steam', name: 'S', steamAppId: 5, executable: '  ' }, counter()));
    expect(s2.game).not.toHaveProperty('executable');
  });

  it('never mutates the input library', () => {
    const lib: readonly Game[] = Object.freeze([
      { id: 'x', name: 'X', source: 'manual' as const, executable: 'x.exe' },
    ]);
    const r = must(addGame(lib, manual('Y', 'y.exe'), counter()));
    expect(lib).toHaveLength(1);
    expect(r.library).not.toBe(lib);
  });
});

describe('editGame', () => {
  const setup = () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'a.exe'), gen));
    const b = must(addGame(a.library, manual('B', 'b.exe'), gen));
    return b.library;
  };

  it('replaces the game and keeps its id', () => {
    const lib = setup();
    const r = must(editGame(lib, 'g1', manual('A2', 'a2.exe')));
    expect(r.game).toEqual({ id: 'g1', name: 'A2', source: 'manual', executable: 'a2.exe' });
    expect(r.library.map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(lib[0]?.name).toBe('A');
  });

  it('rejects invalid input and unknown id', () => {
    const lib = setup();
    expect(editGame(lib, 'g1', manual('', 'a.exe')).ok).toBe(false);
    expect(editGame(lib, 'nope', manual('Z', 'z.exe')).ok).toBe(false);
    expect(lib.map((g) => g.name)).toEqual(['A', 'B']);
  });

  it('excludes itself from the conflict check but reports others', () => {
    const lib = setup();
    const same = must(editGame(lib, 'g1', manual('A', 'A.EXE')));
    expect(same.conflicts).toEqual([]);
    const clash = must(editGame(lib, 'g1', manual('A', 'b.exe')));
    expect(clash.conflicts.map((g) => g.id)).toEqual(['g2']);
    expect(clash.library).toHaveLength(2);
  });

  it('can change source', () => {
    const lib = setup();
    const r = must(editGame(lib, 'g1', { source: 'steam', name: 'A', steamAppId: 9 }));
    expect(r.game).toEqual({ id: 'g1', name: 'A', source: 'steam', steamAppId: 9 });
  });
});

describe('removeGame', () => {
  it('removes the game by id (R1.3)', () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'a.exe'), gen));
    const b = must(addGame(a.library, manual('B', 'b.exe'), gen));
    const out = removeGame(b.library, 'g1');
    expect(out.map((g) => g.id)).toEqual(['g2']);
    expect(b.library).toHaveLength(2);
  });

  it('leaves contents unchanged for an unknown id', () => {
    const a = must(addGame([], manual('A', 'a.exe'), counter()));
    expect(removeGame(a.library, 'nope')).toEqual(a.library);
  });
});
