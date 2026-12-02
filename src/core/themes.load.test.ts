import { describe, expect, it } from 'vitest';
import { loadPacks, resolveActive, type RawPack } from './themes';

const LINES = ['l1 {game}', 'l2 {minutes}', 'l3', 'l4', 'l5'];

const ASSET_URLS: Record<string, string> = {
  'img/bg0.webp': '/u/bg0.webp',
  'img/bg1.webp': '/u/bg1.webp',
  'img/bg2.webp': '/u/bg2.webp',
  'snd/t0.mp3': '/u/s0.mp3',
  'snd/t1.mp3': '/u/s1.mp3',
  'snd/t2.mp3': '/u/s2.mp3',
  'img/acc.svg': '/u/acc.svg',
  'img/room.webp': '/u/room.webp',
  'img/pat.svg': '/u/pat.svg',
};

function fullPack(id: string): Record<string, unknown> {
  return {
    id,
    name: `Name ${id}`,
    setting: 'witchy',
    tone: 'dry',
    accessory: 'img/acc.svg',
    room: 'img/room.webp',
    pattern: 'img/pat.svg',
    tiers: {
      '0': { accent: '#000001', background: 'img/bg0.webp', sound: 'snd/t0.mp3' },
      '1': { accent: '#000002', background: 'img/bg1.webp', sound: 'snd/t1.mp3' },
      '2': { accent: '#000003', background: 'img/bg2.webp', sound: 'snd/t2.mp3' },
    },
    lines: { tier1: [...LINES], tier2: [...LINES] },
  };
}

function minimalPack(id: string): Record<string, unknown> {
  return {
    id,
    name: `Name ${id}`,
    setting: 'witchy',
    tone: 'dry',
    tiers: {
      '0': { accent: '#000001' },
      '1': { accent: '#000002', sound: 'snd/t1.mp3' },
      '2': { accent: '#000003', sound: 'snd/t2.mp3' },
    },
    lines: { tier1: [...LINES], tier2: [...LINES] },
  };
}

function modifier(id: string, ceiling: number): Record<string, unknown> {
  return { id, name: `Mod ${id}`, ceiling };
}

/** Assets for every given dir: key dir + '/' + path. */
function assetsFor(dirs: readonly string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const dir of dirs) {
    for (const [path, url] of Object.entries(ASSET_URLS)) map.set(`${dir}/${path}`, url);
  }
  return map;
}

describe('loadPacks basics', () => {
  it('t1 kind comes from the first dir segment and lists keep input order', () => {
    const raw: RawPack[] = [
      { dir: 'character/coven', data: fullPack('coven') },
      { dir: 'modifier/mild', data: modifier('mild', 1) },
      { dir: 'character/ghoul', data: fullPack('ghoul') },
      { dir: 'modifier/intense', data: modifier('intense', 2) },
    ];
    const out = loadPacks(raw, assetsFor(['character/coven', 'character/ghoul']));
    expect(out.characters.map((c) => c.id)).toStrictEqual(['coven', 'ghoul']);
    expect(out.modifiers.map((m) => m.id)).toStrictEqual(['mild', 'intense']);
    expect(out.modifiers.map((m) => m.ceiling)).toStrictEqual([1, 2]);
    expect(out.warnings).toStrictEqual([]);
    expect(out.characters[0].lines.tier1).toStrictEqual(LINES);
  });

  it('t2 asset paths become URLs from the assets map', () => {
    const out = loadPacks([{ dir: 'character/coven', data: fullPack('coven') }], assetsFor(['character/coven']));
    const pack = out.characters[0];
    expect([pack.tiers[0].background, pack.tiers[1].background, pack.tiers[2].background]).toStrictEqual([
      '/u/bg0.webp',
      '/u/bg1.webp',
      '/u/bg2.webp',
    ]);
    expect([pack.tiers[0].sound, pack.tiers[1].sound, pack.tiers[2].sound]).toStrictEqual([
      '/u/s0.mp3',
      '/u/s1.mp3',
      '/u/s2.mp3',
    ]);
    expect(pack.accessory).toBe('/u/acc.svg');
    expect(pack.room).toBe('/u/room.webp');
    expect(pack.pattern).toBe('/u/pat.svg');
  });

  it('t3 absent optional fields become null', () => {
    const out = loadPacks([{ dir: 'character/min', data: minimalPack('min') }], assetsFor(['character/min']));
    const pack = out.characters[0];
    expect(pack.accessory).toBeNull();
    expect(pack.room).toBeNull();
    expect(pack.pattern).toBeNull();
    expect(pack.tiers[0].background).toBeNull();
    expect(pack.tiers[1].background).toBeNull();
    expect(pack.tiers[2].background).toBeNull();
    expect(pack.tiers[0].sound).toBeNull();
  });

  it('t4 tier keys 0 1 2 become a tier keyed record', () => {
    const out = loadPacks([{ dir: 'character/coven', data: fullPack('coven') }], assetsFor(['character/coven']));
    const tiers = out.characters[0].tiers;
    expect(tiers[0].accent).toBe('#000001');
    expect(tiers[1].accent).toBe('#000002');
    expect(tiers[2].accent).toBe('#000003');
    expect(Object.keys(tiers)).toStrictEqual(['0', '1', '2']);
  });

  it('t5 empty input gives empty lists and no warnings', () => {
    expect(loadPacks([], new Map())).toStrictEqual({ characters: [], modifiers: [], warnings: [] });
  });
});

