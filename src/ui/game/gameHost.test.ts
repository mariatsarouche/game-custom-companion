import { describe, expect, it } from 'vitest';
import type { Session } from '../../core/types';
import { createGameHost, shouldReturnFocus } from './gameHost';

function running(gameId: string): Session {
  return { id: 's1', gameId, startedAt: 0, endedAt: null, lastSeenAt: 0 };
}

function setup(options: { gameId?: string | null; sessions?: Session[] } = {}) {
  const calls: string[] = [];
  const hide = new Set<() => void>();
  let gameId: string | null = options.gameId === undefined ? 'g1' : options.gameId;
  let sessions = options.sessions ?? [];
  const host = createGameHost({
    demo: {
      startGame: (id) => void calls.push(`start:${id}`),
      stopGame: (id) => void calls.push(`stop:${id}`),
    },
    page: {
      onPageHide(listener) {
        hide.add(listener);
        return () => void hide.delete(listener);
      },
    },
    getGameId: () => gameId,
    getSnapshot: () => ({ openSessions: sessions }),
    onPlayingChange: (playing) => void calls.push(`playing:${String(playing)}`),
  });
  return {
    host,
    calls,
    pagehide: () => [...hide].forEach((l) => l()),
    setGameId: (id: string | null) => void (gameId = id),
    setSessions: (list: Session[]) => void (sessions = list),
  };
}

describe('createGameHost', () => {
  it('open starts the Demo game and tells the app it is playing', () => {
    const { host, calls } = setup();
    host.open();
    expect(calls).toEqual(['start:g1', 'playing:true']);
    expect(host.isPlaying()).toBe(true);
  });

  it('close (Close button or Escape) stops the game it started and tells the app', () => {
    const { host, calls } = setup();
    host.open();
    host.close();
    expect(calls).toEqual(['start:g1', 'playing:true', 'stop:g1', 'playing:false']);
    expect(host.isPlaying()).toBe(false);
  });

  it('a second close, or a close that was never opened, does nothing', () => {
    const { host, calls } = setup();
    host.close();
    host.open();
    host.close();
    host.close();
    expect(calls.filter((c) => c === 'stop:g1')).toHaveLength(1);
    expect(calls.filter((c) => c === 'playing:false')).toHaveLength(1);
  });

  it('a second open while playing does nothing', () => {
    const { host, calls } = setup();
    host.open();
    host.open();
    expect(calls).toEqual(['start:g1', 'playing:true']);
  });

  it('with no Demo game in the library it does not open', () => {
    const { host, calls } = setup({ gameId: null });
    host.open();
    expect(calls).toEqual([]);
    expect(host.isPlaying()).toBe(false);
  });

  it('the Demo game already running (Run demo, Start): open does not start it and close does not stop it', () => {
    const { host, calls } = setup({ sessions: [running('g1')] });
    host.open();
    host.close();
    expect(calls).toEqual(['playing:true', 'playing:false']);
  });

  it('reads the snapshot and the game id at the moment of each open', () => {
    const { host, calls, setGameId, setSessions } = setup();
    host.open();
    host.close();
    setGameId('g2');
    setSessions([running('g2')]);
    host.open();
    host.close();
    expect(calls).toEqual(['start:g1', 'playing:true', 'stop:g1', 'playing:false', 'playing:true', 'playing:false']);
  });

  it('dispose (the app going away) stops a session the game started, without telling the app', () => {
    const { host, calls } = setup();
    host.open();
    host.dispose();
    expect(calls).toEqual(['start:g1', 'playing:true', 'stop:g1']);
    expect(host.isPlaying()).toBe(false);
  });

  it('dispose leaves a session that was already running alone, and does nothing when never opened', () => {
    const a = setup({ sessions: [running('g1')] });
    a.host.open();
    a.host.dispose();
    expect(a.calls).toEqual(['playing:true']);
    const b = setup();
    b.host.dispose();
    expect(b.calls).toEqual([]);
  });

  it('the page going away stops a session the game started', () => {
    const { host, calls, pagehide } = setup();
    host.open();
    pagehide();
    expect(calls).toEqual(['start:g1', 'playing:true', 'stop:g1']);
  });
});

describe('shouldReturnFocus', () => {
  it('is true only when the game was open and now is not', () => {
    expect(shouldReturnFocus(true, false)).toBe(true);
    expect(shouldReturnFocus(false, false)).toBe(false);
    expect(shouldReturnFocus(true, true)).toBe(false);
    expect(shouldReturnFocus(false, true)).toBe(false);
  });
});
