import { describe, expect, it } from 'vitest';
import { activeGames, addGame, editGame, removeGame, restoreGame, updateGame } from './library';
import type { IdGenerator, LibraryResult, RemoveResult } from './library';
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

function mustRemove(result: RemoveResult) {
  if (!result.ok) throw new Error(`expected ok, got ${result.errors.join('; ')}`);
  return result;
}

describe('removeGame', () => {
  const setup = () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'a.exe'), gen));
    return must(addGame(a.library, manual('B', 'b.exe'), gen)).library;
  };

  it('archives the game by id: it stays in the library with removedAt (R1.3)', () => {
    const lib = setup();
    const r = mustRemove(removeGame(lib, 'g1', 1000));
    expect(r.library.map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(r.game.removedAt).toBe(1000);
    expect(r.library[0]).toBe(r.game);
    expect(lib).toHaveLength(2);
  });

  it('fails for an unknown id and leaves the library untouched', () => {
    const lib = setup();
    const snapshot = structuredClone(lib);
    const r = removeGame(lib, 'nope', 1);
    expect(r).toEqual({ ok: false, errors: ["no game with id 'nope'"] });
    expect(lib).toEqual(snapshot);
  });

  it('keeps id, name, source and executable unchanged', () => {
    const r = mustRemove(removeGame(setup(), 'g1', 5));
    expect(r.game).toEqual({ id: 'g1', name: 'A', source: 'manual', executable: 'a.exe', removedAt: 5 });
  });

  it('archives a steam game and keeps its steamAppId', () => {
    const s = must(addGame([], { source: 'steam', name: 'S', steamAppId: 7 }, () => 's1'));
    const r = mustRemove(removeGame(s.library, 's1', 9));
    expect(r.game).toEqual({ id: 's1', name: 'S', source: 'steam', steamAppId: 7, removedAt: 9 });
  });

  it('does not mutate the input and leaves other games untouched', () => {
    const lib = Object.freeze(setup().map((g) => Object.freeze(g)));
    const r = mustRemove(removeGame(lib, 'g1', 1));
    expect(lib[0]).not.toHaveProperty('removedAt');
    expect(r.library).not.toBe(lib);
    expect(r.library[1]).toBe(lib[1]);
  });

  it('fails for an already removed game and keeps the original removedAt', () => {
    const first = mustRemove(removeGame(setup(), 'g1', 100));
    const again = removeGame(first.library, 'g1', 200);
    expect(again).toEqual({ ok: false, errors: ["game 'g1' is already removed"] });
    expect(first.library[0]?.removedAt).toBe(100);
  });

  it.each([
    ['NaN', Number.NaN],
    ['negative', -1],
    ['fractional', 1.5],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['string', '5' as unknown as number],
    ['undefined', undefined as unknown as number],
  ])('fails for invalid at (%s) and leaves the library untouched', (_label, at) => {
    const lib = setup();
    const r = removeGame(lib, 'g1', at);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(1);
    expect(lib[0]).not.toHaveProperty('removedAt');
  });

  it('checks at before the id: unknown id with invalid at reports the at error', () => {
    const r = removeGame(setup(), 'nope', Number.NaN);
    expect(r).toEqual({ ok: false, errors: ['at must be a non-negative integer, got NaN'] });
  });

  it('checks at before already-removed: reports the at error', () => {
    const first = mustRemove(removeGame(setup(), 'g1', 100));
    const r = removeGame(first.library, 'g1', -1);
    expect(r).toEqual({ ok: false, errors: ['at must be a non-negative integer, got -1'] });
  });

  it('accepts at = 0', () => {
    const r = mustRemove(removeGame(setup(), 'g2', 0));
    expect(r.game.removedAt).toBe(0);
  });
});

describe('activeGames', () => {
  it('excludes removed games and keeps order', () => {
    const gen = counter();
    let lib: Game[] = [];
    for (const n of ['A', 'B', 'C']) lib = must(addGame(lib, manual(n, `${n}.exe`), gen)).library;
    lib = mustRemove(removeGame(lib, 'g2', 1)).library;
    expect(activeGames(lib).map((g) => g.id)).toEqual(['g1', 'g3']);
  });

  it('treats removedAt = 0 as removed', () => {
    const lib: Game[] = [{ id: 'x', name: 'X', source: 'manual', executable: 'x.exe', removedAt: 0 }];
    expect(activeGames(lib)).toEqual([]);
  });

  it('returns [] for an empty library', () => {
    expect(activeGames([])).toEqual([]);
  });

  it('returns all games when none are removed', () => {
    const lib = setup2();
    expect(activeGames(lib)).toEqual(lib);
  });
});

