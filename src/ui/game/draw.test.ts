import { describe, expect, it } from 'vitest';
import { canvasBacking, draw } from './draw';
import type { Assets, Ctx2D } from './draw';
import { createGame, DEFAULT_CONFIG } from './jumpGame';
import { pumpkinSprite } from './sprites';
import type { GameState } from './jumpGame';
import type { Palette } from './sprites';

const PALETTE: Palette = { accent: 'ACCENT', text: 'TEXT', sky: 'SKY', panel: 'PANEL', border: 'BORDER' };
const IMAGE = {} as CanvasImageSource;
const GHOST_IMAGE = { ghost: true } as unknown as CanvasImageSource;

function recorder() {
  const calls: string[] = [];
  let fill: string | CanvasGradient | CanvasPattern = '';
  let alpha = 1;
  const ctx: Ctx2D = {
    get fillStyle() {
      return fill;
    },
    set fillStyle(value) {
      fill = value;
      calls.push(`fillStyle=${String(value)}`);
    },
    get globalAlpha() {
      return alpha;
    },
    set globalAlpha(value) {
      alpha = value;
      calls.push(`alpha=${value}`);
    },
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    scale: (x, y) => calls.push(`scale(${x},${y})`),
    clearRect: (x, y, w, h) => calls.push(`clearRect(${x},${y},${w},${h})`),
    fillRect: (x, y, w, h) => calls.push(`fillRect(${x},${y},${w},${h})`),
    beginPath: () => calls.push('beginPath'),
    arc: (x, y, r) => calls.push(`arc(${x},${y},${r})`),
    fill: () => calls.push('fill'),
    drawImage: (image, x, y, w, h) => calls.push(`drawImage(${image === GHOST_IMAGE ? 'ghost' : 'obstacle'},${x},${y},${w},${h})`),
  };
  return { ctx, calls };
}

function stateWith(partial: Partial<GameState>): GameState {
  return { ...createGame({ reduced: false }), ...partial };
}

const NONE: Assets = { ghost: null, obstacle: null };
const obstacle = { x: 200, width: 20, height: 24 };

describe('draw', () => {
  it('scales once, by the device pixel ratio, inside save and restore', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({}), NONE, PALETTE, 2);
    expect(calls.filter((c) => c.startsWith('scale'))).toEqual(['scale(2,2)']);
    expect(calls[0]).toBe('save');
    expect(calls[1]).toBe('scale(2,2)');
    expect(calls[calls.length - 1]).toBe('restore');
  });

  it('fills the sky, then draws the ground line in the accent', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({}), NONE, PALETTE, 1);
    expect(calls.slice(2, 5)).toEqual(['clearRect(0,0,320,160)', 'fillStyle=ACCENT', 'fillRect(0,158,320,2)']);
  });

  it('an obstacle with no picture is one filled circle in the accent and nothing else', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [obstacle] }), NONE, PALETTE, 1);
    const start = calls.indexOf('beginPath');
    expect(calls.slice(start - 1, start + 3)).toEqual(['fillStyle=ACCENT', 'beginPath', 'arc(210,146,12)', 'fill']);
    expect(calls.filter((c) => c.startsWith('arc'))).toHaveLength(1);
    expect(calls.filter((c) => c === 'fill')).toHaveLength(1);
    expect(calls.some((c) => c.startsWith('drawImage'))).toBe(false);
  });

  it('a frame with one circle obstacle makes exactly these calls and no others', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [obstacle] }), NONE, PALETTE, 1);
    expect(calls).toEqual([
      'save',
      'scale(1,1)',
      'clearRect(0,0,320,160)',
      'fillStyle=ACCENT',
      'fillRect(0,158,320,2)',
      'fillStyle=ACCENT',
      'beginPath',
      'arc(210,146,12)',
      'fill',
      'fillStyle=TEXT',
      'fillRect(48,124,26,34)',
      'restore',
    ]);
  });

  it('the circle is used when the pumpkin file is absent (an empty glob gives no sprite, so no picture, so a circle)', () => {
    const sprite = pumpkinSprite({});
    expect(sprite).toBeNull();
    const assets: Assets = { ghost: null, obstacle: sprite === null ? null : IMAGE };
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [obstacle] }), assets, PALETTE, 1);
    expect(calls.filter((c) => c.startsWith('arc'))).toEqual(['arc(210,146,12)']);
    expect(calls.some((c) => c.startsWith('drawImage'))).toBe(false);
  });

  it('every obstacle without a picture gets its own circle', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [obstacle, { ...obstacle, x: 300 }] }), NONE, PALETTE, 1);
    expect(calls.filter((c) => c.startsWith('arc'))).toEqual(['arc(210,146,12)', 'arc(310,146,12)']);
  });

  it('an obstacle with a picture is drawn as that image and no circle', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [obstacle] }), { ghost: null, obstacle: IMAGE }, PALETTE, 1);
    expect(calls).toContain('drawImage(obstacle,200,134,20,24)');
    expect(calls).not.toContain('beginPath');
    expect(calls.some((c) => c.startsWith('arc'))).toBe(false);
  });

  it('the ghost with no picture is a rectangle in the text colour, lifted by its height above the ground', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ ghostY: 10 }), NONE, PALETTE, 1);
    const at = calls.lastIndexOf('fillStyle=TEXT');
    expect(calls[at + 1]).toBe('fillRect(48,114,26,34)');
  });

  it('the ghost with a picture is drawn as that image at the same place', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ ghostY: 0 }), { ghost: GHOST_IMAGE, obstacle: null }, PALETTE, 1);
    expect(calls).toContain('drawImage(ghost,48,124,26,34)');
    expect(calls).not.toContain('fillStyle=TEXT');
  });

  it('draw does not change the state', () => {
    const { ctx } = recorder();
    const state = stateWith({ obstacles: [obstacle], ghostY: 12 });
    const copy = structuredClone(state);
    draw(ctx, state, NONE, PALETTE, 1, DEFAULT_CONFIG);
    expect(state).toEqual(copy);
  });
});

