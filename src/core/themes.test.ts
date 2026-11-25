import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHARACTER_ID,
  DEFAULT_MODIFIER_ID,
  characterPackSchema,
  modifierPackSchema,
  type PackWarning,
} from './themes';
import type { OutgoingEvent } from './types';

const fiveLines = ['l1', 'l2', 'l3', 'l4', 'l5'];

function basePack(): Record<string, unknown> {
  return {
    id: 'coven',
    name: 'Moonlit Coven',
    setting: 'witchy',
    tone: 'dry',
    tiers: {
      '0': { accent: '#7a8fd6' },
      '1': { accent: '#d68a3c', sound: 'snd/tier1.mp3' },
      '2': { accent: '#c8283c', sound: 'snd/tier2.mp3' },
    },
    lines: { tier1: [...fiveLines], tier2: [...fiveLines] },
  };
}

describe('pack schemas', () => {
  it('t1 accepts a valid character pack', () => {
    const result = characterPackSchema.safeParse(basePack());
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.id).toBe('coven');
  });

  it('t2 modifier ceiling accepts 1 and 2, rejects 0, 3, one and a half, and a missing name', () => {
    for (const ceiling of [1, 2]) {
      expect(modifierPackSchema.safeParse({ id: 'm', name: 'M', ceiling }).success, `ceiling ${ceiling}`).toBe(true);
    }
    for (const ceiling of [0, 3, 1.5]) {
      expect(modifierPackSchema.safeParse({ id: 'm', name: 'M', ceiling }).success, `ceiling ${ceiling}`).toBe(false);
    }
    expect(modifierPackSchema.safeParse({ id: 'm', ceiling: 1 }).success, 'no name').toBe(false);
  });

  it('t3 id accepts lowercase digits hyphens and rejects uppercase space underscore empty, both kinds', () => {
    const withId = (id: string) => ({ ...basePack(), id });
    const modWithId = (id: string) => ({ id, name: 'M', ceiling: 1 });
    expect(characterPackSchema.safeParse(withId('a-b-2')).success, 'character a-b-2').toBe(true);
    expect(modifierPackSchema.safeParse(modWithId('a-b-2')).success, 'modifier a-b-2').toBe(true);
    for (const bad of ['Coven', 'a b', 'a_b', '']) {
      expect(characterPackSchema.safeParse(withId(bad)).success, `character "${bad}"`).toBe(false);
      expect(modifierPackSchema.safeParse(modWithId(bad)).success, `modifier "${bad}"`).toBe(false);
    }
  });

  it('t4 default ids are coven and intense', () => {
    expect(DEFAULT_CHARACTER_ID).toBe('coven');
    expect(DEFAULT_MODIFIER_ID).toBe('intense');
  });

  it('t5 PackWarning is assignable to the engine Warning event', () => {
    const w: PackWarning = { type: 'Warning', code: 'INVALID_PACK', message: 'm' };
    const e: Extract<OutgoingEvent, { type: 'Warning' }> = w;
    expect(e.code).toBe('INVALID_PACK');
  });
});

function withLines(lines: Record<string, unknown>): Record<string, unknown> {
  const base = basePack();
  return { ...base, lines: { ...(base.lines as Record<string, unknown>), ...lines } };
}

function firstIssue(pack: unknown): { path: PropertyKey[]; message: string } | null {
  const result = characterPackSchema.safeParse(pack);
  if (result.success) return null;
  const issue = result.error.issues[0];
  return { path: [...issue.path], message: issue.message };
}