describe('loadPacks invalid packs', () => {
  const good = (id: string): RawPack => ({ dir: `character/${id}`, data: fullPack(id) });

  function badLine(id: string): Record<string, unknown> {
    const pack = fullPack(id);
    const tier1 = [...LINES];
    tier1[3] = 'a'.repeat(91);
    return { ...pack, lines: { tier1, tier2: [...LINES] } };
  }

  it('t1 INVALID_PACK message is id, path and reason', () => {
    const out = loadPacks([{ dir: 'character/bad', data: badLine('bad') }], assetsFor(['character/bad']));
    expect(out.characters).toStrictEqual([]);
    expect(out.warnings).toStrictEqual([
      { type: 'Warning', code: 'INVALID_PACK', message: 'bad: lines.tier1[3]: longer than 90 characters' },
    ]);
  });

  it('t2 INVALID_PACK for a pack without an id names the dir', () => {
    const out = loadPacks([{ dir: 'character/broken', data: { name: 'x' } }], new Map());
    expect(out.warnings).toHaveLength(1);
    expect(out.warnings[0].code).toBe('INVALID_PACK');
    expect(out.warnings[0].message.startsWith('character/broken: ')).toBe(true);
  });

  it('t3 one bad pack among good ones, the others load in input order', () => {
    const raw: RawPack[] = [good('g1'), { dir: 'character/bad', data: badLine('bad') }, good('g2')];
    const out = loadPacks(raw, assetsFor(['character/g1', 'character/bad', 'character/g2']));
    expect(out.characters.map((c) => c.id)).toStrictEqual(['g1', 'g2']);
    expect(out.warnings).toHaveLength(1);
    expect(out.warnings[0].code).toBe('INVALID_PACK');
  });

  it('t4 dir rules reject unknown first segment, last segment not the id, deeper modifier dir', () => {
    const rejected: RawPack[] = [
      { dir: 'theme/coven', data: fullPack('coven') },
      { dir: 'coven', data: fullPack('coven') },
      { dir: 'character/other', data: fullPack('coven') },
      { dir: 'modifier/x/mild', data: modifier('mild', 1) },
    ];
    for (const entry of rejected) {
      const out = loadPacks([entry], assetsFor([entry.dir]));
      expect(out.characters, entry.dir).toStrictEqual([]);
      expect(out.modifiers, entry.dir).toStrictEqual([]);
      expect(out.warnings, entry.dir).toHaveLength(1);
      expect(out.warnings[0].code, entry.dir).toBe('INVALID_PACK');
      expect(out.warnings[0].message, entry.dir).toContain(entry.dir);
    }
    const deep: RawPack = { dir: 'character/pack/coven', data: fullPack('coven') };
    const ok = loadPacks([deep], assetsFor([deep.dir]));
    expect(ok.characters.map((c) => c.id)).toStrictEqual(['coven']);
    expect(ok.warnings).toStrictEqual([]);
  });
});

