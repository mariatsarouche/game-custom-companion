import { describe, expect, it } from 'vitest';
import { draw } from './draw';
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
  const ctx: Ctx2D = {
    get fillStyle() {
      return fill;
    },
    set fillStyle(value) {
      fill = value;
      calls.push(`fillStyle=${String(value)}`);
    },
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    scale: (x, y) => calls.push(`scale(${x},${y})`),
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
    expect(calls.slice(2, 6)).toEqual(['fillStyle=SKY', 'fillRect(0,0,320,160)', 'fillStyle=ACCENT', 'fillRect(0,158,320,2)']);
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
      'fillStyle=SKY',
      'fillRect(0,0,320,160)',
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
