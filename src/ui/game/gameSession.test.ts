import { describe, expect, it } from 'vitest';
import { createGameSession } from './gameSession';

function setup(options: { startThrows?: boolean; stopThrows?: boolean } = {}) {
  const calls: string[] = [];
  const hideListeners = new Set<() => void>();
  const demo = {
    startGame(id: string) {
      calls.push(`start:${id}`);
      if (options.startThrows === true) throw new Error('start failed');
    },
    stopGame(id: string) {
      calls.push(`stop:${id}`);
      if (options.stopThrows === true) throw new Error('stop failed');
    },
  };
  const page = {
    onPageHide(listener: () => void) {
      hideListeners.add(listener);
      return () => {
        hideListeners.delete(listener);
      };
    },
  };
  const session = createGameSession({ demo, gameId: 'g1', page });
  return {
    calls,
    session,
    pagehide: () => {
      for (const l of [...hideListeners]) l();
    },
    listenerCount: () => hideListeners.size,
  };
}

describe('createGameSession', () => {
  it('open with no running session starts the game once, with its id', () => {
    const { calls, session } = setup();
    session.open(false);
    expect(calls).toEqual(['start:g1']);
    expect(session.isOpen()).toBe(true);
    expect(session.startedByGame()).toBe(true);
  });

  it('a second open does nothing', () => {
    const { calls, session } = setup();
    session.open(false);
    session.open(false);
    session.open(true);
    expect(calls).toEqual(['start:g1']);
    expect(session.startedByGame()).toBe(true);
  });

  it('close stops a session the game started, once; a second close does nothing', () => {
    const { calls, session } = setup();
    session.open(false);
    session.close();
    session.close();
    expect(calls).toEqual(['start:g1', 'stop:g1']);
    expect(session.isOpen()).toBe(false);
    expect(session.startedByGame()).toBe(false);
  });

  it('close before open does nothing', () => {
    const { calls, session } = setup();
    session.close();
    expect(calls).toEqual([]);
  });

  it('already running at open: no start, and close does not stop the session', () => {
    const { calls, session } = setup();
    session.open(true);
    expect(calls).toEqual([]);
    expect(session.isOpen()).toBe(true);
    expect(session.startedByGame()).toBe(false);
    session.close();
    expect(calls).toEqual([]);
    expect(session.isOpen()).toBe(false);
  });

  it('already running at open: pagehide does not stop the session either', () => {
    const { calls, session, pagehide } = setup();
    session.open(true);
    pagehide();
    expect(calls).toEqual([]);
    expect(session.isOpen()).toBe(false);
  });

  it('pagehide while open stops a session the game started, once, and unsubscribes', () => {
    const { calls, session, pagehide, listenerCount } = setup();
    session.open(false);
    expect(listenerCount()).toBe(1);
    pagehide();
    pagehide();
    expect(calls).toEqual(['start:g1', 'stop:g1']);
    expect(listenerCount()).toBe(0);
  });

  it('pagehide after close does nothing, and close unsubscribes', () => {
    const { calls, session, pagehide, listenerCount } = setup();
    session.open(false);
    session.close();
    expect(listenerCount()).toBe(0);
    pagehide();
    expect(calls).toEqual(['start:g1', 'stop:g1']);
  });

  it('the public API is open, close, isOpen and startedByGame: a game over has no way in', () => {
    const { session } = setup();
    expect(Object.keys(session).sort()).toEqual(['close', 'isOpen', 'open', 'startedByGame']);
  });

  it('a throwing startGame is swallowed and the overlay still counts as open', () => {
    const { calls, session } = setup({ startThrows: true });
    expect(() => session.open(false)).not.toThrow();
    expect(session.isOpen()).toBe(true);
    session.close();
    expect(session.isOpen()).toBe(false);
    expect(calls).toEqual(['start:g1', 'stop:g1']);
  });

  it('a throwing stopGame is swallowed and the overlay still closes', () => {
    const { session, listenerCount } = setup({ stopThrows: true });
    session.open(false);
    expect(() => session.close()).not.toThrow();
    expect(session.isOpen()).toBe(false);
    expect(listenerCount()).toBe(0);
  });

  it('reopening after a close starts again, and ownership is decided at each open', () => {
    const { calls, session } = setup();
    session.open(false);
    session.close();
    session.open(true);
    session.close();
    session.open(false);
    session.close();
    expect(calls).toEqual(['start:g1', 'stop:g1', 'start:g1', 'stop:g1']);
  });
});
