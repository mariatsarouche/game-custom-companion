import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../core/rng';
import { createGame, DEFAULT_CONFIG, jump, jumpDistance, speedAt, step } from './jumpGame';
import type { GameState } from './jumpGame';

const FRAME_MS = 16;
const MAX_SEED = 4294967295;
const seedArb = fc.oneof(fc.constant(0), fc.constant(MAX_SEED), fc.integer({ min: 0, max: MAX_SEED }));

/** Centre-to-centre distance from the ghost to an obstacle ahead. */
function centreGap(o: { x: number; width: number }): number {
  return o.x + o.width / 2 - (DEFAULT_CONFIG.ghost.x + DEFAULT_CONFIG.ghost.width / 2);
}

/** Jumps when the nearest obstacle ahead is `lead` of the jump distance away (0.5 is a centred jump). */
function bot(state: GameState, lead: number | 'late'): GameState {
  const next = state.obstacles.find((o) => centreGap(o) > 0);
  if (next === undefined) return state;
  const trigger = lead === 'late' ? 4 : jumpDistance(state.speed) * lead;
  return centreGap(next) <= trigger ? jump(state) : state;
}

interface Run {
  final: GameState;
  spawns: { spacing: number; needed: number; speed: number }[];
  survivedMs: number;
}

function play(seed: number, seconds: number, lead: number | 'late'): Run {
  const rng = new SeededRng(seed);
  let s = jump(createGame({ reduced: false }));
  const spawns: Run['spawns'] = [];
  let survivedMs = 0;
  for (let t = 0; t < seconds * 1000 && s.phase === 'running'; t += FRAME_MS) {
    const before = s.nextSpawnAt;
    s = step(bot(s, lead), FRAME_MS, rng);
    survivedMs += FRAME_MS;
    if (s.nextSpawnAt !== before) {
      const o = s.obstacles[s.obstacles.length - 1];
      spawns.push({ spacing: s.nextSpawnAt - s.distance, needed: jumpDistance(s.speed) * 1.15 + (o?.width ?? 0), speed: s.speed });
    }
  }
  return { final: s, spawns, survivedMs };
}

const inputsArb = fc.oneof(fc.array(fc.boolean(), { maxLength: 10 }), fc.array(fc.boolean(), { minLength: 620, maxLength: 900 }));

describe('J1 determinism', () => {
  it('the same seed and the same inputs give the same final state', () => {
    const seen = { zero: false, max: false, short: false, long: false };
    fc.assert(
      fc.property(seedArb, inputsArb, (seed, inputs) => {
        if (seed === 0) seen.zero = true;
        if (seed === MAX_SEED) seen.max = true;
        if (inputs.length < 5) seen.short = true;
        if (inputs.length > 600) seen.long = true;
        const go = () => {
          const rng = new SeededRng(seed);
          let s = createGame({ reduced: false });
          for (const wantJump of inputs) s = step(wantJump ? jump(s) : s, FRAME_MS, rng);
          return s;
        };
        expect(go()).toEqual(go());
      }),
      { numRuns: 200 },
    );
    expect(seen, 'coverage guard: seeds 0 and max, short and long scripts were generated').toEqual({ zero: true, max: true, short: true, long: true });
  });

  it('different seeds give different obstacle sequences (liveness: the seed matters)', () => {
    const a = play(1, 20, 0.5).final;
    const b = play(2, 20, 0.5).final;
    expect(a.nextSpawnAt).not.toBe(b.nextSpawnAt);
  });
});