describe('pack line rules', () => {
  const tier1With = (i: number, line: string) => {
    const lines = [...fiveLines];
    lines[i] = line;
    return withLines({ tier1: lines });
  };

  it('t1 line length 90 passes and 91 fails naming pool and index, length is UTF-16 units', () => {
    expect(firstIssue(tier1With(3, 'a'.repeat(90))), '90 chars').toBeNull();
    const long = firstIssue(tier1With(3, 'a'.repeat(91)));
    expect(long?.path, '91 path').toStrictEqual(['lines', 'tier1', 3]);
    expect(long?.message, '91 message').toBe('longer than 90 characters');
    expect(firstIssue(tier1With(3, '\u{1F600}'.repeat(45))), '45 emoji (length 90)').toBeNull();
    expect(firstIssue(tier1With(3, '\u{1F600}'.repeat(46)))?.path, '46 emoji (length 92)').toStrictEqual([
      'lines',
      'tier1',
      3,
    ]);
  });

  it('t2 empty and whitespace-only lines fail naming pool and index', () => {
    for (const bad of ['', '   ', '\t']) {
      const lines = [...fiveLines];
      lines[0] = bad;
      const issue = firstIssue(withLines({ tier2: lines }));
      expect(issue?.path, JSON.stringify(bad)).toStrictEqual(['lines', 'tier2', 0]);
      expect(issue?.message, JSON.stringify(bad)).toBe('empty line');
    }
  });

  it('t3 game and minutes tokens pass and any other brace fails and is named', () => {
    for (const ok of ['Hi {game}', '{minutes} min', '{game}{minutes}{game}']) {
      expect(firstIssue(tier1With(1, ok)), ok).toBeNull();
    }
    const cases: Array<[string, string]> = [
      ['x {foo} y', '"{foo}"'],
      ['{Game}', '"{Game}"'],
      ['{}', '"{}"'],
      ['oops {', '"{"'],
      ['a {game', '"{"'],
      ['oops }', '"}"'],
    ];
    for (const [line, offender] of cases) {
      const issue = firstIssue(tier1With(1, line));
      expect(issue?.path, line).toStrictEqual(['lines', 'tier1', 1]);
      expect(issue?.message, line).toContain(offender);
    }
  });

  it('t4 tier1 and tier2 need 5 lines, 4 fails, missing fails', () => {
    expect(firstIssue(withLines({ tier1: fiveLines.slice(0, 4) }))?.path, 'tier1 with 4').toStrictEqual([
      'lines',
      'tier1',
    ]);
    expect(firstIssue(withLines({ tier2: fiveLines.slice(0, 4) }))?.path, 'tier2 with 4').toStrictEqual([
      'lines',
      'tier2',
    ]);
    expect(firstIssue(withLines({ tier1: fiveLines, tier2: fiveLines })), '5 each').toBeNull();
    for (const pool of ['tier1', 'tier2']) {
      const base = basePack();
      const lines = { ...(base.lines as Record<string, unknown>) };
      delete lines[pool];
      expect(characterPackSchema.safeParse({ ...base, lines }).success, `missing ${pool}`).toBe(false);
    }
  });

  it('t5 optional tier0 and welcomeBack need 5 lines, line rules apply, absent passes', () => {
    expect(characterPackSchema.safeParse(basePack()).success, 'absent').toBe(true);
    for (const pool of ['tier0', 'welcomeBack']) {
      expect(firstIssue(withLines({ [pool]: fiveLines })), `${pool} with 5`).toBeNull();
      expect(firstIssue(withLines({ [pool]: fiveLines.slice(0, 4) }))?.path, `${pool} with 4`).toStrictEqual([
        'lines',
        pool,
      ]);
    }
    const lines = [...fiveLines];
    lines[2] = 'a'.repeat(91);
    expect(firstIssue(withLines({ welcomeBack: lines }))?.path, 'welcomeBack[2] 91').toStrictEqual([
      'lines',
      'welcomeBack',
      2,
    ]);
  });
});

type Tiers = Record<string, Record<string, unknown>>;

function withTierField(tier: string, field: string, value: unknown): Record<string, unknown> {
  const base = basePack();
  const tiers = structuredClone(base.tiers) as Tiers;
  if (value === undefined) delete tiers[tier][field];
  else tiers[tier][field] = value;
  return { ...base, tiers };
}

describe('pack tier and asset fields', () => {
  const TIERS = ['0', '1', '2'];

  it('t1 accent accepts either case, rejects short, named and malformed colours in every tier', () => {
    for (const tier of TIERS) {
      for (const ok of ['#7a8fd6', '#7A8FD6', '#aBc123']) {
        expect(firstIssue(withTierField(tier, 'accent', ok)), `tier ${tier} ${ok}`).toBeNull();
      }
      for (const bad of ['#fff', 'red', '#GGGGGG', '7a8fd6', '#7a8fd6a', '']) {
        expect(firstIssue(withTierField(tier, 'accent', bad))?.path, `tier ${tier} "${bad}"`).toStrictEqual([
          'tiers',
          tier,
          'accent',
        ]);
      }
      expect(firstIssue(withTierField(tier, 'accent', undefined))?.path, `tier ${tier} missing`).toStrictEqual([
        'tiers',
        tier,
        'accent',
      ]);
    }
  });

  it('t2 sound tiers 1 and 2 required, tier 0 optional, only mp3 and ogg lowercase', () => {
    for (const tier of ['1', '2']) {
      expect(firstIssue(withTierField(tier, 'sound', undefined))?.path, `tier ${tier} missing`).toStrictEqual([
        'tiers',
        tier,
        'sound',
      ]);
    }
    expect(firstIssue(withTierField('0', 'sound', undefined)), 'tier 0 missing').toBeNull();
    for (const tier of TIERS) {
      for (const ok of ['a.mp3', 'a.ogg']) {
        expect(firstIssue(withTierField(tier, 'sound', ok)), `tier ${tier} ${ok}`).toBeNull();
      }
      for (const bad of ['a.wav', 'a.MP3', 'a.png', 'a']) {
        expect(firstIssue(withTierField(tier, 'sound', bad))?.path, `tier ${tier} ${bad}`).toStrictEqual([
          'tiers',
          tier,
          'sound',
        ]);
      }
    }
  });

  it('t3 background optional per tier, only svg webp png lowercase', () => {
    expect(characterPackSchema.safeParse(basePack()).success, 'absent in all tiers').toBe(true);
    for (const tier of TIERS) {
      for (const ok of ['a.svg', 'a.webp', 'a.png']) {
        expect(firstIssue(withTierField(tier, 'background', ok)), `tier ${tier} ${ok}`).toBeNull();
      }
      for (const bad of ['a.gif', 'a.jpg', 'a.PNG']) {
        expect(firstIssue(withTierField(tier, 'background', bad))?.path, `tier ${tier} ${bad}`).toStrictEqual([
          'tiers',
          tier,
          'background',
        ]);
      }
    }
  });

  it('t4 accessory room pattern optional, each with its own extensions', () => {
    const allowed: Record<string, { ok: string[]; bad: string[] }> = {
      accessory: { ok: ['a.svg'], bad: ['a.png', 'a.webp'] },
      room: { ok: ['a.svg', 'a.webp', 'a.png'], bad: ['a.gif', 'a.SVG'] },
      pattern: { ok: ['a.svg'], bad: ['a.png', 'a.webp'] },
    };
    expect(characterPackSchema.safeParse(basePack()).success, 'all three absent').toBe(true);
    for (const [field, { ok, bad }] of Object.entries(allowed)) {
      for (const value of ok) {
        expect(firstIssue({ ...basePack(), [field]: value }), `${field} ${value}`).toBeNull();
      }
      for (const value of bad) {
        expect(firstIssue({ ...basePack(), [field]: value })?.path, `${field} ${value}`).toStrictEqual([field]);
      }
    }
  });

  it('t5 unknown keys at pack tier and lines level are ignored including help keys', () => {
    const base = basePack();
    const tiers = structuredClone(base.tiers) as Tiers;
    tiers['0'].note = 'x';
    tiers['1'].note = 'x';
    const lines = { ...(base.lines as Record<string, unknown>), _help: 'x' };
    const result = characterPackSchema.safeParse({ ...base, extra: 1, _help: 'x', tiers, lines });
    expect(result.success).toBe(true);
  });
});

