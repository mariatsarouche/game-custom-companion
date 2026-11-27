import { describe, expect, it } from 'vitest';
import { loadPacks } from '../core/themes';
import { collectFromGlobs, collectPacks } from './collectPacks';

const BASE = '../packs/character/coven/';

describe('collectFromGlobs', () => {
  it('pack keys give dirs', () => {
    const { raw } = collectFromGlobs(
      {
        '../packs/character/coven/pack.json': { id: 'coven' },
        '../packs/modifier/mild.json': { id: 'mild' },
      },
      {},
      {},
    );
    expect(raw).toStrictEqual([
      { dir: 'character/coven', data: { id: 'coven' } },
      { dir: 'modifier/mild', data: { id: 'mild' } },
    ]);
  });

  it('an asset key maps to the url given', () => {
    const { assets } = collectFromGlobs({}, { [`${BASE}snd/tier1.mp3`]: '/a/t1-h.mp3' }, {});
    expect(assets.get('character/coven/snd/tier1.mp3')).toBe('/a/t1-h.mp3');
  });

  it('rawSvg holds only svg text keyed by the url', () => {
    const { rawSvg } = collectFromGlobs(
      {},
      {
        [`${BASE}acc.svg`]: '/a/acc-1.svg',
        [`${BASE}bg.webp`]: '/a/bg-1.webp',
        [`${BASE}snd/tier1.mp3`]: '/a/t1-h.mp3',
      },
      { [`${BASE}acc.svg`]: '<svg id="acc"/>' },
    );
    expect(rawSvg).toStrictEqual(new Map([['/a/acc-1.svg', '<svg id="acc"/>']]));
  });

  it('unrelated files are ignored and empty globs give empties', () => {
    const { raw } = collectFromGlobs(
      {
        '../packs/readme.json': { id: 'x' },
        '../packs/other/x/pack.json': { id: 'x' },
        '../packs/character/coven/extra.json': { id: 'x' },
        '../packs/modifier/sub/deep.json': { id: 'x' },
        '../packs/modifier/mild.json': { id: 'mild' },
      },
      {},
      {},
    );
    expect(raw).toStrictEqual([{ dir: 'modifier/mild', data: { id: 'mild' } }]);
    const empty = collectFromGlobs({}, {}, {});
    expect(empty.raw).toStrictEqual([]);
    expect(empty.assets.size).toBe(0);
    expect(empty.rawSvg.size).toBe(0);
  });

  it('the output feeds loadPacks with no warnings and every rawSvg key is an assets value', () => {
    const lines = (prefix: string) => [1, 2, 3, 4, 5].map((i) => `${prefix}${String(i)} {game}`);
    const coven = {
      id: 'coven',
      name: 'Coven',
      setting: 'witchy',
      tone: 'dry',
      accessory: 'acc.svg',
      tiers: {
        '0': { accent: '#112233' },
        '1': { accent: '#223344', sound: 'snd/tier1.mp3' },
        '2': { accent: '#334455', sound: 'snd/tier2.mp3' },
      },
      lines: { tier1: lines('A'), tier2: lines('B') },
    };
    const collected = collectFromGlobs(
      {
        [`${BASE}pack.json`]: coven,
        '../packs/modifier/mild.json': { id: 'mild', name: 'Mild', ceiling: 1 },
      },
      {
        [`${BASE}acc.svg`]: '/a/acc-1.svg',
        [`${BASE}snd/tier1.mp3`]: '/a/t1-h.mp3',
        [`${BASE}snd/tier2.mp3`]: '/a/t2-h.mp3',
      },
      { [`${BASE}acc.svg`]: '<svg/>' },
    );
    const loaded = loadPacks(collected.raw, collected.assets);
    expect(loaded.warnings).toStrictEqual([]);
    expect(loaded.characters.map((c) => c.id)).toStrictEqual(['coven']);
    const urls = [...collected.assets.values()];
    expect(collected.rawSvg.size).toBe(1);
    for (const key of collected.rawSvg.keys()) expect(urls).toContain(key);
  });
});

describe('collectPacks real folder', () => {
  it('the real folder loads with zero warnings', () => {
    const collected = collectPacks();
    const loaded = loadPacks(collected.raw, collected.assets);
    expect(loaded.warnings).toStrictEqual([]);
    expect(loaded.characters.map((c) => c.id)).toContain('coven');
    const ceilings = Object.fromEntries(loaded.modifiers.map((m) => [m.id, m.ceiling]));
    expect(ceilings).toStrictEqual({ intense: 2, mild: 1 });
  });

  it('coven sound urls are real urls', () => {
    const collected = collectPacks();
    const coven = loadPacks(collected.raw, collected.assets).characters.find((c) => c.id === 'coven');
    const tier1 = coven?.tiers[1].sound;
    const tier2 = coven?.tiers[2].sound;
    expect(typeof tier1 === 'string' && tier1.endsWith('/tier1.mp3')).toBe(true);
    expect(typeof tier2 === 'string' && tier2.endsWith('/tier2.mp3')).toBe(true);
  });

  it('every rawSvg key is an asset url that ends in svg', () => {
    const collected = collectPacks();
    const urls = [...collected.assets.values()];
    expect(collected.rawSvg.size).toBeGreaterThan(0);
    for (const key of collected.rawSvg.keys()) {
      expect(urls).toContain(key);
    }
  });
});
