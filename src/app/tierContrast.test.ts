import { describe, expect, it } from 'vitest';
import type { Tier } from '../core/types';
import { loadPacks } from '../core/themes';
import { tierAtmosphere } from '../ui/theme/atmosphere';
import { compositeOver, contrastRatio } from '../ui/theme/contrast';
import { collectPacks } from './collectPacks';

const TIERS: readonly Tier[] = [0, 1, 2];
const MIN_TEXT = 4.5;
/** The target for text on the glass card with the sheen and specular counted: a margin over MIN_TEXT. */
const MIN_GLASS_TEXT = 4.8;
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

/**
 * The page colour under the cards: the accent blob over --bg-base (the scrim is left out, it only
 * darkens). With a backdrop: a white backdrop pixel, the blob, then the raised scrim (the worst case).
 */
function pageBase(accent: string, glow: number, backdrop = false): string {
  if (!backdrop) return compositeOver(accent, glow, tokenValue('--bg-base'));
  return compositeOver(tokenValue('--bg-base'), Number(tokenValue('--scrim-backdrop')), compositeOver(accent, glow, '#ffffff'));
}

/** Text on the card fill, over the accent blob at the given glow, over --bg-base. The scrim is left out. */
function pageRatio(textColour: string, accent: string, glow: number, backdrop = false): number {
  const blob = pageBase(accent, glow, backdrop);
  const fill = cardFill();
  return contrastRatio(textColour, compositeOver(fill.colour, fill.alpha, blob));
}

/** An rgba(r, g, b, a) token as a #rrggbb colour and an alpha fraction. */
function rgbaToken(name: string): { colour: string; alpha: number } {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(tokenValue(name));
  if (m === null) throw new Error(`${name} is not rgba(r, g, b, a)`);
  const hex = [m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, '0')).join('');
  return { colour: `#${hex}`, alpha: Number(m[4]) };
}
/**
 * The lightest a card can get under text: the fill, the sheen and the specular highlight, each at its
 * maximum alpha and all stacked, over the accent blob. The edge effects are left out because the 16px card
 * padding keeps text away from them: the 1px top line (--highlight) and the inner light (about 4px deep).
 * --inner-dark only darkens.
 */
