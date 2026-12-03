import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../core/rng';
import {
  airTime,
  createGame,
  DEFAULT_CONFIG,
  fitAspect,
  hits,
  jump,
  jumpDistance,
  jumpPeak,
  speedAt,
  step,
} from './jumpGame';
import type { GameConfig, GameState } from './jumpGame';

const source = import.meta.glob<string>('./jumpGame.ts', { query: '?raw', import: 'default', eager: true });
const NO_OBSTACLES: GameConfig = { ...DEFAULT_CONFIG, obstacleSizes: [] };
const rng = () => new SeededRng(1);

function started(config: GameConfig = DEFAULT_CONFIG, reduced = false): GameState {
  return jump(createGame({ reduced }, config), config);
}

function run(state: GameState, totalMs: number, dtMs: number, config: GameConfig = DEFAULT_CONFIG, r = rng()): GameState {
  let s = state;
  for (let t = 0; t < totalMs; t += dtMs) s = step(s, dtMs, r, config);
  return s;
}

describe('createGame and jump', () => {
  it('createGame starts ready on the ground at the start speed with score 0', () => {
    const s = createGame({ reduced: false });
    expect(s.phase).toBe('ready');
    expect(s.speed).toBe(180);
    expect(s.score).toBe(0);
    expect(s.ghostY).toBe(0);
    expect(s.obstacles).toEqual([]);
    expect(s.nextSpawnAt).toBe(240);
    expect(createGame({ reduced: true }).reduced).toBe(true);
  });

  it('step in ready and over returns the same state', () => {
    const ready = createGame({ reduced: false });
    expect(step(ready, 16, rng())).toBe(ready);
    const over = { ...started(), phase: 'over' as const };
    expect(step(over, 16, rng())).toBe(over);
  });

  it('the first jump goes from ready to running with upward velocity', () => {
    const s = started();
    expect(s.phase).toBe('running');
    expect(s.ghostVy).toBe(DEFAULT_CONFIG.jumpVelocity);
  });

  it('jump does nothing in the air and nothing when over (no double jump)', () => {
    const s = step(started(), 16, rng());
    expect(s.ghostY).toBeGreaterThan(0);
    expect(jump(s)).toBe(s);
    const over = { ...createGame({ reduced: false }), phase: 'over' as const };
    expect(jump(over)).toBe(over);
  });

  it('a jump rises, falls and lands exactly on the ground in about air time', () => {
    let s = started(NO_OBSTACLES);
    let steps = 0;
    let maxY = 0;
    do {
      s = step(s, 16, rng(), NO_OBSTACLES);
      maxY = Math.max(maxY, s.ghostY);
      expect(s.ghostY, 'never below the ground').toBeGreaterThanOrEqual(0);
      steps += 1;
    } while (s.ghostY > 0 && steps < 200);
    expect(s.ghostY).toBe(0);
    expect(s.ghostVy).toBe(0);
    expect(steps * 16).toBeGreaterThan(airTime() * 1000 - 20);
    expect(steps * 16).toBeLessThan(airTime() * 1000 + 40);
    expect(maxY).toBeGreaterThan(jumpPeak() - 6);
    expect(maxY).toBeLessThanOrEqual(jumpPeak() + 0.01);
  });

  it('after landing the ghost can jump again', () => {
    const s = run(started(NO_OBSTACLES), 800, 16, NO_OBSTACLES);
    expect(s.ghostY).toBe(0);
    expect(jump(s, NO_OBSTACLES).ghostVy).toBe(DEFAULT_CONFIG.jumpVelocity);
  });
});

describe('step time', () => {
  it('a long step counts as 50 ms, a zero or negative or invalid step moves nothing', () => {
    const base = started(NO_OBSTACLES);
    expect(step(base, 1000, rng(), NO_OBSTACLES)).toEqual(step(base, 50, rng(), NO_OBSTACLES));
    expect(step(base, 0, rng(), NO_OBSTACLES)).toBe(base);
    expect(step(base, -30, rng(), NO_OBSTACLES)).toBe(base);
    expect(step(base, Number.NaN, rng(), NO_OBSTACLES)).toBe(base);
  });
});

