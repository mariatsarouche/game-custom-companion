import type { Rng } from '../../core/rng';

/**
 * Ghost jump rules. Pure: no clock, no randomness of its own, no DOM. Time arrives as the dtMs
 * argument of step and randomness as an injected Rng, so the same seed and the same inputs
 * always give the same game. Coordinates are world units: x runs right from the left edge,
 * heights are measured up from the ground line.
 */

export interface ObstacleSize {
  width: number;
  height: number;
}

export interface GameConfig {
  worldWidth: number;
  worldHeight: number;
  /** Where the ground line starts, from the top of the world. The 2 unit line ends at the bottom edge, with no gap below it. */
  groundY: number;
  ghost: { x: number; width: number; height: number };
  /** Units per second squared, pulling the ghost down. */
  gravity: number;
  /** Units per second, upward, at take-off. */
  jumpVelocity: number;
  startSpeed: number;
  maxSpeed: number;
  /** Speed gained per second of play. */
  speedUpPerSecond: number;
  /** Multiplier on speedUpPerSecond under reduced motion. */
  reducedSpeedFactor: number;
  obstacleSizes: readonly ObstacleSize[];
  /**
   * Width over height of the obstacle picture (1 for the plain circle). Each size is the box the picture is
   * fitted into, keeping its shape, so the obstacle is the visible size and the hitbox follows it.
   */
  obstacleAspect: number;
  /** Distance run before the first obstacle enters. */
  firstSpawnDistance: number;
  /** Spacing between obstacles is at least jumpDistance * gapMarginFactor + the obstacle width. */
  gapMarginFactor: number;
  /** Random extra spacing, in units. */
  gapRandomExtra: number;
  /** Hitboxes are this share of the drawn size, centred. */
  hitboxFactor: number;
  /** Distance that earns one point. */
  unitsPerPoint: number;
  /** The longest time a single step may count, in milliseconds. */
  maxStepMs: number;
  /** Wind streaks in the play area while a round runs (3 to 5). */
  streakCount: number;
  /** Streaks drift left at this share of the game speed, so they speed up with it. */
  streakSpeedFactor: number;
  streakMinLength: number;
  streakLengthRange: number;
  /** A new streak enters this far (at most) beyond the right edge. */
  streakSpawnSpread: number;
  /** Highest point of a streak, from the top of the world. Streaks stay above the ground and the ghost's feet. */
  streakMinY: number;
  /** How faint a streak is drawn (0.15 to 0.25). */
  streakAlpha: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  worldWidth: 320,
  worldHeight: 160,
  groundY: 158,
  ghost: { x: 48, width: 26, height: 34 },
  gravity: 2600,
  jumpVelocity: 620,
  startSpeed: 180,
  maxSpeed: 420,
  speedUpPerSecond: 3,
  reducedSpeedFactor: 0.4,
  obstacleSizes: [
    { width: 22, height: 22 },
    { width: 26, height: 26 },
    { width: 30, height: 30 },
  ],
  obstacleAspect: 1,
  firstSpawnDistance: 240,
  gapMarginFactor: 1.15,
  gapRandomExtra: 90,
  hitboxFactor: 0.8,
  unitsPerPoint: 10,
  maxStepMs: 50,
  streakCount: 4,
  streakSpeedFactor: 0.7,
  streakMinLength: 12,
  streakLengthRange: 20,
  streakSpawnSpread: 160,
  streakMinY: 10,
  streakAlpha: 0.2,
};

export type Phase = 'ready' | 'running' | 'over';

export interface Obstacle {
  /** Left edge, in world units. */
  x: number;
  width: number;
  height: number;
}

/** A thin line of wind, drawn behind everything. x is the left end, y the height from the top of the world. */
export interface Streak {
  x: number;
  y: number;
  length: number;
}

export interface GameState {
  phase: Phase;
  reduced: boolean;
  /** Height of the ghost's feet above the ground. 0 on the ground. */
  ghostY: number;
  /** Upward velocity, units per second. */
  ghostVy: number;
  speed: number;
  /** Distance run, in units. */
  distance: number;
  /** Seconds of play. */
  elapsed: number;
  obstacles: readonly Obstacle[];
  /** Wind streaks: empty before the first jump, after game over and under reduced motion. */
  streaks: readonly Streak[];
  /** The distance at which the next obstacle enters. */
  nextSpawnAt: number;
  score: number;
}

/** A new round: the ghost on the ground, waiting for the first jump. */
export function createGame(options: { reduced: boolean }, config: GameConfig = DEFAULT_CONFIG): GameState {
  return {
    phase: 'ready',
    reduced: options.reduced,
    ghostY: 0,
    ghostVy: 0,
    speed: config.startSpeed,
    distance: 0,
    elapsed: 0,
    obstacles: [],
    streaks: [],
    nextSpawnAt: config.firstSpawnDistance,
    score: 0,
  };
}

/** Seconds in the air for one jump. */
export function airTime(config: GameConfig = DEFAULT_CONFIG): number {
  return (2 * config.jumpVelocity) / config.gravity;
}

/** Highest point of a jump above the ground. */
export function jumpPeak(config: GameConfig = DEFAULT_CONFIG): number {
  return (config.jumpVelocity * config.jumpVelocity) / (2 * config.gravity);
}

/** Distance the ghost runs during one full jump at the given speed. */
export function jumpDistance(speed: number, config: GameConfig = DEFAULT_CONFIG): number {
  return speed * airTime(config);
}