function worstCard(accent: string, glow: number, extra = 0, backdrop = false): string {
  let colour = pageBase(accent, glow, backdrop);
  for (const name of ['--card-fill', '--sheen', '--specular']) {
    const layer = rgbaToken(name);
    colour = compositeOver(layer.colour, Math.min(1, layer.alpha + (name === '--sheen' ? extra : 0)), colour);
  }
  return colour;
}
/** A control sits on the worst card: its dark fill is composited over it. */
function controlOn(card: string, fillToken = '--control-fill'): string {
  const fill = rgbaToken(fillToken);
  return compositeOver(fill.colour, fill.alpha, card);
}
function accentSources(): { label: string; accent: string; backdrop: boolean }[] {
  return [
    { label: 'fallback', accent: tokenValue('--accent'), backdrop: false },
    ...characters().map((c) => ({ label: c.id, accent: c.tiers[0].accent, backdrop: c.backdrop !== undefined })),
  ];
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
  const sources: { label: string; accent: string; fromPack: boolean; backdrop: boolean }[] = [
    { label: 'fallback', accent: tokenValue('--accent'), fromPack: false, backdrop: false },
    ...characters().map((c) => ({ label: c.id, accent: c.tiers[0].accent, fromPack: true, backdrop: c.backdrop !== undefined })),
  ];
  const out: PageCheck[] = [];
  for (const source of sources) {
    for (const tier of TIERS) {
      const glow = tierAtmosphere(tier).glow;
      for (const text of ['--text', '--text-dim']) {
        out.push({
          label: `${source.label} accent ${source.accent} glow ${glow} ${text}`,
          ratio: pageRatio(tokenValue(text), source.accent, glow, source.backdrop),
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
      '--text-dim': '#dce0ec',
      '--card-fill': 'rgba(255, 255, 255, 0.05)',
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
      '--vignette-tier-1': '0.05',
      '--vignette-tier-2': '0.12',
      '--pattern': '0.05',
      '--scrim': '0.40',
      '--scrim-backdrop': '0.75',
      '--toast-space': '360px',
      '--log-max-height': '220px',
      '--list-max-height': '220px',
      '--footer-gap': 'calc(var(--gap) * 3)',
      '--toast-top': '6.375rem',
      '--toast-heading-height': 'calc(2 * var(--pad) + 1.5rem)',
      '--scrollbar-thumb': 'color-mix(in srgb, var(--rim) 30%, transparent)',
      '--scrollbar-thumb-hover': 'color-mix(in srgb, var(--rim) 50%, transparent)',
      '--scrollbar-track': 'transparent',
      '--switch-gap': '0.5rem',
      '--field-fill': 'rgba(0, 0, 0, 0.20)',
      '--field-rim-mix-top': '70%',
      '--field-rim-mix': '50%',
      '--field-rim-mix-bottom': '25%',
      '--placeholder': '#c4c8da',
      '--chosen-mix': '35%',
      '--control-fill': 'rgba(0, 0, 0, 0.35)',
      '--control-rim-mix': '30%',
      '--control-rim-mix-top': '55%',
      '--control-rim-mix-bottom': '10%',
      '--rim': '#cfd8ee',
      '--rim-mix': '33%',
      '--rim-mix-top': '68%',
      '--rim-mix-bottom': '12%',
      '--rim-tier-mix-1': '35%',
      '--rim-tier-mix-2': '55%',
      '--highlight': 'rgba(255, 255, 255, 0.45)',
      '--specular': 'rgba(255, 255, 255, 0.02)',
      '--sheen': 'rgba(255, 255, 255, 0.02)',
      '--inner-light': 'rgba(255, 255, 255, 0.08)',
      '--inner-dark': 'rgba(0, 0, 0, 0.30)',
      '--shadow-small': '0 2px 8px rgba(0, 0, 0, 0.35)',
      '--radius-pill': '999px',
      '--shine': 'rgba(255, 255, 255, 0.10)',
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

  it('text on the card with sheen and highlights at maximum alpha is at least 4.8 to 1 at every glow', () => {
    let checked = 0;
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        for (const text of ['--text', '--text-dim']) {
          const ratio = contrastRatio(tokenValue(text), worstCard(source.accent, glow, 0, source.backdrop));
          expect(ratio, `${source.label} ${source.accent} glow ${glow} ${text}`).toBeGreaterThanOrEqual(MIN_GLASS_TEXT);
          checked += 1;
        }
      }
    }
    expect(checked, 'checks ran').toBeGreaterThanOrEqual(12);
    expect(contrastRatio(tokenValue('--text-dim'), worstCard('#ffffff', 0.6, 0.6)), 'a heavy sheen is rejected').toBeLessThan(MIN_TEXT);
  });
  it('text on the control fill over the worst card is at least 4.5 to 1', () => {
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        for (const text of ['--text', '--text-dim']) {
          const ratio = contrastRatio(tokenValue(text), controlOn(worstCard(source.accent, glow, 0, source.backdrop)));
          expect(ratio, `${source.label} glow ${glow} ${text} on a control`).toBeGreaterThanOrEqual(MIN_TEXT);
        }
      }
    }
    expect(contrastRatio(tokenValue('--text'), controlOn('#ffffff')), 'a white card under a clear fill').toBeLessThan(MIN_TEXT);
  });
  it('text and placeholder on the field fill over the worst card are at least 4.5 to 1', () => {
    let checked = 0;
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        const field = controlOn(worstCard(source.accent, glow, 0, source.backdrop), '--field-fill');
        for (const colour of ['--text', '--text-dim', '--placeholder']) {
          expect(contrastRatio(tokenValue(colour), field), `${source.label} glow ${glow} ${colour} on a field`).toBeGreaterThanOrEqual(MIN_TEXT);
          checked += 1;
        }
      }
    }
    expect(checked, 'checks ran').toBeGreaterThanOrEqual(18);
    expect(contrastRatio('#7a7f94', controlOn(worstCard('#8a63d2', 0.6), '--field-fill')), 'a dim placeholder is rejected').toBeLessThan(MIN_TEXT);
  });
  it('text on the chosen segment tint (accent at --chosen-mix over the control fill over the worst card) is at least 4.5 to 1', () => {
    const mix = Number.parseFloat(tokenValue('--chosen-mix')) / 100;
    let checked = 0;
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        const tinted = compositeOver(source.accent, mix, controlOn(worstCard(source.accent, glow, 0, source.backdrop)));
        expect(contrastRatio(tokenValue('--text'), tinted), `${source.label} glow ${glow}`).toBeGreaterThanOrEqual(MIN_TEXT);
        checked += 1;
      }
    }
    expect(checked, 'checks ran').toBeGreaterThanOrEqual(6);
    const strong = compositeOver('#e0902e', 0.9, controlOn(worstCard('#e0902e', 0.6)));
    expect(contrastRatio(tokenValue('--text'), strong), 'a strong orange tint is rejected').toBeLessThan(MIN_TEXT);
  });
  it('the checked switch dot (the accent) is at least 3 to 1 against the control fill', () => {
    // The dot is ringed by an inset --bg-base border (pinned in glassCss.test.ts), so the surface it sits on
    // is the control fill over --bg-base, not the lit page behind the card.
    const surface = controlOn(tokenValue('--bg-base'));
    let checked = 0;
    for (const source of accentSources()) {
      expect(contrastRatio(source.accent, surface), `${source.label} ${source.accent}`).toBeGreaterThanOrEqual(MIN_BORDER);
      checked += 1;
    }
    expect(checked, 'checks ran').toBeGreaterThanOrEqual(2);
    expect(contrastRatio('#2a2a3a', surface), 'a dark accent is rejected').toBeLessThan(MIN_BORDER);
  });
  it('the dim text of the page footer is at least 4.5 to 1 on the page background at every glow', () => {
    const base = tokenValue('--bg-base');
    expect(contrastRatio(tokenValue('--text-dim'), base), 'on the bare base colour').toBeGreaterThanOrEqual(MIN_TEXT);
    let checked = 0;
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        const page = pageBase(source.accent, glow, source.backdrop);
        expect(contrastRatio(tokenValue('--text-dim'), page), `${source.label} glow ${glow}`).toBeGreaterThanOrEqual(MIN_TEXT);
        checked += 1;
      }
    }
    expect(checked, 'checks ran').toBeGreaterThanOrEqual(6);
    expect(contrastRatio('#555a6e', base), 'a dark grey footer is rejected').toBeLessThan(MIN_TEXT);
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

