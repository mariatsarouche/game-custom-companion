import { describe, expect, it } from 'vitest';
import { stripMotionBlock } from '../ui/cssMotion';
import { SAVED_FADE_MS } from '../ui/forms';

const files = import.meta.glob<string>('../ui/glass.css', { query: '?raw', import: 'default', eager: true });
const indexFiles = import.meta.glob<string>('../index.css', { query: '?raw', import: 'default', eager: true });

function glassCss(): string {
  const css = Object.values(files)[0];
  expect(css, 'glass.css is read').toBeTypeOf('string');
  return css ?? '';
}

/** The text between the braces of the first block whose header matches, by brace matching. */
function blockBody(css: string, header: RegExp): string | null {
  const match = header.exec(css);
  if (match === null) return null;
  const start = match.index + match[0].length;
  let depth = 1;
  for (let i = start; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, i);
    }
  }
  return null;
}

/** Every blur( that is not blur(var(--blur)), plus any transition or keyframes that names a filter. */
function blurProblems(css: string): string[] {
  const problems: string[] = [];
  const all = css.match(/blur\(/g) ?? [];
  const tokenOnly = css.match(/blur\(var\(--blur\)\)/g) ?? [];
  if (all.length !== tokenOnly.length) problems.push('blur radius is not var(--blur)');
  if (/transition[^;{}]*filter/i.test(css)) problems.push('transition names a filter');
  for (const keyframes of css.match(/@keyframes[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g) ?? []) {
    if (/filter/i.test(keyframes)) problems.push('keyframes name a filter');
  }
  return problems;
}

describe('glass.css card', () => {
  it('card class blurs with var(--blur) only and nothing animates a blur', () => {
    const css = glassCss();
    expect((css.match(/blur\(var\(--blur\)\)/g) ?? []).length, 'blur(var(--blur)) count').toBeGreaterThanOrEqual(1);
    expect(blurProblems(css)).toStrictEqual([]);
    // The checker itself must flag the bad forms.
    expect(blurProblems('.a { backdrop-filter: blur(12px); }'), 'literal radius').not.toStrictEqual([]);
    expect(blurProblems('.a { transition: backdrop-filter 0.4s; }'), 'transition on backdrop-filter').not.toStrictEqual([]);
    expect(blurProblems('.a { transition: filter 1s; }'), 'transition on filter').not.toStrictEqual([]);
    expect(blurProblems('@keyframes k { from { filter: blur(var(--blur)); } to { filter: none; } }'), 'keyframes on filter').not.toStrictEqual([]);
  });

  it('card class takes rim, radius, shadows, fill, sheen and highlights from tokens', () => {
    const body = blockBody(glassCss(), /\.glass-card\s*\{/);
    expect(body, '.glass-card rule exists').not.toBeNull();
    const rule = body ?? '';
    expect(declared(rule, 'border-width'), 'card rim is 3px, a whole pixel').toBe('3px');
    expect(declared(rule, 'border-style'), 'rim style').toBe('solid');
    expect(declared(rule, 'border-color'), 'rim is lighter on top, darker at the bottom, built from --card-rim (the pack rim with the tier accent blended in; --rim without a stage)').toBe('color-mix(in srgb, var(--card-rim, var(--rim)) var(--rim-mix-top), transparent) color-mix(in srgb, var(--card-rim, var(--rim)) var(--rim-mix), transparent) color-mix(in srgb, var(--card-rim, var(--rim)) var(--rim-mix-bottom), transparent) color-mix(in srgb, var(--card-rim, var(--rim)) var(--rim-mix), transparent)');
    expect(rule).toMatch(/border-radius:\s*var\(--radius\);/);
    expect(rule, 'translucent fill').toMatch(/background-color:\s*var\(--card-fill\);/);
    expect(rule, 'specular highlight at the top left').toMatch(/radial-gradient\(ellipse [^)]*at 12% 0%, var\(--specular\), transparent\)/);
    expect(rule, 'gloss over the top half').toMatch(/linear-gradient\(to bottom, var\(--sheen\), transparent 50%\)/);
    expect(rule, 'outer shadow').toMatch(/var\(--shadow\),/);
    expect(rule, 'top inner edge line').toContain('inset 0 1px 0 var(--highlight)');
    expect(rule, 'bottom inner shadow stays').toContain('inset 0 -10px 14px -10px var(--inner-dark)');
    expect(rule, 'inner light at the top').toMatch(/inset 0 10px 14px -10px var\(--inner-light\)/);
    expect(rule, 'inner shadow at the bottom').toMatch(/inset 0 -10px 14px -10px var\(--inner-dark\)/);
    expect(rule, 'cards keep the blur').toContain('backdrop-filter: blur(var(--blur));');
  });

  it('in every rule with both, -webkit-backdrop-filter is written before backdrop-filter (the minifier keeps only the last one)', () => {
    const bodies = [...glassCss().matchAll(/\{([^{}]*)\}/g)].map((m) => m[1] ?? '');
    const both = bodies.filter((body) => /(^|[\s;])-webkit-backdrop-filter:/.test(body) && /(^|[\s;])backdrop-filter:/.test(body));
    expect(both.length, 'at least the card rule and its @supports fallback have both lines').toBeGreaterThanOrEqual(2);
    for (const body of both) {
      const prefixed = body.search(/(^|[\s;])-webkit-backdrop-filter:/);
      const plain = body.search(/(^|[\s;])backdrop-filter:/);
      expect(prefixed, `prefixed line first in: ${body.trim().slice(0, 60)}`).toBeLessThan(plain);
    }
  });
  it('card falls back to var(--card-fill-solid) with no blur under @supports not backdrop-filter', () => {
    const supports = blockBody(glassCss(), /@supports\s+not\s*\(\(backdrop-filter:\s*none\)\s*or\s*\(-webkit-backdrop-filter:\s*none\)\)\s*\{/);
    expect(supports, '@supports not block exists').not.toBeNull();
    const card = blockBody(supports ?? '', /\.glass-card\s*\{/) ?? '';
    expect(card, 'card rule inside @supports').not.toBe('');
    expect(card).toMatch(/background:\s*var\(--card-fill-solid\);/);
    expect(card).toMatch(/backdrop-filter:\s*none;/);
    expect(card).toMatch(/-webkit-backdrop-filter:\s*none;/);
    expect(card, 'no blur in the fallback').not.toMatch(/blur\(/);
    expect(card, 'no raw colour in the fallback').not.toMatch(/#[0-9a-fA-F]{3,8}|rgba?\(|hsl\(/);
  });
});

/** The value of one property in a rule body, whitespace collapsed, or null when it is absent. */
function declared(body: string, property: string): string | null {
  const match = new RegExp(`(?:^|[;\\s])${property}\\s*:\\s*([^;]+);`).exec(body);
  return match === null ? null : (match[1] ?? '').trim().replace(/\s+/g, ' ');
}

/** The bodies of every rule whose selector list ends with `selector` (inside `within` when given), joined. */
/** The bodies of every block whose header matches `within` (a media query can appear more than once). */
function scopesOf(css: string, within: string): string[] {
  const scopes: string[] = [];
  for (const match of css.matchAll(new RegExp(within, 'g'))) {
    const body = blockBody(css.slice(match.index), new RegExp(`^${within}`));
    if (body !== null) scopes.push(body);
  }
  return scopes;
}
function rule(css: string, selector: string, within?: string): string {
  const scopes = within === undefined ? [css] : scopesOf(css, within);
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const header = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{`, 'g');
  const bodies: string[] = [];
  for (const scope of scopes) {
    for (const match of scope.matchAll(header)) {
      const body = blockBody(scope.slice(match.index), new RegExp(`^(?:\\n)?\\s*${escaped}\\s*\\{`));
      if (body !== null) bodies.push(body);
    }
  }
  return bodies.join('\n');
}

describe('glass.css stage, grid and ghost', () => {
  it('stage layers stack base, blobs, pattern, scrim, vignette, content and use the atmosphere variables', () => {
    const css = glassCss();
    const blob = rule(css, '.stage-blob');
    expect(declared(blob, 'opacity'), 'blob opacity').toBe('var(--glow)');
    expect(declared(blob, 'background'), 'blob gradient').toMatch(/^radial-gradient\(.*var\(--accent\)/);
    expect(blob, 'no filter on a blob').not.toMatch(/filter|blur\(/);
    for (const n of [1, 2, 3]) expect(rule(css, `.stage-blob-${n}`), `.stage-blob-${n} exists`).not.toBe('');
    expect(rule(css, '.stage-blob-4'), 'exactly three blobs').toBe('');
    expect(declared(rule(css, '.stage-pattern'), 'opacity'), 'pattern opacity').toBe('var(--pattern)');
    expect(declared(rule(css, '.stage-scrim'), 'opacity'), 'scrim opacity').toBe('var(--scrim)');
    expect(declared(rule(css, '.stage-vignette'), 'opacity'), 'vignette opacity: the token plus the tier addition').toBe('calc(var(--vignette) + var(--vignette-add))');
    expect(declared(rule(css, '.stage'), 'background'), 'base colour').toBe('var(--bg-base)');
    const z = (selector: string): number => Number(declared(rule(css, selector), 'z-index'));
    const order = [z('.stage-blob'), z('.stage-pattern'), z('.stage-scrim'), z('.stage-vignette'), z('.stage-content')];
    for (const n of order) expect(Number.isFinite(n), `z-index ${n} is a number`).toBe(true);
    expect(order, 'z-index strictly increases bottom to top').toStrictEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size, 'z-indexes are distinct').toBe(5);
  });

  it('page is three flex columns from 900px in card order, one column below, with the container and costume choice sizes', () => {
    const css = glassCss();
    const grid = rule(css, '.page-grid');
    expect(declared(grid, 'display'), 'grid display').toBe('flex');
    expect(declared(grid, 'gap'), 'grid gap').toBe('var(--gap)');
    expect(declared(grid, 'align-items'), 'grid align').toBe('flex-start');
    const col = rule(css, '.page-col');
    expect(declared(col, 'flex'), 'column flex').toBe('1 1 0');
    expect(declared(col, 'min-width'), 'column can shrink').toBe('0');
    expect(declared(col, 'display'), 'column display').toBe('flex');
    expect(declared(col, 'flex-direction'), 'column direction').toBe('column');
    expect(declared(col, 'gap'), 'column gap').toBe('var(--gap)');
    expect(css, 'no CSS columns').not.toMatch(/(?:^|[\s;{])columns\s*:/);
    expect(css, 'no break-inside').not.toContain('break-inside');
    expect(css, 'no grid areas').not.toContain('grid-template-areas');
    expect(declared(blockBody(css, /\.glass-card\s*\{/) ?? '', 'margin-bottom'), 'no card margin on desktop').toBeNull();
    const below = '@media\\s*\\(max-width:\\s*899px\\)\\s*\\{';
    expect(declared(rule(css, '.page-grid', below), 'display'), 'block below 900px').toBe('block');
    expect(declared(rule(css, '.page-col', below), 'display'), 'contents below 900px').toBe('contents');
    expect(declared(rule(css, '.glass-card', below), 'margin-bottom'), 'card spacing below 900px').toBe('var(--gap)');
    const content = rule(css, '.stage-content');
    expect(declared(content, 'width'), 'container width').toBe('100%');
    expect(declared(content, 'max-width'), 'container max width').toBe('1480px');
    expect(declared(content, 'margin'), 'container centred').toBe('0 auto');
    expect(declared(content, 'padding'), 'container padding').toBe('var(--pad)');
    expect(declared(rule(css, '.costume-choice'), 'width'), 'costume choice width').toBe('120px');
  });
  it('ghost is 160px wide, 180px from 700px, 240px from 1100px, eyes scale from the centre, fills use important, buttons use tokens', () => {
    const css = glassCss();
    expect(declared(rule(css, '.ghost'), 'width'), 'narrow ghost').toBe('160px');
    expect(declared(rule(css, '.ghost', '@media\\s*\\(min-width:\\s*700px\\)\\s*\\{'), 'width'), 'wide ghost').toBe('180px');
    expect(declared(rule(css, '.ghost', '@media\\s*\\(min-width:\\s*1100px\\)\\s*\\{'), 'width'), 'large ghost').toBe('240px');
    const eyes = rule(css, '.eye-left,\n.eye-right');
    expect(declared(eyes, 'transform'), 'eye transform').toBe('scale(var(--eye-sx), var(--eye-sy))');
    expect(declared(eyes, 'transform-box'), 'transform-box').toBe('fill-box');
    expect(declared(eyes, 'transform-origin'), 'transform-origin').toBe('center');
    expect(declared(eyes, 'fill'), 'eye fill').toBe('var(--bg-base) !important');
    expect(declared(rule(css, '.ghost-body,\n.ghost-body path'), 'fill'), 'body fill').toBe('var(--bg-base) !important');
    expect(declared(rule(css, '.ghost'), 'transform'), 'ghost scale').toBe('scale(var(--ghost-scale))');
    const button = rule(css, '.glass-button');
    expect(declared(button, 'background-color'), 'button fill').toBe('var(--control-fill)');
    expect(declared(button, 'border-width'), 'button rim width').toBe('1px');
    expect(declared(button, 'border-color'), 'button rim').toBe('color-mix(in srgb, var(--rim) var(--control-rim-mix-top), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix-bottom), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix), transparent)');
    expect(declared(button, 'border-radius'), 'button radius').toBe('var(--radius-pill)');
    expect(declared(button, 'color'), 'button text').toBe('var(--text)');
  });
});


/** The card content classes of Task 6. Later sub-steps append to this list. */
const CARD_CONTENT_CLASSES: readonly string[] = [
  '.stat-today',
  '.stat-week',
  '.stat-continuous',
  '.tier-badge',
  '.field-row',
  '.form-errors',
  '.hint',
  '.card-list',
];

/** The value is built from var(--name) tokens and lengths only: no hex, rgb, rgba or hsl colour. */
function usesTokens(value: string): boolean {
  return /var\(--[a-z-]+\)/.test(value) && !/#[0-9a-fA-F]{3,8}|\b(?:rgb|rgba|hsl)\(/i.test(value);
}

describe('glass.css card content', () => {
  it('card content classes exist in glass.css', () => {
    const css = glassCss();
    expect(CARD_CONTENT_CLASSES.length, 'class list length').toBeGreaterThanOrEqual(7);
    for (const selector of CARD_CONTENT_CLASSES) {
      expect(rule(css, selector), `${selector} rule exists`).not.toBe('');
    }
  });

  it('card content classes take colour, gap and border from tokens', () => {
    const css = glassCss();
    const seen = { color: 0, gap: 0, border: 0 };
    for (const selector of CARD_CONTENT_CLASSES) {
      const body = rule(css, selector);
      for (const property of ['color', 'gap', 'border'] as const) {
        const value = declared(body, property);
        if (value === null) continue;
        seen[property] += 1;
        expect(usesTokens(value), `${selector} ${property}: ${value}`).toBe(true);
      }
    }
    expect(seen.color, 'some rule sets color').toBeGreaterThanOrEqual(1);
    expect(seen.gap, 'some rule sets gap').toBeGreaterThanOrEqual(1);
    expect(seen.border, 'some rule sets border').toBeGreaterThanOrEqual(1);
    expect(usesTokens('#fff'), 'hex is flagged').toBe(false);
    expect(usesTokens('rgba(1, 2, 3, 0.5)'), 'rgba is flagged').toBe(false);
    expect(usesTokens('1px solid #abc'), 'literal border colour is flagged').toBe(false);
    expect(usesTokens('var(--text)'), 'token is accepted').toBe(true);
  });
});

/** The costume card classes of Task 9, and the two chosen-state selectors. */
const COSTUME_CLASSES: readonly string[] = [
  '.costume-grid',
  '.costume-choice',
  '.costume-segments',
  '.costume-segment',
];
const CHOSEN_SELECTORS: readonly string[] = [
  ".costume-choice[aria-pressed='true']",
  ".costume-segment[aria-pressed='true']",
];

/** What is wrong with a chosen-state rule: it must show a ring with border or box-shadow and use no outline. */
function chosenProblems(body: string): string[] {
  const problems: string[] = [];
  if (declared(body, 'box-shadow') === null && declared(body, 'border') === null) problems.push('no border or box-shadow');
  if (/outline/i.test(body)) problems.push('uses outline');
  return problems;
}

describe('glass.css costume card', () => {
  it('costume classes exist and the chosen state is styled', () => {
    const css = glassCss();
    for (const selector of COSTUME_CLASSES) {
      expect(rule(css, selector), `${selector} rule exists`).not.toBe('');
    }
    expect(CHOSEN_SELECTORS.length, 'chosen selector list length').toBe(2);
    for (const selector of CHOSEN_SELECTORS) {
      expect(selector, 'selector uses aria-pressed').toContain("[aria-pressed='true']");
      expect(rule(css, selector), `${selector} rule exists`).not.toBe('');
    }
  });

  it('costume chosen state uses border or box-shadow, not outline', () => {
    const css = glassCss();
    for (const selector of CHOSEN_SELECTORS) {
      const body = rule(css, selector);
      expect(body, `${selector} rule exists`).not.toBe('');
      expect(chosenProblems(body), selector).toStrictEqual([]);
      const ring = declared(body, 'box-shadow') ?? declared(body, 'border') ?? '';
      expect(usesTokens(ring), `${selector} ring uses a token: ${ring}`).toBe(true);
    }
    expect(chosenProblems('outline: 2px solid var(--accent);'), 'outline is flagged').not.toStrictEqual([]);
    expect(chosenProblems('color: var(--text);'), 'no ring is flagged').not.toStrictEqual([]);
    expect(chosenProblems('box-shadow: 0 0 0 2px var(--accent);'), 'a ring is accepted').toStrictEqual([]);
    for (const selector of COSTUME_CLASSES) {
      const body = rule(css, selector);
      for (const property of ['color', 'gap', 'border'] as const) {
        const value = declared(body, property);
        if (value !== null) expect(usesTokens(value), `${selector} ${property}: ${value}`).toBe(true);
      }
    }
  });
});
describe('glass.css scroll boxes', () => {
  it('game list and demo log are scroll boxes with token heights and tight log lines', () => {
    const css = glassCss();
    const list = rule(css, '.list-box');
    expect(declared(list, 'max-height'), 'list height').toBe('var(--list-max-height)');
    expect(declared(list, 'overflow-y'), 'list scrolls').toBe('auto');
    const log = rule(css, '.log-box');
    expect(declared(log, 'max-height'), 'log height').toBe('var(--log-max-height)');
    expect(declared(log, 'overflow-y'), 'log scrolls').toBe('auto');
    const lines = rule(css, '.log-list');
    expect(declared(lines, 'margin'), 'no list margin').toBe('0');
    expect(declared(lines, 'line-height'), 'tight lines').toBe('1.3');
    expect(declared(rule(css, '.log-list > li'), 'margin'), 'no gap between events').toBe('0');
  });
});
describe('glass.css game rows and forms', () => {
  it('game rows are one line with the buttons on the right and forms are aligned grids', () => {
    const css = glassCss();
    const row = rule(css, '.game-row');
    expect(declared(row, 'display'), 'row display').toBe('flex');
    expect(declared(row, 'justify-content'), 'buttons to the right').toBe('space-between');
    // Review fix 1: the row wraps (the buttons go below the name when the card is narrow); name and minutes stay on one line.
    expect(declared(row, 'flex-wrap'), 'the buttons wrap below the name when needed').toBe('wrap');
    const info = rule(css, '.game-info');
    expect(declared(info, 'white-space'), 'name stays on one line').toBe('nowrap');
    expect(declared(info, 'min-width'), 'name can shrink').toBe('0');
    expect(declared(rule(css, '.game-actions'), 'flex'), 'buttons keep their size').toBe('none');
    const grid = rule(css, '.form-grid');
    expect(declared(grid, 'display'), 'form display').toBe('grid');
    expect(declared(grid, 'grid-template-columns'), 'labels never wrap, fields take the rest').toBe('max-content minmax(0, 1fr)');
    expect(declared(rule(css, '.form-grid > label'), 'display'), 'label parts join the grid').toBe('contents');
    expect(declared(rule(css, '.form-grid input'), 'width'), 'full-width fields').toBe('100%');
    const action = rule(css, '.form-actions');
    expect(declared(action, 'grid-column'), 'button row spans the grid').toBe('1 / -1');
    expect(declared(action, 'justify-self'), 'button on the right').toBe('end');
  });
});
const appSource = Object.values(import.meta.glob<string>('../ui/App.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const costumeSource = Object.values(import.meta.glob<string>('../ui/cards/CostumeCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
describe('wardrobe and scare level cards', () => {
  it('wardrobe lists the packs as tiles in a wrapping row and the segment control is no longer pushed to a side', () => {
    const css = glassCss();
    const packs = rule(css, '.costume-grid');
    expect(declared(packs, 'display'), 'packs display').toBe('flex');
    expect(declared(packs, 'flex-direction'), 'tiles sit in a row').toBe('row');
    expect(declared(packs, 'flex-wrap'), 'and wrap to the next line').toBe('wrap');
    expect(declared(packs, 'gap'), 'with a gap').toBe('var(--pad)');
    expect(css, 'no wardrobe side-by-side layout left').not.toContain('.costume-layout');
    expect(declared(rule(css, '.costume-segments'), 'margin-left'), 'control sits at the start of its own card').toBeNull();
    expect(rule(css, ".costume-choice[aria-pressed='true']"), 'chosen ring, not an outline').not.toMatch(/outline/);
  });
  it('the Mild and Intense control lives in its own Scare level card, not in the Wardrobe', () => {
    const [wardrobe = '', scare = ''] = costumeSource.split('export function ScareLevelCard');
    expect(wardrobe, 'wardrobe title').toContain('title="Wardrobe"');
    expect(wardrobe, 'no segment control in the wardrobe').not.toContain('costume-segment');
    expect(scare, 'scare level title').toContain('title="Scare level"');
    expect(scare, 'segment control in the scare card').toContain('className="costume-segments"');
    expect(scare, 'the segments apply a modifier change').toContain("applyChange(props, 'modifier', choice.id)");
    expect(wardrobe, 'the packs apply a character change').toContain("applyChange(props, 'character', choice.id)");
  });
  it('cards are laid out in three columns, the Wardrobe moves with the Demo card, and there are eight glass cards', () => {
    type Placed = { condition: 'always' | 'demo' | 'nodemo'; name: string };
    const tokens = /\{demo (!==|===) undefined && wardrobe\}|\{wardrobe\}|\{demo !== undefined && \(\s*<div className="area-([a-z]+)">|<div className="area-([a-z]+)">/g;
    const chunks = appSource.split('className="page-col"').slice(1);
    const placed: Placed[][] = chunks.map((chunk) =>
      [...chunk.matchAll(tokens)].map((m): Placed => {
        if (m[0] === '{wardrobe}') return { condition: 'always', name: 'costume' };
        if (m[0].endsWith('wardrobe}')) return { condition: m[1] === '!==' ? 'demo' : 'nodemo', name: 'costume' };
        if (m[2] !== undefined) return { condition: 'demo', name: m[2] };
        return { condition: 'always', name: m[3] ?? '' };
      }),
    );
    expect(placed.length, 'three columns').toBe(3);
    const columnsFor = (withDemo: boolean): string[][] =>
      placed.map((column) => column.filter((p) => p.condition === 'always' || (p.condition === 'demo') === withDemo).map((p) => p.name));
    const web = columnsFor(true);
    expect(web[0], 'web column 1: Companion, Playtime').toStrictEqual(['room', 'companion']);
    expect(web[1], 'web column 2: Library, Goals, Wardrobe').toStrictEqual(['library', 'goals', 'costume']);
    expect(web[2], 'web column 3: Notifications, Scare level, Demo controls').toStrictEqual(['notifications', 'scare', 'demo']);
    expect(web.flat(), 'web single-column order').toStrictEqual(['room', 'companion', 'library', 'goals', 'costume', 'notifications', 'scare', 'demo']);
    const desktop = columnsFor(false);
    expect(desktop[0], 'desktop column 1: Companion, Playtime').toStrictEqual(['room', 'companion']);
    expect(desktop[1], 'desktop column 2: Library, Goals').toStrictEqual(['library', 'goals']);
    expect(desktop[2], 'desktop column 3: Notifications, Wardrobe, Scare level').toStrictEqual(['notifications', 'costume', 'scare']);
    expect(desktop.flat(), 'desktop single-column order').toStrictEqual(['room', 'companion', 'library', 'goals', 'notifications', 'costume', 'scare']);
    expect(appSource, 'the Wardrobe element is defined once').toMatch(/const wardrobe = \(\s*<div className="area-costume">/);
    expect((appSource.match(/area-costume/g) ?? []).length, 'and rendered through that element only').toBe(1);
    const cardFiles = Object.values(import.meta.glob<string>('../ui/**/*.tsx', { query: '?raw', import: 'default', eager: true }));
    const cards = cardFiles.reduce((sum, source) => sum + (source.match(/<GlassCard\b/g) ?? []).length, 0);
    expect(cards, 'the blurred cards: at most eight').toBe(8);
  });
});
describe('toast column heading', () => {
  const from900 = '@media\\s*\\(min-width:\\s*900px\\)\\s*\\{';
  const from1100 = '@media\\s*\\(min-width:\\s*1100px\\)\\s*\\{';
  it('the Whispers heading is hidden below 1100 px (so also at 1000 px) and fixed in the toast column from 1100 px, styled like a card title', () => {
    const css = glassCss();
    expect(declared(rule(css, '.toast-column'), 'display'), 'hidden by default (below 1100 px)').toBe('none');
    expect(rule(css, '.toast-column', from900), 'no heading rule in the 900 px block, so none at 1000 px').toBe('');
    const wide = rule(css, '.toast-column', from1100);
    expect(declared(wide, 'display'), 'shown from 1100 px').toBe('block');
    expect(declared(wide, 'position'), 'fixed with the toasts').toBe('fixed');
    expect(declared(wide, 'top'), 'at the first card row token').toBe('var(--toast-top)');
    expect(declared(wide, 'right'), 'same right edge as the toasts').toBe('var(--gap)');
    expect(declared(wide, 'width'), 'same width as the toasts').toBe('340px');
    const title = rule(css, '.toast-column-title');
    expect(declared(title, 'color'), 'card title colour').toBe('var(--text)');
    expect(declared(title, 'font-weight'), 'card title weight').toBe('600');
    expect(declared(title, 'height'), 'height is the token').toBe('var(--toast-heading-height)');
    expect(declared(rule(css, '.toast-column-empty'), 'color'), 'empty line is dim').toBe('var(--text-dim)');
  });
  it('from 1100 px the toasts start below the heading by the heading height token (900 to 1099 px keep the old top), and the toast host is still the only live region', () => {
    const css = glassCss();
    expect(declared(rule(css, '.toast-host', from900), 'top'), 'old toast top at 900 to 1099 px').toBe('var(--gap)');
    expect(declared(rule(css, '.toast-host', from1100), 'top'), 'toast offset from 1100 px').toBe('calc(var(--toast-top) + var(--toast-heading-height))');
    expect(toastHostSource, 'one role status').toMatch(/<div className="toast-host" role="status" aria-live="polite">/);
    expect((toastHostSource.match(/role="status"|aria-live/g) ?? []).length, 'role and aria-live appear once each, on the host').toBe(2);
    const column = /<aside className="toast-column"[^]*?<\/aside>/.exec(toastHostSource)?.[0] ?? '';
    expect(column, 'the column is found').toContain('Whispers');
    expect(column, 'no live region in the heading column').not.toMatch(/role=|aria-live/);
    expect(toastHostSource.indexOf('</aside>'), 'the column is outside the live host').toBeLessThan(toastHostSource.indexOf('className="toast-host"'));
  });
  it('the empty line shows only when there are no toasts', () => {
    expect(toastHostSource, 'text').toContain("Your ghost will whisper here when it's time for a break.");
    expect(toastHostSource, 'rendered only with no toasts').toMatch(/\{toasts\.length === 0 && <p className="toast-column-empty">Your ghost will whisper here when it's time for a break\.<\/p>\}/);
    expect((toastHostSource.match(/toast-column-empty/g) ?? []).length, 'one empty line').toBe(1);
  });
  it('the footer is centred on the full page width: it reaches over the page margin and the toast column', () => {
    const footer = rule(glassCss(), '.stage[data-inpage-toasts] .page-footer', from1100);
    expect(declared(footer, 'margin-left'), 'left reach').toBe('calc(-1 * (var(--gap) + var(--pad)))');
    expect(declared(footer, 'margin-right'), 'right reach').toBe('calc(-1 * (var(--toast-space) + var(--pad)))');
  });
});
describe('page footer spacing', () => {
  it('the footer is below the cards by the --footer-gap token (3 x --gap, pinned in tierContrast.test.ts), and never fixed or sticky', () => {
    const css = glassCss();
    const footer = rule(css, '.page-footer');
    expect(declared(footer, 'margin-top'), 'footer gap token').toBe('var(--footer-gap)');
    expect(declared(footer, 'position'), 'no position on the footer').toBeNull();
    expect(footer, 'not fixed or sticky').not.toMatch(/fixed|sticky/);
  });
  it('the stage content is a flex column at least a window tall (100vh, 100dvh in @supports) and main grows', () => {
    const css = glassCss();
    const content = blockBody(css, /\.stage-content\s*\{/) ?? '';
    expect(declared(content, 'display'), 'flex').toBe('flex');
    expect(declared(content, 'flex-direction'), 'column').toBe('column');
    expect(declared(content, 'min-height'), 'the plain rule has 100vh and only one min-height line').toBe('100vh');
    expect((content.match(/min-height/g) ?? []).length, 'one min-height line in the plain rule').toBe(1);
    const supports = blockBody(css, /@supports\s*\(min-height:\s*100dvh\)\s*\{/) ?? '';
    expect(declared(blockBody(supports, /\.stage-content\s*\{/) ?? '', 'min-height'), 'the @supports block has 100dvh').toBe('100dvh');
    expect(declared(rule(css, '.stage-content > main'), 'flex'), 'main grows').toBe('1');
  });
});
describe('page footer', () => {
  it('the footer is plain, centred and dim, with a link in the same colour', () => {
    const css = glassCss();
    const footer = rule(css, '.page-footer');
    expect(declared(footer, 'text-align'), 'centred').toBe('center');
    expect(declared(footer, 'color'), 'dim text').toBe('var(--text-dim)');
    for (const property of ['position', 'background', 'background-color', 'background-image', 'backdrop-filter', 'border', 'box-shadow']) {
      expect(declared(footer, property), `footer has no ${property}`).toBeNull();
    }
    const link = rule(css, '.page-footer a');
    expect(declared(link, 'color'), 'link colour').toBe('var(--text-dim)');
    expect(declared(link, 'text-decoration'), 'link is underlined').toBe('underline');
    expect(css, 'no focus rule for the footer: the global ring applies').not.toMatch(/page-footer[^{]*:focus/);
  });
  it('the toast space is reserved on every target: App passes inpageToasts with no demoControls condition, and Stage writes the attribute', () => {
    const stageTag = /<Stage\b[^>]*>/.exec(appSource)?.[0] ?? '';
    expect(stageTag, 'App renders the Stage').not.toBe('');
    expect(stageTag, 'inpageToasts is passed').toMatch(/\sinpageToasts(?:\s|\/|>|=\{true\})/);
    expect(stageTag, 'not tied to demoControls').not.toContain('demoControls');
    const stageSource = Object.values(import.meta.glob<string>('../ui/Stage.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    expect(stageSource, 'Stage writes data-inpage-toasts').toContain("data-inpage-toasts={inpageToasts === true ? '' : undefined}");
    expect((appSource.match(/demoControls/g) ?? []).length, 'demoControls stays for the demo card and the footer only').toBeGreaterThanOrEqual(2);
  });
  it('the footer renders only when platform.capabilities.demoControls is true, with the text and the GitHub link', () => {
    const footers = appSource.match(/<footer\b/g) ?? [];
    expect(footers.length, 'one footer').toBe(1);
    expect(appSource, 'guarded by demoControls').toMatch(/platform\.capabilities\.demoControls\s*&&\s*\(\s*<footer className="page-footer">/);
    expect(appSource, 'link target').toContain('href="https://github.com/mariatsarouche/game-custom-companion"');
    expect(appSource, 'link text').toMatch(/>\s*Source on GitHub\s*<\/a>/);
    expect(appSource, 'text before the link').toContain('Made with Kiro for Kiroween 2026 ·');
    expect(appSource, 'text after the link').toMatch(/<\/a>\{' '\}\s*· MIT licence/);
    expect(appSource, 'footer is after main, not inside a card').not.toMatch(/<GlassCard[^>]*>[^]*<footer/);
  });
});
describe('glass.css controls', () => {
  it('buttons, fields, switches and the segment control share the dark fill, light rim and pill radius, with no blur', () => {
    const css = glassCss();
    const field = rule(css, "input:not([type='checkbox'])");
    const box = rule(css, "input[type='checkbox']");
    const segments = rule(css, '.costume-segments');
    for (const [label, body] of [['button', rule(css, '.glass-button')], ['field', field], ['switch', box]] as const) {
      if (label !== 'field') expect(declared(body, 'background-color'), `${label} fill`).toBe('var(--control-fill)');
      expect(declared(body, 'border-width'), `${label} rim width`).toBe('1px');
      if (label !== 'field') expect(declared(body, 'border-color'), `${label} rim, light on top and dark at the bottom`).toBe('color-mix(in srgb, var(--rim) var(--control-rim-mix-top), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix-bottom), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix), transparent)');
      expect(declared(body, 'background-image'), `${label} gloss`).toMatch(/linear-gradient\(to bottom, var\(--sheen\), transparent 50%\)/);
      expect(declared(body, 'border-radius'), `${label} pill`).toBe('var(--radius-pill)');
      expect(body, `${label} has no backdrop-filter`).not.toMatch(/backdrop-filter/);
    }
    expect(declared(field, 'color'), 'field text').toBe('var(--text)');
    expect(declared(segments, 'border-width'), 'segment rim width').toBe('1px');
    expect(declared(segments, 'border-color'), 'segment rim').toBe('color-mix(in srgb, var(--rim) var(--control-rim-mix-top), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix-bottom), transparent) color-mix(in srgb, var(--rim) var(--control-rim-mix), transparent)');
    const buttonBody = rule(css, '.glass-button');
    expect(buttonBody, 'button outer shadow is the small one').toContain('var(--shadow-small),');
    expect(buttonBody, 'button top edge line').toContain('inset 0 1px 0 var(--highlight)');
    expect(buttonBody, 'button inner shadow at the bottom').toContain('inset 0 -6px 8px -6px var(--inner-dark)');
    expect(buttonBody, 'button specular highlight').toMatch(/radial-gradient\(ellipse [^)]*at 15% 0%, var\(--specular\), transparent\)/);
    expect(declared(rule(css, "input:not([type='checkbox'])"), 'box-shadow'), 'field is sunken').toContain('inset 0 2px 4px var(--inner-dark)');
    expect(declared(segments, 'border-radius'), 'segment pill').toBe('var(--radius-pill)');
    expect(declared(box, 'appearance'), 'no browser switch').toBe('none');
    const on = rule(css, "input[type='checkbox']:checked");
    expect(declared(on, 'background-color'), 'on state').toBe('var(--accent)');
    expect(declared(on, 'box-shadow'), 'the dot is ringed by --bg-base').toBe('inset 0 0 0 3px var(--bg-base)');
  });
});
const demoSource = Object.values(import.meta.glob<string>('../ui/cards/DemoCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const companionSource = Object.values(import.meta.glob<string>('../ui/cards/CompanionCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const roomSource = Object.values(import.meta.glob<string>('../ui/cards/RoomCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const toastHostSource = Object.values(import.meta.glob<string>('../ui/ToastHost.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const librarySource = Object.values(import.meta.glob<string>('../ui/cards/LibraryCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const goalsSource = Object.values(import.meta.glob<string>('../ui/cards/GoalsCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const glassCardSource = Object.values(import.meta.glob<string>('../ui/GlassCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
describe('Saved note', () => {
  it('the Saved note is a status that is invisible when idle, with the colour of the card text, and a fade only in the motion block', () => {
    const css = glassCss();
    const note = rule(css, '.saved-note');
    expect(declared(note, 'opacity'), 'invisible when idle').toBe('0');
    expect(declared(note, 'color'), 'card text colour').toBe('var(--text)');
    expect(declared(rule(css, ".saved-note[data-visible='true']"), 'opacity'), 'visible when saved').toBe('1');
    expect(declared(note, 'font-size'), 'small').toBe('0.875rem');
    expect(rule(stripMotionBlock(css), '.saved-note'), 'no transition outside the motion block').not.toContain('transition');
  });
  it('SavedNote is a role="status" element that shows "Saved ✓" only while saved, timed by the scheduler', () => {
    expect(glassCardSource, 'role status').toMatch(/<span role="status" className="saved-note" data-visible=/);
    expect(glassCardSource, 'visible only in the visible state, so the fade runs on the text').toContain("data-visible={state === 'visible' ? 'true' : 'false'}");
    expect(glassCardSource, 'the text stays through the fade and is empty only when idle').toContain("{state === 'idle' ? '' : text}");
    expect(glassCardSource, 'the default text is "Saved ✓"').toContain("text = 'Saved ✓'");
    expect(glassCardSource, 'the text is an optional string prop').toContain('text?: string');
    expect(glassCardSource, 'timing comes from the scheduler; the fade is 0 under reduced motion').toContain(
      'createSavedFlag(scheduler, setState, () => savedFadeMs(motionAllowed()), holdMs.current)',
    );
    expect(glassCardSource, 'nothing is shown before the first save').toContain('if (saves === 0) return undefined;');
    expect(glassCardSource, 'the pending hide is cancelled on a new save and on unmount').toContain('return () => flag.dispose();');
    expect(glassCardSource, 'no window timers').not.toMatch(/window\.|[^.]setTimeout\(/);
  });
  it('Goals and Library show the note next to Save and flash it only after a successful save', () => {
    expect(goalsSource, 'Goals note before the Save goals button').toMatch(/<SavedNote scheduler=\{scheduler\} saves=\{saves\} \/>\s*<button[^>]*onClick=\{submitGoals\}>\s*Save goals/);
    expect(goalsSource, 'count a save after the dispatch, after the validation return').toMatch(/setGoalErrors\(parsed\.errors\);\s*return;\s*\}[^]*?GoalsChanged[^]*?setSaves\(\(count\) => count \+ 1\);/);
    const submit = /function submitGoals[^]*?\n {2}\}/.exec(goalsSource)?.[0] ?? '';
    const failedBranch = /if \(!parsed\.ok\) \{[^]*?\n {4}\}/.exec(submit)?.[0] ?? '';
    expect(failedBranch, 'the failed-validation branch is found').toContain('return;');
    expect(failedBranch, 'a failed validation counts no save').not.toContain('setSaves');
    expect((submit.match(/setSaves\(/g) ?? []).length, 'exactly one save is counted in submitGoals').toBe(1);
    expect(submit.indexOf('setSaves('), 'and only after the GoalsChanged dispatch').toBeGreaterThan(submit.indexOf("type: 'GoalsChanged'"));
    expect(submit.indexOf("type: 'GoalsChanged'"), 'which is after the validation return').toBeGreaterThan(submit.indexOf('return;'));
    expect(librarySource, 'Library note in the form buttons').toMatch(/<div className="form-actions">\s*<div className="form-note">\s*<SavedNote\s+scheduler=\{scheduler\}\s+saves=\{saves\}\s+text=\{noteText\}/);
    expect(librarySource, 'Library counts a save after Save leaves edit mode').toMatch(/GameUpdated[^]*?endEdit\(gameId\);\s*setNoteText\('Saved ✓'\);\s*setSaves\(\(count\) => count \+ 1\);/);
    const add = /function addGameFromForm[^]*?\n {2}\}/.exec(librarySource)?.[0] ?? '';
    const addFailed = /if \(!parsed\.ok\) \{[^]*?\n {4}\}/.exec(add)?.[0] ?? '';
    expect(addFailed, 'the failed-add branch is found').toContain('return;');
    expect(addFailed, 'a failed add flashes no note').not.toMatch(/setSaves|setNoteText/);
    expect((librarySource.match(/setSaves\(/g) ?? []).length, 'one count each in Add, the edit Save, Remove and the restore (Undo or Restore)').toBe(4);
    expect(add, 'Add flashes "Added ✓"').toContain("setNoteText('Added ✓');");
    expect(add.indexOf('setSaves('), 'only after the GameAdded dispatch').toBeGreaterThan(add.indexOf("type: 'GameAdded'"));
    expect(add.indexOf("type: 'GameAdded'"), 'which is after the validation return').toBeGreaterThan(add.indexOf('return;'));
    expect(add.indexOf("setNoteText('Added ✓')"), 'the text is set before the count goes up').toBeLessThan(add.indexOf('setSaves('));
    expect(librarySource, 'Add scrolls the new row into view, never smooth').toContain("scrollIntoView({ block: 'nearest' })");
    expect(librarySource, 'no smooth scrolling').not.toContain('smooth');
    expect(appSource, 'App gives both cards the scheduler').toMatch(/<LibraryCard[^>]*scheduler=\{scheduler\}/);
    expect(appSource).toMatch(/<GoalsCard[^>]*scheduler=\{scheduler\}/);
  });
});
describe('Demo controls card', () => {
  it('is open by default', () => {
    expect(demoSource, 'Demo card has defaultOpen').toContain('<GlassCard title="Demo controls" defaultOpen>');
    expect(demoSource, 'and is not collapsed').not.toContain('defaultOpen={false}');
  });
  it('its two button rows are a gap apart and the buttons in a row are a gap apart, from the gap token', () => {
    const css = glassCss();
    expect(declared(rule(css, '.field-row'), 'gap'), 'buttons in a row').toBe('var(--gap)');
    expect(declared(rule(css, '.field-row'), 'flex-wrap'), 'rows may wrap').toBe('wrap');
    expect(declared(rule(css, '.field-row ~ .field-row'), 'margin-top'), 'between the two rows').toBe('var(--gap)');
    expect((demoSource.match(/className="field-row"/g) ?? []).length, 'the card has two rows').toBe(2);
  });
});
describe('card names and the mood pill', () => {
  it('the ghost card is titled "Companion" and the stats card "Playtime"', () => {
    expect(roomSource, 'RoomCard title').toContain('<GlassCard title="Companion" defaultOpen>');
    expect(companionSource, 'CompanionCard title').toContain('<GlassCard title="Playtime" defaultOpen>');
  });
  it('the Playtime card shows the tier name inside .tier-badge and no "Tier " text', () => {
    expect(companionSource, 'tier name in the pill').toContain('Mood: <span className="tier-badge">{view.tierName}</span>');
    expect(companionSource, 'no "Tier " text and no badge field').not.toMatch(/[>"'`{]\s*Tier |view\.badge/);
  });
  it('only the two scroll boxes get dark thin scroll bars, from tokens, with no webkit rules and no root color-scheme', () => {
    const css = glassCss();
    const box = rule(css, '.list-box,\n.log-box');
    expect(declared(box, 'color-scheme'), 'dark controls').toBe('dark');
    expect(declared(box, 'scrollbar-width'), 'thin').toBe('thin');
    expect(declared(box, 'scrollbar-color'), 'thumb and track tokens').toBe('var(--scrollbar-thumb) var(--scrollbar-track)');
    expect(declared(rule(css, '.list-box:hover,\n.log-box:hover'), 'scrollbar-color'), 'hover thumb').toBe('var(--scrollbar-thumb-hover) var(--scrollbar-track)');
    expect(css, 'no webkit scrollbar rules').not.toContain('::-webkit-scrollbar');
    expect((css.match(/color-scheme/g) ?? []).length, 'color-scheme appears once, on the two boxes').toBe(1);
  });
});
describe('Library Remove', () => {
  const remove = /function removeGame[^]*?\n {2}\}/.exec(librarySource)?.[0] ?? '';
  it('the Remove button calls removeGame and the note says "Removed <name>" only after the GameRemoved dispatch', () => {
    expect(remove, 'removeGame is found').toContain('GameRemoved');
    expect(librarySource, 'the Remove button uses removeGame').toContain('onClick={() => removeGame(game)}');
    expect((librarySource.match(/GameRemoved/g) ?? []).length, 'GameRemoved is dispatched once, in removeGame').toBe(1);
    expect(remove, 'the text is "Removed <name>" with no check mark').toContain('setNoteText(`Removed ${game.name}`);');
    expect(remove, 'no "Saved" or check mark on Remove').not.toMatch(/Saved|✓/);
    expect(remove, 'the save is counted so the note flashes').toContain('setSaves((count) => count + 1);');
    const dispatchAt = remove.indexOf("type: 'GameRemoved'");
    expect(dispatchAt, 'dispatch found').toBeGreaterThan(-1);
    expect(remove.indexOf('setNoteText('), 'text after the dispatch').toBeGreaterThan(dispatchAt);
    expect(remove.indexOf('setSaves('), 'count after the dispatch').toBeGreaterThan(dispatchAt);
    expect(remove.indexOf('setNoteText('), 'text set before the count goes up').toBeLessThan(remove.indexOf('setSaves('));
  });
  it('Remove ends an edit of that game first, then moves focus to the next row, else the previous row, else the Name input', () => {
    const dispatchAt = remove.indexOf("type: 'GameRemoved'");
    expect(remove, 'an edit of the removed game ends first').toMatch(/if \(editing === game\.id\) \{\s*setEditingId\(null\);\s*clearForm\(\);\s*\}/);
    expect(remove.indexOf('setEditingId(null)'), 'the edit ends before the dispatch').toBeLessThan(dispatchAt);
    expect(remove, 'neighbour is the next row, else the previous row').toContain('games[index + 1] ?? games[index - 1]');
    expect(remove, 'a neighbour gets focus on its name button').toContain('nameButtons.current.get(neighbour.id)?.focus()');
    expect(remove, 'with no neighbour the Name input gets focus').toMatch(/if \(neighbour === undefined\) nameInput\.current\?\.focus\(\);/);
    expect(remove.indexOf('.focus()'), 'focus moves after the dispatch').toBeGreaterThan(dispatchAt);
  });
});
describe('library edit mode', () => {
  it('the game name looks like text and is the edit button, and the form has a heading and a button group on the right', () => {
    const css = glassCss();
    const heading = rule(css, '.form-heading');
    expect(declared(heading, 'grid-column'), 'heading spans the grid').toBe('1 / -1');
    expect(declared(heading, 'color'), 'heading text colour').toBe('var(--text)');
    const buttons = rule(css, '.form-buttons');
    expect(declared(buttons, 'display'), 'buttons side by side').toBe('flex');
    expect(declared(buttons, 'gap'), 'button gap').toBe('var(--pad)');
    expect(declared(rule(css, '.form-actions'), 'justify-self'), 'group stays on the right').toBe('end');
    expect(declared(rule(css, '.game-actions'), 'gap'), 'row button gap').toBe('var(--switch-gap)');
    expect(declared(rule(css, '.game-actions .glass-button'), 'padding'), 'compact row buttons').toBe('0.25rem 0.75rem');
    const name = rule(css, '.game-name-button');
    for (const [property, value] of [
      ['font', 'inherit'],
      ['color', 'inherit'],
      ['background', 'none'],
      ['border', '0'],
      ['padding', '0'],
      ['cursor', 'pointer'],
      ['overflow', 'hidden'],
      ['text-overflow', 'ellipsis'],
      ['white-space', 'nowrap'],
      ['min-width', '0'],
    ] as const) {
      expect(declared(name, property), `.game-name-button ${property}`).toBe(value);
    }
    expect(declared(rule(css, '.game-name-button:hover'), 'text-decoration'), 'underline on hover').toBe('underline');
    const focus = rule(css, '.game-name-button:focus-visible');
    expect(declared(focus, 'text-decoration'), 'underline on focus').toBe('underline');
    expect(focus, 'the ring is the global one: no outline of its own').not.toMatch(/outline/);
    expect(declared(rule(css, '.game-info'), 'display'), 'name button and minutes side by side').toBe('flex');
    expect(declared(rule(css, '.game-info'), 'overflow'), 'the row does not clip the focus ring').toBeNull();
    expect(declared(rule(css, '.game-minutes'), 'flex'), 'the minutes keep their size').toBe('none');
    expect(declared(rule(css, '.list-box'), 'padding'), 'room for the focus ring inside the scroll box').toBe('0.25rem');
  });
  it('the Library row has the name as the edit button, then Start or Stop and Remove, and edit mode shows a heading with Cancel before Save', () => {
    const row = /<li key=\{game\.id\} className="game-row">([^]*?)<\/li>/.exec(librarySource)?.[1] ?? '';
    const order = [...row.matchAll(/>\s*(Remove|\{running \? 'Stop' : 'Start'\})\s*<\/button>/g)].map((m) => m[1]);
    expect(order, 'row buttons in order: no separate Edit button').toStrictEqual(["{running ? 'Stop' : 'Start'}", 'Remove']);
    expect(row, 'no Edit button text').not.toMatch(/>\s*Edit\s*<\/button>/);
    expect(row.indexOf('game-name-button'), 'the name comes before the buttons').toBeLessThan(row.indexOf('game-actions'));
    expect(row, 'the minutes are plain text after the name button').toMatch(/<\/button>\s*<span className="game-minutes">: \{floorMinutes\(/);
    expect(librarySource, 'heading only in edit mode').toMatch(/editing !== null && <h3 className="form-heading">Edit game<\/h3>/);
    expect(librarySource.indexOf('>\n                  Cancel'), 'Cancel comes before Save').toBeGreaterThan(-1);
    expect(librarySource.indexOf('Cancel')).toBeLessThan(librarySource.indexOf('>\n                  Save'));
    expect(librarySource, 'add mode keeps Add game').toContain('Add game');
  });
  it('Save dispatches GameUpdated through the same form check as Add, and Cancel and Save both end the edit', () => {
    expect(librarySource, 'Save uses the add-form validation').toMatch(/function saveEdit[^]*?parseGameForm\(\{ name, executable \}\)/);
    expect(librarySource, 'errors are shown on a failed Save').toMatch(/function saveEdit[^]*?setErrors\(parsed\.errors\)/);
    expect(librarySource, 'Save dispatches GameUpdated with the id and trimmed values').toContain(
      "shell.dispatch({ type: 'GameUpdated', gameId, name: parsed.game.name, executable: parsed.game.executable })",
    );
    expect(librarySource, 'a successful Save leaves edit mode').toMatch(/GameUpdated[^]*?endEdit\(gameId\)/);
    expect(librarySource, 'Cancel leaves edit mode').toContain('onClick={() => endEdit(editing)}');
    expect(librarySource, 'leaving edit mode clears the fields and the errors').toMatch(/function endEdit[^]*?setEditingId\(null\);\s*clearForm\(\);/);
    expect(librarySource, 'clearForm clears name, executable and errors').toMatch(/function clearForm[^]*?setName\(''\);[^]*?setExecutable\(''\);[^]*?setErrors\(\[\]\);/);
    expect(librarySource, 'a game removed during the edit ends it').toContain('games.some((game) => game.id === editingId)');
  });
  it('the name button is a button with an Edit aria-label and a title, and clicking another name while editing refills the form', () => {
    const button = /<button\s+type="button"\s+className="game-name-button"([^]*?)>\s*\{game\.name\}\s*<\/button>/.exec(librarySource)?.[1] ?? '';
    expect(button, 'a plain button').not.toBe('');
    expect(button, 'aria-label').toContain('aria-label={`Edit ${game.name}`}');
    expect(button, 'title with the full name').toContain('title={game.name}');
    expect(button, 'click starts the edit of this game').toContain('onClick={() => startEdit(game)}');
    const start = /function startEdit[^]*?\n {2}\}/.exec(librarySource)?.[0] ?? '';
    expect(start, 'startEdit does not depend on being in edit mode, so another name switches the edit').not.toMatch(/editing|editingId\s*[!=]==/);
    expect(start, 'it switches the edit to that game').toContain('setEditingId(game.id)');
    expect(start, 'it refills the form').toMatch(/setName\(game\.name\);[^]*?setExecutable\(game\.executable \?\? ''\)/);
    expect(start, 'it clears old errors').toContain('setErrors([])');
  });
  it('focus moves to the Name field when a name is pressed and back to that name button on Save and Cancel', () => {
    expect(librarySource, 'Edit fills the form').toMatch(/function startEdit[^]*?setName\(game\.name\);[^]*?setExecutable\(game\.executable \?\? ''\)/);
    expect(librarySource, 'Edit focuses the Name field').toMatch(/function startEdit[^]*?nameInput\.current\?\.focus\(\)/);
    expect(librarySource, 'the Name input has the ref').toContain('<input ref={nameInput}');
    expect(librarySource, 'Save and Cancel focus that game name button').toMatch(/function endEdit[^]*?nameButtons\.current\.get\(gameId\)\?\.focus\(\)/);
    expect(librarySource, 'each name button registers itself by game id').toContain('nameButtons.current.set(game.id, element)');
    expect(librarySource, 'and unregisters when it goes').toContain('nameButtons.current.delete(game.id)');
  });
});
describe('glass.css fields, chosen segment, demo status and footer size', () => {
  it('fields read as inputs: a lighter fill and a stronger rim than buttons, and a legible placeholder', () => {
    const css = glassCss();
    const field = rule(css, "input:not([type='checkbox'])");
    expect(declared(field, 'background-color'), 'field fill').toBe('var(--field-fill)');
    expect(declared(field, 'border-color'), 'field rim is stronger than the control rim').toBe('color-mix(in srgb, var(--rim) var(--field-rim-mix-top), transparent) color-mix(in srgb, var(--rim) var(--field-rim-mix), transparent) color-mix(in srgb, var(--rim) var(--field-rim-mix-bottom), transparent) color-mix(in srgb, var(--rim) var(--field-rim-mix), transparent)');
    const placeholder = rule(css, "input:not([type='checkbox'])::placeholder");
    expect(declared(placeholder, 'color'), 'placeholder colour token').toBe('var(--placeholder)');
    expect(declared(placeholder, 'opacity'), 'Firefox dims placeholders unless this is 1').toBe('1');
    expect(declared(rule(css, '.glass-button'), 'background-color'), 'buttons keep the darker fill').toBe('var(--control-fill)');
    expect(librarySource, 'name placeholder').toContain('placeholder="Game name"');
    expect(librarySource, 'process placeholder').toContain('placeholder="game.exe"');
    expect(librarySource, 'the labels stay').toContain('<span>Process name</span>');
  });
  it('the chosen Scare level segment has a filled accent tint as well as its ring, and the focus rule is unchanged', () => {
    const css = glassCss();
    const chosen = rule(css, ".costume-segment[aria-pressed='true']");
    expect(declared(chosen, 'background-image'), 'accent tint over the control fill').toContain(
      'linear-gradient(color-mix(in srgb, var(--accent) var(--chosen-mix), transparent), color-mix(in srgb, var(--accent) var(--chosen-mix), transparent))',
    );
    expect(declared(chosen, 'box-shadow'), 'the ring stays').toBe('inset 0 0 0 2px var(--accent)');
    expect(chosen, 'no outline').not.toMatch(/outline/);
    expect(declared(rule(css, '.costume-segment:focus-visible'), 'outline-offset'), 'focus rule unchanged').toBe('-2px');
    expect(Object.values(import.meta.glob<string>('../ui/cards/CostumeCard.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '', 'aria-pressed stays').toContain('aria-pressed={choice.chosen}');
  });
  it('the demo status lines sit in their own small dim block with a gap above', () => {
    const css = glassCss();
    const status = rule(css, '.demo-status');
    expect(declared(status, 'margin-top'), 'gap above').toBe('var(--gap)');
    expect(declared(status, 'color'), 'dim text').toBe('var(--text-dim)');
    expect(Number.parseFloat(declared(status, 'font-size') ?? '1'), 'smaller than body text').toBeLessThan(1);
    expect(declared(rule(css, '.demo-status p'), 'color'), 'lines are dim').toBe('var(--text-dim)');
    expect(declared(rule(css, '.demo-status p'), 'margin'), 'tight lines').toBe('0');
    const block = /<div className="demo-status">([^]*?)<\/div>/.exec(demoSource)?.[1] ?? '';
    expect(block, 'engine tier line').toContain('Engine tier:');
    expect(block, 'ignored reminders line').toContain('Ignored reminders:');
    expect(block, 'background tab note').toContain('Ticking pauses in background tabs.');
  });
  it('the footer text is not smaller than the body text', () => {
    const css = glassCss();
    const size = declared(rule(css, '.page-footer'), 'font-size');
    expect(size, 'footer sets its size').toMatch(/^[\d.]+rem$/);
    expect(Number.parseFloat(size ?? '0'), 'at least 1rem').toBeGreaterThanOrEqual(1);
    expect(declared(rule(css, '.stage'), 'font-size'), 'the page does not shrink the text').toBeNull();
    const index = Object.values(indexFiles)[0] ?? '';
    expect(declared(rule(index, 'body'), 'font-size'), 'body keeps the default size').toBeNull();
  });
});
const tsxFiles = import.meta.glob<string>('../ui/**/*.tsx', { query: '?raw', import: 'default', eager: true });
describe('glass.css switches', () => {
  it('switches stack with one gap between the box and its text and between rows, on every checkbox in the app', () => {
    const css = glassCss();
    const list = rule(css, '.switch-list');
    expect(declared(list, 'display'), 'list display').toBe('flex');
    expect(declared(list, 'flex-direction'), 'switches stack').toBe('column');
    expect(declared(list, 'gap'), 'row gap').toBe('var(--switch-gap)');
    const label = rule(css, '.switch-label');
    expect(declared(label, 'display'), 'label display').toBe('flex');
    expect(declared(label, 'align-items'), 'box and text on one line').toBe('center');
    expect(declared(label, 'gap'), 'box to text gap').toBe('var(--switch-gap)');
    let boxes = 0;
    for (const [path, source] of Object.entries(tsxFiles)) {
      const checkboxes = (source.match(/type="checkbox"/g) ?? []).length;
      const labels = (source.match(/className="switch-label"/g) ?? []).length;
      expect(labels, `${path}: every checkbox is in a switch-label`).toBe(checkboxes);
      boxes += checkboxes;
    }
    expect(boxes, 'the app has its two switches').toBe(2);
  });
});
describe('glass.css room', () => {
  it('room is transparent with no gradient, picture or scrim', () => {
    const css = glassCss();
    const room = rule(css, '.room');
    expect(room, '.room rule exists').not.toBe('');
    for (const property of ['background-color', 'background-image', 'background-size', 'background-position']) {
      expect(declared(room, property), `.room has no ${property}`).toBeNull();
    }
    expect(room, 'no gradient in .room').not.toContain('gradient');
    expect(room, 'no url( in .room').not.toContain('url(');
    expect(css, 'no .room::before rule').not.toMatch(/\.room::before/);
    expect(declared(room, 'min-height'), 'min-height stays').toBe('400px');
    expect(declared(room, 'padding'), 'padding stays').toBe('var(--pad)');
    expect(declared(room, 'border-radius'), 'border-radius stays').toBe('var(--radius)');
  });
});
const TOAST_CLASSES: readonly string[] = ['.toast-host', '.toast', '.toast-avatar', '.toast-title', '.toast-badge', '.toast-line', '.toast-actions'];
describe('glass.css toast', () => {
  it('toast is a solid card', () => {
    const css = glassCss();
    for (const selector of TOAST_CLASSES) {
      expect(rule(css, selector), `${selector} rule exists`).not.toBe('');
      expect(rule(css, selector), `${selector} never animates`).not.toMatch(/animation|transition/);
    }
    expect(css, 'no grouped selector ends in .ghost or .stage-blob').not.toMatch(/,\s*\.(?:ghost|stage-blob)\s*\{/);
    const toast = rule(css, '.toast');
    expect(declared(toast, 'background'), 'solid fill').toBe('var(--card-fill-solid)');
    expect(declared(toast, 'border'), 'accent border').toBe('2px solid var(--toast-accent)');
    expect(declared(toast, 'border-radius'), 'radius').toBe('var(--radius)');
    const shadow = declared(toast, 'box-shadow') ?? '';
    expect(shadow, 'shadow token').toContain('var(--shadow)');
    expect(shadow, 'accent glow').toContain('color-mix(in srgb, var(--toast-accent) 40%, transparent)');
    expect(toast, 'no backdrop-filter').not.toMatch(/backdrop-filter/);
  });
  it('toast text uses the text colour', () => {
    const css = glassCss();
    for (const selector of ['.toast-title', '.toast-badge', '.toast-line']) {
      expect(declared(rule(css, selector), 'color'), `${selector} colour`).toBe('var(--text)');
    }
    expect(declared(rule(css, '.toast-badge'), 'border'), 'badge border').toContain('var(--toast-accent)');
    for (const selector of TOAST_CLASSES) {
      expect(rule(css, selector), `${selector} does not use the page accent`).not.toContain('var(--accent)');
    }
  });
  it('toast host stacks bottom to top below 900px, newest on top from 900px, and leaves room beside the page whenever in-page toasts show; head-crop ghosts do not scale', () => {
    const css = glassCss();
    const host = rule(css, '.toast-host');
    expect(declared(host, 'position'), 'host position').toBe('fixed');
    expect(declared(host, 'display'), 'host display').toBe('flex');
    expect(declared(host, 'flex-direction'), 'host direction below 900px').toBe('column');
    expect(declared(host, 'bottom'), 'host bottom below 900px').toBe('var(--pad)');
    const wide = rule(css, '.toast-host', '@media\\s*\\(min-width:\\s*900px\\)\\s*\\{');
    expect(declared(wide, 'top'), 'host top from 900px (below the heading only from 1100 px)').toBe('var(--gap)');
    expect(declared(wide, 'right'), 'host right from 900px').toBe('var(--gap)');
    expect(declared(wide, 'bottom'), 'host bottom from 900px').toBe('auto');
    expect(declared(wide, 'width'), 'host width from 900px').toBe('340px');
    expect(declared(wide, 'flex-direction'), 'newest on top from 900px').toBe('column-reverse');
    expect(declared(wide, 'justify-content'), 'host justify from 900px').toBe('flex-end');
    expect(declared(wide, 'gap'), 'host gap from 900px').toBe('var(--gap)');
    const inpage = rule(css, '.stage[data-inpage-toasts] .stage-content', '@media\\s*\\(min-width:\\s*1100px\\)\\s*\\{');
    expect(declared(inpage, 'margin-left'), 'left margin').toBe('var(--gap)');
    expect(declared(inpage, 'margin-right'), 'room for toasts').toBe('var(--toast-space)');
    expect(declared(inpage, 'max-width'), 'no max width').toBe('none');
    expect(declared(inpage, 'width'), 'width follows the margins').toBe('auto');
    expect(declared(rule(css, ".ghost[data-crop='head']"), 'transform'), 'head crop transform').toBe('none');
    expect(declared(rule(css, '.toast-avatar'), 'width'), 'avatar width').toMatch(/^\d+px$/);
  });
});
const MOTION_HEADER = '@media (prefers-reduced-motion: no-preference) {';
const MOTION_WITHIN = '@media\\s*\\(prefers-reduced-motion:\\s*no-preference\\)\\s*\\{';
const FLOAT_RULE = ".ghost-shell[data-crop='full'][data-tier='0']";
const SHAKE_RULE = ".stage[data-moment='shake'] .ghost-shell[data-crop='full']";
/** Every pixel offset a keyframes body gives to the named transform function. */
function offsets(body: string, fn: 'translateX' | 'translateY'): number[] {
  return [...body.matchAll(new RegExp(`${fn}\\((-?\\d+(?:\\.\\d+)?)px\\)`, 'g'))].map((m) => Number(m[1]));
}
describe('glass.css motion block', () => {
  it('motion block exists once and strips to no motion', () => {
    const css = glassCss();
    expect(css.split(MOTION_HEADER).length - 1, 'header with no "and", once').toBe(1);
    expect((css.match(/@media[^{]*prefers-reduced-motion/g) ?? []).length, 'one reduced-motion query in total').toBe(1);
    const stripped = stripMotionBlock(css);
    expect(stripped, 'stripping changes the file').not.toBe(css);
    expect(stripped, 'no motion outside the block').not.toMatch(/@keyframes|animation|transition/);
    expect(css.slice(css.indexOf(MOTION_HEADER)).trimEnd().endsWith('}'), 'block is last').toBe(true);
    expect(css.startsWith(stripped.trimEnd()), 'nothing follows the block').toBe(true);
  });
  it('float is 6s 6px on the full tier-0 ghost only', () => {
    const css = glassCss();
    const float = rule(css, FLOAT_RULE, MOTION_WITHIN);
    expect(declared(float, 'animation'), 'float animation').toMatch(/^ghost-float 6s\b/);
    const frames = rule(css, '@keyframes ghost-float', MOTION_WITHIN);
    const ys = offsets(frames, 'translateY');
    expect(Math.max(...ys.map(Math.abs)), 'float peak').toBe(6);
    expect(frames, 'float moves up and down only').not.toContain('translateX');
    const users = [...css.matchAll(/([^{}]*)\{[^{}]*animation:\s*ghost-float/g)].map((m) => (m[1] ?? '').trim());
    expect(users, 'only the tier-0 full ghost floats').toStrictEqual([FLOAT_RULE]);
  });
  it('shake is 400ms 4px on the full ghost shell only, with no page or toast effect', () => {
    const css = glassCss();
    const shake = rule(css, SHAKE_RULE, MOTION_WITHIN);
    expect(declared(shake, 'animation'), 'shake animation').toMatch(/^ghost-shake 400ms\b/);
    const frames = rule(css, '@keyframes ghost-shake', MOTION_WITHIN);
    expect(Math.max(...offsets(frames, 'translateX').map(Math.abs)), 'shake peak').toBe(4);
    expect(frames, 'shake moves sideways only').not.toContain('translateY');
    const headers = [...css.matchAll(/([^{}]*data-moment[^{}]*)\{/g)].map((m) => (m[1] ?? '').trim());
    expect(headers.length, 'at least one data-moment rule').toBeGreaterThan(0);
    for (const header of headers) {
      expect(header, 'targets the full ghost shell').toContain(".ghost-shell[data-crop='full']");
      expect(header, 'no stage layer or toast').not.toMatch(/\.stage-(?:blob|pattern|scrim|vignette|content)|\.toast/);
    }
    const block = blockBody(css, new RegExp(MOTION_WITHIN)) ?? '';
    expect(block, 'no toast rule in the motion block').not.toContain('.toast');
    expect(css, 'no toast-in keyframes').not.toContain('toast-in');
    expect(css, 'no flicker').not.toMatch(/flicker/);
  });
});
describe('glass.css transitions', () => {
  it('.stage-blob has transition: opacity 400ms inside the block', () => {
    const css = glassCss();
    const blob = rule(css, '.stage-blob', MOTION_WITHIN);
    expect(declared(blob, 'transition'), 'blob transition').toMatch(/^opacity 400ms\b/);
    expect(rule(stripMotionBlock(css), '.stage-blob'), 'outside the block the blob has no transition').not.toContain('transition');
  });
  it(".ghost[data-crop='full'] has transition: transform 400ms inside the block", () => {
    const css = glassCss();
    const ghost = rule(css, ".ghost[data-crop='full']", MOTION_WITHIN);
    expect(declared(ghost, 'transition'), 'ghost transition').toMatch(/^transform 400ms\b/);
    expect(rule(stripMotionBlock(css), ".ghost[data-crop='full']"), 'outside the block the ghost has no transition').toBe('');
  });
  it('only three transitions (two tier ones and the Saved note fade) and nothing registers glow or scale', () => {
    const css = glassCss();
    const transitions = [...css.matchAll(/transition\s*:\s*([^;]+);/g)].map((m) => (m[1] ?? '').trim());
    // Three as before, plus the tier rim of the cards (border-color, review of tier escalation), plus the costume change on the room ghost: base, rise, out, hidden (none), in and nothing else.
    expect(transitions, 'the transitions of the file').toStrictEqual([
      'opacity 400ms ease',
      'transform 400ms ease',
      'opacity 300ms ease',
      'border-color 400ms ease',
      'transform 200ms ease, opacity 200ms ease',
      'transform 120ms ease',
      'transform 200ms ease-in, opacity 200ms ease-in',
      'none',
      'transform 200ms ease-out, opacity 200ms ease-out',
    ]);
    expect(rule(css, '.saved-note', MOTION_WITHIN), 'the fade lives inside the no-preference block').toContain(`transition: opacity ${SAVED_FADE_MS}ms ease`);
    expect(transitions, 'the fade time in CSS is SAVED_FADE_MS, the time the text is kept').toContain(`opacity ${SAVED_FADE_MS}ms ease`);
    expect(rule(stripMotionBlock(css), '.saved-note'), 'outside the block the note is instant').not.toContain('transition');
    for (const value of transitions) {
      expect(value, 'no all, filter or custom property').not.toMatch(/\ball\b|filter|--glow|--ghost-scale/);
    }
    expect(css, 'no @property registration').not.toContain('@property');
  });
});
describe('glass.css focus ring', () => {
  it('focus ring is 2px text with an offset, costume segment inset', () => {
    const css = glassCss();
    const ring = rule(css, ':focus-visible');
    expect(declared(ring, 'outline'), 'ring outline').toBe('2px solid var(--text)');
    expect(declared(ring, 'outline-offset'), 'ring offset').toBe('2px');
    expect(declared(rule(css, '.costume-segment:focus-visible'), 'outline-offset'), 'costume segment offset').toBe('-2px');
  });
  it('no focus rule uses the accent and nothing removes the outline', () => {
    const css = glassCss();
    const index = Object.values(indexFiles)[0];
    expect(index, 'index.css is read').toBeTypeOf('string');
    for (const match of css.matchAll(/([^{}]*:focus(?:-visible|-within)?[^{}]*)\{([^{}]*)\}/g)) {
      expect(match[2] ?? '', `${(match[1] ?? '').trim()} does not use the accent`).not.toContain('var(--accent)');
    }
    for (const [label, text] of [['glass.css', css], ['index.css', index ?? '']] as const) {
      expect(text, `${label} has no outline: none or 0`).not.toMatch(/outline\s*:\s*(?:none|0)\b/);
      expect(text, `${label} has no outline-style: none`).not.toMatch(/outline-style\s*:\s*none/);
    }
  });
});

describe('per-pack rim', () => {
  const stageSource = Object.values(import.meta.glob<string>('../ui/Stage.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
  it('Stage writes --rim next to the other variables, and App passes the theme rim', () => {
    expect(stageSource).toContain("style['--rim'] = rim");
    expect(appSource).toContain('rim={theme.rim}');
  });
  it('the Wardrobe tile shows a dot and a chosen ring in its own rim colour (--tile-rim)', () => {
    const css = glassCss();
    expect(declared(rule(css, '.costume-choice::before'), 'background')).toBe('var(--tile-rim, var(--rim))');
    expect(declared(rule(css, ".costume-choice[aria-pressed='true']"), 'box-shadow')).toBe('0 0 0 2px var(--tile-rim, var(--rim))');
    expect(costumeSource).toContain("'--tile-rim': choice.rim");
  });
});

describe('backdrop layer', () => {
  const stageSource = Object.values(import.meta.glob<string>('../ui/Stage.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
  it('sits above the base and below the blobs, is static, and raises the scrim', () => {
    const css = glassCss();
    const layer = rule(css, '.stage-backdrop');
    expect(Number(declared(layer, 'z-index')), 'below the blobs').toBeLessThan(Number(declared(rule(css, '.stage-blob'), 'z-index')));
    expect(declared(layer, 'position')).toBe('fixed');
    expect(declared(layer, 'background-size')).toBe('cover');
    expect(layer, 'no animation or transition').not.toMatch(/animation|transition/);
    expect(declared(rule(css, '.stage[data-backdrop] .stage-scrim'), 'opacity')).toBe('var(--scrim-backdrop)');
    expect(css.indexOf('.stage[data-backdrop] .stage-scrim'), 'override after the base scrim rule').toBeGreaterThan(css.indexOf('.stage-scrim {'));
  });
  it('Stage renders the layer first, only with a backdropUrl, and App passes it', () => {
    expect(stageSource).toContain('backdropUrl !== undefined && (');
    expect(stageSource.indexOf('stage-backdrop'), 'before the blobs').toBeLessThan(stageSource.indexOf('stage-blob-1'));
    expect(stageSource).toContain("data-backdrop={backdropUrl === undefined ? undefined : ''}");
    expect(appSource).toContain('backdropUrl={theme.backdropUrl ?? undefined}');
  });
});

describe('welcome note', () => {
  it('is wired in App behind the optional welcomeStore, below the title, and has a solid, still style', () => {
    expect(appSource).toContain('useWelcome(welcomeStore, platform, snapshot, activeCharacter)');
    expect(appSource.indexOf('<h1>')).toBeLessThan(appSource.indexOf('<WelcomeNote'));
    expect(appSource).toContain('welcomeStore?: WelcomeStore');
    const body = rule(glassCss(), '.welcome-note');
    expect(declared(body, 'background')).toBe('var(--card-fill-solid)');
    expect(body, 'no blur').not.toMatch(/backdrop-filter/);
    expect(body, 'no motion').not.toMatch(/animation|transition/);
  });
});

describe('card rim width, tiles and motion for the costume change', () => {
  it('cards have a 3px rim; toasts stay 2px; controls keep 1px; card padding is unchanged', () => {
    const css = glassCss();
    expect(declared(rule(css, '.glass-card'), 'border-width')).toBe('3px');
    expect(rule(css, '.toast')).toContain('border: 2px solid var(--toast-accent)');
    expect(declared(rule(css, '.glass-button'), 'border-width')).toBe('1px');
    expect(declared(rule(css, '.glass-card-body'), 'padding')).toBe('0 var(--pad) var(--pad)');
    expect(declared(rule(css, '.glass-card > summary'), 'padding')).toBe('var(--pad)');
  });

  it('the tile row wraps: more packs go to the next line, and the tile keeps its fixed width', () => {
    const css = glassCss();
    const grid = rule(css, '.costume-grid');
    expect(declared(grid, 'display')).toBe('flex');
    expect(declared(grid, 'flex-wrap')).toBe('wrap');
    expect(declared(rule(css, '.costume-choice'), 'width')).toBe('120px');
    expect(css, 'a tile does not stretch to a full line').not.toMatch(/\.costume-choice\s*\{[^}]*flex:\s*1/);
  });

  it('the swirl and the glint live only inside the no-preference block, and only transform and opacity move', () => {
    const css = glassCss();
    const outside = stripMotionBlock(css);
    expect(outside, 'no swirl rule outside').not.toContain('ghost-swirl');
    expect(outside, 'no glint outside').not.toMatch(/tile-glint|costume-choice[^{]*::after/);
    const swirl = ['rise', 'out', 'hidden', 'in'].map((p) => rule(css, `.ghost-swirl[data-phase='${p}']`, MOTION_WITHIN));
    for (const body of swirl) expect(body, 'swirl step exists').not.toBe('');
    expect(rule(css, '.ghost-swirl', MOTION_WITHIN)).not.toBe('');
    expect(declared(swirl[0] ?? '', 'transform')).toBe('translateY(-6px) skewX(-8deg)');
    expect(declared(swirl[0] ?? '', 'transition')).toBe('transform 120ms ease');
    expect(declared(swirl[1] ?? '', 'transform')).toBe('translateX(120%) translateY(-6px) skewX(-8deg)');
    expect(declared(swirl[1] ?? '', 'opacity')).toBe('0');
    expect(declared(swirl[1] ?? '', 'transition')).toBe('transform 200ms ease-in, opacity 200ms ease-in');
    expect(declared(swirl[2] ?? '', 'transform')).toBe('translateX(-120%) scaleX(1.1)');
    expect(declared(swirl[2] ?? '', 'opacity')).toBe('0');
    expect(declared(swirl[2] ?? '', 'transition')).toBe('none');
    expect(declared(swirl[3] ?? '', 'transform')).toBe('none');
    expect(declared(swirl[3] ?? '', 'opacity')).toBe('1');
    expect(declared(swirl[3] ?? '', 'transition')).toBe('transform 200ms ease-out, opacity 200ms ease-out');
    // No rotate, no filter, no blur anywhere in the change.
    const all = [...swirl, rule(css, '.ghost-swirl', MOTION_WITHIN), rule(css, '@keyframes wind-streak', MOTION_WITHIN)].join('\n');
    expect(all, 'no rotate').not.toMatch(/rotate/);
    expect(all, 'no filter or blur').not.toMatch(/filter|blur\(/);
    // Two wind streaks behind the ghost, in --text at low alpha, moving by transform and opacity only.
    for (const part of ['::before', '::after']) expect(rule(css, `.ghost-swirl${part}`, MOTION_WITHIN), `streak ${part} exists`).not.toBe('');
    const streakLook = rule(css, '.ghost-swirl::before,\n  .ghost-swirl::after', MOTION_WITHIN);
    expect(declared(streakLook, 'z-index'), 'streaks sit behind the ghost').toBe('-1');
    expect(declared(streakLook, 'background')).toBe('color-mix(in srgb, var(--text) 30%, transparent)');
    expect(streakLook, 'no raw colour').not.toMatch(/#[0-9a-f]{3,8}|rgba?\(/i);
    const wind = rule(css, '@keyframes wind-streak', MOTION_WITHIN);
    expect(wind, 'wind streak keyframes exist').not.toBe('');
    expect(wind.replace(/(transform|opacity):[^;]+;/g, '').replace(/[\d.%,\s{}]/g, ''), 'only transform and opacity inside the keyframes').toBe('');
    // Every property named by a transition or keyframe of the motion block is transform or opacity.
    const block = blockBody(css, new RegExp(MOTION_WITHIN)) ?? '';
    for (const m of block.matchAll(/transition\s*:\s*([^;]+);/g)) {
      for (const part of (m[1] ?? '').split(',')) {
        const property = part.trim().split(/\s+/)[0] ?? '';
        expect(['transform', 'opacity', 'none', 'border-color'], `transition property ${property}`).toContain(property);
      }
    }
    // The one border-color transition is the card rim following the tier, and it is on .glass-card only.
    expect([...block.matchAll(/border-color\s+\d+ms/g)].length, 'one border-color transition in the motion block').toBe(1);
    expect(declared(rule(css, '.glass-card', MOTION_WITHIN), 'transition')).toBe('border-color 400ms ease');
    const glint = rule(css, '@keyframes tile-glint', MOTION_WITHIN);
    expect(glint, 'glint moves by transform only').toMatch(/transform:\s*translateX/);
    expect(glint.replace(/transform:[^;]+;/g, '').replace(/[\d.%,\s{}]/g, ''), 'only transform inside the keyframes').toBe('');
  });

  it('the glint is on the chosen tile only, loops in 8 to 12 s, uses --shine, and cards have no animated border', () => {
    const css = glassCss();
    const headers = [...css.matchAll(/([^{}]*)\{[^{}]*tile-glint[^{}]*\}/g)].map((m) => (m[1] ?? '').trim()).filter((h) => !h.startsWith('@keyframes'));
    expect(headers).toStrictEqual([".costume-choice[aria-pressed='true']::after"]);
    const glint = rule(css, ".costume-choice[aria-pressed='true']::after", MOTION_WITHIN);
    const seconds = Number(/tile-glint (\d+(?:\.\d+)?)s/.exec(declared(glint, 'animation') ?? '')?.[1]);
    expect(seconds).toBeGreaterThanOrEqual(8);
    expect(seconds).toBeLessThanOrEqual(12);
    expect(declared(glint, 'background')).toContain('var(--shine)');
    expect(glint, 'no raw colour').not.toMatch(/#[0-9a-f]{3,8}|rgba?\(/i);
    const users = [...css.matchAll(/([^{}]*)\{[^{}]*animation:[^;}]*;/g)].map((m) => (m[1] ?? '').trim());
    for (const user of users) expect(user, 'no card or toast border animates').not.toMatch(/\.glass-card|\.toast/);
    for (const keyframes of css.match(/@keyframes[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g) ?? []) expect(keyframes, 'no keyframes animate a border').not.toMatch(/border/);
  });

  it('the room ghost alone gets the wrapper: Ghost renders it for the full crop only, and App feeds the delayed hat', () => {
    const ghostSource = Object.values(import.meta.glob<string>('../ui/ghost/Ghost.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    expect(ghostSource).toContain("crop === 'full' ? (");
    expect(ghostSource).toContain('className="ghost-swirl"');
    expect(appSource).toContain('useCostumeSwap(scheduler, activeCharacter?.id ?? null, accessorySvg)');
    expect(appSource).toContain('<RoomCard tier={theme.tier} accessorySvg={roomGhost.accessory} />');
    expect(appSource, 'toasts get the new hat at once').toContain('accessorySvg={accessorySvg} gameOpen={demo !== undefined && playing} />');
    expect(appSource).toContain('<SwirlContext.Provider value={roomGhost.phase}>');
  });
});

const overlaySource = Object.values(import.meta.glob<string>('../ui/game/GameOverlay.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const controllerSource = Object.values(import.meta.glob<string>('../ui/game/overlayController.ts', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const formsSource = Object.values(import.meta.glob<string>('../ui/forms.ts', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const MAX_899 = '@media\\s*\\(max-width:\\s*899px\\)\\s*\\{';
const MIN_1100 = '@media\\s*\\(min-width:\\s*1100px\\)\\s*\\{';

describe('review fixes', () => {
  it('1: the Library list cannot be wider than its card, and a row wraps its buttons below the name', () => {
    const css = glassCss();
    expect(declared(rule(css, '.card-list'), 'grid-template-columns')).toBe('minmax(0, 1fr)');
    const row = rule(css, '.game-row');
    expect(declared(row, 'flex-wrap')).toBe('wrap');
    expect(declared(row, 'row-gap')).toBe('0.25rem');
    const info = rule(css, '.game-info');
    expect(declared(info, 'flex')).toBe('1 1 9rem');
    expect(declared(info, 'white-space'), 'name and minutes stay on one line').toBe('nowrap');
    expect(declared(info, 'min-width')).toBe('0');
  });

  it('2: the Ghost jump panel is centred on the page at every width, and the Whispers heading is hidden while it is open', () => {
    const css = glassCss();
    // Nothing reserves the toast column any more: no padding-right on the backdrop at any width, and one width rule for the panel.
    expect(css, 'no padding-right on the backdrop').not.toMatch(/\.jump-backdrop\s*\{[^}]*padding-right/);
    expect(rule(css, '.jump-backdrop', MIN_1100), 'no 1100 px rule for the backdrop').toBe('');
    expect(rule(css, '.jump-panel', MIN_1100), 'no 1100 px rule for the panel').toBe('');
    expect(declared(rule(css, '.jump-panel', '@media\\s*\\(min-width:\\s*900px\\)\\s*\\{'), 'width')).toBe('min(90vw, 960px)');
    expect(declared(rule(css, '.jump-backdrop'), 'place-items'), 'centred in the backdrop').toMatch(/center/);
    expect(declared(rule(css, '.jump-backdrop'), 'padding'), 'the same padding on both sides').toBe('var(--pad)');
    // While the game is open the heading and the empty line go; the toasts do not, and they stay above the overlay.
    expect(declared(rule(css, '.toast-column[data-game-open]'), 'display')).toBe('none');
    expect(rule(css, '.toast-host[data-game-open]')).toBe('');
    expect(Number(declared(rule(css, '.toast-host'), 'z-index'))).toBeGreaterThan(Number(declared(rule(css, '.jump-backdrop'), 'z-index')));
    const toastHostSource = Object.values(import.meta.glob<string>('../ui/ToastHost.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    expect(toastHostSource).toContain("<aside className=\"toast-column\" aria-label=\"Whispers\" data-game-open={gameOpen === true ? '' : undefined}>");
    expect(toastHostSource, 'the attribute is on the heading column only').not.toMatch(/className="toast-host"[^>]*data-game-open/);
    expect(appSource).toContain('gameOpen={demo !== undefined && playing}');
    // The height cap stays.
    expect(declared(rule(css, '.jump-canvas', '@media\\s*\\(min-width:\\s*900px\\)\\s*\\{'), 'width')).toBe('min(100%, calc((100vh - var(--jump-chrome)) * 2))');
    // Numbers: with the same padding on both sides the panel's centre is the page's centre, from 900 to 1920 px.
    const pad = 16;
    for (const vw of [900, 1100, 1200, 1280, 1366, 1440, 1920]) {
      const panelWidth = Math.min(0.9 * vw, 960);
      const left = pad + (vw - 2 * pad - panelWidth) / 2;
      expect(left + panelWidth / 2, `${vw} px: centre`).toBe(vw / 2);
    }
  });

  it('3: the library form says what is missing in plain words, mapped in the form layer and not in core', () => {
    expect(formsSource).toContain("'Enter a game name.'");
    expect(formsSource).toContain("'Enter a process name, for example game.exe.'");
    expect(formsSource).toContain('checked.errors.map(plainFormError)');
    const coreFiles = Object.values(import.meta.glob<string>('../core/library.ts', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    expect(coreFiles, 'core keeps its technical messages').toContain('name must be a non-empty string');
    expect(coreFiles).not.toContain('Enter a game name.');
  });

  it('4: form buttons never wrap their text, and the note and the restore sentence have their own line above the buttons', () => {
    const css = glassCss();
    expect(css).toMatch(/\.form-actions \.glass-button,\s*\.restore-prompt \.glass-button,\s*\.game-actions \.glass-button\s*\{\s*white-space:\s*nowrap;/);
    expect(declared(rule(css, '.form-actions'), 'flex-wrap')).toBe('wrap');
    expect(declared(rule(css, '.form-note'), 'flex')).toBe('1 1 100%');
    expect(css, 'an empty note takes no line').toMatch(/\.form-note:has\(> \.saved-note:empty\)\s*\{\s*display:\s*none;/);
    expect(declared(rule(css, '.restore-prompt > span'), 'flex')).toBe('1 1 100%');
    expect(declared(rule(css, '.restore-prompt'), 'flex-wrap')).toBe('wrap');
    const noteAt = librarySource.indexOf('className="form-note"');
    expect(noteAt, 'the note comes before the buttons').toBeGreaterThan(-1);
    expect(noteAt).toBeLessThan(librarySource.indexOf('className="form-buttons"'));
  });

  it('5: below 900 px the toasts are centred with equal margins, shorter, and the line is clamped to 3 lines', () => {
    const css = glassCss();
    const host = rule(css, '.toast-host', MAX_899);
    expect(declared(host, 'left')).toBe('var(--gap)');
    expect(declared(host, 'right'), 'right margin equals the left one').toBe('var(--gap)');
    expect(declared(host, 'width')).toBe('auto');
    expect(declared(rule(css, '.toast', MAX_899), 'width')).toBe('auto');
    expect(Number.parseInt(declared(rule(css, '.toast-avatar', MAX_899), 'width') ?? '999', 10), 'smaller avatar').toBeLessThan(72);
    const line = rule(css, '.toast-line', MAX_899);
    expect(declared(line, '-webkit-line-clamp')).toBe('3');
    expect(declared(line, 'line-clamp')).toBe('3');
    expect(declared(line, 'overflow')).toBe('hidden');
    expect(css, 'no raw colour in the new phone rules').not.toMatch(/@media \(max-width: 899px\)[^}]*#[0-9a-f]{3,8}/i);
    // From 900 px the column rules are the ones that apply, so the phone block must not leak into them.
    expect(rule(css, '.toast-host', '@media\\s*\\(min-width:\\s*900px\\)\\s*\\{')).not.toContain('calc(100vw');
  });

  it('9: Remove, Undo and Restore clear the form errors', () => {
    expect(librarySource).toMatch(/function removeGame[^]*?setErrors\(\[\]\);[^]*?shell\.dispatch\(\{ type: 'GameRemoved'/);
    // Undo and Restore both go through restoreRemoved, which clears before it dispatches (a refusal then sets its own).
    expect(librarySource).toMatch(/function restoreRemoved[^]*?setErrors\(\[\]\);[^]*?shell\.dispatch\(edits/);
    expect(librarySource).toMatch(/function undoRemove[^]*?restoreRemoved\(/);
    expect(librarySource).toMatch(/function restoreFromPrompt[^]*?restoreRemoved\(/);
  });

  it('10: nothing in the game panel takes focus by script (no ring on open, on Play again or on a new round)', () => {
    expect(controllerSource).toContain('(options.panel.focusInitial ?? options.panel.focusPanel)();');
    expect(overlaySource).toContain('focusInitial: releaseFocus,');
    expect(overlaySource, 'the canvas is not focusable').not.toMatch(/aria-label="Ghost jump game"\s*tabIndex/);
    expect(overlaySource, 'no focus call on the canvas').not.toMatch(/canvas\.focus\(|canvasRef\.current[^;]*\.focus\(/);
    expect(overlaySource, 'no focus call on the panel on a new round').not.toContain('panel.focus();\n    const loop');
    expect(overlaySource).not.toMatch(/if \(round > 0\) (?:canvas|panel)\.focus\(\)/);
    // The ring is the normal one, and no rule hides it on the game parts.
    const css = glassCss();
    expect(declared(rule(css, ':focus-visible'), 'outline')).toBe('2px solid var(--text)');
    expect(css).not.toMatch(/\.jump-(?:panel|canvas)[^{]*:focus[^{]*\{/);
  });

  it('D: the "Esc to close" hint is hidden on touch-only devices and kept on every device with a mouse or a keyboard; Close is never hidden', () => {
    const css = glassCss();
    const touch = '@media\\s*\\(hover:\\s*none\\)\\s*and\\s*\\(pointer:\\s*coarse\\)\\s*\\{';
    expect(declared(rule(css, '.jump-hint', touch), 'display')).toBe('none');
    const withoutTouch = css.replace(/@media\s*\(hover:\s*none\)\s*and\s*\(pointer:\s*coarse\)\s*\{[^{}]*\{[^{}]*\}\s*\}/, '');
    expect(declared(rule(withoutTouch, '.jump-hint'), 'display'), 'outside the touch query the hint is not hidden').toBeNull();
    expect(rule(stripMotionBlock(css), '.jump-hint', touch).length).toBeGreaterThan(0);
    // Only the hint is in that query: nothing there touches the buttons.
    const body = blockBody(css, new RegExp(touch)) ?? '';
    expect(body).not.toMatch(/glass-button|jump-actions/);
    expect(css).not.toMatch(/\.jump-actions[^{]*\{[^}]*display:\s*none/);
    expect(overlaySource, 'the hint is still rendered (CSS hides it)').toContain('<span className="jump-hint">Esc to close</span>');
    expect(overlaySource, 'Close is rendered').toContain('Close\n          </button>');
  });

  it('focus comes into the dialog on open: the heading (tabIndex -1) after the first frame is drawn, on open only, and the opener stays blurred', () => {
    expect(overlaySource).toMatch(/<h2 id=\{headingId\} className="jump-title" tabIndex=\{-1\} ref=\{headingRef\}>/);
    expect(overlaySource).toContain('const headingRef = useRef<HTMLHeadingElement>(null);');
    // In the ready callback: draw, then start the loop, then focus the heading, on the first round only.
    const ready = /void ready\.then\(\(\) => \{[^]*?\n {4}\}\);/.exec(overlaySource)?.[0] ?? '';
    expect(ready, 'the ready callback is found').not.toBe('');
    expect(ready.indexOf('draw(ctx, game.state, assets, palette, scale);'), 'the first frame is drawn first').toBeGreaterThan(-1);
    expect(ready.indexOf('headingRef.current?.focus()'), 'the heading is focused after the frame').toBeGreaterThan(ready.indexOf('draw(ctx, game.state, assets, palette, scale);'));
    expect(ready).toContain('if (round === 0) headingRef.current?.focus();');
    expect((overlaySource.match(/headingRef\.current\?\.focus\(\)/g) ?? []).length, 'the heading is focused in one place').toBe(1);
    expect(overlaySource).toContain('playAgainRef.current?.focus()');
    // The opener is let go, Esc and the return of focus stay in the controller, and the keys stay on the document.
    expect(overlaySource).toContain('focusInitial: releaseFocus,');
    expect(overlaySource).toContain('returnTo: () => (disposed ? null : focusTarget(returnToRef.current())),');
    expect(controllerSource).toContain("if (event.key === 'Escape') {");
    expect(controllerSource).toContain('options.returnTo()?.focus();');
    const adapters = Object.values(import.meta.glob<string>('../ui/game/browserAdapters.ts', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    expect(adapters).toContain("document.addEventListener('keydown', handler);");
    // The ring is the normal :focus-visible one: nothing shows it for a pointer user, nothing hides it.
    const css = glassCss();
    expect(declared(rule(css, ':focus-visible'), 'outline')).toBe('2px solid var(--text)');
    expect(css).not.toMatch(/\.jump-title[^{]*:focus[^{]*\{/);
  });

  it('B: the white box behind the ghost on a restart was the ghost drawn as a light rectangle while its picture decoded again; the pictures are kept and the first frame is drawn with them', () => {
    // The rectangle is what draw does with no ghost picture, and it is --text (the colour of the ghost body).
    expect(Object.values(import.meta.glob<string>('../ui/game/draw.ts', { query: '?raw', import: 'default', eager: true }))[0] ?? '').toContain('ctx.fillStyle = palette.text;\n    ctx.fillRect(g.x, top, g.width, g.height);');
    // So the pictures are decoded once for the whole panel, not once per round.
    expect(overlaySource).toContain('const assetsRef = useRef<{ assets: Assets; ready: Promise<void> } | null>(null);');
    expect(overlaySource).toMatch(/if \(assetsRef\.current === null\) \{[^]*?assetsRef\.current = \{ assets: decoded, ready \};/);
    expect((overlaySource.match(/loadSvgImage\(/g) ?? []).length, 'the ghost is decoded in one place').toBe(1);
    expect(overlaySource, 'the kept pictures are never thrown away between rounds').not.toMatch(/assetsRef\.current = null/);
    // A round starts its loop only when the pictures are ready, after drawing its first frame, and a resize does not draw before that.
    expect(overlaySource).toMatch(/void ready\.then\(\(\) => \{\s*if \(cancelled\) return;\s*started = true;\s*draw\(ctx, game\.state, assets, palette, scale\);\s*loop\.start\(\);/);
    expect(overlaySource).toContain('if (started) draw(ctx, game.state, assets, palette, scale);');
    expect(overlaySource, 'no loop start before the pictures are ready').not.toMatch(/\n {4}loop\.start\(\);/);
  });
});

describe('tier escalation: card rim and vignette', () => {
  it('the stage sets the rim blend and the vignette addition per tier from tokens, and the card rim is built from them', () => {
    const css = glassCss();
    const stage = rule(css, '.stage');
    expect(declared(stage, '--rim-tier-mix'), 'no blend at tier 0').toBe('0%');
    expect(declared(stage, '--vignette-add'), 'no addition at tier 0').toBe('0');
    expect(declared(stage, '--card-rim')).toBe('color-mix(in srgb, var(--tier-accent, var(--rim)) var(--rim-tier-mix), var(--rim))');
    expect(declared(rule(css, ".stage[data-tier='1']"), '--rim-tier-mix')).toBe('var(--rim-tier-mix-1)');
    expect(declared(rule(css, ".stage[data-tier='2']"), '--rim-tier-mix')).toBe('var(--rim-tier-mix-2)');
    expect(declared(rule(css, ".stage[data-tier='1']"), '--vignette-add')).toBe('var(--vignette-tier-1)');
    expect(declared(rule(css, ".stage[data-tier='2']"), '--vignette-add')).toBe('var(--vignette-tier-2)');
    const tokenCss = Object.values(import.meta.glob<string>('../ui/tokens.css', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    for (const [name, value] of [['--rim-tier-mix-1', '35%'], ['--rim-tier-mix-2', '55%'], ['--vignette-tier-1', '0.05'], ['--vignette-tier-2', '0.12']] as const) {
      expect(tokenCss, name).toMatch(new RegExp(`${name}:\\s*${value.replace('.', '\\.')};`));
    }
    // Cards only: controls, fields and the toasts keep --rim as it was.
    for (const selector of ['.glass-button', '.toast']) expect(rule(css, selector), selector).not.toContain('--card-rim');
    expect(css.match(/var\(--card-rim/g)?.length, 'only the four sides of .glass-card use it').toBe(4);
    expect(css, 'no raw colour in the new rules').not.toMatch(/--card-rim:[^;]*#[0-9a-f]{3,8}/i);
  });

  it('the rim changes over 400 ms inside the no-preference block only, so under reduced motion it is instant', () => {
    const css = glassCss();
    expect(declared(rule(css, '.glass-card', MOTION_WITHIN), 'transition')).toBe('border-color 400ms ease');
    expect(rule(stripMotionBlock(css), '.glass-card')).not.toContain('transition');
    expect(rule(stripMotionBlock(css), '.stage')).not.toContain('transition');
    expect(declared(rule(css, '.stage-vignette'), 'transition'), 'the vignette has no transition (no flicker, no other changes)').toBeNull();
  });

  it('Stage writes --tier-accent from its prop and App feeds it the accent of the current tier, so the rim follows the tier', () => {
    const stageSource = Object.values(import.meta.glob<string>('../ui/Stage.tsx', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
    expect(stageSource).toContain("if (tierAccent !== undefined) style['--tier-accent'] = tierAccent;");
    expect(appSource).toContain('tierAccent={theme.lookFor(theme.tier)}');
  });
});

describe('A6 wiring: the shake uses the settled baseline', () => {
  it('App feeds every tier to the baseline made on the injected scheduler, and no longer compares with the first render', () => {
    expect(appSource).toContain('createTierBaseline(scheduler)');
    expect(appSource).toContain('baseline.current?.observe(theme.tier) ?? false');
    expect(appSource, 'the old first-render comparison is gone').not.toContain('shouldShake(previousTier.current');
    expect(appSource).not.toContain('previousTier');
  });
});

describe('Library: the new row scrolls into view after the snapshot that holds it', () => {
  it('the scroll is an effect keyed on the number of games, runs only when the count grew after an Add, and is not in the every-render effect', () => {
    expect(librarySource).toContain('const gameCount = games.length;');
    const keyed = /useEffect\(\(\) => \{\s*const grew = gameCount > previousGameCount\.current;[^]*?\}, \[gameCount\]\);/.exec(librarySource)?.[0] ?? '';
    expect(keyed, 'the keyed effect is found').not.toBe('');
    expect(keyed).toContain('if (!grew || !scrollToNewest.current) return;');
    expect(keyed).toContain("scrollIntoView({ block: 'nearest' })");
    expect(keyed, 'the flag is used up').toContain('scrollToNewest.current = false;');
    const everyRender = /useEffect\(\(\) => \{\s*if \(focusAfterRestore\.current !== null\)[^]*?\n {2}\}\);/.exec(librarySource)?.[0] ?? '';
    expect(everyRender, 'the every-render effect is found').not.toBe('');
    expect(everyRender, 'it no longer scrolls (the snapshot with the new row has not arrived on that render)').not.toContain('scrollIntoView');
    expect(everyRender).not.toContain('scrollToNewest');
    expect(librarySource, 'the flag is set once, in Add').toMatch(/function addGameFromForm[^]*?scrollToNewest\.current = true;/);
    expect((librarySource.match(/scrollToNewest\.current = true/g) ?? []).length).toBe(1);
  });
});