describe('loadPacks duplicates', () => {
  const named = (dir: string, id: string, name: string): RawPack => ({
    dir,
    data: { ...fullPack(id), name },
  });

  it('t1 a repeated id keeps the first and reports DUPLICATE_PACK with the id', () => {
    const dirs = ['character/coven', 'character/a/coven', 'character/b/coven'];
    const raw = [
      named(dirs[0], 'coven', 'First'),
      named(dirs[1], 'coven', 'Second'),
      named(dirs[2], 'coven', 'Third'),
    ];
    const out = loadPacks(raw, assetsFor(dirs));
    expect(out.characters.map((c) => c.name)).toStrictEqual(['First']);
    expect(out.warnings).toHaveLength(2);
    for (const w of out.warnings) {
      expect(w.code).toBe('DUPLICATE_PACK');
      expect(w.message).toContain('coven');
    }
  });

  it('t2 ids are unique across kinds', () => {
    const character: RawPack = { dir: 'character/mild', data: fullPack('mild') };
    const mod: RawPack = { dir: 'modifier/mild', data: modifier('mild', 1) };
    const assets = assetsFor(['character/mild']);

    const first = loadPacks([character, mod], assets);
    expect(first.characters.map((c) => c.id)).toStrictEqual(['mild']);
    expect(first.modifiers).toStrictEqual([]);
    expect(first.warnings.map((w) => w.code)).toStrictEqual(['DUPLICATE_PACK']);

    const second = loadPacks([mod, character], assets);
    expect(second.modifiers.map((m) => m.id)).toStrictEqual(['mild']);
    expect(second.characters).toStrictEqual([]);
    expect(second.warnings.map((w) => w.code)).toStrictEqual(['DUPLICATE_PACK']);
  });

  it('t3 validity comes before duplicates', () => {
    const validRaw: RawPack = { dir: 'character/coven', data: fullPack('coven') };
    const pack = fullPack('coven');
    const invalidRaw: RawPack = {
      dir: 'character/a/coven',
      data: { ...pack, lines: { tier1: ['a'.repeat(91), ...LINES.slice(1)], tier2: [...LINES] } },
    };
    const assets = assetsFor(['character/coven', 'character/a/coven']);

    const validFirst = loadPacks([validRaw, invalidRaw], assets);
    expect(validFirst.warnings.map((w) => w.code)).toStrictEqual(['INVALID_PACK']);
    expect(validFirst.characters.map((c) => c.id)).toStrictEqual(['coven']);

    const invalidFirst = loadPacks([invalidRaw, validRaw], assets);
    expect(invalidFirst.warnings.map((w) => w.code)).toStrictEqual(['INVALID_PACK']);
    expect(invalidFirst.characters.map((c) => c.id)).toStrictEqual(['coven']);
  });
});