describe('pack rim colours', () => {
  it('every pack rim (or its tier-0 accent) is at least 3 to 1 against the solid fill, and the checker rejects a dark rim', () => {
    const solid = tokenValue('--card-fill-solid');
    const all = characters();
    expect(all.length, 'packs loaded').toBeGreaterThanOrEqual(1);
    for (const pack of all) {
      const rim = pack.rim ?? pack.tiers[0].accent;
      expect(contrastRatio(rim, solid), `${pack.id} rim ${rim}`).toBeGreaterThanOrEqual(MIN_BORDER);
    }
    expect(contrastRatio('#3a3a55', solid), 'dark rim').toBeLessThan(MIN_BORDER);
  });
});

describe('backdrop under the scrim', () => {
  /** The brightest a backdrop pack page can get: a white backdrop pixel, the accent blob, then the raised scrim. */
  function backdropPage(accent: string, glow: number): string {
    const blob = compositeOver(accent, glow, '#ffffff');
    return compositeOver(tokenValue('--bg-base'), Number(tokenValue('--scrim-backdrop')), blob);
  }
  function backdropCard(accent: string, glow: number): string {
    let colour = backdropPage(accent, glow);
    for (const name of ['--card-fill', '--sheen', '--specular']) {
      const layer = rgbaToken(name);
      colour = compositeOver(layer.colour, layer.alpha, colour);
    }
    return colour;
  }
  const withBackdrop = () => characters().filter((c) => c.backdrop !== undefined);

  it('text, dim text, controls, fields and the footer keep their ratios over a white backdrop pixel, for every pack with a backdrop', () => {
    const packs = withBackdrop();
    expect(packs.length, 'packs with a backdrop').toBeGreaterThanOrEqual(1);
    for (const pack of packs) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        const accent = pack.tiers[0].accent;
        const card = backdropCard(accent, glow);
        const label = `${pack.id} glow ${glow}`;
        for (const text of ['--text', '--text-dim']) {
          expect(contrastRatio(tokenValue(text), card), `${label} ${text} on card`).toBeGreaterThanOrEqual(MIN_GLASS_TEXT);
          expect(contrastRatio(tokenValue(text), controlOn(card)), `${label} ${text} on control`).toBeGreaterThanOrEqual(MIN_TEXT);
          expect(contrastRatio(tokenValue(text), controlOn(card, '--field-fill')), `${label} ${text} on field`).toBeGreaterThanOrEqual(MIN_TEXT);
        }
        expect(contrastRatio(tokenValue('--placeholder'), controlOn(card, '--field-fill')), `${label} placeholder`).toBeGreaterThanOrEqual(MIN_TEXT);
        expect(contrastRatio(tokenValue('--text-dim'), backdropPage(accent, glow)), `${label} footer`).toBeGreaterThanOrEqual(MIN_TEXT);
      }
    }
  });

  it('the checker rejects the normal scrim over a white backdrop pixel', () => {
    const weak = compositeOver(tokenValue('--bg-base'), Number(tokenValue('--scrim')), compositeOver('#ffffff', 0.6, '#ffffff'));
    expect(contrastRatio(tokenValue('--text'), weak), 'white page under the normal scrim').toBeLessThan(MIN_TEXT);
  });
});

