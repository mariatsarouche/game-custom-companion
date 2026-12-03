import { describe, expect, it } from 'vitest';
import { effectiveTier, loadPacks } from '../core/themes';
import type { ModifierPack } from '../core/themes';
import { collectPacks } from './collectPacks';

const MAX_LINE = 90;
const MIN_POOL = 5;
const ALLOWED = ['{game}', '{minutes}'];

function loadAll() {
  const collected = collectPacks();
  return loadPacks(collected.raw, collected.assets);
}

function allLines() {
  const out: { pack: string; pool: string; line: string }[] = [];
  for (const character of loadAll().characters) {
    for (const [pool, lines] of Object.entries(character.lines)) {
      for (const line of lines ?? []) out.push({ pack: character.id, pool, line });
    }
  }
  return out;
}

describe('all packs in src/packs', () => {
  it('load with zero warnings, and coven is among them (so the checks below are not vacuous)', () => {
    const loaded = loadAll();
    expect(loaded.warnings).toStrictEqual([]);
    expect(loaded.characters.map((c) => c.id)).toContain('coven');
  });

  it('every pool of every character has at least 5 lines', () => {
    const characters = loadAll().characters;
    expect(characters.length).toBeGreaterThan(0);
    expect(characters.map((c) => c.id)).toContain('coven');
    for (const character of characters) {
      const pools = Object.entries(character.lines);
      expect(pools.map(([name]) => name)).toEqual(expect.arrayContaining(['tier1', 'tier2']));
      for (const [pool, lines] of pools) {
        expect(lines?.length ?? 0, `${character.id}.${pool}`).toBeGreaterThanOrEqual(MIN_POOL);
      }
    }
  });

  it('coven has exactly 10 lines in tier1 and in tier2', () => {
    const coven = loadAll().characters.find((c) => c.id === 'coven');
    expect(coven?.lines.tier1?.length).toBe(10);
    expect(coven?.lines.tier2?.length).toBe(10);
  });

  it('every line is at most 90 characters', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(0);
    for (const { pack, pool, line } of lines) {
      expect(line.length, `${pack}.${pool}: ${line}`).toBeLessThanOrEqual(MAX_LINE);
    }
  });

  it('the only placeholders are {game} and {minutes}, and no stray braces remain', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(0);
    for (const { pack, pool, line } of lines) {
      const groups = line.match(/\{[^{}]*\}/g) ?? [];
      for (const group of groups) expect(ALLOWED, `${pack}.${pool}: ${line}`).toContain(group);
      expect(line.replace(/\{[^{}]*\}/g, ''), `${pack}.${pool}: ${line}`).not.toMatch(/[{}]/);
    }
  });
});

describe('pack looks', () => {
  it('coven has a gold rim and a backdrop that resolved to a URL', () => {
    const coven = loadAll().characters.find((c) => c.id === 'coven');
    expect(coven?.rim).toBe('#d4af37');
    expect(coven?.backdrop).toMatch(/backdrop.*\.webp$/);
  });
});

const draftFiles = import.meta.glob<string>('../../docs/drafts/lines.md', { query: '?raw', import: 'default', eager: true });

/** The lines of one section of docs/drafts/lines.md, e.g. 'prism tier1', in file order. */
function draftLines(section: string): string[] {
  const text = Object.values(draftFiles)[0] ?? '';
  const out: string[] = [];
  let inside = false;
  for (const row of text.split('\n')) {
    if (row.startsWith('## ')) inside = row.slice(3).startsWith(`${section} `) || row.slice(3) === section;
    else if (inside && row.startsWith('- ')) out.push(row.slice(2));
  }
  return out;
}

/** Packs written by the author in docs/drafts/lines.md: their lines must be copied exactly. */
const DRAFTED = ['prism', 'xmas'];

