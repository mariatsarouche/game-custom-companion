import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../core/rng';
import { DEFAULT_CONFIG, jump, speedAt, step } from './jumpGame';
import { startRound } from './round';

const noObstacles = { ...DEFAULT_CONFIG, obstacleSizes: [] };

function speedAfter(reducedMotionAllowed: boolean, seconds: number): number {
  const round = startRound(new SeededRng(1), () => reducedMotionAllowed);
  let state = jump(round.state, noObstacles);
  for (let t = 0; t < seconds * 1000; t += 50) state = step(state, 50, round.rng, noObstacles);
  return state.speed;
}

describe('startRound and reduced motion', () => {
  it('motion allowed gives a normal round, motion not allowed a reduced one', () => {
    expect(startRound(new SeededRng(1), () => true).state.reduced).toBe(false);
    expect(startRound(new SeededRng(1), () => false).state.reduced).toBe(true);
  });

  it('a reduced round reaches speed 228 at 40 s where a normal round reaches 300 (slower speed-up)', () => {
    expect(speedAfter(false, 40)).toBeCloseTo(228, 6);
    expect(speedAfter(true, 40)).toBeCloseTo(300, 6);
  });

  it('the setting is read when each round is created: a change between two rounds shows in the second', () => {
    let allowed = true;
    const seeds = new SeededRng(5);
    const first = startRound(seeds, () => allowed);
    allowed = false;
    const second = startRound(seeds, () => allowed);
    expect(first.state.reduced).toBe(false);
    expect(second.state.reduced).toBe(true);
  });

  it('each round takes a new seed from the seed source: two rounds play differently, same seed source plays the same', () => {
    const seeds = new SeededRng(9);
    const a = startRound(seeds, () => true);
    const b = startRound(seeds, () => true);
    const play = (r: ReturnType<typeof startRound>) => {
      let s = jump(r.state);
      for (let i = 0; i < 100; i += 1) s = step({ ...s, ghostY: 200, ghostVy: 0 }, 16, r.rng);
      return s.nextSpawnAt;
    };
    expect(play(a)).not.toBe(play(b));
    const again = startRound(new SeededRng(9), () => true);
    expect(play(again)).toBe(play(startRound(new SeededRng(9), () => true)));
  });

  it('the game has no shake or flash setting at all: those are css, and css stops them under reduced motion', () => {
    const keys = [...Object.keys(DEFAULT_CONFIG), ...Object.keys(startRound(new SeededRng(1), () => false).state)];
    for (const key of keys) expect(key, key).not.toMatch(/shake|flash|pulse|blink/i);
  });

  it('a round has a separate streak rng (the wind), so it cannot change the obstacles', () => {
    const round = startRound(new SeededRng(3), () => true);
    expect(round.streakRng).not.toBe(round.rng);
    const again = startRound(new SeededRng(3), () => true);
    expect(again.streakRng.next()).toBe(round.streakRng.next());
    expect(startRound(new SeededRng(3), () => true).rng.next()).toBe(startRound(new SeededRng(3), () => false).rng.next());
  });

  it('the reduced speed never exceeds the normal speed at the same time', () => {
    for (const t of [1, 10, 40, 79, 150]) expect(speedAt(t, true), `${t} s`).toBeLessThanOrEqual(speedAt(t, false));
  });
});
