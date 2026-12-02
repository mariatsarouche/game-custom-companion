import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../core/rng';
import {
  airTime,
  createGame,
  DEFAULT_CONFIG,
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
