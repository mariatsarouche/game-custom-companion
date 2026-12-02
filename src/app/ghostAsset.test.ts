import { describe, expect, it } from 'vitest';
import { HEAD_BOX } from '../ui/ghost/ghostStates';
import { toInlineSvg } from '../ui/ghost/inlineSvg';

const copy = import.meta.glob<string>('../ui/ghost/ghost.svg', { query: '?raw', import: 'default', eager: true });
const favicon = import.meta.glob<string>('../../public/favicon.svg', { query: '?raw', import: 'default', eager: true });
const hat = import.meta.glob<string>('../packs/character/coven/accessory.svg', { query: '?raw', import: 'default', eager: true });
const xmasHat = import.meta.glob<string>('../packs/character/xmas/accessory.svg', { query: '?raw', import: 'default', eager: true });
const original = import.meta.glob<string>('../../docs/art/ghost.svg', { query: '?raw', import: 'default', eager: true });

function only(files: Record<string, string>, label: string): string {
  const values = Object.values(files);
  expect(values.length, `${label} is found`).toBe(1);
  return values[0] ?? '';
}

// Bounding box of the two eye paths in ghost.svg (user units), from their path coordinates.
const EYES = { x1: 52, y1: 125, x2: 124, y2: 167 };
// Bounding box of the witch hat in accessory.svg (user units), from inkscape --query-all.
const HAT = { x1: 9.28, y1: 16.43, x2: 175.23, y2: 116.04 };
// Bounding box of the Christmas hat in the Xmas accessory.svg (path coordinates incl. control points).
const XMAS_HAT = { x1: 36.52, y1: 33.35, x2: 176.76, y2: 119.2 };

describe('ghost asset', () => {
  it('src/ui/ghost/ghost.svg is identical to docs/art/ghost.svg and is not empty', () => {
    const a = only(copy, 'src/ui/ghost/ghost.svg');
    const b = only(original, 'docs/art/ghost.svg');
    expect(a.length, 'copy is not empty').toBeGreaterThan(1000);
    expect(a === b).toBe(true);
  });

  it('toInlineSvg accepts ghost.svg and the output has the three classes and no ids, prolog or comments', () => {
    const out = toInlineSvg(only(copy, 'src/ui/ghost/ghost.svg'));
    expect(out, 'accepted').not.toBeNull();
    const text = out ?? '';
    expect(text).toContain('class="eye-left"');
    expect(text).toContain('class="eye-right"');
    expect(text).toContain('class="ghost-body"');
    expect(text).not.toContain('<?xml');
    expect(text).not.toContain('<!--');
    expect(text).not.toMatch(/\sid=/);
    expect(text).toMatch(/^\s*<svg viewBox="0 0 200 260" /);
    expect(text).not.toMatch(/^\s*<svg[^>]*\s(?:width|height)=/);
    const cropped = toInlineSvg(only(copy, 'src/ui/ghost/ghost.svg'), { viewBox: HEAD_BOX });
    expect(cropped, 'with HEAD_BOX').toMatch(new RegExp(`^\\s*<svg viewBox="${HEAD_BOX}" `));
  });

  it('HEAD_BOX is four finite numbers, inside the ghost viewBox, smaller than it, and holds both eyes', () => {
    // Update this literal when the hat changes the crop.
    expect(HEAD_BOX, 'HEAD_BOX literal').toBe('6 10 176 176');
    const parts = HEAD_BOX.split(' ').map(Number);
    expect(parts.length, 'four numbers').toBe(4);
    for (const n of parts) expect(Number.isFinite(n), `${n} is finite`).toBe(true);
    const [x, y, w, h] = parts as [number, number, number, number];
    expect(w, 'width').toBeGreaterThan(0);
    expect(h, 'height').toBeGreaterThan(0);
    expect(x, 'x').toBeGreaterThanOrEqual(0);
    expect(y, 'y').toBeGreaterThanOrEqual(0);
    expect(x + w, 'right edge').toBeLessThanOrEqual(200);
    expect(y + h, 'bottom edge').toBeLessThanOrEqual(260);
    expect(w * h, 'head and hat: less than 60 percent of the whole picture').toBeLessThan(0.6 * 200 * 260);
    expect(x, 'left of the left eye').toBeLessThanOrEqual(EYES.x1);
    expect(y, 'above the eyes').toBeLessThanOrEqual(EYES.y1);
    expect(x + w, 'right of the right eye').toBeGreaterThanOrEqual(EYES.x2);
    expect(y + h, 'below the eyes').toBeGreaterThanOrEqual(EYES.y2);
  });

  it('coven hat svg has no ids, url or defs and toInlineSvg accepts it', () => {
    const raw = only(hat, 'coven accessory.svg');
    expect(raw, 'no id attribute').not.toMatch(/\sid=/);
    expect(raw, 'no url(').not.toContain('url(');
    expect(raw, 'no defs').not.toContain('<defs');
    expect(raw, 'no flame groups').not.toContain('flame-');
    const out = toInlineSvg(raw);
    expect(out, 'accepted').not.toBeNull();
    expect(typeof out === 'string' && out.includes('viewBox="0 0 200 260"'), 'viewBox kept').toBe(true);
  });

  it('HEAD_BOX holds the head and the hat', () => {
    const [x, y, w, h] = HEAD_BOX.split(' ').map(Number) as [number, number, number, number];
    expect(x, 'left of the hat').toBeLessThanOrEqual(HAT.x1);
    expect(y, 'above the hat').toBeLessThanOrEqual(HAT.y1);
    expect(x + w, 'right of the hat').toBeGreaterThanOrEqual(HAT.x2);
    expect(y + h, 'below the hat').toBeGreaterThanOrEqual(HAT.y2);
  });

  it('xmas hat svg has no ids, url or defs, toInlineSvg accepts it, and HEAD_BOX holds it', () => {
    const raw = only(xmasHat, 'xmas accessory.svg');
    expect(raw, 'no id attribute').not.toMatch(/\sid=/);
    expect(raw, 'no url(').not.toContain('url(');
    expect(raw, 'no defs').not.toContain('<defs');
    expect(toInlineSvg(raw), 'accepted').not.toBeNull();
    const [x, y, w, h] = HEAD_BOX.split(' ').map(Number) as [number, number, number, number];
    expect(x, 'left of the hat').toBeLessThanOrEqual(XMAS_HAT.x1);
    expect(y, 'above the hat').toBeLessThanOrEqual(XMAS_HAT.y1);
    expect(x + w, 'right of the hat').toBeGreaterThanOrEqual(XMAS_HAT.x2);
    expect(y + h, 'below the hat').toBeGreaterThanOrEqual(XMAS_HAT.y2);
  });

  it('public/favicon.svg is a ghost that toInlineSvg accepts, not the old Vite logo', () => {
    const raw = only(favicon, 'public/favicon.svg');
    expect(raw, 'old Vite logo colour').not.toContain('#863bff');
    expect(raw, 'has a viewBox').toMatch(/<svg[^>]*\sviewBox="/);
    expect(raw, 'has the ghost eyes').toMatch(/<ellipse/);
    expect(toInlineSvg(raw), 'accepted by toInlineSvg').not.toBeNull();
    expect(raw).not.toMatch(/<(?:script|image|foreignObject)/i);
  });

  it('public/favicon.svg is under 2 KB', () => {
    const bytes = new TextEncoder().encode(only(favicon, 'public/favicon.svg')).length;
    expect(bytes, 'size in bytes').toBeGreaterThan(100);
    expect(bytes, 'size in bytes').toBeLessThan(2048);
  });
});