describe('speed and score', () => {
  it('speedAt is 180, 300, 420 at 0, 40 and 80 s and stays at the cap', () => {
    expect(speedAt(0, false)).toBe(180);
    expect(speedAt(40, false)).toBeCloseTo(300, 9);
    expect(speedAt(80, false)).toBeCloseTo(420, 9);
    expect(speedAt(200, false)).toBe(420);
    expect(speedAt(100000, false)).toBe(420);
  });

  it('reduced motion speeds up at 40 percent of the rate: 228 at 40 s, the cap at 200 s', () => {
    expect(speedAt(40, true)).toBeCloseTo(228, 9);
    expect(speedAt(100, true)).toBeCloseTo(300, 9);
    expect(speedAt(200, true)).toBeCloseTo(420, 9);
    expect(speedAt(80, true)).toBeLessThan(speedAt(80, false));
  });

  it('a running round reaches the speed for its elapsed time (normal and reduced)', () => {
    expect(run(started(NO_OBSTACLES), 40_000, 50, NO_OBSTACLES).speed).toBeCloseTo(300, 6);
    expect(run(started(NO_OBSTACLES, true), 40_000, 50, NO_OBSTACLES).speed).toBeCloseTo(228, 6);
  });

  it('score is floor(distance / 10) at every step', () => {
    let s = started(NO_OBSTACLES);
    let firstPoint = -1;
    for (let i = 0; i < 300; i += 1) {
      s = step(s, 16, rng(), NO_OBSTACLES);
      expect(s.score).toBe(Math.floor(s.distance / 10));
      if (firstPoint < 0 && s.score === 1) firstPoint = s.distance;
    }
    expect(firstPoint).toBeGreaterThanOrEqual(10);
    expect(firstPoint).toBeLessThan(20);
  });
});

describe('collision', () => {
  const unit: GameConfig = { ...DEFAULT_CONFIG, hitboxFactor: 0.5, ghost: { x: 0, width: 10, height: 10 } };
  const at = (x: number) => ({ x, width: 10, height: 10 });

  it('touching edges is no hit, one unit of overlap is a hit, one unit apart is no hit (horizontal)', () => {
    expect(hits(0, at(5), unit), 'touching on the right').toBe(false);
    expect(hits(0, at(4), unit), 'overlap 1 on the right').toBe(true);
    expect(hits(0, at(6), unit), 'apart 1 on the right').toBe(false);
    expect(hits(0, at(-5), unit), 'touching on the left').toBe(false);
    expect(hits(0, at(-4), unit), 'overlap 1 on the left').toBe(true);
    expect(hits(0, at(-6), unit), 'apart 1 on the left').toBe(false);
  });

  it('touching, overlapping and clear heights (vertical)', () => {
    expect(hits(5, at(0), unit), 'touching on top').toBe(false);
    expect(hits(4, at(0), unit), 'overlap 1 on top').toBe(true);
    expect(hits(6, at(0), unit), 'clear by 1').toBe(false);
  });

  it('the default hitbox forgives a graze that the drawn sprites would show as touching', () => {
    const graze = { x: 72, width: 22, height: 22 };
    expect(hits(0, graze)).toBe(false);
    expect(hits(0, graze, { ...DEFAULT_CONFIG, hitboxFactor: 1 })).toBe(true);
  });

  it('just below the top of an obstacle is a hit, high enough is clear', () => {
    const tall = { x: 48, width: 30, height: 30 };
    expect(hits(0, tall)).toBe(true);
    expect(hits(23, tall)).toBe(true);
    expect(hits(24, tall)).toBe(false);
  });

  it('a hit ends the round, and the round then ignores steps (score frozen)', () => {
    const s = { ...started(NO_OBSTACLES), obstacles: [{ x: 60, width: 22, height: 22 }] };
    const over = step(s, 16, rng(), NO_OBSTACLES);
    expect(over.phase).toBe('over');
    expect(step(over, 16, rng(), NO_OBSTACLES)).toBe(over);
  });
});

