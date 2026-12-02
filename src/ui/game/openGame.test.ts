import { describe, expect, it } from 'vitest';
import type { Session } from '../../core/types';
import { isGameRunning, openGameSession } from './openGame';

function session(gameId: string, endedAt: number | null): Session {
  return { id: `s-${gameId}-${String(endedAt)}`, gameId, startedAt: 0, endedAt, lastSeenAt: 0 };
}

function fakes() {
  const calls: string[] = [];
  const hide = new Set<() => void>();
  return {
    calls,
    pagehide: () => [...hide].forEach((l) => l()),
    demo: {
      startGame: (id: string) => void calls.push(`start:${id}`),
      stopGame: (id: string) => void calls.push(`stop:${id}`),
    },
    page: {
      onPageHide(listener: () => void) {
        hide.add(listener);
        return () => void hide.delete(listener);
      },
    },
  };
}

describe('isGameRunning', () => {
  it('is true only for an open session of that game', () => {
    expect(isGameRunning({ openSessions: [] }, 'g1')).toBe(false);
    expect(isGameRunning({ openSessions: [session('g2', null)] }, 'g1')).toBe(false);
    expect(isGameRunning({ openSessions: [session('g1', 100)] }, 'g1')).toBe(false);
    expect(isGameRunning({ openSessions: [session('g2', null), session('g1', null)] }, 'g1')).toBe(true);
  });
});

describe('openGameSession', () => {
  it('with no open session: starts the game on open and stops it on close', () => {
    const f = fakes();
    const s = openGameSession({ demo: f.demo, gameId: 'g1', page: f.page, snapshot: { openSessions: [] } });
    expect(f.calls).toEqual(['start:g1']);
    s.close();
    expect(f.calls).toEqual(['start:g1', 'stop:g1']);
  });

  it('with the Demo game already running (Run demo, Start): no start, and close leaves it running', () => {
    const f = fakes();
    const s = openGameSession({ demo: f.demo, gameId: 'g1', page: f.page, snapshot: { openSessions: [session('g1', null)] } });
    s.close();
    expect(f.calls).toEqual([]);
  });

  it('with the Demo game already running, pagehide leaves it running too', () => {
    const f = fakes();
    openGameSession({ demo: f.demo, gameId: 'g1', page: f.page, snapshot: { openSessions: [session('g1', null)] } });
    f.pagehide();
    expect(f.calls).toEqual([]);
  });

  it('a session of another game does not count as running', () => {
    const f = fakes();
    openGameSession({ demo: f.demo, gameId: 'g1', page: f.page, snapshot: { openSessions: [session('other', null)] } });
    expect(f.calls).toEqual(['start:g1']);
  });
});
