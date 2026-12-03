import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createStatusItems, STATUS_PRIORITY } from './statusItems';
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
  return { items, status, item: items[0] };
}

const view = (background: string | null): StatusView => ({
  text: '$(cc-ghost) 42 min',
  color: '#8a63d2',
  background,
  tooltip: 'Today: 42 min\nContinuous: 10 min\nMood: spooky',
});

describe('status item', () => {
  it('is ONE item, so there is no gap between the ghost and the minutes', () => {
    const s = setup();
    expect(s.items).toHaveLength(1);
    expect(s.item.priority).toBe(STATUS_PRIORITY);
  });

  it('opens the Choose costume command', () => {
    expect(setup().item.command).toBe('costumeCompanion.chooseCostume');
  });

  it('shows "$(cc-ghost) 42 min" in the costume colour with the tooltip', () => {
    const s = setup();
    s.status.render(view(null));
    expect(s.item.text).toBe('$(cc-ghost) 42 min');
    expect(s.item.color).toBe('#8a63d2');
    expect(s.item.tooltip).toContain('Mood: spooky');
    expect(s.item.shown).toBe(true);
  });

  it('gets the tier background, and none at tier 0', () => {
    const s = setup();
    s.status.render(view('statusBarItem.errorBackground'));
    expect(s.item.backgroundColor).toEqual({ themeColor: 'statusBarItem.errorBackground' });
    s.status.render(view('statusBarItem.warningBackground'));
    expect(s.item.backgroundColor).toEqual({ themeColor: 'statusBarItem.warningBackground' });
    s.status.render(view(null));
    expect(s.item.backgroundColor).toBeUndefined();
  });

  it('dispose disposes the item', () => {
    const s = setup();
    s.status.dispose();
    expect(s.item.disposed).toBe(true);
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

  it('the package is version 0.0.6 and ships the font', () => {
    expect(manifest.version).toBe('0.0.6');
    expect(readFileSync(new URL('.vscodeignore', root), 'utf8')).toContain('!fonts/cc-ghost.woff');
  });
});
