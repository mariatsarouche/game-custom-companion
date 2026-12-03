import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../src/core/clock';
import { createActivityTracker } from './activity';
import { IGNORED_SCHEMES, registerActivitySources } from './activitySources';
import type { ActivityApi } from './activitySources';

type Listener = (event: never) => void;
const NAMES = [
  'onDidChangeTextDocument',
  'onDidSaveTextDocument',
  'onDidChangeTextEditorSelection',
  'onDidChangeTextEditorVisibleRanges',
  'onDidChangeActiveTextEditor',
  'onDidChangeActiveTerminal',
  'onDidOpenTerminal',
  'onDidChangeWindowState',
] as const;

function setup(focused = true) {
  const clock = new SimulatedClock(5_000_000);
  const tracker = createActivityTracker({ clock, focused });
  const listeners = new Map<string, Listener>();
  const disposed: string[] = [];
  const api = Object.fromEntries(
    NAMES.map((name) => [
      name,
      (listener: Listener) => {
        listeners.set(name, listener);
        return { dispose: () => void disposed.push(name) };
      },
    ]),
  ) as unknown as ActivityApi;
  const subscriptions = registerActivitySources(api, tracker);
  const fire = (name: (typeof NAMES)[number], event?: unknown) => (listeners.get(name) as (e: unknown) => void)(event);
  return { clock, tracker, subscriptions, fire, disposed };
}

const doc = (scheme = 'file') => ({ uri: { scheme } });
const editor = (scheme = 'file') => ({ textEditor: { document: doc(scheme) } });

describe('activity sources', () => {
  it('subscribes to all eight events, and each subscription can be disposed', () => {
    const s = setup();
    expect(s.subscriptions).toHaveLength(8);
    s.subscriptions.forEach((d) => d.dispose());
    expect([...s.disposed].sort()).toEqual([...NAMES].sort());
  });

  it('a text change counts (any open document, including an agent edit on a file)', () => {
    const s = setup();
    s.fire('onDidChangeTextDocument', { document: doc(), contentChanges: [{}] });
    expect(s.tracker.isActive()).toBe(true);
  });

  it('a text change with no content changes does not count', () => {
    const s = setup();
    s.fire('onDidChangeTextDocument', { document: doc(), contentChanges: [] });
    expect(s.tracker.isActive()).toBe(false);
  });

  it('a save counts', () => {
    const s = setup();
    s.fire('onDidSaveTextDocument', doc());
    expect(s.tracker.isActive()).toBe(true);
  });

  it('a selection change counts', () => {
    const s = setup();
    s.fire('onDidChangeTextEditorSelection', editor());
    expect(s.tracker.isActive()).toBe(true);
  });

  it('scrolling (visible ranges) counts', () => {
    const s = setup();
    s.fire('onDidChangeTextEditorVisibleRanges', editor());
    expect(s.tracker.isActive()).toBe(true);
  });

  it('changing the active editor counts, also when no editor is left', () => {
    const a = setup();
    a.fire('onDidChangeActiveTextEditor', editor());
    expect(a.tracker.isActive()).toBe(true);
    const b = setup();
    b.fire('onDidChangeActiveTextEditor', undefined);
    expect(b.tracker.isActive()).toBe(true);
  });

  it('changing the active terminal counts', () => {
    const s = setup();
    s.fire('onDidChangeActiveTerminal', {});
    expect(s.tracker.isActive()).toBe(true);
  });

  it('opening a terminal counts', () => {
    const s = setup();
    s.fire('onDidOpenTerminal', {});
    expect(s.tracker.isActive()).toBe(true);
  });

  it('gaining window focus counts as activity', () => {
    const s = setup(false);
    s.fire('onDidChangeWindowState', { focused: true });
    expect(s.tracker.isActive()).toBe(true);
  });

  it('losing window focus is not activity and stops counting', () => {
    const s = setup();
    s.fire('onDidChangeTextEditorSelection', editor());
    expect(s.tracker.isActive()).toBe(true);
    s.fire('onDidChangeWindowState', { focused: false });
    expect(s.tracker.isActive()).toBe(false);
  });

  it('losing focus on its own never creates activity', () => {
    const s = setup(false);
    s.fire('onDidChangeWindowState', { focused: false });
    s.fire('onDidChangeWindowState', { focused: true });
    expect(s.tracker.isActive()).toBe(true); // gaining focus is the activity
    const t = setup(true);
    t.fire('onDidChangeWindowState', { focused: false });
    t.tracker.setFocused(true);
    expect(t.tracker.isActive()).toBe(false);
  });

  it('activity in the idle cut-off keeps counting, and after 5 idle minutes counting stops', () => {
    const s = setup();
    s.fire('onDidChangeTextEditorSelection', editor());
    s.clock.advance(5 * 60_000 - 1);
    expect(s.tracker.isActive()).toBe(true);
    s.clock.advance(1);
    expect(s.tracker.isActive()).toBe(false);
  });

  it('ignores documents of log panels (output, log) for every document event', () => {
    expect(IGNORED_SCHEMES).toEqual(['output', 'log']);
    for (const scheme of IGNORED_SCHEMES) {
      const s = setup();
      s.fire('onDidChangeTextDocument', { document: doc(scheme), contentChanges: [{}] });
      s.fire('onDidSaveTextDocument', doc(scheme));
      s.fire('onDidChangeTextEditorSelection', editor(scheme));
      s.fire('onDidChangeTextEditorVisibleRanges', editor(scheme));
      expect(s.tracker.isActive()).toBe(false);
    }
  });

  it('counts other schemes such as untitled and notebook cells', () => {
    for (const scheme of ['untitled', 'vscode-notebook-cell', 'vscode-userdata']) {
      const s = setup();
      s.fire('onDidChangeTextDocument', { document: doc(scheme), contentChanges: [{}] });
      expect(s.tracker.isActive()).toBe(true);
    }
  });
});
