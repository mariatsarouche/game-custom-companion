import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createStatusItems, ICON_PRIORITY, MINUTES_PRIORITY } from './statusItems';
import type { StatusItemLike } from './statusItems';
import type { StatusView } from './statusView';

class FakeItem implements StatusItemLike {
  text = '';
  shown = false;
  disposed = false;
  name?: string;
  tooltip?: unknown;
  command?: unknown;
  color?: unknown;
  backgroundColor?: unknown;
  readonly priority: number;
  constructor(priority: number) {
    this.priority = priority;
  }
  show() {
    this.shown = true;
  }
  dispose() {
    this.disposed = true;
  }
}

function setup() {
  const items: FakeItem[] = [];
  const status = createStatusItems(
    {
      createItem: (priority) => {
        const item = new FakeItem(priority);
        items.push(item);
        return item;
      },
      themeColor: (id) => ({ themeColor: id }),
    },
    'costumeCompanion.chooseCostume',
  );
  return { items, status, icon: items[0], minutes: items[1] };
}

const view = (background: string | null): StatusView => ({
  iconText: '$(cc-ghost)',
  text: '42 min',
  color: '#8a63d2',
  background,
  tooltip: 'Today: 42 min\nContinuous: 10 min\nMood: spooky',
});

describe('status items', () => {
  it('creates two items with adjacent priorities, the icon to the left of the minutes', () => {
    const s = setup();
    expect(s.items).toHaveLength(2);
    expect(ICON_PRIORITY - MINUTES_PRIORITY).toBe(1);
    expect([s.icon.priority, s.minutes.priority]).toEqual([ICON_PRIORITY, MINUTES_PRIORITY]);
  });

  it('both items open the Choose costume command', () => {
    const s = setup();
    expect(s.icon.command).toBe('costumeCompanion.chooseCostume');
    expect(s.minutes.command).toBe('costumeCompanion.chooseCostume');
  });

  it('the icon item shows the font icon and has no colour; the minutes item has the costume colour', () => {
    const s = setup();
    s.status.render(view(null));
    expect(s.icon.text).toBe('$(cc-ghost)');
    expect(s.icon.color).toBeUndefined();
    expect(s.minutes.text).toBe('42 min');
    expect(s.minutes.color).toBe('#8a63d2');
    expect(s.icon.shown && s.minutes.shown).toBe(true);
  });

  it('both items get the same tooltip', () => {
    const s = setup();
    s.status.render(view(null));
    expect(s.icon.tooltip).toBe(s.minutes.tooltip);
    expect(s.icon.tooltip).toContain('Mood: spooky');
  });

  it('both items get the tier background, and none at tier 0', () => {
    const s = setup();
    s.status.render(view('statusBarItem.errorBackground'));
    expect(s.icon.backgroundColor).toEqual({ themeColor: 'statusBarItem.errorBackground' });
    expect(s.minutes.backgroundColor).toEqual({ themeColor: 'statusBarItem.errorBackground' });
    s.status.render(view(null));
    expect(s.icon.backgroundColor).toBeUndefined();
    expect(s.minutes.backgroundColor).toBeUndefined();
  });

  it('dispose disposes both items', () => {
    const s = setup();
    s.status.dispose();
    expect(s.icon.disposed && s.minutes.disposed).toBe(true);
  });
});

describe('cc-ghost font icon', () => {
  const root = new URL('../', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
    version: string;
    contributes: { icons: Record<string, { default: { fontPath: string; fontCharacter: string } }> };
  };
  const icon = manifest.contributes.icons['cc-ghost'];

  it('is contributed with a font path and a private-use character', () => {
    expect(icon.default.fontPath).toBe('./fonts/cc-ghost.woff');
    expect(icon.default.fontCharacter).toBe('\\F101');
  });

  it('the font file is a WOFF and the glyph SVG has the body with two eye holes, no stroke', () => {
    const woff = readFileSync(new URL(icon.default.fontPath, root));
    expect(woff.subarray(0, 4).toString('latin1')).toBe('wOFF');
    const svg = readFileSync(new URL('fonts/cc-ghost.svg', root), 'utf8');
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).not.toContain('stroke');
    const d = /\sd="([^"]+)"/.exec(svg)?.[1] ?? '';
    expect(d.match(/M/g)).toHaveLength(3); // body + two eyes
  });

  it('the package is version 0.0.3 and ships the font', () => {
    expect(manifest.version).toBe('0.0.3');
    expect(readFileSync(new URL('.vscodeignore', root), 'utf8')).toContain('!fonts/cc-ghost.woff');
  });
});
