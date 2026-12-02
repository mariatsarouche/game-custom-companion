import { describe, expect, it } from 'vitest';
import { stripMotionBlock } from '../cssMotion';

const files = import.meta.glob<string>('../glass.css', { query: '?raw', import: 'default', eager: true });
const RAW = Object.values(files)[0] ?? '';
/** The css without comments, so a comment before a rule is not read as part of its selector. */
const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, '');
const HEADER = '@media (prefers-reduced-motion: no-preference)';

/** The text of the first rule whose selector is exactly `selector`, or null. Rules with nested braces are not handled. */
function rule(css: string, selector: string): string | null {
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if ((match[1] ?? '').trim() === selector) return match[2] ?? '';
  }
  return null;
}

function zIndex(selector: string): number {
  const body = rule(CSS, selector);
  expect(body, `${selector} rule exists`).not.toBeNull();
  const value = /z-index:\s*(\d+)/.exec(body ?? '')?.[1];
  expect(value, `${selector} has a z-index`).toBeTypeOf('string');
  return Number(value);
}

/** Index just after the brace that closes the block opened at `open` (the index of "{"). */
function blockEnd(css: string, open: number): number {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

describe('Ghost jump css', () => {
  it('glass.css is read', () => {
    expect(CSS.length).toBeGreaterThan(5000);
  });

  it('the overlay stacks above the stage layers and below the toast host (toasts stay visible)', () => {
    const overlay = zIndex('.jump-backdrop');
    expect(overlay).toBeGreaterThan(zIndex('.stage-content'));
    expect(overlay).toBeLessThan(zIndex('.toast-host'));
  });

  it('the backdrop is fixed over the page and scrolls on its own, with a token-based fill', () => {
    const body = rule(CSS, '.jump-backdrop') ?? '';
    expect(body).toContain('position: fixed');
    expect(body).toContain('inset: 0');
    expect(body).toContain('overflow-y: auto');
    expect(body).toContain('var(--bg-base)');
  });

  it('the panel width is capped to the viewport', () => {
    expect(rule(CSS, '.jump-panel') ?? '').toContain('width: min(680px, 100%)');
  });

  it('the canvas scales to the panel with a fixed aspect ratio and takes touches without scrolling', () => {
    const body = rule(CSS, '.jump-canvas') ?? '';
    expect(body).toContain('max-width: 100%');
    expect(body).toContain('aspect-ratio: 2 / 1');
    expect(body).toContain('touch-action: none');
    expect(body).toContain('width: 100%');
  });

  it('the start and game over text lets taps through to the canvas, but its buttons stay clickable', () => {
    expect(rule(CSS, '.jump-message') ?? '').toContain('pointer-events: none');
    expect(rule(CSS, '.jump-message .glass-button') ?? '').toContain('pointer-events: auto');
  });

  it('the live region is visually hidden', () => {
    const body = rule(CSS, '.jump-live') ?? '';
    expect(body).toContain('position: absolute');
    expect(body).toContain('clip: rect(0 0 0 0)');
  });

  it('there is a 360 px rule for the panel', () => {
    const at = CSS.indexOf('@media (max-width: 400px)');
    expect(at).toBeGreaterThan(0);
    const block = CSS.slice(at, blockEnd(CSS, CSS.indexOf('{', at)));
    expect(block).toContain('.jump-panel');
    expect(block).toContain('.jump-backdrop');
  });

  it('no .jump-* rule has animation or transition outside the no-preference block', () => {
    const outside = stripMotionBlock(CSS);
    let jumpRules = 0;
    for (const match of outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!(match[1] ?? '').includes('jump-')) continue;
      jumpRules += 1;
      expect(match[2] ?? '', (match[1] ?? '').trim()).not.toMatch(/animation|transition/);
    }
    expect(jumpRules, 'liveness: .jump-* rules were scanned').toBeGreaterThan(8);
    expect(outside).not.toContain('jump-shake');
  });

  it('the one game animation is a 300 ms shake that runs once, inside the no-preference block', () => {
    const at = CSS.indexOf(HEADER);
    expect(at).toBeGreaterThan(0);
    const block = CSS.slice(at, blockEnd(CSS, CSS.indexOf('{', at)));
    expect(block).toContain("@keyframes jump-shake");
    expect(block).toMatch(/\.jump-canvas\[data-over='true'\]\s*\{\s*animation:\s*jump-shake 300ms ease-in-out 1;/);
    expect(block.match(/animation:\s*jump-/g)).toHaveLength(1);
  });

  it('the no-preference block is still the last block in the file', () => {
    const at = CSS.lastIndexOf(HEADER);
    const end = blockEnd(CSS, CSS.indexOf('{', at));
    expect(CSS.slice(end).trim()).toBe('');
    expect(CSS.slice(0, at)).toContain('.jump-panel');
  });
});
