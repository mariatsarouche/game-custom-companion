import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../core/clock';
import type { Game } from '../../core/types';
import type { GameSignal } from '../../ports/ProcessWatcher';
import { createWebProcessWatcher } from './webProcessWatcher';

const games: Game[] = [
  { id: 'g', name: 'G', source: 'manual', executable: 'g.exe' },
  { id: 'h', name: 'H', source: 'manual', executable: 'h.exe' },
];

function setup() {
  const clock = new SimulatedClock(1_000);
  const watcher = createWebProcessWatcher({ clock });
  const signals: GameSignal[] = [];
  watcher.subscribe((s) => signals.push(s));
  watcher.setGames(games);
  return { clock, watcher, signals };
}

describe('createWebProcessWatcher start', () => {
  it('start emits GameStarted', () => {
    const { watcher, signals } = setup();
    watcher.startGame('g');
    expect(signals).toStrictEqual([{ type: 'GameStarted', gameId: 'g', at: 1_000 }]);
  });

  it('at is clock now', () => {
    const { clock, watcher, signals } = setup();
    watcher.startGame('g');
    clock.advance(5_000);
    watcher.startGame('h');
    expect(signals.map((s) => s.at)).toEqual([1_000, 6_000]);
    expect(signals.map((s) => s.gameId)).toEqual(['g', 'h']);
  });
});

describe('createWebProcessWatcher stop', () => {
  it('stop emits GameStopped', () => {
    const { clock, watcher, signals } = setup();
    watcher.startGame('g');
    clock.advance(2_000);
    watcher.stopGame('g');
    expect(signals).toHaveLength(2);
    expect(signals[1]).toStrictEqual({ type: 'GameStopped', gameId: 'g', at: 3_000 });
  });

  it('start after stop emits again', () => {
    const { watcher, signals } = setup();
    watcher.startGame('g');
    watcher.stopGame('g');
    watcher.startGame('g');
    expect(signals.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped', 'GameStarted']);
  });
});

describe('createWebProcessWatcher idempotence', () => {
  it('double start emits once', () => {
    const { watcher, signals } = setup();
    watcher.startGame('g');
    watcher.startGame('g');
    expect(signals).toHaveLength(1);
  });

  it('stop when stopped emits nothing', () => {
    const never = setup();
    never.watcher.stopGame('g');
    expect(never.signals).toHaveLength(0);

    const { watcher, signals } = setup();
    watcher.startGame('g');
    watcher.stopGame('g');
    watcher.stopGame('g');
    expect(signals).toHaveLength(2);
  });

  it('several games run at once', () => {
    const { watcher, signals } = setup();
    watcher.startGame('g');
    watcher.startGame('h');
    expect(signals).toHaveLength(2);
    watcher.startGame('h');
    expect(signals).toHaveLength(2);
    watcher.stopGame('g');
    expect(signals).toHaveLength(3);
    watcher.stopGame('h');
    expect(signals).toHaveLength(4);
    expect(signals.map((s) => `${s.type}:${s.gameId}`)).toEqual([
      'GameStarted:g',
      'GameStarted:h',
      'GameStopped:g',
      'GameStopped:h',
    ]);
  });
});

describe('createWebProcessWatcher listeners', () => {
  function fresh() {
    const watcher = createWebProcessWatcher({ clock: new SimulatedClock(1_000) });
    watcher.setGames(games);
    return watcher;
  }

  it('unsubscribe works', () => {
    const watcher = fresh();
    const received: GameSignal[] = [];
    const unsubscribe = watcher.subscribe((s) => received.push(s));
    unsubscribe();
    watcher.startGame('g');
    expect(received).toHaveLength(0);
  });

  it('multiple listeners', () => {
    const watcher = fresh();
    const a: GameSignal[] = [];
    const b: GameSignal[] = [];
    watcher.subscribe((s) => a.push(s));
    watcher.subscribe((s) => b.push(s));
    watcher.startGame('g');
    watcher.stopGame('g');
    expect(a.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped']);
    expect(b.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped']);
  });

  it('unsubscribe is per listener', () => {
    const watcher = fresh();
    const a: GameSignal[] = [];
    const b: GameSignal[] = [];
    const unsubscribeA = watcher.subscribe((s) => a.push(s));
    watcher.subscribe((s) => b.push(s));
    unsubscribeA();
    watcher.startGame('g');
    expect(a).toHaveLength(0);
    expect(b).toHaveLength(1);
  });
});

describe('createWebProcessWatcher setGames rules', () => {
  it('start for unknown id is ignored', () => {
    const { watcher, signals } = setup();
    watcher.startGame('zz');
    expect(signals).toHaveLength(0);
    // it must not be marked as running: once known, it starts normally
    watcher.setGames([...games, { id: 'zz', name: 'Z', source: 'manual', executable: 'z.exe' }]);
    watcher.startGame('zz');
    expect(signals).toStrictEqual([{ type: 'GameStarted', gameId: 'zz', at: 1_000 }]);
  });

  it('removing a running game does not stop it', () => {
    const { watcher, signals } = setup();
    watcher.startGame('g');
    watcher.setGames([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted']);
    watcher.stopGame('g');
    expect(signals.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped']);
  });

  it('setGames replaces the list', () => {
    const { watcher, signals } = setup();
    const [g, h] = games;
    if (g === undefined || h === undefined) throw new Error('fixture games missing');
    watcher.setGames([g]);
    watcher.setGames([h]);
    watcher.startGame('g');
    expect(signals).toHaveLength(0);
    watcher.startGame('h');
    expect(signals).toStrictEqual([{ type: 'GameStarted', gameId: 'h', at: 1_000 }]);
  });
});
