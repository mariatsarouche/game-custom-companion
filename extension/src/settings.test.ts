import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS } from '../../src/core/goals';
import { SimulatedClock } from '../../src/core/clock';
import { SeededRng } from '../../src/core/rng';
import { fixedOffsetLocalTime } from '../../src/core/test-helpers';
import { createActivityTracker } from './activity';
import { chooseCostume } from './commands';
import type { ChooseCostumeApi, QuickPickItemLike } from './commands';
import { COSTUME_COLOURS, costumeColour } from './costumes';
import { createHost } from './host';
import { RAW_PACKS } from './packs';
import { DEFAULT_SCARE_LEVEL, isHexColour, resolveSettings } from './settings';
import { DEFAULT_IDLE_MINUTES } from './activity';

const AVAILABLE = ['coven'];
const config = (values: Record<string, unknown>) => ({ get: <T>(key: string) => values[key] as T | undefined });

describe('resolveSettings', () => {
  it('uses the app defaults when nothing is set', () => {
    const s = resolveSettings(config({}), AVAILABLE);
    expect(s.costume).toBe('coven');
    expect(s.goals).toEqual(DEFAULT_GOALS);
    expect(s.goals).toEqual({ dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 });
    expect(s.scareLevel).toBe('intense');
    expect(s.idleMinutes).toBe(5);
    expect(s.colour).toBeNull();
    expect(s.packIds).toEqual(['coven', 'intense']);
  });

  it('idleMinutes accepts whole numbers 1 to 60 and falls back to 5 otherwise', () => {
    const idle = (value: unknown) => resolveSettings(config({ idleMinutes: value }), AVAILABLE).idleMinutes;
    expect(DEFAULT_IDLE_MINUTES).toBe(5);
    expect([idle(1), idle(7), idle(60)]).toEqual([1, 7, 60]);
    for (const bad of [0, 61, -3, 2.5, '10', null, NaN, Infinity]) expect(idle(bad)).toBe(5);
  });

  it('reads valid values', () => {
    const s = resolveSettings(
      config({ costume: 'coven', dailyLimit: 90, maxContinuous: 45, breakLength: 5, scareLevel: 'mild', colour: '#ff8800' }),
      AVAILABLE,
    );
    expect(s.goals).toEqual({ dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 5 });
    expect(s.scareLevel).toBe('mild');
    expect(s.colour).toBe('#ff8800');
    expect(s.packIds).toEqual(['coven', 'mild']);
  });

  it('each bad field falls back alone', () => {
    const s = resolveSettings(
      config({ costume: 'nope', dailyLimit: 0, maxContinuous: 1.5, breakLength: '10', scareLevel: 'extreme', colour: 'red' }),
      AVAILABLE,
    );
    expect(s.costume).toBe('coven');
    expect(s.goals).toEqual(DEFAULT_GOALS);
    expect(s.scareLevel).toBe(DEFAULT_SCARE_LEVEL);
    expect(s.colour).toBeNull();
    const partial = resolveSettings(config({ dailyLimit: 30, maxContinuous: -1 }), AVAILABLE);
    expect(partial.goals).toEqual({ dailyLimitMinutes: 30, maxContinuousMinutes: 120, breakMinutes: 10 });
  });

  it('rejects a costume that is known to the table but has no pack', () => {
    expect(resolveSettings(config({ costume: 'prism' }), AVAILABLE).costume).toBe('coven');
  });

  it('accepts #rgb and #rrggbb only', () => {
    expect(isHexColour('#abc')).toBe(true);
    expect(isHexColour('#AABBCC')).toBe(true);
    for (const bad of ['', 'abc', '#abcd', '#12345g', '#1234567', 12, null, undefined]) expect(isHexColour(bad)).toBe(false);
  });
});

describe('costume colours', () => {
  it('has the colours of the three costumes', () => {
    expect(costumeColour('coven')).toBe('#8a63d2');
    expect(costumeColour('prism')).toBe('#00e5ff');
    expect(costumeColour('christmas')).toBe('#c8102e');
    expect(Object.keys(COSTUME_COLOURS).sort()).toEqual(['christmas', 'coven', 'prism']);
  });
  it('falls back for an unknown costume', () => {
    expect(costumeColour('zzz')).toBe('#8a63d2');
  });
});

