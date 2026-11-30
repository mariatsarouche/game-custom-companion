import { describe, expect, it } from 'vitest';
import type { Tier } from '../core/types';
import { loadPacks } from '../core/themes';
import { tierAtmosphere } from '../ui/theme/atmosphere';
import { compositeOver, contrastRatio } from '../ui/theme/contrast';
import { collectPacks } from './collectPacks';

const TIERS: readonly Tier[] = [0, 1, 2];
const MIN_TEXT = 4.5;
const MIN_BORDER = 3;

const tokenFiles = import.meta.glob<string>('../ui/tokens.css', { query: '?raw', import: 'default', eager: true });

/** The declarations inside :root, comments removed, name to value with whitespace collapsed. */
function parseTokens(css: string): Map<string, string> {
  const body = /:root\s*\{([^}]*)\}/.exec(css.replace(/\/\*[\s\S]*?\*\//g, ''))?.[1] ?? '';
  const out = new Map<string, string>();
  for (const decl of body.split(';')) {
    const at = decl.indexOf(':');
    if (at < 0) continue;
    out.set(decl.slice(0, at).trim(), decl.slice(at + 1).trim().replace(/\s+/g, ' '));
  }
  return out;
}

function tokens(): Map<string, string> {
  const css = Object.values(tokenFiles)[0] ?? '';
  return parseTokens(css);
}

function tokenValue(name: string): string {
  const value = tokens().get(name);
  if (value === undefined) throw new Error(`tokens.css has no ${name}`);
  return value;
}

/** '--card-fill: rgba(r, g, b, a)' as a #rrggbb colour and an alpha fraction. */
function cardFill(): { colour: string; alpha: number } {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(tokenValue('--card-fill'));
  if (m === null) throw new Error('--card-fill is not rgba(r, g, b, a)');
  const hex = [m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, '0')).join('');
  return { colour: `#${hex}`, alpha: Number(m[4]) };
}

/** Text on the card fill, over the accent blob at the given glow, over --bg-base. The scrim is left out. */
function pageRatio(textColour: string, accent: string, glow: number): number {
  const blob = compositeOver(accent, glow, tokenValue('--bg-base'));
  const fill = cardFill();
  return contrastRatio(textColour, compositeOver(fill.colour, fill.alpha, blob));
}

function characters() {
  const collected = collectPacks();
  return loadPacks(collected.raw, collected.assets).characters;
}

interface PageCheck {
  label: string;
  ratio: number;
  fromPack: boolean;
}

function pageChecks(): PageCheck[] {
  const sources: { label: string; accent: string; fromPack: boolean }[] = [
    { label: 'fallback', accent: tokenValue('--accent'), fromPack: false },
    ...characters().map((c) => ({ label: c.id, accent: c.tiers[0].accent, fromPack: true })),
  ];
  const out: PageCheck[] = [];
  for (const source of sources) {
    for (const tier of TIERS) {
      const glow = tierAtmosphere(tier).glow;
      for (const text of ['--text', '--text-dim']) {
        out.push({
          label: `${source.label} accent ${source.accent} glow ${glow} ${text}`,
          ratio: pageRatio(tokenValue(text), source.accent, glow),
          fromPack: source.fromPack,
        });
      }
    }
  }
  return out;
}

function toastAccentChecks(solid: string): { label: string; ratio: number }[] {
  const out: { label: string; ratio: number }[] = [];
  for (const character of characters()) {
    for (const tier of TIERS) {
      const accent = character.tiers[tier].accent;
      out.push({ label: `${character.id} tier ${tier} accent ${accent}`, ratio: contrastRatio(accent, solid) });
    }
  }
  return out;
}

describe('tokens and page contrast', () => {
  it('tokens.css declares every design token with its design value', () => {
    const expected: Record<string, string> = {
      '--bg-base': '#0b0d14',
      '--text': '#e8e8f0',
      '--text-dim': '#cdd0e0',
      '--card-fill': 'rgba(255, 255, 255, 0.06)',
      '--card-fill-solid': '#161a28',
      '--card-border': 'rgba(255, 255, 255, 0.12)',
      '--blur': '14px',
      '--radius': '20px',
      '--gap': '24px',
      '--pad': '16px',
      '--shadow': '0 8px 32px rgba(0, 0, 0, 0.45)',
      '--accent': '#8a63d2',
      '--glow': '0.25',
      '--ghost-scale': '1',
      '--vignette': '0.55',
      '--pattern': '0.05',
      '--scrim': '0.40',
      '--toast-space': '360px',
      '--log-max-height': '220px',
      '--list-max-height': '220px',
      '--control-fill': 'rgba(0, 0, 0, 0.35)',
      '--control-rim': 'rgba(255, 255, 255, 0.28)',
      '--radius-pill': '999px',
    };
    const actual = tokens();
    expect(actual.size, 'token count').toBe(Object.keys(expected).length);
    for (const [name, value] of Object.entries(expected)) {
      expect(actual.get(name), name).toBe(value);
    }
  });

  it('text and dim text on the card over the blob are at least 4.5 to 1 for every pack tier-0 accent and the fallback accent at every glow', () => {
    for (const check of pageChecks()) {
      expect(check.ratio, check.label).toBeGreaterThanOrEqual(MIN_TEXT);
    }
  });

  it('the page checker rejects a hostile background and ran at least 3 pack checks', () => {
    // White accent at glow 1 makes a white blob; white text on a white card fill is near 1 to 1.
    expect(pageRatio(tokenValue('--text'), '#ffffff', 1), 'white accent, glow 1').toBeLessThan(MIN_TEXT);
    expect(pageRatio(tokenValue('--text-dim'), '#ffffff', 0.6), 'white accent, glow .6').toBeLessThan(MIN_TEXT);
    const packChecks = pageChecks().filter((c) => c.fromPack);
    expect(packChecks.length, 'pack checks').toBeGreaterThanOrEqual(3);
    expect(pageChecks().some((c) => !c.fromPack), 'fallback checks').toBe(true);
  });

  it('toast text is at least 4.5 to 1 on the solid fill', () => {
    expect(contrastRatio(tokenValue('--text'), tokenValue('--card-fill-solid'))).toBeGreaterThanOrEqual(MIN_TEXT);
  });

  it('every pack accent at every tier is at least 3 to 1 against the solid fill as the border', () => {
    for (const check of toastAccentChecks(tokenValue('--card-fill-solid'))) {
      expect(check.ratio, check.label).toBeGreaterThanOrEqual(MIN_BORDER);
    }
  });

  it('the toast checker rejects a dark accent and the old coven accents, and ran at least 3 accent checks', () => {
    const solid = tokenValue('--card-fill-solid');
    expect(contrastRatio('#2a2a3a', solid), 'dark accent').toBeLessThan(MIN_BORDER);
    // The accents coven had before the Option C data edit: #6b5b95 is 2.93 and #9b1d3f is 2.18.
    expect(contrastRatio('#6b5b95', solid), 'old tier 0').toBeLessThan(MIN_BORDER);
    expect(contrastRatio('#9b1d3f', solid), 'old tier 2').toBeLessThan(MIN_BORDER);
    expect(contrastRatio(tokenValue('--text'), '#ffffff'), 'text on a white fill').toBeLessThan(MIN_TEXT);
    expect(toastAccentChecks(solid).length, 'accent checks').toBeGreaterThanOrEqual(3);
  });
});
