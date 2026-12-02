import { DEFAULT_CONFIG } from './jumpGame';
import type { GameConfig, GameState } from './jumpGame';
import type { Palette } from './sprites';

/** The part of CanvasRenderingContext2D that draw uses, so a test can record the calls. */
export interface Ctx2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  save(): void;
  restore(): void;
  scale(x: number, y: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  arc(x: number, y: number, radius: number, start: number, end: number): void;
  fill(): void;
  drawImage(image: CanvasImageSource, x: number, y: number, w: number, h: number): void;
}

export interface Assets {
  /** Decoded ghost picture, or null for a plain rectangle. */
  ghost: CanvasImageSource | null;
  /** Decoded obstacle picture (the user's pumpkin.svg), or null for a plain circle in the accent. */
  obstacle: CanvasImageSource | null;
}

const GROUND_LINE_HEIGHT = 2;

/**
 * Draws one frame in world units under a single scale call: sky, ground line in the accent,
 * obstacles, ghost. It reads the state and never changes it. An obstacle without a picture is one
 * plain filled circle in the accent: no stem, no face.
 */
export function draw(ctx: Ctx2D, state: GameState, assets: Assets, palette: Palette, dpr: number, config: GameConfig = DEFAULT_CONFIG): void {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, config.worldWidth, config.worldHeight);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, config.groundY, config.worldWidth, GROUND_LINE_HEIGHT);
  for (const o of state.obstacles) {
    if (assets.obstacle !== null) {
      ctx.drawImage(assets.obstacle, o.x, config.groundY - o.height, o.width, o.height);
    } else {
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(o.x + o.width / 2, config.groundY - o.height / 2, o.height / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const g = config.ghost;
  const top = config.groundY - state.ghostY - g.height;
  if (assets.ghost !== null) {
    ctx.drawImage(assets.ghost, g.x, top, g.width, g.height);
  } else {
    ctx.fillStyle = palette.text;
    ctx.fillRect(g.x, top, g.width, g.height);
  }
  ctx.restore();
}