describe('loadPacks missing assets', () => {
  const DIR = 'character/coven';

  const FIELDS: Array<{ label: string; path: string }> = [
    { label: 'background tier 0', path: 'img/bg0.webp' },
    { label: 'background tier 1', path: 'img/bg1.webp' },
    { label: 'background tier 2', path: 'img/bg2.webp' },
    { label: 'sound tier 0', path: 'snd/t0.mp3' },
    { label: 'sound tier 1', path: 'snd/t1.mp3' },
    { label: 'sound tier 2', path: 'snd/t2.mp3' },
    { label: 'accessory', path: 'img/acc.svg' },
    { label: 'room', path: 'img/room.webp' },
    { label: 'pattern', path: 'img/pat.svg' },
  ];

  function without(dir: string, path: string): Map<string, string> {
    const assets = assetsFor([dir]);
    assets.delete(`${dir}/${path}`);
    return assets;
  }

  function expectMissing(path: string, label: string): void {
    const out = loadPacks([{ dir: DIR, data: fullPack('coven') }], without(DIR, path));
    expect(out.characters, label).toStrictEqual([]);
    expect(out.warnings, label).toHaveLength(1);
    expect(out.warnings[0].code, label).toBe('MISSING_ASSET');
    expect(out.warnings[0].message, label).toContain(`${DIR}/${path}`);
  }

  it('t1 MISSING_ASSET for each background and sound field', () => {
    for (const { label, path } of FIELDS.slice(0, 6)) expectMissing(path, label);
  });

  it('t2 MISSING_ASSET for accessory room and pattern', () => {
    for (const { label, path } of FIELDS.slice(6)) expectMissing(path, label);
  });

  it('t3 asset key is dir plus slash plus path and the warning names it', () => {
    const noDir = new Map<string, string>();
    for (const [path, url] of Object.entries(ASSET_URLS)) noDir.set(path, url);
    const bad = loadPacks([{ dir: DIR, data: fullPack('coven') }], noDir);
    expect(bad.characters).toStrictEqual([]);
    expect(bad.warnings).toHaveLength(1);
    expect(bad.warnings[0].code).toBe('MISSING_ASSET');
    expect(bad.warnings[0].message).toContain('character/coven/img/');
    const good = loadPacks([{ dir: DIR, data: fullPack('coven') }], assetsFor([DIR]));
    expect(good.characters.map((c) => c.id)).toStrictEqual(['coven']);
    expect(good.warnings).toStrictEqual([]);
  });

  it('t4 a pack missing an asset is skipped and the others load', () => {
    const assets = assetsFor(['character/g1', 'character/g2']);
    for (const [path, url] of Object.entries(ASSET_URLS)) {
      if (path !== 'img/room.webp') assets.set(`character/x/${path}`, url);
    }
    const raw: RawPack[] = [
      { dir: 'character/g1', data: fullPack('g1') },
      { dir: 'character/x', data: fullPack('x') },
      { dir: 'character/g2', data: fullPack('g2') },
    ];
    const out = loadPacks(raw, assets);
    expect(out.characters.map((c) => c.id)).toStrictEqual(['g1', 'g2']);
    expect(out.warnings).toHaveLength(1);
    expect(out.warnings[0].code).toBe('MISSING_ASSET');
  });

  it('t5 an invalid pack with a missing file reports INVALID_PACK only', () => {
    const pack = fullPack('coven');
    const data = { ...pack, lines: { tier1: ['a'.repeat(91), ...LINES.slice(1)], tier2: [...LINES] } };
    const out = loadPacks([{ dir: DIR, data }], without(DIR, 'img/room.webp'));
    expect(out.characters).toStrictEqual([]);
    expect(out.warnings.map((w) => w.code)).toStrictEqual(['INVALID_PACK']);
  });
});

describe('resolveActive', () => {
  function characterList(ids: readonly string[]) {
    const dirs = ids.map((id) => `character/${id}`);
    const raw: RawPack[] = ids.map((id) => ({ dir: `character/${id}`, data: fullPack(id) }));
    return loadPacks(raw, assetsFor(dirs)).characters;
  }
  function modifierList(ids: readonly string[]) {
    const raw: RawPack[] = ids.map((id) => ({ dir: `modifier/${id}`, data: modifier(id, id === 'mild' ? 1 : 2) }));
    return loadPacks(raw, new Map()).modifiers;
  }
  const chars = characterList(['coven', 'ghoul']);
  const mods = modifierList(['mild', 'intense']);
  const pick = (ids: string[], c = chars, m = mods) => {
    const out = resolveActive(ids, c, m);
    return { character: out.character?.id ?? null, modifier: out.modifier?.id ?? null };
  };

  it('t1 two valid ids give that character and modifier, reversed order gives the same', () => {
    expect(pick(['ghoul', 'mild'])).toStrictEqual({ character: 'ghoul', modifier: 'mild' });
    expect(pick(['mild', 'ghoul'])).toStrictEqual({ character: 'ghoul', modifier: 'mild' });
  });

  it('t2 the first id of each kind wins', () => {
    expect(pick(['ghoul', 'coven', 'mild', 'intense'])).toStrictEqual({ character: 'ghoul', modifier: 'mild' });
  });

  it('t3 an unknown modifier replaced by the default character id keeps the character', () => {
    expect(pick(['ghoul', 'coven'])).toStrictEqual({ character: 'ghoul', modifier: 'intense' });
  });

  it('t4 an empty list gives both defaults', () => {
    const reordered = characterList(['ghoul', 'coven']);
    const reorderedMods = modifierList(['mild', 'intense']);
    expect(pick([], reordered, reorderedMods)).toStrictEqual({ character: 'coven', modifier: 'intense' });
  });

  it('t5 a default that is not loaded gives null', () => {
    expect(pick([], characterList(['ghoul']), mods).character).toBeNull();
    expect(pick([], chars, modifierList(['mild'])).modifier).toBeNull();
    expect(pick(['ghoul'], characterList(['ghoul']), mods).character).toBe('ghoul');
  });
});


