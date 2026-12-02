import { describe, expect, it } from 'vitest';
import type { Game } from '../../core/types';
import { createPresenceTracker, normalizeName } from './presence';

const g = (id: string, executable?: string): Game => ({
  id,
  name: id.toUpperCase(),
  source: 'manual',
  ...(executable === undefined ? {} : { executable }),
});

const A = g('a', 'game.exe');
const B = g('b', 'other');

describe('normalizeName', () => {
  it('lower-cases and removes one trailing .exe', () => {
    expect(normalizeName('Game.EXE')).toBe('game');
    expect(normalizeName('game')).toBe('game');
    expect(normalizeName('GAME')).toBe('game');
    expect(normalizeName('a.exe.exe')).toBe('a.exe');
    expect(normalizeName('my.exe.bak')).toBe('my.exe.bak');
    expect(normalizeName('exe')).toBe('exe');
    expect(normalizeName('.exe')).toBe('');
    expect(normalizeName('')).toBe('');
  });
});

describe('presence tracker: start', () => {
  it('starts a game on first sight, once', () => {
    const t = createPresenceTracker();
    expect(t.update(['game.exe'], [A])).toEqual({ started: ['a'], stopped: [] });
    expect(t.update(['game.exe'], [A])).toEqual({ started: [], stopped: [] });
    expect(t.update(['game.exe'], [A])).toEqual({ started: [], stopped: [] });
  });

  it('does nothing when no name matches or there are no names', () => {
    const t = createPresenceTracker();
    expect(t.update([], [A, B])).toEqual({ started: [], stopped: [] });
    expect(t.update(['nothing', 'else'], [A, B])).toEqual({ started: [], stopped: [] });
  });

  it('does nothing with an empty Library', () => {
    expect(createPresenceTracker().update(['game.exe'], [])).toEqual({ started: [], stopped: [] });
  });

  it('starts several games in the same update, in Library order', () => {
    const t = createPresenceTracker();
    expect(t.update(['other', 'game.exe'], [A, B])).toEqual({ started: ['a', 'b'], stopped: [] });
  });

  it('starts two games that share an executable', () => {
    const t = createPresenceTracker();
    expect(t.update(['game'], [A, g('c', 'GAME.exe')])).toEqual({ started: ['a', 'c'], stopped: [] });
  });

  it('a duplicate id in the Library is handled once', () => {
    const t = createPresenceTracker();
    expect(t.update(['game'], [A, A])).toEqual({ started: ['a'], stopped: [] });
    expect(t.update([], [A, A])).toEqual({ started: [], stopped: [] });
    expect(t.update([], [A, A])).toEqual({ started: [], stopped: ['a'] });
  });
});

describe('presence tracker: stop after two misses', () => {
  it('one missing poll keeps the game running, the second stops it', () => {
    const t = createPresenceTracker();
    t.update(['game.exe'], [A]);
    expect(t.update([], [A])).toEqual({ started: [], stopped: [] });
    expect(t.update([], [A])).toEqual({ started: [], stopped: ['a'] });
  });

  it('a stopped game can start again', () => {
    const t = createPresenceTracker();
    t.update(['game'], [A]);
    t.update([], [A]);
    t.update([], [A]);
    expect(t.update(['game'], [A])).toEqual({ started: ['a'], stopped: [] });
  });

  it('after the stop, more misses do nothing', () => {
    const t = createPresenceTracker();
    t.update(['game'], [A]);
    t.update([], [A]);
    t.update([], [A]);
    expect(t.update([], [A])).toEqual({ started: [], stopped: [] });
    expect(t.update([], [A])).toEqual({ started: [], stopped: [] });
  });

  it('a reappearing name resets the miss count', () => {
    const t = createPresenceTracker();
    t.update(['game'], [A]);
    expect(t.update([], [A]).stopped).toEqual([]);
    expect(t.update(['game'], [A])).toEqual({ started: [], stopped: [] });
    expect(t.update([], [A]).stopped).toEqual([]);
    expect(t.update(['game'], [A])).toEqual({ started: [], stopped: [] });
    expect(t.update([], [A]).stopped).toEqual([]);
    expect(t.update([], [A]).stopped).toEqual(['a']);
  });

  it('tracks each game on its own count', () => {
    const t = createPresenceTracker();
    t.update(['game', 'other'], [A, B]);
    expect(t.update(['other'], [A, B])).toEqual({ started: [], stopped: [] });
    expect(t.update(['other'], [A, B])).toEqual({ started: [], stopped: ['a'] });
    expect(t.update([], [A, B])).toEqual({ started: [], stopped: [] });
    expect(t.update([], [A, B])).toEqual({ started: [], stopped: ['b'] });
  });

  it('the missing limit is a parameter', () => {
    const t = createPresenceTracker(3);
    t.update(['game'], [A]);
    expect(t.update([], [A]).stopped).toEqual([]);
    expect(t.update([], [A]).stopped).toEqual([]);
    expect(t.update([], [A]).stopped).toEqual(['a']);
  });

  it('a limit of 1 stops at the first miss', () => {
    const t = createPresenceTracker(1);
    t.update(['game'], [A]);
    expect(t.update([], [A]).stopped).toEqual(['a']);
  });
});