describe('package.json manifest', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    engines: { vscode: string };
    contributes: {
      commands: { command: string; title: string; category: string }[];
      configuration: { properties: Record<string, { enum?: string[]; default: unknown; type: string; minimum?: number; maximum?: number }> };
    };
  };
  const props = manifest.contributes.configuration.properties;

  it('costume enum equals the character packs that exist, in code and on disk', () => {
    const inCode = RAW_PACKS.filter((p) => p.dir.startsWith('character/')).map((p) => p.dir.split('/')[1]).sort();
    const onDisk = readdirSync(new URL('../../src/packs/character', import.meta.url)).sort();
    expect(props['costumeCompanion.costume'].enum).toEqual(inCode);
    expect(inCode).toEqual(onDisk);
    expect(props['costumeCompanion.costume'].default).toBe('coven');
  });

  it('has the six settings with the app defaults', () => {
    expect(Object.keys(props).sort()).toEqual(
      ['colour', 'costume', 'breakLength', 'dailyLimit', 'idleMinutes', 'maxContinuous', 'scareLevel'].map((k) => `costumeCompanion.${k}`).sort(),
    );
    expect(props['costumeCompanion.dailyLimit'].default).toBe(DEFAULT_GOALS.dailyLimitMinutes);
    expect(props['costumeCompanion.maxContinuous'].default).toBe(DEFAULT_GOALS.maxContinuousMinutes);
    expect(props['costumeCompanion.breakLength'].default).toBe(DEFAULT_GOALS.breakMinutes);
    expect(props['costumeCompanion.scareLevel'].enum).toEqual(['mild', 'intense']);
    expect(props['costumeCompanion.scareLevel'].default).toBe('intense');
    expect(props['costumeCompanion.colour'].default).toBe('');
    const idle = props['costumeCompanion.idleMinutes'];
    expect([idle.type, idle.default, idle.minimum, idle.maximum]).toEqual(['integer', 5, 1, 60]);
  });

  it('declares the Choose costume command and conservative engine', () => {
    expect(manifest.engines.vscode).toBe('^1.90.0');
    expect(manifest.contributes.commands).toEqual([
      { command: 'costumeCompanion.chooseCostume', title: 'Choose costume', category: 'Costume Companion' },
    ]);
  });

  it('colour pattern matches the same values as isHexColour (plus empty)', () => {
    const pattern = new RegExp((props['costumeCompanion.colour'] as unknown as { pattern: string }).pattern);
    for (const ok of ['', '#abc', '#aabbcc']) expect(pattern.test(ok)).toBe(true);
    for (const bad of ['abc', '#abcd', '#xyz']) expect(pattern.test(bad)).toBe(false);
  });
});

describe('Choose costume command', () => {
  function fakeApi(pick: (items: QuickPickItemLike[]) => QuickPickItemLike | undefined) {
    const updates: { section: string; key: string; value: string }[] = [];
    const shown: QuickPickItemLike[][] = [];
    const api: ChooseCostumeApi = {
      showQuickPick: async (items) => {
        shown.push(items);
        return pick(items);
      },
      updateSetting: async (section, key, value) => {
        updates.push({ section, key, value });
      },
    };
    return { api, updates, shown };
  }

  it('lists the costumes, marks the current one and writes only the costume setting', async () => {
    const f = fakeApi((items) => items[0]);
    const chosen = await chooseCostume(f.api, [{ id: 'coven', name: 'Coven' }], 'coven');
    expect(chosen).toBe('coven');
    expect(f.shown[0]).toEqual([{ label: 'Coven', description: 'coven', picked: true }]);
    expect(f.updates).toEqual([{ section: 'costumeCompanion', key: 'costume', value: 'coven' }]);
  });

  it('writes nothing when the pick is cancelled', async () => {
    const f = fakeApi(() => undefined);
    expect(await chooseCostume(f.api, [{ id: 'coven', name: 'Coven' }], 'coven')).toBeUndefined();
    expect(f.updates).toEqual([]);
  });
});

describe('host.applySettings', () => {
  async function build() {
    const clock = new SimulatedClock(Date.UTC(2026, 11, 2, 10));
    const data = new Map<string, unknown>();
    let n = 0;
    return createHost({
      clock,
      rng: new SeededRng(1),
      ids: () => `id-${++n}`,
      localTime: fixedOffsetLocalTime(0),
      memento: { get: <T>(k: string) => data.get(k) as T | undefined, update: async (k, v) => void data.set(k, v) },
      tracker: createActivityTracker({ clock }),
    });
  }

  it('moves goals and packs into the engine', async () => {
    const host = await build();
    const events = host.applySettings(
      resolveSettings(config({ dailyLimit: 60, maxContinuous: 30, breakLength: 3, scareLevel: 'mild' }), AVAILABLE),
    );
    expect(events).toEqual([]);
    const snap = host.engine.getSnapshot();
    expect(snap.goals).toEqual({ dailyLimitMinutes: 60, maxContinuousMinutes: 30, breakMinutes: 3 });
    expect(snap.activePackIds).toEqual(['coven', 'mild']);
  });

  it('sets the idle cut-off of the tracker', async () => {
    const clock = new SimulatedClock(Date.UTC(2026, 11, 2, 10));
    const tracker = createActivityTracker({ clock });
    const host = await createHost({
      clock,
      rng: new SeededRng(1),
      ids: () => 'id',
      localTime: fixedOffsetLocalTime(0),
      memento: { get: () => undefined, update: async () => undefined },
      tracker,
    });
    host.applySettings(resolveSettings(config({ idleMinutes: 1 }), AVAILABLE));
    tracker.onActivity();
    clock.advance(59_999);
    expect(tracker.isActive()).toBe(true);
    clock.advance(1);
    expect(tracker.isActive()).toBe(false);
  });

  it('dispatches nothing when the settings already match', async () => {
    const host = await build();
    const s = resolveSettings(config({}), AVAILABLE);
    host.applySettings(s);
    let notified = 0;
    host.engine.subscribe(() => {
      notified += 1;
    });
    expect(host.applySettings(s)).toEqual([]);
    expect(notified).toBe(0); // the engine notifies on every accepted dispatch, so none was sent
    host.applySettings(resolveSettings(config({ breakLength: 4 }), AVAILABLE));
    expect(notified).toBeGreaterThan(0);
  });
});