describe('loadPacks rim and backdrop', () => {
  it('a valid rim is kept, and a pack without one has no rim key', () => {
    const withRim = loadPacks([{ dir: 'character/a', data: { ...minimalPack('a'), rim: '#C8A24A' } }], assetsFor(['character/a']));
    expect(withRim.warnings).toStrictEqual([]);
    expect(withRim.characters[0].rim).toBe('#C8A24A');
    const without = loadPacks([{ dir: 'character/b', data: minimalPack('b') }], assetsFor(['character/b']));
    expect(without.characters[0]).not.toHaveProperty('rim');
  });

  it('an invalid rim gives INVALID_PACK naming the pack and the field', () => {
    for (const rim of ['gold', '#fff', '#12345g', '123456', '', 7]) {
      const out = loadPacks([{ dir: 'character/a', data: { ...minimalPack('a'), rim } }], new Map());
      expect(out.characters, String(rim)).toStrictEqual([]);
      expect(out.warnings, String(rim)).toHaveLength(1);
      expect(out.warnings[0].code, String(rim)).toBe('INVALID_PACK');
      expect(out.warnings[0].message.startsWith('a: rim: '), out.warnings[0].message).toBe(true);
    }
  });

  it('a backdrop becomes a URL, only .webp is accepted, and a missing file is MISSING_ASSET', () => {
    const assets = assetsFor(['character/a']);
    assets.set('character/a/back.webp', '/u/back.webp');
    const ok = loadPacks([{ dir: 'character/a', data: { ...minimalPack('a'), backdrop: 'back.webp' } }], assets);
    expect(ok.warnings).toStrictEqual([]);
    expect(ok.characters[0].backdrop).toBe('/u/back.webp');
    expect(loadPacks([{ dir: 'character/b', data: minimalPack('b') }], assetsFor(['character/b'])).characters[0]).not.toHaveProperty('backdrop');
    const bad = loadPacks([{ dir: 'character/a', data: { ...minimalPack('a'), backdrop: 'back.png' } }], assets);
    expect(bad.warnings[0].message.startsWith('a: backdrop: ')).toBe(true);
    const missing = loadPacks([{ dir: 'character/a', data: { ...minimalPack('a'), backdrop: 'gone.webp' } }], assets);
    expect(missing.warnings[0].code).toBe('MISSING_ASSET');
  });
});

describe('loadPacks welcome', () => {
  const welcome = { firstOpen: 'Welcome in.', afterBreak: 'Welcome back.' };
  const load = (value: unknown) =>
    loadPacks([{ dir: 'character/a', data: { ...minimalPack('a'), welcome: value } }], assetsFor(['character/a']));

  it('keeps a valid welcome, and a pack without one has no welcome key', () => {
    expect(load(welcome).characters[0].welcome).toStrictEqual(welcome);
    expect(loadPacks([{ dir: 'character/b', data: minimalPack('b') }], assetsFor(['character/b'])).characters[0]).not.toHaveProperty('welcome');
  });

  it('rejects a missing, blank, long or braced note, naming the pack and the field', () => {
    const cases: Array<[string, unknown, string]> = [
      ['missing afterBreak', { firstOpen: 'x' }, 'a: welcome.afterBreak: '],
      ['blank firstOpen', { ...welcome, firstOpen: '  ' }, 'a: welcome.firstOpen: '],
      ['91 characters', { ...welcome, afterBreak: 'x'.repeat(91) }, 'a: welcome.afterBreak: '],
      ['placeholder', { ...welcome, firstOpen: 'Hi {game}' }, 'a: welcome.firstOpen: '],
      ['stray brace', { ...welcome, firstOpen: 'Hi }' }, 'a: welcome.firstOpen: '],
    ];
    for (const [label, value, prefix] of cases) {
      const out = load(value);
      expect(out.characters, label).toStrictEqual([]);
      expect(out.warnings[0]?.code, label).toBe('INVALID_PACK');
      expect(out.warnings[0]?.message.startsWith(prefix), `${label}: ${out.warnings[0]?.message}`).toBe(true);
    }
    expect(load({ ...welcome, afterBreak: 'x'.repeat(90) }).warnings).toStrictEqual([]);
  });
});
