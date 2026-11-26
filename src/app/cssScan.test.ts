import { describe, expect, it } from 'vitest';
import { stripMotionBlock } from '../ui/cssMotion';

const cssFiles = import.meta.glob<string>(['../ui/**/*.css', '../index.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const MOTION = /animation|transition|@keyframes/i;
// 3, 4, 6 or 8 hex digits, not followed by more name characters. #add and #face are accepted false positives.
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/;
const COLOUR_FN = /\b(?:rgb|rgba|hsl)\(/i;

function hasMotionOutsideBlock(css: string): boolean {
  return MOTION.test(stripMotionBlock(css));
}

function hasColourLiteral(css: string): boolean {
  return HEX.test(css) || COLOUR_FN.test(css);
}

function isTokens(path: string): boolean {
  return path.endsWith('/tokens.css');
}

describe('css scans', () => {
  it('no css file has animation or transition or keyframes outside the no-preference block', () => {
    const paths = Object.keys(cssFiles);
    expect(paths.length, 'files scanned').toBeGreaterThanOrEqual(3);
    expect(paths.some(isTokens), 'tokens.css is scanned').toBe(true);
    expect(paths.some((p) => p.endsWith('/index.css')), 'index.css is scanned').toBe(true);
    for (const [path, css] of Object.entries(cssFiles)) {
      expect(hasMotionOutsideBlock(css), path).toBe(false);
    }
  });

  it('no css file except tokens.css has a hex colour or an rgb, rgba or hsl colour', () => {
    const entries = Object.entries(cssFiles);
    expect(entries.length, 'files scanned').toBeGreaterThanOrEqual(3);
    const tokens = entries.find(([path]) => isTokens(path));
    expect(tokens !== undefined && hasColourLiteral(tokens[1]), 'tokens.css itself has colour literals').toBe(true);
    for (const [path, css] of entries) {
      if (isTokens(path)) continue;
      expect(hasColourLiteral(css), path).toBe(false);
    }
  });

  it('the detectors flag the bad forms and ignore the allowed ones', () => {
    const header = '@media (prefers-reduced-motion: no-preference)';
    const motionBad: Record<string, string> = {
      'animation-name': '.a { animation-name: x; }',
      'transition-duration': '.a { transition-duration: 1s; }',
      keyframes: '@keyframes x { from { a: 1 } to { a: 2 } }',
      'animation none outside': '.a { animation: none; }',
      'animation none in a reduce block': '@media (prefers-reduced-motion: reduce) { .a { animation: none; } }',
      'unterminated block is not stripped': `${header} { .a { animation: x; }`,
      'block closed, then motion after it': `${header} { .a { b: c } } .z { transition: all; }`,
    };
    for (const [label, css] of Object.entries(motionBad)) {
      expect(hasMotionOutsideBlock(css), label).toBe(true);
    }
    const motionOk: Record<string, string> = {
      'same text inside the block': `${header} { .a { animation-name: x; transition-duration: 1s; } @keyframes x { from { a: 1 } } }`,
      'plain rule': '.a { color: var(--text); }',
    };
    for (const [label, css] of Object.entries(motionOk)) {
      expect(hasMotionOutsideBlock(css), label).toBe(false);
    }
    const colourBad: Record<string, string> = {
      '3 digits': '.a { color: #fff; }',
      '4 digits': '.a { color: #FFFF; }',
      '6 digits mixed case': '.a { color: #aBc123; }',
      '8 digits': '.a { color: #aabbccdd; }',
      rgb: '.a { color: rgb(1, 2, 3); }',
      rgba: '.a { color: rgba(1, 2, 3, 0.5); }',
      hsl: '.a { color: hsl(10, 20%, 30%); }',
      'RGB upper case': '.a { color: RGB(1, 2, 3); }',
      'accepted false positive #add': '#add { margin: 0; }',
    };
    for (const [label, css] of Object.entries(colourBad)) {
      expect(hasColourLiteral(css), label).toBe(true);
    }
    const colourOk: Record<string, string> = {
      'id selector': '#root { margin: 0; }',
      'hyphen id': '#app-shell { margin: 0; }',
      'url fragment': '.a { fill: url(#grad); }',
      'named colour': '.a { color: red; }',
      'var only': '.a { color: var(--text); }',
      'five digits': '.a { b: #12345; }',
    };
    for (const [label, css] of Object.entries(colourOk)) {
      expect(hasColourLiteral(css), label).toBe(false);
    }
  });
});