describe('J2 fair gaps', () => {
  it('every spawn leaves at least jumpDistance * 1.15 + width before the next, at every speed reached', () => {
    let minSpeed = Infinity;
    let maxSpeed = 0;
    let spawnCount = 0;
    fc.assert(
      fc.property(seedArb, (seed) => {
        for (const spawn of play(seed, 100, 0.5).spawns) {
          expect(spawn.spacing).toBeGreaterThanOrEqual(spawn.needed - 1e-9);
          minSpeed = Math.min(minSpeed, spawn.speed);
          maxSpeed = Math.max(maxSpeed, spawn.speed);
          spawnCount += 1;
        }
      }),
      { numRuns: 20 },
    );
    expect(spawnCount, 'liveness: obstacles were spawned').toBeGreaterThan(100);
    expect(minSpeed, 'coverage guard: low speeds seen').toBeLessThan(200);
    expect(maxSpeed, 'coverage guard: speeds at the cap seen').toBeGreaterThan(415);
  });

  it('a centred-jump bot survives 120 s on 20 seeds, and a late bot dies on all of them', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const good = play(seed, 120, 0.5);
      expect(good.final.phase, `perfect bot, seed ${seed}`).toBe('running');
      expect(good.spawns.length, 'liveness: the bot met obstacles').toBeGreaterThan(50);
      const late = play(seed, 120, 'late');
      expect(late.final.phase, `late bot, seed ${seed}`).toBe('over');
    }
  });
});

describe('J3 monotonic values and bounds', () => {
  it('distance, score and elapsed never fall, speed stays in range, the ghost never goes below the ground', () => {
    const seen = { negative: false, long: false, airborne: false, scored: false };
    fc.assert(
      fc.property(seedArb, fc.array(fc.tuple(fc.integer({ min: -20, max: 200 }), fc.boolean()), { maxLength: 400 }), (seed, frames) => {
        const rng = new SeededRng(seed);
        let s = createGame({ reduced: false });
        for (const [dt, wantJump] of frames) {
          if (dt < 0) seen.negative = true;
          if (dt > 50) seen.long = true;
          const next = step(wantJump ? jump(s) : s, dt, rng);
          expect(next.distance).toBeGreaterThanOrEqual(s.distance);
          expect(next.score).toBeGreaterThanOrEqual(s.score);
          expect(next.elapsed).toBeGreaterThanOrEqual(s.elapsed);
          expect(next.speed).toBeGreaterThanOrEqual(DEFAULT_CONFIG.startSpeed);
          expect(next.speed).toBeLessThanOrEqual(DEFAULT_CONFIG.maxSpeed);
          expect(next.ghostY).toBeGreaterThanOrEqual(0);
          if (next.ghostY > 0) seen.airborne = true;
          if (next.score > 0) seen.scored = true;
          s = next;
        }
      }),
      { numRuns: 200 },
    );
    expect(seen, 'coverage guard: negative and long steps, jumps and scores occurred').toEqual({ negative: true, long: true, airborne: true, scored: true });
  });
});

describe('J4 reduced motion is slower', () => {
  it('for any time until the normal cap, reduced speed is lower; both are equal at 0', () => {
    expect(speedAt(0, true)).toBe(speedAt(0, false));
    fc.assert(
      fc.property(fc.double({ min: 0.001, max: 79.9, noNaN: true }), (t) => {
        expect(speedAt(t, true)).toBeLessThan(speedAt(t, false));
      }),
      { numRuns: 200 },
    );
    expect(speedAt(150, true), 'reduced still below the cap at 150 s').toBeLessThan(420);
    expect(speedAt(150, false)).toBe(420);
  });
});

describe('J5 no double jump', () => {
  it('a jump call at any moment of a jump changes nothing', () => {
    let airborneCalls = 0;
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 28 }), (frames) => {
        let s = jump(createGame({ reduced: false }));
        for (let i = 0; i < frames; i += 1) s = step(s, FRAME_MS, new SeededRng(1), { ...DEFAULT_CONFIG, obstacleSizes: [] });
        if (s.ghostY > 0) {
          airborneCalls += 1;
          expect(jump(s)).toBe(s);
        }
      }),
      { numRuns: 100 },
    );
    expect(airborneCalls, 'liveness: jump was called while airborne').toBeGreaterThan(20);
  });
});