describe('draw at a larger size', () => {
  it('a 724 px wide canvas at pixel ratio 1 scales the same world units by 2.2625 in one call', () => {
    const backing = canvasBacking(724, 1);
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [obstacle] }), NONE, PALETTE, backing.scale);
    expect(calls.filter((c) => c.startsWith('scale'))).toEqual(['scale(2.2625,2.2625)']);
    expect(calls).toContain('clearRect(0,0,320,160)');
    expect(calls).toContain('fillRect(0,158,320,2)');
    expect(calls).toContain('arc(210,146,12)');
  });

  it('the same frame at two sizes differs only in the scale call', () => {
    const at = (scale: number) => {
      const { ctx, calls } = recorder();
      draw(ctx, stateWith({ obstacles: [obstacle], ghostY: 20 }), NONE, PALETTE, scale);
      return calls.filter((c) => !c.startsWith('scale'));
    };
    expect(at(1)).toEqual(at(2.2625));
  });
});

describe('canvasBacking', () => {
  it('keeps the 2:1 world ratio and one scale for both axes', () => {
    for (const width of [324, 644, 724, 333.3]) {
      const b = canvasBacking(width, 1);
      expect(b.width / b.height, String(width)).toBeCloseTo(2, 1);
      expect(b.scale).toBeCloseTo(b.width / 320, 9);
    }
  });

  it('multiplies the CSS width by the device pixel ratio, so the bitmap is crisp on dense screens', () => {
    expect(canvasBacking(724, 1)).toEqual({ width: 724, height: 362, scale: 2.2625 });
    expect(canvasBacking(724, 2)).toEqual({ width: 1448, height: 724, scale: 4.525 });
    expect(canvasBacking(324, 2)).toEqual({ width: 648, height: 324, scale: 2.025 });
    expect(canvasBacking(324, 1.5).width).toBe(486);
  });

  it('caps the pixel ratio at 3 and treats a ratio below 1 or invalid as 1', () => {
    expect(canvasBacking(300, 5).width).toBe(900);
    expect(canvasBacking(300, 0.5).width).toBe(300);
    expect(canvasBacking(300, Number.NaN).width).toBe(300);
    expect(canvasBacking(300, 0).width).toBe(300);
  });

  it('falls back to one pixel per world unit when the width is not a positive number', () => {
    for (const bad of [0, -5, Number.NaN, Infinity]) {
      expect(canvasBacking(bad, 2), String(bad)).toEqual({ width: 320, height: 160, scale: 1 });
    }
  });
});

