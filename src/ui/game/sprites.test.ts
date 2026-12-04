import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../theme/contrast';
import { bundledPumpkin, bundledPumpkinSprite, ghostSprite, PALETTE_FALLBACK, pngSize, pumpkinPicture, pumpkinSprite, readPalette, svgDataUrl } from './sprites';
import type { Palette } from './sprites';

const ghostFiles = import.meta.glob<string>('../ghost/ghost.svg', { query: '?raw', import: 'default', eager: true });
const tokenFiles = import.meta.glob<string>('../tokens.css', { query: '?raw', import: 'default', eager: true });
const packFiles = import.meta.glob<unknown>('../../packs/character/*/pack.json', { import: 'default', eager: true });
const sourceFiles = import.meta.glob<string>(['./*.ts', './*.tsx', '!./*.test.ts', '!./*.test.tsx'], { query: '?raw', import: 'default', eager: true });

const GHOST = Object.values(ghostFiles)[0] ?? '';
const PALETTE: Palette = { accent: '#112233', text: '#aabbcc', sky: '#010203', panel: '#222222', border: '#333333' };
const VALID_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 20"><circle cx="5" cy="5" r="4" fill="#ff7518"/></svg>';

describe('readPalette', () => {
  const tokens: Record<string, string> = {
    '--accent': ' #123456 ',
    '--text': '#ffffff',
    '--bg-base': '#000000',
    '--card-fill-solid': '#101010',
    '--card-border': 'rgba(255, 255, 255, 0.5)',
  };

  it('reads each variable (trimmed) from its own token', () => {
    expect(readPalette((name) => tokens[name] ?? '')).toEqual({
      accent: '#123456',
      text: '#ffffff',
      sky: '#000000',
      panel: '#101010',
      border: 'rgba(255, 255, 255, 0.5)',
    });
  });

  it('falls back per variable when a token is empty, and keeps the others', () => {
    for (const key of Object.keys(tokens)) {
      const palette = readPalette((name) => (name === key ? '' : (tokens[name] ?? '')));
      const same = readPalette((name) => tokens[name] ?? '');
      const entry = { '--accent': 'accent', '--text': 'text', '--bg-base': 'sky', '--card-fill-solid': 'panel', '--card-border': 'border' }[key] as keyof Palette;
      expect(palette[entry], key).toBe(PALETTE_FALLBACK[entry]);
      for (const other of ['accent', 'text', 'sky', 'panel', 'border'] as const) {
        if (other !== entry) expect(palette[other], `${key} leaves ${other}`).toBe(same[other]);
      }
    }
  });

  it('falls back for a value that could break out of a style rule, and for a throwing reader', () => {
    expect(readPalette(() => 'red;}</style><script>').accent).toBe(PALETTE_FALLBACK.accent);
    expect(
      readPalette(() => {
        throw new Error('no style');
      }),
    ).toEqual(PALETTE_FALLBACK);
  });
});