describe('obstacles', () => {
  it('the first obstacle enters at the right edge on the first step at or past distance 240', () => {
    let s = started();
    let before = s;
    for (let i = 0; i < 400 && s.obstacles.length === 0; i += 1) {
      before = s;
      s = step(s, 16, rng());
    }
    expect(before.distance).toBeLessThan(240);
    expect(s.distance).toBeGreaterThanOrEqual(240);
    expect(s.obstacles).toHaveLength(1);
    expect(s.obstacles[0]?.x).toBe(DEFAULT_CONFIG.worldWidth);
    const next = step(s, 16, rng());
    expect(next.obstacles[0]?.x).toBeLessThan(DEFAULT_CONFIG.worldWidth);
  });

  it('an obstacle that has left the world on the left is dropped', () => {
    const s = { ...started(NO_OBSTACLES), obstacles: [{ x: -5, width: 10, height: 20 }] };
    expect(step(s, 50, rng(), NO_OBSTACLES).obstacles).toEqual([]);
  });

  it('sizes come only from the fixed list', () => {
    const r = new SeededRng(7);
    let s = started();
    const seen = new Set<string>();
    for (let i = 0; i < 4000 && s.phase === 'running'; i += 1) {
      // keep the ghost alive by teleporting it above the obstacles: this test checks sizes, not play
      s = step({ ...s, ghostY: 200, ghostVy: 0 }, 16, r);
      for (const o of s.obstacles) seen.add(`${o.width}x${o.height}`);
    }
    const allowed = DEFAULT_CONFIG.obstacleSizes.map((o) => `${o.width}x${o.height}`);
    expect(seen.size).toBeGreaterThan(1);
    for (const key of seen) expect(allowed).toContain(key);
  });
});

describe('golden run', () => {
  it('seed 42 gives the recorded obstacles (guards the order of random draws)', () => {
    const r = new SeededRng(42);
    let s = started(DEFAULT_CONFIG);
    const spawns: string[] = [];
    for (let i = 0; i < 400; i += 1) {
      const before = s.nextSpawnAt;
      s = step({ ...s, ghostY: 200, ghostVy: 0 }, 16, r);
      if (s.nextSpawnAt !== before) {
        const o = s.obstacles[s.obstacles.length - 1];
        spawns.push(`${o?.width}x${o?.height}@${s.nextSpawnAt.toFixed(3)}`);
      }
    }
    expect(spawns).toEqual(['26x26@408.972', '30x30@603.465', '22x22@777.066', '22x22@961.760', '30x30@1143.853', '22x22@1356.910']);
  });
});

