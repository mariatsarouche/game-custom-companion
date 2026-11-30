import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../core/clock';
import type { Game } from '../../core/types';
import type { GameSignal } from '../../ports/ProcessWatcher';
import type { DesktopBridge } from './bridge';
import { createDesktopProcessWatcher } from './desktopProcessWatcher';

const A: Game = { id: 'a', name: 'A', source: 'manual', executable: 'game.exe' };
const B: Game = { id: 'b', name: 'B', source: 'manual', executable: 'other' };
const NO_EXE: Game = { id: 'n', name: 'N', source: 'manual' };

/** A fake bridge: records subscriptions, and lets the test push lists. */
function fakeBridge() {
  const callbacks = new Set<(names: readonly string[]) => void>();
  let subscribeCalls = 0;
  let unsubscribeCalls = 0;
  const bridge: DesktopBridge = {
    subscribeProcesses(callback) {
      subscribeCalls++;
      callbacks.add(callback);
      return () => {
        unsubscribeCalls++;
        callbacks.delete(callback);
      };
    },
  };
  return {
    bridge,
    push: (names: unknown) => {
      for (const cb of [...callbacks]) cb(names as readonly string[]);
    },
    active: () => callbacks.size,
    subscribeCalls: () => subscribeCalls,
    unsubscribeCalls: () => unsubscribeCalls,
  };
}

function setup(options: { games?: Game[]; missingLimit?: number } = {}) {
  const fake = fakeBridge();
  const clock = new SimulatedClock(1_000);
  const watcher = createDesktopProcessWatcher({ clock, bridge: fake.bridge, missingLimit: options.missingLimit });
  const signals: GameSignal[] = [];
  watcher.subscribe((s) => signals.push(s));
  watcher.setGames(options.games ?? [A, B]);
  return { fake, clock, watcher, signals };
}