describe('pack paths and identity fields', () => {
  it('t1 asset paths with dot, dot dot or a leading slash are rejected in all nine fields', () => {
    const fields: Array<{ label: string; ext: string; build: (value: string) => Record<string, unknown>; path: PropertyKey[] }> = [
      ...['0', '1', '2'].map((tier) => ({
        label: `background tier ${tier}`,
        ext: 'svg',
        build: (v: string) => withTierField(tier, 'background', v),
        path: ['tiers', tier, 'background'],
      })),
      ...['0', '1', '2'].map((tier) => ({
        label: `sound tier ${tier}`,
        ext: 'mp3',
        build: (v: string) => withTierField(tier, 'sound', v),
        path: ['tiers', tier, 'sound'],
      })),
      ...['accessory', 'room', 'pattern'].map((field) => ({
        label: field,
        ext: 'svg',
        build: (v: string) => ({ ...basePack(), [field]: v }),
        path: [field],
      })),
    ];
    expect(fields.length).toBe(9);
    for (const { label, ext, build, path } of fields) {
      for (const bad of [`./a.${ext}`, `../a.${ext}`, `a/../b.${ext}`, `a/./b.${ext}`, `/a.${ext}`]) {
        expect(firstIssue(build(bad))?.path, `${label} ${bad}`).toStrictEqual(path);
      }
      expect(firstIssue(build(`img/a.${ext}`)), `${label} img/a.${ext}`).toBeNull();
    }
  });

  it('t2 setting is one word like an id', () => {
    for (const ok of ['witchy', 'sci-fi', 'a1']) {
      expect(firstIssue({ ...basePack(), setting: ok }), ok).toBeNull();
    }
    for (const bad of ['two words', 'Witchy', 'a_b', '', ' witchy']) {
      expect(firstIssue({ ...basePack(), setting: bad })?.path, `"${bad}"`).toStrictEqual(['setting']);
    }
  });

  it('t3 name and tone must not be empty after trim', () => {
    for (const field of ['name', 'tone']) {
      for (const bad of ['', '   ']) {
        expect(firstIssue({ ...basePack(), [field]: bad })?.path, `${field} "${bad}"`).toStrictEqual([field]);
      }
      expect(firstIssue({ ...basePack(), [field]: ' Moonlit ' }), `${field} padded`).toBeNull();
    }
  });

  it('t4 missing id, name, setting, tone, tiers or lines fails naming the field', () => {
    for (const field of ['id', 'name', 'setting', 'tone', 'tiers', 'lines']) {
      const pack = basePack();
      delete pack[field];
      expect(firstIssue(pack)?.path, `missing ${field}`).toStrictEqual([field]);
    }
    const pack = basePack();
    const tiers = structuredClone(pack.tiers) as Tiers;
    delete tiers['1'];
    expect(firstIssue({ ...pack, tiers })?.path, 'missing tiers 1').toStrictEqual(['tiers', '1']);
  });
});