describe('draw wind streaks', () => {
  const streaks = [
    { x: 100, y: 30, length: 20 },
    { x: 250, y: 60, length: 14 },
  ];
  const running = (extra: Partial<GameState> = {}) => stateWith({ phase: 'running', streaks, ...extra });

  it('draws each streak as a thin line in the text colour at low alpha, then puts the alpha back', () => {
    const { ctx, calls } = recorder();
    draw(ctx, running(), NONE, PALETTE, 1);
    const at = calls.indexOf('alpha=0.2');
    expect(at).toBeGreaterThan(0);
    expect(calls.slice(at - 1, at + 4)).toEqual(['fillStyle=TEXT', 'alpha=0.2', 'fillRect(100,30,20,1)', 'fillRect(250,60,14,1)', 'alpha=1']);
  });

  it('the streak alpha is in the 0.15 to 0.25 band', () => {
    expect(DEFAULT_CONFIG.streakAlpha).toBeGreaterThanOrEqual(0.15);
    expect(DEFAULT_CONFIG.streakAlpha).toBeLessThanOrEqual(0.25);
  });

  it('draws the streaks behind the ground line, the obstacles and the ghost', () => {
    const { ctx, calls } = recorder();
    draw(ctx, running({ obstacles: [obstacle] }), NONE, PALETTE, 1);
    const streak = calls.indexOf('fillRect(100,30,20,1)');
    expect(streak).toBeGreaterThan(0);
    expect(streak).toBeLessThan(calls.indexOf('fillRect(0,158,320,2)'));
    expect(streak).toBeLessThan(calls.indexOf('beginPath'));
    expect(streak).toBeLessThan(calls.lastIndexOf('fillRect(48,124,26,34)'));
  });

  it('draws no streaks before the first jump, after game over or under reduced motion, even if the state holds some', () => {
    for (const [label, state] of [
      ['ready', stateWith({ phase: 'ready', streaks })],
      ['over', stateWith({ phase: 'over', streaks })],
      ['reduced', running({ reduced: true })],
    ] as const) {
      const { ctx, calls } = recorder();
      draw(ctx, state, NONE, PALETTE, 1);
      expect(calls.some((c) => c.startsWith('alpha=')), label).toBe(false);
      expect(calls.includes('fillRect(100,30,20,1)'), label).toBe(false);
    }
  });

  it('draws no streak calls when the state has no streaks', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ phase: 'running', streaks: [] }), NONE, PALETTE, 1);
    expect(calls.some((c) => c.startsWith('alpha='))).toBe(false);
  });
});


describe('the obstacle picture keeps its shape', () => {
  it('a wide picture is scaled to the box width and stands on the ground; a tall one to the box height, centred', () => {
    const box = { x: 200, width: 30, height: 30 };
    const wide = recorder();
    draw(wide.ctx, stateWith({ obstacles: [box] }), { ghost: null, obstacle: IMAGE, obstacleAspect: 2 }, PALETTE, 1);
    expect(wide.calls).toContain('drawImage(obstacle,200,143,30,15)');
    const tall = recorder();
    draw(tall.ctx, stateWith({ obstacles: [box] }), { ghost: null, obstacle: IMAGE, obstacleAspect: 0.5 }, PALETTE, 1);
    expect(tall.calls).toContain('drawImage(obstacle,207.5,128,15,30)');
  });

  it('the real pumpkin (242 x 224) in a square box is drawn at its own ratio, never stretched', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [{ x: 100, width: 26, height: 26 }] }), { ghost: null, obstacle: IMAGE, obstacleAspect: 242 / 224 }, PALETTE, 1);
    const [, x, y, w, h] = /^drawImage\(obstacle,([\d.]+),([\d.]+),([\d.]+),([\d.]+)\)$/.exec(calls.find((c) => c.startsWith('drawImage(obstacle')) ?? '') ?? [];
    expect(Number(w) / Number(h)).toBeCloseTo(242 / 224, 6);
    expect(Number(x)).toBeCloseTo(100, 6);
    expect(Number(y) + Number(h)).toBeCloseTo(158, 6);
  });

  it('with no picture the circle is still the fallback', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({ obstacles: [{ x: 100, width: 26, height: 26 }] }), { ghost: null, obstacle: null, obstacleAspect: 242 / 224 }, PALETTE, 1);
    expect(calls.some((c) => c.startsWith('arc'))).toBe(true);
    expect(calls.some((c) => c.startsWith('drawImage(obstacle'))).toBe(false);
  });
});

describe('the ghost picture is pixel-aligned', () => {
  it('position and size are whole bitmap pixels at any scale, with smoothing on at high quality', () => {
    for (const scale of [1, 1.25, 1.5, 2, 2.75]) {
      const { ctx, calls } = recorder();
      draw(ctx, stateWith({ ghostY: 17.37 }), { ghost: GHOST_IMAGE, obstacle: null }, PALETTE, scale);
      const call = calls.find((c) => c.startsWith('drawImage(ghost')) ?? '';
      const nums = (/^drawImage\(ghost,(.+),(.+),(.+),(.+)\)$/.exec(call) ?? []).slice(1).map(Number);
      expect(nums.length, `scale ${scale}`).toBe(4);
      for (const n of nums) expect(Math.abs(n * scale - Math.round(n * scale)), `scale ${scale}: ${n}`).toBeLessThan(1e-9);
      expect(ctx.imageSmoothingEnabled).toBe(true);
      expect(ctx.imageSmoothingQuality).toBe('high');
    }
  });

  it('only the ghost picture is drawn for the ghost: no rectangle under it', () => {
    const { ctx, calls } = recorder();
    draw(ctx, stateWith({}), { ghost: GHOST_IMAGE, obstacle: null }, PALETTE, 1);
    expect(calls.filter((c) => c.startsWith('fillRect(48,'))).toEqual([]);
    expect(calls.filter((c) => c.startsWith('drawImage(ghost'))).toHaveLength(1);
  });
});