function setup2(): Game[] {
  const gen = counter();
  const a = must(addGame([], manual('A', 'a.exe'), gen));
  return must(addGame(a.library, manual('B', 'b.exe'), gen)).library;
}

describe('soft-delete: conflicts and edits', () => {
  const withRemoved = () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'shared.exe'), gen));
    const b = must(addGame(a.library, manual('B', 'b.exe'), gen));
    return mustRemove(removeGame(b.library, 'g1', 10)).library; // g1 removed, g2 active
  };

  it('editing a removed game returns ok:false and leaves the library unchanged (R1.3)', () => {
    const lib = withRemoved();
    const snapshot = structuredClone(lib);
    const r = editGame(lib, 'g1', manual('A2', 'a2.exe'));
    expect(r).toEqual({ ok: false, errors: ["game 'g1' is removed"] });
    expect(lib).toEqual(snapshot);
  });

  it('editGame checks removed before input validation (R1.3)', () => {
    const r = editGame(withRemoved(), 'g1', manual('', ''));
    expect(r).toEqual({ ok: false, errors: ["game 'g1' is removed"] });
  });

  it('editGame still errors for an unknown id (R1.3)', () => {
    const r = editGame(withRemoved(), 'nope', manual('Z', 'z.exe'));
    expect(r).toEqual({ ok: false, errors: ["no game with id 'nope'"] });
  });

  it('addGame does not report a removed game as a conflict: it returns matchesRemoved instead (R1.5, R1.6)', () => {
    const r = addGame(withRemoved(), manual('C', 'SHARED.exe'), () => 'g3');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.matchesRemoved?.id).toBe('g1');
  });

  it('addGame still reports a conflict with an active game even if a removed one also shares it (R1.5)', () => {
    const gen = counter();
    let lib = must(addGame([], manual('A', 'shared.exe'), gen)).library; // g1
    lib = must(addGame(lib, manual('B', 'shared.exe'), gen)).library; // g2
    lib = mustRemove(removeGame(lib, 'g1', 10)).library;
    const r = must(addGame(lib, manual('C', 'shared.exe'), gen));
    expect(r.conflicts.map((g) => g.id)).toEqual(['g2']);
  });

  it('editGame reports no conflict with a removed game (R1.5)', () => {
    const r = must(editGame(withRemoved(), 'g2', manual('B', 'shared.exe')));
    expect(r.conflicts).toEqual([]);
  });

  it('an id that collides with a removed game is still rejected (R1.3)', () => {
    const lib = withRemoved();
    const r = addGame(lib, manual('C', 'c.exe'), () => 'g1');
    expect(r.ok).toBe(false);
    expect(lib).toHaveLength(2);
  });
});
describe('updateGame', () => {
  const setup = () => {
    const gen = counter();
    const a = must(addGame([], manual('A', 'a.exe'), gen));
    const b = must(addGame(a.library, manual('B', 'b.exe'), gen));
    return b.library;
  };
  it('renames and changes the executable, trimmed, keeping the id and the order', () => {
    const lib = setup();
    const r = must(updateGame(lib, 'g1', { name: '  Alpha ', executable: ' alpha.exe ' }));
    expect(r.game).toEqual({ id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe' });
    expect(r.library.map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(r.conflicts).toEqual([]);
    expect(lib[0]?.name, 'the old library is untouched').toBe('A');
  });
  it('rejects an empty or blank name and an empty or blank executable, leaving the library alone', () => {
    const lib = setup();
    for (const name of ['', '   ', 42, undefined]) {
      expect(updateGame(lib, 'g1', { name, executable: 'a.exe' }).ok, `name ${String(name)}`).toBe(false);
    }
    for (const executable of ['', '   ', 42, undefined]) {
      expect(updateGame(lib, 'g1', { name: 'A', executable }).ok, `executable ${String(executable)}`).toBe(false);
    }
    expect(lib.map((g) => g.name)).toEqual(['A', 'B']);
  });
  it('rejects an unknown id and a removed game', () => {
    const lib = setup();
    expect(updateGame(lib, 'nope', { name: 'Z', executable: 'z.exe' }).ok).toBe(false);
    const archived = lib.map((g) => (g.id === 'g1' ? { ...g, removedAt: 5 } : g));
    const result = updateGame(archived, 'g1', { name: 'Z', executable: 'z.exe' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(' ')).toContain('removed');
  });
  it('a shared executable does not block the update: the other active games are reported, case-insensitively', () => {
    const lib = setup();
    const clash = must(updateGame(lib, 'g1', { name: 'A', executable: ' B.EXE ' }));
    expect(clash.conflicts.map((g) => g.id)).toEqual(['g2']);
    expect(clash.library.find((g) => g.id === 'g1')?.executable).toBe('B.EXE');
    const own = must(updateGame(lib, 'g1', { name: 'A', executable: 'A.EXE' }));
    expect(own.conflicts, 'the updated game is not its own conflict').toEqual([]);
    const archived = lib.map((g) => (g.id === 'g2' ? { ...g, removedAt: 5 } : g));
    expect(must(updateGame(archived, 'g1', { name: 'A', executable: 'b.exe' })).conflicts, 'removed games are ignored').toEqual([]);
  });
  it('does not match a trailing .exe: "doom" and "doom.exe" are different executables', () => {
    const lib = setup();
    expect(must(updateGame(lib, 'g1', { name: 'A', executable: 'b' })).conflicts).toEqual([]);
  });
  it('rejects a blank executable on a steam game, whose executable is optional when it is added', () => {
    const gen = counter('s');
    const steam = must(addGame([], { source: 'steam', name: 'Half', steamAppId: 70 }, gen)).library;
    const snapshot = JSON.stringify(steam);
    for (const executable of ['', '   ']) {
      const result = updateGame(steam, 's1', { name: 'Half-Life', executable });
      expect(result.ok, `executable "${executable}"`).toBe(false);
      if (!result.ok) expect(result.errors.join(' ')).toContain('executable');
    }
    expect(JSON.stringify(steam), 'the library is unchanged').toBe(snapshot);
    expect(steam[0]).toEqual({ id: 's1', name: 'Half', source: 'steam', steamAppId: 70 });
  });
  it('keeps a steam game steam, with its app id', () => {
    const gen = counter('s');
    const steam = must(addGame([], { source: 'steam', name: 'Half', steamAppId: 70 }, gen));
    const r = must(updateGame(steam.library, 's1', { name: 'Half-Life', executable: 'hl.exe' }));
    expect(r.game).toEqual({ id: 's1', name: 'Half-Life', source: 'steam', steamAppId: 70, executable: 'hl.exe' });
  });
});

describe('addGame matching a removed game (R1.6)', () => {
  /** g1 (a.exe, steam 70) removed at 10, g2 (b.exe) active. */
  const lib = (): Game[] => [
    { id: 'g1', name: 'A', source: 'steam', executable: 'a.exe', steamAppId: 70, removedAt: 10 },
    { id: 'g2', name: 'B', source: 'manual', executable: 'b.exe' },
  ];

  it('returns matchesRemoved for the same executable, trimmed and case-insensitive, and creates nothing', () => {
    const before = structuredClone(lib());
    let calls = 0;
    const r = addGame(lib(), manual('New', '  A.EXE '), () => `x${++calls}`);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.matchesRemoved).toEqual(before[0]);
    expect(calls).toBe(0);
    expect(lib()).toEqual(before);
  });

  it('trims the stored executable too (a game loaded from older data may hold spaces)', () => {
    const loaded: Game[] = [{ id: 'g1', name: 'A', source: 'manual', executable: '  A.exe ', removedAt: 1 }];
    const r = addGame(loaded, manual('N', 'a.exe'), () => 'n');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.matchesRemoved?.id).toBe('g1');
  });

  it('matches by steamAppId alone', () => {
    let calls = 0;
    const r = addGame(lib(), { source: 'steam', name: 'Again', steamAppId: 70 }, () => `x${++calls}`);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.matchesRemoved?.id).toBe('g1');
    expect(calls).toBe(0);
  });

  it('does not match a different executable or app id', () => {
    expect(must(addGame(lib(), manual('N', 'other.exe'), () => 'n1')).game.id).toBe('n1');
    expect(must(addGame(lib(), { source: 'steam', name: 'N', steamAppId: 71 }, () => 'n2')).game.id).toBe('n2');
  });

  it('picks the most recently removed match; on equal removedAt the later one in the library', () => {
    const many: Game[] = [
      { id: 'a', name: 'A', source: 'manual', executable: 'x.exe', removedAt: 5 },
      { id: 'b', name: 'B', source: 'manual', executable: 'x.exe', removedAt: 9 },
      { id: 'c', name: 'C', source: 'manual', executable: 'x.exe', removedAt: 7 },
    ];
    const r = addGame(many, manual('N', 'x.exe'), () => 'n');
    if (r.ok) throw new Error('expected a match');
    expect(r.matchesRemoved?.id).toBe('b');
    const ties = many.map((g) => ({ ...g, removedAt: 4 }));
    const t = addGame(ties, manual('N', 'x.exe'), () => 'n');
    if (t.ok) throw new Error('expected a match');
    expect(t.matchesRemoved?.id).toBe('c');
  });

  it('adds normally when an active game also matches, and reports the conflict as R1.5', () => {
    const both: Game[] = [...lib(), { id: 'g3', name: 'C', source: 'manual', executable: 'A.exe' }];
    const r = must(addGame(both, manual('N', 'a.exe'), () => 'n'));
    expect(r.game.id).toBe('n');
    expect(r.conflicts.map((g) => g.id)).toEqual(['g3']);
    expect(r.library).toHaveLength(4);
  });

  it('an active steamAppId match also means a normal add', () => {
    const both: Game[] = [...lib(), { id: 'g3', name: 'C', source: 'steam', steamAppId: 70 }];
    expect(must(addGame(both, { source: 'steam', name: 'N', steamAppId: 70 }, () => 'n')).game.id).toBe('n');
  });

  it('invalid input is still a plain validation error, without matchesRemoved', () => {
    const r = addGame(lib(), manual('', 'a.exe'), () => 'n');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.matchesRemoved).toBeUndefined();
  });
});