/** Speed after the given seconds of play. Linear, capped, slower under reduced motion. */
export function speedAt(elapsedSeconds: number, reduced: boolean, config: GameConfig = DEFAULT_CONFIG): number {
  const rate = config.speedUpPerSecond * (reduced ? config.reducedSpeedFactor : 1);
  return Math.min(config.maxSpeed, config.startSpeed + rate * elapsedSeconds);
}

function isGrounded(state: GameState): boolean {
  return state.ghostY <= 0 && state.ghostVy <= 0;
}

/** Start the round (from ready) or jump, only from the ground. Airborne and over: nothing changes. */
export function jump(state: GameState, config: GameConfig = DEFAULT_CONFIG): GameState {
  if (state.phase === 'over') return state;
  if (!isGrounded(state)) return state;
  return { ...state, phase: 'running', ghostVy: config.jumpVelocity };
}

/**
 * True when the two hitboxes overlap by more than an edge. Hitboxes are hitboxFactor of the drawn
 * size, centred; touching edges are not a hit.
 */
export function hits(ghostY: number, obstacle: Obstacle, config: GameConfig = DEFAULT_CONFIG): boolean {
  const inset = (1 - config.hitboxFactor) / 2;
  const g = config.ghost;
  const gLeft = g.x + g.width * inset;
  const gRight = g.x + g.width * (1 - inset);
  const gBottom = ghostY + g.height * inset;
  const gTop = ghostY + g.height * (1 - inset);
  const oLeft = obstacle.x + obstacle.width * inset;
  const oRight = obstacle.x + obstacle.width * (1 - inset);
  const oBottom = obstacle.height * inset;
  const oTop = obstacle.height * (1 - inset);
  return gRight > oLeft && oRight > gLeft && gTop > oBottom && oTop > gBottom;
}

/** The picture's visible size inside a size box: as large as fits with the picture's shape kept. Aspect 1 keeps the box. */
export function fitAspect(size: ObstacleSize, aspect: number): ObstacleSize {
  if (aspect === 1 || !Number.isFinite(aspect) || aspect <= 0) return size;
  if (aspect >= size.width / size.height) return { width: size.width, height: size.width / aspect };
  return { width: size.height * aspect, height: size.height };
}

function spawnStreak(rng: Rng, config: GameConfig): Streak {
  const x = config.worldWidth + rng.next() * config.streakSpawnSpread;
  const y = config.streakMinY + rng.next() * (config.groundY - config.streakMinY - 20);
  const length = config.streakMinLength + rng.next() * config.streakLengthRange;
  return { x, y, length };
}

/**
 * Advance a running round by dtMs (clamped to 0..maxStepMs). Ready and over rounds are returned
 * unchanged. Random numbers are drawn only when an obstacle spawns: first its size, then the
 * extra spacing. Wind streaks come from their own `streakRng`, so they never change the obstacles; without a
 * `streakRng`, and under reduced motion, there are none.
 */
export function step(state: GameState, dtMs: number, rng: Rng, config: GameConfig = DEFAULT_CONFIG, streakRng?: Rng): GameState {
  if (state.phase !== 'running') return state;
  const clamped = Math.min(Math.max(Number.isFinite(dtMs) ? dtMs : 0, 0), config.maxStepMs);
  if (clamped === 0) return state;
  const dt = clamped / 1000;

  const elapsed = state.elapsed + dt;
  const speed = speedAt(elapsed, state.reduced, config);
  const travelled = speed * dt;
  const distance = state.distance + travelled;

  let ghostVy = state.ghostVy - config.gravity * dt;
  let ghostY = state.ghostY + ghostVy * dt;
  if (ghostY <= 0) {
    ghostY = 0;
    ghostVy = 0;
  }

  let obstacles = state.obstacles
    .map((o) => ({ ...o, x: o.x - travelled }))
    .filter((o) => o.x + o.width > 0);
  let nextSpawnAt = state.nextSpawnAt;
  if (distance >= nextSpawnAt && config.obstacleSizes.length > 0) {
    const index = Math.min(config.obstacleSizes.length - 1, Math.floor(rng.next() * config.obstacleSizes.length));
    const box = config.obstacleSizes[index] ?? config.obstacleSizes[0];
    const size = box === undefined ? undefined : fitAspect(box, config.obstacleAspect);
    if (size !== undefined) {
      obstacles = [...obstacles, { x: config.worldWidth, width: size.width, height: size.height }];
      nextSpawnAt = distance + jumpDistance(speed, config) * config.gapMarginFactor + size.width + rng.next() * config.gapRandomExtra;
    }
  }

  let streaks = state.streaks;
  if (streakRng !== undefined && !state.reduced) {
    const drift = speed * config.streakSpeedFactor * dt;
    streaks = streaks.map((s) => ({ ...s, x: s.x - drift })).filter((s) => s.x + s.length > 0);
    while (streaks.length < config.streakCount) streaks = [...streaks, spawnStreak(streakRng, config)];
  }

  const score = Math.floor(distance / config.unitsPerPoint);
  const dead = obstacles.some((o) => hits(ghostY, o, config));
  return {
    ...state,
    phase: dead ? 'over' : 'running',
    ghostY,
    ghostVy,
    speed,
    distance,
    elapsed,
    obstacles,
    streaks: dead ? [] : streaks,
    nextSpawnAt,
    score,
  };
}