describe('presence tracker: Library changes', () => {
  it('a running game that is removed from the Library stops at the next update', () => {
    const t = createPresenceTracker();
    t.update(['game', 'other'], [A, B]);
    expect(t.update(['game', 'other'], [B])).toEqual({ started: [], stopped: ['a'] });
    expect(t.update(['game', 'other'], [B])).toEqual({ started: [], stopped: [] });
  });

  it('removing every game stops every running game', () => {
    const t = createPresenceTracker();
    t.update(['game', 'other'], [A, B]);
    expect(t.update(['game', 'other'], [])).toEqual({ started: [], stopped: ['a', 'b'] });
  });

  it('a removed game that is added back starts again', () => {
    const t = createPresenceTracker();
    t.update(['game'], [A]);
    t.update(['game'], []);
    expect(t.update(['game'], [A])).toEqual({ started: ['a'], stopped: [] });
  });

  it('a game added while its process is already running starts', () => {
    const t = createPresenceTracker();
    expect(t.update(['game', 'other'], [A])).toEqual({ started: ['a'], stopped: [] });
    expect(t.update(['game', 'other'], [A, B])).toEqual({ started: ['b'], stopped: [] });
  });

  it('a running game whose executable is cleared counts as missing and stops after two updates', () => {
    const t = createPresenceTracker();
    t.update(['game'], [A]);
    const noExe = g('a');
    expect(t.update(['game'], [noExe]).stopped).toEqual([]);
    expect(t.update(['game'], [noExe]).stopped).toEqual(['a']);
  });

  it('a running game whose executable changes follows the new name', () => {
    const t = createPresenceTracker();
    t.update(['game'], [A]);
    const renamed = g('a', 'new.exe');
    expect(t.update(['new'], [renamed])).toEqual({ started: [], stopped: [] });
    expect(t.update(['new'], [renamed])).toEqual({ started: [], stopped: [] });
  });
});

describe('presence tracker: matching', () => {
  it('ignores case on both sides', () => {
    const t = createPresenceTracker();
    expect(t.update(['GAME.EXE'], [g('x', 'game.exe')]).started).toEqual(['x']);
    const t2 = createPresenceTracker();
    expect(t2.update(['game.exe'], [g('x', 'GaMe.ExE')]).started).toEqual(['x']);
  });

  it('ignores a trailing .exe on either side', () => {
    expect(createPresenceTracker().update(['game'], [g('x', 'game.exe')]).started).toEqual(['x']);
    expect(createPresenceTracker().update(['game.exe'], [g('x', 'game')]).started).toEqual(['x']);
    expect(createPresenceTracker().update(['Game.EXE'], [g('x', 'GAME')]).started).toEqual(['x']);
  });

  it('does not match a partial name or a name with a different suffix', () => {
    expect(createPresenceTracker().update(['game2'], [A]).started).toEqual([]);
    expect(createPresenceTracker().update(['gam'], [A]).started).toEqual([]);
    expect(createPresenceTracker().update(['game.exe.bak'], [A]).started).toEqual([]);
    expect(createPresenceTracker().update(['game.sh'], [A]).started).toEqual([]);
    expect(createPresenceTracker().update(['xgame'], [A]).started).toEqual([]);
  });

  it('a game without an executable never matches', () => {
    const t = createPresenceTracker();
    expect(t.update(['', 'a', 'A', '.exe', 'undefined'], [g('a'), g('s')])).toEqual({ started: [], stopped: [] });
  });

  it('a game with an empty or only-.exe executable never matches an empty name', () => {
    const t = createPresenceTracker();
    expect(t.update(['', '.exe'], [g('a', ''), g('b', '.exe')])).toEqual({ started: [], stopped: [] });
  });

  it('matches a steam-style game by its executable too', () => {
    const steam: Game = { id: 's', name: 'S', source: 'steam', steamAppId: 5, executable: 'hl2_linux' };
    expect(createPresenceTracker().update(['hl2_linux'], [steam]).started).toEqual(['s']);
  });
});