describe('wind streaks', () => {
  const sr = () => new SeededRng(99);

  /** Runs a no-obstacle round with streaks for totalMs, returning every state. */
  function runStreaks(state: GameState, totalMs: number, dtMs: number, streakRng = sr()): GameState[] {
    const states: GameState[] = [];
    let s = state;
    for (let t = 0; t < totalMs; t += dtMs) {
      s = step(s, dtMs, rng(), NO_OBSTACLES, streakRng);
      states.push(s);
    }
    return states;
  }

  it('there are none in a new round, before the first jump', () => {
    expect(createGame({ reduced: false }).streaks).toEqual([]);
    expect(started(NO_OBSTACLES).streaks).toEqual([]);
    expect(step(createGame({ reduced: false }), 16, rng(), NO_OBSTACLES, sr()).streaks).toEqual([]);
  });

  it('a running round has the configured count, between 3 and 5, at every step', () => {
    expect(DEFAULT_CONFIG.streakCount).toBeGreaterThanOrEqual(3);
    expect(DEFAULT_CONFIG.streakCount).toBeLessThanOrEqual(5);
    for (const s of runStreaks(started(NO_OBSTACLES), 20_000, 16)) expect(s.streaks).toHaveLength(DEFAULT_CONFIG.streakCount);
  });

  it('without a streak rng there are no streaks, and the obstacles are the same with or without streaks', () => {
    expect(run(started(), 2000, 16).streaks).toEqual([]);
    const withStreaks = (() => {
      const r = new SeededRng(42);
      const g = sr();
      let s = started(DEFAULT_CONFIG);
      const spawns: string[] = [];
      for (let i = 0; i < 400; i += 1) {
        const before = s.nextSpawnAt;
        s = step({ ...s, ghostY: 200, ghostVy: 0 }, 16, r, DEFAULT_CONFIG, g);
        if (s.nextSpawnAt !== before) spawns.push(s.nextSpawnAt.toFixed(3));
      }
      return spawns;
    })();
    expect(withStreaks).toEqual(['408.972', '603.465', '777.066', '961.760', '1143.853', '1356.910']);
  });

  it('streaks drift left at 0.7 of the game speed, so they are faster when the game is faster', () => {
    const early = runStreaks(started(NO_OBSTACLES), 1000, 16);
    const late = runStreaks(started(NO_OBSTACLES), 60_000, 16);
    const drift = (states: GameState[]) => {
      const prev = states[states.length - 2] as GameState;
      const last = states[states.length - 1] as GameState;
      const moved = prev.streaks.map((p, i) => ({ p, n: last.streaks[i] })).filter((pair) => pair.n !== undefined && pair.n.length === pair.p.length && pair.n.y === pair.p.y);
      expect(moved.length, 'streaks seen in both frames').toBeGreaterThan(0);
      return { speed: last.speed, dx: moved.map(({ p, n }) => p.x - (n?.x ?? 0)) };
    };
    const a = drift(early);
    const b = drift(late);
    for (const dx of a.dx) expect(dx).toBeCloseTo(a.speed * 0.7 * 0.016, 6);
    for (const dx of b.dx) expect(dx).toBeCloseTo(b.speed * 0.7 * 0.016, 6);
    expect(b.speed).toBeGreaterThan(a.speed * 1.5);
    expect(b.dx[0] ?? 0).toBeGreaterThan((a.dx[0] ?? 0) * 1.5);
  });

  it('a streak that has left on the left is replaced by a new one at or beyond the right edge', () => {
    const s0 = { ...started(NO_OBSTACLES), streaks: [{ x: -30, y: 40, length: 20 }, { x: 100, y: 50, length: 15 }, { x: 150, y: 60, length: 15 }, { x: 200, y: 70, length: 15 }] };
    const next = step(s0, 16, rng(), NO_OBSTACLES, sr());
    expect(next.streaks).toHaveLength(4);
    expect(next.streaks.some((s) => s.y === 40)).toBe(false);
    const fresh = next.streaks[next.streaks.length - 1];
    expect(fresh?.x).toBeGreaterThanOrEqual(DEFAULT_CONFIG.worldWidth);
    expect(fresh?.x).toBeLessThanOrEqual(DEFAULT_CONFIG.worldWidth + DEFAULT_CONFIG.streakSpawnSpread);
  });

  it('every streak has a length and a height inside the configured bands, above the ground', () => {
    for (const s of runStreaks(started(NO_OBSTACLES), 30_000, 16)) {
      for (const k of s.streaks) {
        expect(k.length).toBeGreaterThanOrEqual(DEFAULT_CONFIG.streakMinLength);
        expect(k.length).toBeLessThanOrEqual(DEFAULT_CONFIG.streakMinLength + DEFAULT_CONFIG.streakLengthRange);
        expect(k.y).toBeGreaterThanOrEqual(DEFAULT_CONFIG.streakMinY);
        expect(k.y).toBeLessThan(DEFAULT_CONFIG.groundY - 20);
      }
    }
  });

  it('the same streak seed gives the same streaks, another seed gives other ones', () => {
    const a = runStreaks(started(NO_OBSTACLES), 5000, 16, new SeededRng(5)).pop();
    const b = runStreaks(started(NO_OBSTACLES), 5000, 16, new SeededRng(5)).pop();
    const c = runStreaks(started(NO_OBSTACLES), 5000, 16, new SeededRng(6)).pop();
    expect(a?.streaks).toEqual(b?.streaks);
    expect(a?.streaks).not.toEqual(c?.streaks);
  });

  it('under reduced motion there are never any streaks', () => {
    for (const s of runStreaks(started(NO_OBSTACLES, true), 20_000, 16)) expect(s.streaks).toEqual([]);
  });

  it('game over clears them, and a finished round keeps none', () => {
    const live = { ...started(NO_OBSTACLES), streaks: [{ x: 100, y: 40, length: 20 }], obstacles: [{ x: 60, width: 22, height: 22 }] };
    const over = step(live, 16, rng(), NO_OBSTACLES, sr());
    expect(over.phase).toBe('over');
    expect(over.streaks).toEqual([]);
    expect(step(over, 16, rng(), NO_OBSTACLES, sr()).streaks).toEqual([]);
  });
});

