import { DEFAULT_CONFIG, fitAspect } from './jumpGame';
import type { GameConfig, GameState } from './jumpGame';
import type { Palette } from './sprites';

/** The part of CanvasRenderingContext2D that draw uses, so a test can record the calls. */
export interface Ctx2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  save(): void;
  restore(): void;
  scale(x: number, y: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  arc(x: number, y: number, radius: number, start: number, end: number): void;
  fill(): void;
  drawImage(image: CanvasImageSource, x: number, y: number, w: number, h: number): void;
  imageSmoothingEnabled?: boolean;
  imageSmoothingQuality?: 'low' | 'medium' | 'high';
}

export interface Assets {
  /** Decoded ghost picture, or null for a plain rectangle. */
  ghost: CanvasImageSource | null;
  /** Decoded obstacle picture (the user's pumpkin.svg), or null for a plain circle in the accent. */
  obstacle: CanvasImageSource | null;
  /** Width over height of the obstacle picture. The picture keeps this shape inside the obstacle box. Without it the box is filled. */
  obstacleAspect?: number;
}

const GROUND_LINE_HEIGHT = 2;
const STREAK_THICKNESS = 1;
const MAX_PIXEL_RATIO = 3;

export interface CanvasBacking {
  /** Pixel size of the canvas bitmap. */
  width: number;
  height: number;
  /** Bitmap pixels per world unit: the one scale draw applies. */
  scale: number;
}

/**
 * The bitmap size for a canvas shown `cssWidth` CSS pixels wide on a screen with `pixelRatio` device
 * pixels per CSS pixel, so lines stay crisp at any panel size. The 2:1 world ratio is kept. A width that
 * is not a positive number falls back to one pixel per world unit; the ratio is capped at 3.
 */
export function canvasBacking(cssWidth: number, pixelRatio: number, config: GameConfig = DEFAULT_CONFIG): CanvasBacking {
  const ratio = Number.isFinite(pixelRatio) && pixelRatio >= 1 ? Math.min(pixelRatio, MAX_PIXEL_RATIO) : 1;
  const width = Number.isFinite(cssWidth) && cssWidth > 0 ? Math.max(1, Math.round(cssWidth * ratio)) : config.worldWidth;
  const scale = width / config.worldWidth;
  return { width, height: Math.max(1, Math.round(config.worldHeight * scale)), scale };
}

/**
 * Draws one frame in world units under a single scale call (`scale` bitmap pixels per world unit):
 * the bitmap is cleared (the play area's tint comes from CSS, so the theme shows through), then the
 * ground line in the accent, obstacles, ghost. It reads the state and never changes it. An obstacle without a picture is one
 * plain filled circle in the accent: no stem, no face.
 */
export function draw(ctx: Ctx2D, state: GameState, assets: Assets, palette: Palette, scale: number, config: GameConfig = DEFAULT_CONFIG): void {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, config.worldWidth, config.worldHeight);
  // Wind streaks sit behind everything: thin faint lines in the text colour, only in a running round with motion allowed.
  if (state.phase === 'running' && !state.reduced && state.streaks.length > 0) {
    ctx.fillStyle = palette.text;
    ctx.globalAlpha = config.streakAlpha;
    for (const s of state.streaks) ctx.fillRect(s.x, s.y, s.length, STREAK_THICKNESS);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, config.groundY, config.worldWidth, GROUND_LINE_HEIGHT);
  for (const o of state.obstacles) {
    if (assets.obstacle !== null) {
      const shown = assets.obstacleAspect === undefined ? o : fitAspect(o, assets.obstacleAspect);
      // Centred in the box and standing on the ground.
      ctx.drawImage(assets.obstacle, o.x + (o.width - shown.width) / 2, config.groundY - shown.height, shown.width, shown.height);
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
    // The picture lands on whole bitmap pixels (position and size), so its edge is never resampled across a pixel
    // boundary, which showed as a faint halo; smoothing stays on, at high quality, for the scaling itself.
    const snap = (v: number): number => Math.round(v * scale) / scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(assets.ghost, snap(g.x), snap(top), snap(g.width), snap(g.height));
  } else {
    ctx.fillStyle = palette.text;
    ctx.fillRect(g.x, top, g.width, g.height);
  }
  ctx.restore();
}
