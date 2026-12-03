import { describe, expect, it } from 'vitest';
import { stripMotionBlock } from '../cssMotion';
import { compositeOver, contrastRatio } from '../theme/contrast';
import { DEFAULT_CONFIG } from './jumpGame';
import { PALETTE_FALLBACK } from './sprites';

const files = import.meta.glob<string>('../glass.css', { query: '?raw', import: 'default', eager: true });
const RAW = Object.values(files)[0] ?? '';
/** The css without comments, so a comment before a rule is not read as part of its selector. */
const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, '');
const HEADER = '@media (prefers-reduced-motion: no-preference)';

/** The css without the no-blur fallback block, so rule() finds the main rule of a selector, not its fallback. */
const MAIN = (() => {
  const at = CSS.indexOf('@supports not');
  if (at < 0) return CSS;
  return CSS.slice(0, at) + CSS.slice(blockEnd(CSS, CSS.indexOf('{', at)));
})();

/** The text of the first main rule (outside the no-blur fallback) whose selector is exactly `selector`, or null. Rules with nested braces are not handled. */
function rule(css: string, selector: string): string | null {
  for (const match of (css === CSS ? MAIN : css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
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

/** The css of the first block whose header contains `header` and whose text contains `needle`. */
function blockWith(header: string, needle: string): string | null {
  let from = 0;
  for (;;) {
    const at = CSS.indexOf(header, from);
    if (at < 0) return null;
    const open = CSS.indexOf('{', at);
    const block = CSS.slice(at, blockEnd(CSS, open));
    if (block.includes(needle)) return block;
    from = at + header.length;
  }
}

/** The css with the first block of that header and content removed. */
function without(header: string, needle: string): string {
  const block = blockWith(header, needle);
  return block === null ? CSS : CSS.replace(block, '');
}

/** What a browser run measured: the panel is this many px taller than the canvas (padding, rim, heading, score, buttons, gaps). */
const MEASURED_CHROME = 179;
/** The backdrop pads the panel by var(--pad) (16 px) on every side. */
const BACKDROP_PADDING = 32;
const SUPPORTS_NOT = '@supports not';

describe('Ghost jump layout: centred, big from 900 px', () => {
  it('the backdrop is a fixed full-viewport layer that centres the panel both ways', () => {
    const body = rule(CSS, '.jump-backdrop') ?? '';
    expect(body).toContain('position: fixed');
    expect(body).toContain('inset: 0');
    expect(body).toContain('display: grid');
    expect(body).toMatch(/place-items:\s*center;/);
    expect(body).not.toMatch(/flex-start|align-items:\s*start/);
  });

  it('the panel is not pushed down from the top', () => {
    const panel = rule(CSS, '.jump-panel') ?? '';
    expect(panel).not.toMatch(/margin-top|margin:\s*[1-9]/);
    expect(panel).not.toMatch(/\btop:/);
  });

  it('from 900 px the panel is min(90vw, 960px) wide and the canvas keeps the ratio, capped by the viewport height', () => {
    const wide = blockWith('@media (min-width: 900px)', '.jump-panel');
    expect(wide, 'a min-width 900px block holds the panel rules').not.toBeNull();
    expect(wide).toContain('width: min(90vw, 960px)');
    expect(wide).toContain('width: min(100%, calc((100vh - var(--jump-chrome)) * 2))');
    expect(wide).toContain('margin-inline: auto');
  });

  it('below 900 px nothing changes: the wide rules exist only inside the 900 px block', () => {
    const rest = without('@media (min-width: 900px)', '.jump-panel');
    expect(rest).not.toContain('min(90vw, 960px)');
    expect(rest).not.toContain('--jump-chrome');
    expect(rule(CSS, '.jump-panel') ?? '').toContain('width: min(680px, 100%)');
    expect(rule(CSS, '.jump-canvas') ?? '').toContain('width: 100%');
  });

  it('the chrome allowance is at least what was measured, and panel plus buttons fit at 1366x768, 1280x720 and 900x500', () => {
    const chrome = Number(/--jump-chrome:\s*(\d+)px/.exec(CSS)?.[1]);
    expect(chrome, '--jump-chrome is set in px').toBeGreaterThanOrEqual(MEASURED_CHROME);
    for (const [vw, vh] of [[1366, 768], [1280, 720], [900, 500], [1920, 1080]] as const) {
      const panelWidth = Math.min(0.9 * vw, 960);
      const canvasWidth = Math.min(panelWidth - 36, (vh - chrome) * 2);
      const panelHeight = canvasWidth / 2 + MEASURED_CHROME + BACKDROP_PADDING;
      expect(panelHeight, `${vw}x${vh}`).toBeLessThanOrEqual(vh);
    }
  });
});

describe('Ghost jump look: glass panel, tinted play area', () => {
  it('the panel has the card glass: translucent fill, rim, blur; not a solid fill', () => {
    const body = rule(CSS, '.jump-panel') ?? '';
    expect(body).toContain('background-color: var(--card-fill);');
    expect(body).not.toContain('--card-fill-solid');
    expect(body).toContain('var(--rim)');
    expect(body).toContain('backdrop-filter: blur(var(--blur))');
    expect(body).toContain('border-radius: var(--radius)');
  });

  it('the play area is a translucent tint of --bg-base (60 to 80 percent) with blur, never opaque', () => {
    const body = rule(CSS, '.jump-canvas') ?? '';
    const percent = Number(/background:\s*color-mix\(in srgb, var\(--bg-base\) (\d+)%, transparent\)/.exec(body)?.[1]);
    expect(percent, 'tint percentage').toBeGreaterThanOrEqual(60);
    expect(percent).toBeLessThanOrEqual(80);
    expect(body).toContain('backdrop-filter: blur(var(--blur))');
    expect(body).not.toMatch(/background:\s*var\(--bg-base\)/);
    const outsideFallback = without(SUPPORTS_NOT, '.jump-canvas');
    expect(outsideFallback).not.toMatch(/\.jump-canvas\s*\{[^}]*background:\s*var\(--bg-base\)/);
  });

  it('the prefixed blur line comes first, so the build keeps both (the minifier keeps only the last of the two)', () => {
    for (const selector of ['.jump-backdrop', '.jump-panel', '.jump-canvas']) {
      const body = rule(CSS, selector) ?? '';
      const prefixed = body.indexOf('-webkit-backdrop-filter');
      const plain = body.search(/(^|[^-])backdrop-filter:/);
      expect(prefixed, `${selector} has the prefixed line`).toBeGreaterThanOrEqual(0);
      expect(plain, `${selector} has the plain line`).toBeGreaterThan(prefixed);
    }
  });

  it('without blur support the panel, the play area and the backdrop fall back to solid fills', () => {
    const at = CSS.indexOf(SUPPORTS_NOT);
    const block = CSS.slice(at, blockEnd(CSS, CSS.indexOf('{', at)));
    expect(block).toMatch(/\.jump-panel\s*\{[^}]*var\(--card-fill-solid\)/);
    expect(block).toMatch(/\.jump-canvas\s*\{[^}]*background:\s*var\(--bg-base\)/);
    expect(block).toMatch(/\.jump-backdrop\s*\{[^}]*color-mix\(in srgb, var\(--bg-base\) 9\d%/);
  });

  it('the ghost keeps 3:1 contrast against the tint over the brightest backdrop pixel (white under the tint)', () => {
    const body = rule(CSS, '.jump-canvas') ?? '';
    const percent = Number(/var\(--bg-base\) (\d+)%/.exec(body)?.[1]);
    const tintOverWhite = compositeOver(PALETTE_FALLBACK.sky, percent / 100, '#ffffff');
    expect(tintOverWhite).not.toBe('#ffffff');
    expect(contrastRatio(PALETTE_FALLBACK.text, tintOverWhite)).toBeGreaterThanOrEqual(3);
  });

  it('wind streaks keep the ghost at 3:1: the faintest-to-brightest worst case is a streak under the ghost over the tint over white', () => {
    const body = rule(CSS, '.jump-canvas') ?? '';
    const percent = Number(/var\(--bg-base\) (\d+)%/.exec(body)?.[1]);
    const tintOverWhite = compositeOver(PALETTE_FALLBACK.sky, percent / 100, '#ffffff');
    const streakUnderGhost = compositeOver(PALETTE_FALLBACK.text, DEFAULT_CONFIG.streakAlpha, tintOverWhite);
    expect(streakUnderGhost).not.toBe(tintOverWhite);
    expect(contrastRatio(PALETTE_FALLBACK.text, streakUnderGhost)).toBeGreaterThanOrEqual(3);
  });
});