describe('every pack in the drafts file and its assets', () => {
  it('the drafts file is found and has lines', () => {
    expect(draftLines('prism tier1').length).toBe(10);
  });

  it('drafted packs have 10 + 10 lines, equal to the drafts file, in order', () => {
    for (const id of DRAFTED) {
      const pack = loadAll().characters.find((c) => c.id === id);
      expect(pack, `${id} loaded`).toBeDefined();
      expect(pack?.lines.tier1, `${id} tier1`).toStrictEqual(draftLines(`${id} tier1`));
      expect(pack?.lines.tier2, `${id} tier2`).toStrictEqual(draftLines(`${id} tier2`));
      expect(pack?.lines.tier1?.length).toBe(10);
      expect(pack?.lines.tier2?.length).toBe(10);
    }
  });

  it('every character has sounds for tiers 1 and 2 as resolved URLs', () => {
    const characters = loadAll().characters;
    expect(characters.map((c) => c.id)).toStrictEqual(expect.arrayContaining(['coven', ...DRAFTED]));
    for (const pack of characters) {
      expect(pack.tiers[1].sound, `${pack.id} tier1 sound`).toMatch(/\.mp3$/);
      expect(pack.tiers[2].sound, `${pack.id} tier2 sound`).toMatch(/\.mp3$/);
    }
  });

  it('coven loads first', () => {
    expect(loadAll().characters[0]?.id).toBe('coven');
  });

  it('with Mild every pack stays at tier 1 or lower', () => {
    const mild: ModifierPack = { id: 'mild', name: 'Mild', ceiling: 1 };
    for (const pack of loadAll().characters) {
      expect(effectiveTier(2, mild), pack.id).toBe(1);
      expect(effectiveTier(1, mild), pack.id).toBe(1);
    }
  });
});

describe('prism', () => {
  it('is calm, has no accessory, a cyan-white rim, a backdrop and accents for all three tiers', () => {
    const prism = loadAll().characters.find((c) => c.id === 'prism');
    expect(prism?.name).toBe('Prism');
    expect(prism?.setting).toBe('calm');
    expect(prism?.accessory).toBeNull();
    expect(prism?.rim).toBe('#bfeeff');
    expect(prism?.backdrop).toMatch(/backdrop.*\.webp$/);
    expect([0, 1, 2].map((t) => prism?.tiers[t as 0 | 1 | 2].accent)).toStrictEqual(['#62c6e6', '#b79df0', '#f29bb8']);
  });
});

describe('xmas', () => {
  it('has the hat, a backdrop, a silver rim and accents for all three tiers', () => {
    const xmas = loadAll().characters.find((c) => c.id === 'xmas');
    expect(xmas?.name).toBe('Xmas');
    expect(xmas?.accessory).toMatch(/accessory.*\.svg$/);
    expect(xmas?.backdrop).toMatch(/backdrop.*\.webp$/);
    expect(xmas?.rim).toBe('#d5deee');
    expect([0, 1, 2].map((t) => xmas?.tiers[t as 0 | 1 | 2].accent)).toStrictEqual(['#6fb4e8', '#e6b422', '#e8505b']);
  });
});

describe('welcome notes', () => {
  /** The 'pack kind: text' rows of the welcome section of docs/drafts/lines.md. */
  function draftWelcome(): Map<string, string> {
    const text = Object.values(draftFiles)[0] ?? '';
    const out = new Map<string, string>();
    for (const row of text.split('\n')) {
      const m = /^- (\w+) (firstOpen|afterBreak): (.*)$/.exec(row);
      if (m !== null) out.set(`${m[1]} ${m[2]}`, m[3] ?? '');
    }
    return out;
  }

  it('every pack has both notes, copied exactly from the drafts file, at most 90 characters with no braces', () => {
    const drafts = draftWelcome();
    expect(drafts.size, 'draft rows').toBe(6);
    for (const pack of loadAll().characters) {
      for (const kind of ['firstOpen', 'afterBreak'] as const) {
        const line = pack.welcome?.[kind];
        expect(line, `${pack.id} ${kind}`).toBe(drafts.get(`${pack.id} ${kind}`));
        expect((line ?? '').length, `${pack.id} ${kind}`).toBeLessThanOrEqual(MAX_LINE);
        expect(line, `${pack.id} ${kind}`).not.toMatch(/[{}]/);
      }
    }
  });
});

const licenseFiles = import.meta.glob<string>('../../docs/asset-licenses.md', { query: '?raw', import: 'default', eager: true });
const packAssets = import.meta.glob<string>('../packs/**/*.{mp3,ogg,webp,svg}', { query: '?url', import: 'default', eager: true });

describe('asset licences', () => {
  it('every sound, picture and svg in src/packs has a row in docs/asset-licenses.md, and none says "not used yet"', () => {
    const doc = Object.values(licenseFiles)[0] ?? '';
    const files = Object.keys(packAssets).map((key) => key.replace('../', 'src/'));
    expect(files.length, 'assets found').toBeGreaterThanOrEqual(11);
    for (const file of files) expect(doc, file).toContain(`| ${file} |`);
    expect(doc).not.toContain('not used yet');
  });
});