describe('jump numbers', () => {
  it('air time, jump distance and peak are what the design says', () => {
    expect(airTime()).toBeCloseTo(0.4769, 3);
    expect(jumpDistance(180)).toBeCloseTo(85.8, 1);
    expect(jumpDistance(420)).toBeCloseTo(200.3, 1);
    expect(jumpPeak()).toBeCloseTo(73.9, 1);
  });

  it('the jump peak clears the tallest obstacle by at least 10 units', () => {
    const tallest = Math.max(...DEFAULT_CONFIG.obstacleSizes.map((o) => o.height));
    expect(jumpPeak() - tallest).toBeGreaterThanOrEqual(10);
  });
});

describe('world layout', () => {
  it('the ground line ends at the bottom edge of the world: no empty strip under it', () => {
    expect(DEFAULT_CONFIG.groundY + 2).toBe(DEFAULT_CONFIG.worldHeight);
  });

  it('the ghost at the top of a jump stays inside the world', () => {
    const top = DEFAULT_CONFIG.groundY - jumpPeak() - DEFAULT_CONFIG.ghost.height;
    expect(top).toBeGreaterThanOrEqual(0);
  });
});

describe('purity', () => {
  it('jumpGame.ts uses no clock, random, DOM, React or any', () => {
    const raw = Object.values(source)[0] ?? '';
    expect(raw.length, 'jumpGame.ts is read').toBeGreaterThan(500);
    const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const word of ['Date', 'Math\\.random', 'window', 'document', 'requestAnimationFrame', 'react', 'any']) {
      expect(new RegExp(`\\b${word}\\b`).test(code), word).toBe(false);
    }
    const imports = [...code.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
    expect(imports).toEqual(['../../core/rng']);
  });
});

describe('obstacle picture shape (aspect)', () => {
  const PUMPKIN = 242 / 224;

  it('fitAspect keeps the box for aspect 1 and fits the picture inside the box otherwise', () => {
    expect(fitAspect({ width: 26, height: 26 }, 1)).toEqual({ width: 26, height: 26 });
    const wide = fitAspect({ width: 26, height: 26 }, PUMPKIN);
    expect(wide.width).toBe(26);
    expect(wide.width / wide.height).toBeCloseTo(PUMPKIN, 10);
    const tall = fitAspect({ width: 26, height: 26 }, 0.5);
    expect(tall).toEqual({ width: 13, height: 26 });
    expect(fitAspect({ width: 26, height: 26 }, Number.NaN)).toEqual({ width: 26, height: 26 });
    expect(fitAspect({ width: 26, height: 26 }, 0)).toEqual({ width: 26, height: 26 });
  });

  it('spawned obstacles have the picture visible size, so the hitbox (80 percent of it) follows the picture', () => {
    const config: GameConfig = { ...DEFAULT_CONFIG, obstacleAspect: PUMPKIN };
    let s = started(config);
    const r = rng();
    for (let i = 0; i < 400 && s.obstacles.length === 0; i += 1) s = step(s, 16, r, config);
    const o = s.obstacles[0];
    expect(o, 'an obstacle spawned').toBeDefined();
    if (o === undefined) return;
    expect(o.width / o.height).toBeCloseTo(PUMPKIN, 10);
    // The hitbox is 80 percent of the visible size: a ghost just inside the visible edge but outside the 80 percent box does not hit.
    const inset = (1 - config.hitboxFactor) / 2;
    const edge: typeof o = { ...o, x: config.ghost.x + config.ghost.width * (1 - inset) - o.width * inset - 0.01 };
    expect(hits(0, edge, config)).toBe(true);
    expect(hits(0, { ...edge, x: edge.x + 0.05 }, config)).toBe(false);
  });

  it('the default config is the circle: aspect 1, and the sizes are unchanged', () => {
    expect(DEFAULT_CONFIG.obstacleAspect).toBe(1);
    expect(DEFAULT_CONFIG.obstacleSizes.map((o) => `${o.width}x${o.height}`)).toEqual(['22x22', '26x26', '30x30']);
  });
});