describe('PALETTE_FALLBACK', () => {
  it('matches the defaults in tokens.css, variable by variable', () => {
    const css = Object.values(tokenFiles)[0] ?? '';
    const token = (name: string): string => new RegExp(`${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim() ?? 'MISSING';
    expect(PALETTE_FALLBACK).toEqual({
      accent: token('--accent'),
      text: token('--text'),
      sky: token('--bg-base'),
      panel: token('--card-fill-solid'),
      border: token('--card-border'),
    });
  });

  it('is what readPalette gives when every token is missing', () => {
    expect(readPalette(() => '')).toEqual(PALETTE_FALLBACK);
  });
});

describe('ghostSprite', () => {
  it('accepts the real ghost.svg: a viewBox, a size, the palette colours in a style', () => {
    expect(GHOST.length, 'ghost.svg is read').toBeGreaterThan(1000);
    const svg = ghostSprite(GHOST, PALETTE);
    expect(svg).not.toBeNull();
    expect(svg).toContain('viewBox="0 0 200 260"');
    expect(svg).toContain('width="200" height="260"');
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('<style>');
    expect(svg).toContain('.ghost-body,.ghost-body path{fill:#aabbcc !important}');
    expect(svg).toContain('.eye-left,.eye-right{fill:#010203 !important}');
  });

  it('keeps the body and eye classes the style relies on', () => {
    const svg = ghostSprite(GHOST, PALETTE) ?? '';
    expect(svg).toContain('class="ghost-body"');
    expect(svg).toContain('class="eye-left"');
    expect(svg).toContain('class="eye-right"');
  });

  it('rejects an SVG with a script, an external href or no viewBox', () => {
    expect(ghostSprite('<svg viewBox="0 0 1 1"><script>x</script></svg>', PALETTE)).toBeNull();
    expect(ghostSprite('<svg viewBox="0 0 1 1"><use href="https://x.test/a.svg#b"/></svg>', PALETTE)).toBeNull();
    expect(ghostSprite('<svg><path d="M0 0"/></svg>', PALETTE)).toBeNull();
    expect(ghostSprite('not svg', PALETTE)).toBeNull();
  });
});

describe('pumpkinSprite', () => {
  it('returns null when there is no file (the circle is used)', () => {
    expect(pumpkinSprite({})).toBeNull();
  });

  it('returns null for a file with a script or an external href', () => {
    expect(pumpkinSprite({ './pumpkin.svg': '<svg viewBox="0 0 1 1"><script>1</script></svg>' })).toBeNull();
    expect(pumpkinSprite({ './pumpkin.svg': '<svg viewBox="0 0 1 1"><image href="https://x.test/p.png"/></svg>' })).toBeNull();
    expect(pumpkinSprite({ './pumpkin.svg': '<svg viewBox="0 0 1 1" onload="x()"></svg>' })).toBeNull();
  });

  it('returns the SVG text, sized from its viewBox, for a valid file; its own colours stay', () => {
    const svg = pumpkinSprite({ './pumpkin.svg': VALID_SVG });
    expect(svg).toContain('width="10" height="20"');
    expect(svg).toContain('fill="#ff7518"');
    expect(svg).not.toContain('<style>');
  });

  it('uses the first acceptable file when there are several', () => {
    const second = VALID_SVG.replace('#ff7518', '#00ff00');
    const svg = pumpkinSprite({ a: '<svg><path/></svg>', b: VALID_SVG, c: second });
    expect(svg).toContain('#ff7518');
  });

  it('bundledPumpkinSprite is null when the file is absent, or acceptable SVG text when the user has added it', () => {
    const result = bundledPumpkinSprite();
    if (result !== null) {
      expect(result).toContain('viewBox');
      expect(result).toContain('width=');
    } else {
      expect(result).toBeNull();
    }
  });
});

describe('svgDataUrl', () => {
  it('makes a data URL, never a network address', () => {
    expect(svgDataUrl('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E');
  });
});

describe('colours', () => {
  it('no source file in src/ui/game has a hex colour except the fallback table in sprites.ts', () => {
    const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/;
    const entries = Object.entries(sourceFiles);
    expect(entries.length, 'source files scanned').toBeGreaterThanOrEqual(7);
    for (const [path, text] of entries) {
      const code = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
        .replace(/export const PALETTE_FALLBACK[\s\S]*?\n};/, '');
      expect(HEX.test(code), path).toBe(false);
    }
    const sprites = Object.entries(sourceFiles).find(([p]) => p.endsWith('/sprites.ts'))?.[1] ?? '';
    expect(/export const PALETTE_FALLBACK[\s\S]*?#[0-9a-f]{6}/.test(sprites), 'the fallback table holds the hex values').toBe(true);
  });

  it('every bundled pack accent, and the ghost colour, has at least 3:1 contrast against the sky', () => {
    const accents: string[] = [];
    for (const pack of Object.values(packFiles)) {
      const tiers = (pack as { tiers?: Record<string, { accent?: string }> }).tiers ?? {};
      for (const tier of Object.values(tiers)) if (typeof tier.accent === 'string') accents.push(tier.accent);
    }
    expect(accents.length, 'pack accents found (the coven pack has three)').toBeGreaterThanOrEqual(3);
    for (const accent of accents) {
      expect(contrastRatio(accent, PALETTE_FALLBACK.sky), accent).toBeGreaterThanOrEqual(3);
    }
    expect(contrastRatio(PALETTE_FALLBACK.text, PALETTE_FALLBACK.sky)).toBeGreaterThanOrEqual(3);
  });
});

describe('pumpkin picture (PNG preferred, SVG next, circle last)', () => {
  // A 242 x 224 PNG header as a data URL (signature, IHDR length and type, width, height): all pngSize reads.
  function pngUrl(width: number, height: number): string {
    const bytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52];
    for (const n of [width, height]) bytes.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
    return `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`;
  }

  it('pngSize reads the size from the header and rejects what is not a PNG data URL', () => {
    expect(pngSize(pngUrl(242, 224))).toEqual({ width: 242, height: 224 });
    expect(pngSize('data:image/png;base64,AAAA')).toBeNull();
    expect(pngSize('/assets/pumpkin.png')).toBeNull();
    expect(pngSize('data:image/svg+xml;base64,AAAA')).toBeNull();
    expect(pngSize(pngUrl(0, 5))).toBeNull();
  });

  it('the PNG is used when present, with its own aspect ratio', () => {
    const picture = pumpkinPicture({ './pumpkin.png': pngUrl(242, 224) }, {});
    expect(picture).not.toBeNull();
    expect(picture?.url.startsWith('data:image/png;base64,')).toBe(true);
    expect(picture?.aspect).toBeCloseTo(242 / 224, 10);
  });

  it('the PNG wins when both files exist', () => {
    const picture = pumpkinPicture({ './pumpkin.png': pngUrl(100, 50) }, { './pumpkin.svg': VALID_SVG });
    expect(picture?.url.startsWith('data:image/png')).toBe(true);
    expect(picture?.aspect).toBe(2);
  });

  it('the SVG is used when there is no PNG, and its aspect comes from its viewBox', () => {
    const picture = pumpkinPicture({}, { './pumpkin.svg': VALID_SVG });
    expect(picture?.url.startsWith('data:image/svg+xml')).toBe(true);
    expect(picture?.aspect).toBe(0.5);
  });

  it('an unusable PNG falls back to the SVG, and no file at all gives null (the circle)', () => {
    expect(pumpkinPicture({ './pumpkin.png': 'data:image/png;base64,AAAA' }, { './pumpkin.svg': VALID_SVG })?.url.startsWith('data:image/svg+xml')).toBe(true);
    expect(pumpkinPicture({}, {})).toBeNull();
    expect(pumpkinPicture({ './pumpkin.png': 'nonsense' }, {})).toBeNull();
  });

  it('the bundled picture is the real pumpkin.png: a data URL, 242 x 224', () => {
    const picture = bundledPumpkin();
    expect(picture, 'src/ui/game/pumpkin.png is found by the glob').not.toBeNull();
    expect(picture?.url.startsWith('data:image/png;base64,')).toBe(true);
    expect(picture?.aspect).toBeCloseTo(242 / 224, 10);
  });
});

describe('ghostSprite: only one flat ghost, no stray light shape (the thin light line inside the edge)', () => {
  const svg = ghostSprite(GHOST, PALETTE) ?? '';
  const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]);

  it('the cause: ghost.svg has a path that is neither body nor eye and carries its own light fill', () => {
    const strays = paths.filter((p) => !/class="eye-/.test(p) && /fill:#f4f1ea/.test(p));
    expect(strays.length, 'the ring shape of ghost.svg').toBe(1);
    expect(strays[0], 'it has no class, so the body rule never reached it').not.toContain('class=');
  });

  it('the sprite style recolours every path to the body colour first, so the ring cannot show', () => {
    const style = /<style>([^<]*)<\/style>/.exec(svg)?.[1] ?? '';
    expect(style.startsWith('path{fill:#aabbcc !important}'), 'a rule for any path comes first').toBe(true);
    // Eyes keep the sky colour: their class rule is more specific than `path`.
    expect(style).toContain('.eye-left,.eye-right{fill:#010203 !important}');
    // Every colour the style gives is a palette colour, and the only fills left in the file are the ones it overrides.
    for (const colour of style.match(/#[0-9a-f]{6}/gi) ?? []) expect(['#aabbcc', '#010203']).toContain(colour);
    expect(svg.match(/<path\b/g)?.length, 'five shapes: two body, two eyes, the ring').toBe(5);
  });

  it('the ghost on the real palette keeps its contrast against the sky', () => {
    expect(contrastRatio(PALETTE_FALLBACK.text, PALETTE_FALLBACK.sky)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(PALETTE_FALLBACK.sky, PALETTE_FALLBACK.text), 'eyes on the body').toBeGreaterThanOrEqual(3);
  });
});