describe('tile glint', () => {
  it('text on a chosen tile (control fill over the worst card) with the glint at full alpha stays at least 4.5 to 1', () => {
    const shine = rgbaToken('--shine');
    let checked = 0;
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        const tile = compositeOver(shine.colour, shine.alpha, controlOn(worstCard(source.accent, glow, 0, source.backdrop)));
        for (const text of ['--text', '--text-dim']) {
          expect(contrastRatio(tokenValue(text), tile), `${source.label} glow ${glow} ${text}`).toBeGreaterThanOrEqual(MIN_TEXT);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(12);
    expect(shine.alpha, 'the glint is low alpha').toBeLessThanOrEqual(0.15);
  });
});

describe('tier escalation: rim and vignette keep their contrast', () => {
  const RIM_MIX: Record<Tier, number> = { 0: 0, 1: 0.35, 2: 0.55 };
  const VIGNETTE_ADD: Record<Tier, number> = { 0: 0, 1: 0.05, 2: 0.12 };

  it('the token values are the design values', () => {
    expect(tokenValue('--rim-tier-mix-1')).toBe('35%');
    expect(tokenValue('--rim-tier-mix-2')).toBe('55%');
    expect(Number(tokenValue('--vignette')) + Number(tokenValue('--vignette-tier-1'))).toBeCloseTo(0.6, 10);
    expect(Number(tokenValue('--vignette')) + Number(tokenValue('--vignette-tier-2'))).toBeCloseTo(0.67, 10);
  });

  it('the card rim at every tier of every pack (the pack rim with the tier accent blended in) is at least 3 to 1 against the solid fill', () => {
    const solid = tokenValue('--card-fill-solid');
    for (const pack of characters()) {
      const rim = pack.rim ?? pack.tiers[0].accent;
      for (const tier of TIERS) {
        const blended = compositeOver(pack.tiers[tier].accent, RIM_MIX[tier], rim);
        expect(contrastRatio(blended, solid), `${pack.id} tier ${tier} rim ${blended}`).toBeGreaterThanOrEqual(MIN_BORDER);
      }
    }
    // The fallback (no pack): the token rim with the token accent.
    for (const tier of TIERS) {
      const blended = compositeOver(tokenValue('--accent'), RIM_MIX[tier], tokenValue('--rim'));
      expect(contrastRatio(blended, solid), `fallback tier ${tier}`).toBeGreaterThanOrEqual(MIN_BORDER);
    }
    // The checker rejects a rim that blends toward a dark accent too far.
    expect(contrastRatio(compositeOver('#101018', 1, '#cfd8ee'), solid), 'dark blend').toBeLessThan(MIN_BORDER);
  });

  it('text on the card stays readable at every tier with the stronger vignette: it darkens the page under the cards and never lightens it', () => {
    const vignette = (tier: Tier): number => Number(tokenValue('--vignette')) + VIGNETTE_ADD[tier];
    for (const source of accentSources()) {
      for (const tier of TIERS) {
        const glow = tierAtmosphere(tier).glow;
        const page = pageBase(source.accent, glow, source.backdrop);
        // The vignette is --bg-base at up to its opacity, under the cards (z-index 3, content 4).
        const darkened = compositeOver(tokenValue('--bg-base'), vignette(tier), page);
        const fill = cardFill();
        for (const text of ['--text', '--text-dim']) {
          const withVignette = contrastRatio(tokenValue(text), compositeOver(fill.colour, fill.alpha, darkened));
          const without = contrastRatio(tokenValue(text), compositeOver(fill.colour, fill.alpha, page));
          expect(withVignette, `${source.label} tier ${tier} ${text}`).toBeGreaterThanOrEqual(MIN_TEXT);
          expect(withVignette, `${source.label} tier ${tier} ${text} not worse than without`).toBeGreaterThanOrEqual(without);
        }
      }
    }
  });
});