describe('createDesktopProcessWatcher: signals (R5.1, R5.3)', () => {
  it('starts a game when its name appears, stamped with the clock', () => {
    const { fake, clock, signals } = setup();
    clock.advance(500);
    fake.push(['game.exe']);
    expect(signals).toStrictEqual([{ type: 'GameStarted', gameId: 'a', at: 1_500 }]);
  });

  it('does not repeat the start while the name stays', () => {
    const { fake, signals } = setup();
    fake.push(['game.exe']);
    fake.push(['game.exe', 'x']);
    fake.push(['game.exe']);
    expect(signals.length).toBe(1);
  });

  it('one missing list keeps the game, the second stops it, stamped with the clock at that time', () => {
    const { fake, clock, signals } = setup();
    fake.push(['game.exe']);
    clock.advance(5_000);
    fake.push([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted']);
    clock.advance(5_000);
    fake.push([]);
    expect(signals).toStrictEqual([
      { type: 'GameStarted', gameId: 'a', at: 1_000 },
      { type: 'GameStopped', gameId: 'a', at: 11_000 },
    ]);
  });

  it('a name that comes back resets the count', () => {
    const { fake, signals } = setup();
    fake.push(['game.exe']);
    fake.push([]);
    fake.push(['game.exe']);
    fake.push([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted']);
    fake.push([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped']);
  });

  it('matches ignoring case and a trailing .exe, and starts several games in one list', () => {
    const { fake, signals } = setup();
    fake.push(['GAME', 'Other.EXE']);
    expect(signals.map((s) => s.gameId)).toEqual(['a', 'b']);
  });

  it('a game without an executable never starts', () => {
    const { fake, signals } = setup({ games: [NO_EXE, A] });
    fake.push(['', 'n', 'N', 'undefined', 'game.exe']);
    expect(signals.map((s) => s.gameId)).toEqual(['a']);
  });

  it('emits starts before stops when one list does both', () => {
    const { fake, signals } = setup({ missingLimit: 1 });
    fake.push(['game.exe']);
    signals.length = 0;
    fake.push(['other']);
    expect(signals.map((s) => `${s.type}:${s.gameId}`)).toEqual(['GameStarted:b', 'GameStopped:a']);
  });

  it('the missing limit is a parameter', () => {
    const { fake, signals } = setup({ missingLimit: 3 });
    fake.push(['game.exe']);
    fake.push([]);
    fake.push([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted']);
    fake.push([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped']);
  });

  it('every listener gets every signal, and an unsubscribed one gets none', () => {
    const { fake, watcher, signals } = setup();
    const second: GameSignal[] = [];
    const third: GameSignal[] = [];
    watcher.subscribe((s) => second.push(s));
    const off = watcher.subscribe((s) => third.push(s));
    off();
    fake.push(['game.exe']);
    expect(signals.length).toBe(1);
    expect(second).toStrictEqual(signals);
    expect(third).toEqual([]);
  });
});

describe('createDesktopProcessWatcher: listeners that change during a signal', () => {
  it('a listener added during a signal does not get that signal', () => {
    const { fake, watcher } = setup();
    const late: GameSignal[] = [];
    let added = false;
    watcher.subscribe(() => {
      if (!added) {
        added = true;
        watcher.subscribe((s) => late.push(s));
      }
    });
    fake.push(['game.exe']);
    expect(late).toEqual([]);
    fake.push(['game.exe', 'other']);
    expect(late.map((s) => s.gameId)).toEqual(['b']);
  });

  it('a listener that unsubscribes itself during a signal does not stop the others', () => {
    const { fake, watcher } = setup();
    const others: GameSignal[] = [];
    const off = watcher.subscribe(() => off());
    watcher.subscribe((s) => others.push(s));
    fake.push(['game.exe']);
    expect(others.length).toBe(1);
  });
});

describe('createDesktopProcessWatcher: Library changes (R5.4)', () => {
  it('setGames emits nothing by itself', () => {
    const { fake, watcher, signals } = setup();
    fake.push(['game.exe']);
    signals.length = 0;
    watcher.setGames([B]);
    watcher.setGames([]);
    watcher.setGames([A, B]);
    expect(signals).toEqual([]);
  });

  it('a game removed from the Library while running stops at the next list', () => {
    const { fake, watcher, signals } = setup();
    fake.push(['game.exe', 'other']);
    signals.length = 0;
    watcher.setGames([B]);
    fake.push(['game.exe', 'other']);
    expect(signals).toStrictEqual([{ type: 'GameStopped', gameId: 'a', at: 1_000 }]);
  });

  it('a game added while its process is running starts at the next list', () => {
    const { fake, watcher, signals } = setup({ games: [] });
    fake.push(['game.exe']);
    expect(signals).toEqual([]);
    watcher.setGames([A]);
    expect(signals).toEqual([]);
    fake.push(['game.exe']);
    expect(signals.map((s) => `${s.type}:${s.gameId}`)).toEqual(['GameStarted:a']);
  });

  it('calling setGames between lists does not count as a poll for the two-miss rule', () => {
    const { fake, watcher, signals } = setup();
    fake.push(['game.exe']);
    fake.push([]);
    watcher.setGames([A, B]);
    watcher.setGames([A]);
    watcher.setGames([A, B]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted']);
    fake.push([]);
    expect(signals.map((s) => s.type)).toEqual(['GameStarted', 'GameStopped']);
  });

  it('keeps its own copy of the Library', () => {
    const { fake, watcher, signals } = setup({ games: [] });
    const library: Game[] = [A];
    watcher.setGames(library);
    library.length = 0;
    fake.push(['game.exe']);
    expect(signals.map((s) => s.gameId)).toEqual(['a']);
  });
});

describe('createDesktopProcessWatcher: the bridge', () => {
  it('subscribes to the bridge only when the first listener arrives, once', () => {
    const fake = fakeBridge();
    const watcher = createDesktopProcessWatcher({ clock: new SimulatedClock(0), bridge: fake.bridge });
    expect(fake.subscribeCalls()).toBe(0);
    watcher.subscribe(() => {});
    watcher.subscribe(() => {});
    expect(fake.subscribeCalls()).toBe(1);
    expect(fake.active()).toBe(1);
  });

  it('leaves the bridge when the last listener leaves, and joins again for a new one', () => {
    const fake = fakeBridge();
    const watcher = createDesktopProcessWatcher({ clock: new SimulatedClock(0), bridge: fake.bridge });
    const off1 = watcher.subscribe(() => {});
    const off2 = watcher.subscribe(() => {});
    off1();
    expect(fake.unsubscribeCalls()).toBe(0);
    off2();
    expect(fake.unsubscribeCalls()).toBe(1);
    expect(fake.active()).toBe(0);
    watcher.subscribe(() => {});
    expect(fake.subscribeCalls()).toBe(2);
    expect(fake.active()).toBe(1);
  });

  it('calling an unsubscribe function twice does not leave the bridge early', () => {
    const fake = fakeBridge();
    const watcher = createDesktopProcessWatcher({ clock: new SimulatedClock(0), bridge: fake.bridge });
    const off1 = watcher.subscribe(() => {});
    watcher.subscribe(() => {});
    off1();
    off1();
    expect(fake.unsubscribeCalls()).toBe(0);
    expect(fake.active()).toBe(1);
  });

  it('ignores a message that is not an array', () => {
    const { fake, signals } = setup();
    for (const bad of [undefined, null, 'game.exe', 5, { 0: 'game.exe', length: 1 }]) fake.push(bad);
    expect(signals).toEqual([]);
    fake.push(['game.exe']);
    expect(signals.length).toBe(1);
  });

  it('does nothing without a bridge, and does not throw', () => {
    const watcher = createDesktopProcessWatcher({ clock: new SimulatedClock(0), bridge: undefined });
    const signals: GameSignal[] = [];
    const off = watcher.subscribe((s) => signals.push(s));
    expect(() => watcher.setGames([A])).not.toThrow();
    expect(() => off()).not.toThrow();
    expect(signals).toEqual([]);
  });

  it('a list that arrives before any setGames starts nothing', () => {
    const fake = fakeBridge();
    const watcher = createDesktopProcessWatcher({ clock: new SimulatedClock(0), bridge: fake.bridge });
    const signals: GameSignal[] = [];
    watcher.subscribe((s) => signals.push(s));
    fake.push(['game.exe']);
    expect(signals).toEqual([]);
  });
});