describe('restoreGame (R1.7)', () => {
  const lib = (): Game[] => [
    { id: 'g1', name: 'A', source: 'manual', executable: 'a.exe', removedAt: 10 },
    { id: 'g2', name: 'B', source: 'manual', executable: 'b.exe' },
    { id: 'g3', name: 'C', source: 'steam', steamAppId: 9, executable: 'c.exe', removedAt: 20 },
  ];

  it('clears removedAt, keeps id and position, and changes nothing else without edits', () => {
    const r = must(restoreGame(lib(), 'g1'));
    expect(r.game).toEqual({ id: 'g1', name: 'A', source: 'manual', executable: 'a.exe' });
    expect('removedAt' in r.game).toBe(false);
    expect(r.library.map((g) => g.id)).toEqual(['g1', 'g2', 'g3']);
    expect(r.library[1]).toEqual(lib()[1]);
    expect(r.library[2]).toEqual(lib()[2]);
    expect(r.conflicts).toEqual([]);
  });

  it('does not change the input library', () => {
    const input = lib();
    restoreGame(input, 'g1', { name: 'X' });
    expect(input).toEqual(lib());
  });

  it('applies edits, trimmed, and validates the whole game', () => {
    const r = must(restoreGame(lib(), 'g1', { name: '  New ', executable: ' n.exe ' }));
    expect(r.game).toEqual({ id: 'g1', name: 'New', source: 'manual', executable: 'n.exe' });
  });

  it('ignores id and removedAt in the edits', () => {
    const r = must(restoreGame(lib(), 'g1', { id: 'evil', removedAt: 99, name: 'N' }));
    expect(r.game.id).toBe('g1');
    expect(r.game.removedAt).toBeUndefined();
    expect(r.library.some((g) => g.id === 'evil')).toBe(false);
  });

  it('treats undefined edit values as not given', () => {
    const r = must(restoreGame(lib(), 'g1', { name: undefined, executable: undefined }));
    expect(r.game.name).toBe('A');
    expect(r.game.executable).toBe('a.exe');
  });

  it('rejects invalid edits and leaves the game removed', () => {
    for (const bad of [{ name: '  ' }, { executable: '' }, { source: 'bogus' }, { name: 5 }, 'x', null, [1]]) {
      const input = lib();
      const r = restoreGame(input, 'g1', bad);
      expect(r.ok, JSON.stringify(bad)).toBe(false);
      expect(input).toEqual(lib());
    }
    const steam = restoreGame(lib(), 'g3', { steamAppId: 0 });
    expect(steam.ok).toBe(false);
  });

  it('rejects an unknown id and an active game', () => {
    expect(restoreGame(lib(), 'nope')).toEqual({ ok: false, errors: ["no game with id 'nope'"] });
    expect(restoreGame(lib(), 'g2')).toEqual({ ok: false, errors: ["game 'g2' is not removed"] });
  });

  it('reports conflicts against active games only (R1.7)', () => {
    const input: Game[] = [
      ...lib(),
      { id: 'g4', name: 'D', source: 'manual', executable: 'A.EXE' },
      { id: 'g5', name: 'E', source: 'manual', executable: 'a.exe', removedAt: 5 },
    ];
    const r = must(restoreGame(input, 'g1'));
    expect(r.conflicts.map((g) => g.id)).toEqual(['g4']);
  });

  it('a restored game can be removed and restored again, keeping the id', () => {
    let l = must(restoreGame(lib(), 'g1')).library;
    l = mustRemove(removeGame(l, 'g1', 30)).library;
    expect(must(restoreGame(l, 'g1')).game.id).toBe('g1');
  });
});
