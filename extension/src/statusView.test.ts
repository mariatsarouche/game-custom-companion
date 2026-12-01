import { describe, expect, it } from 'vitest';
import type { ModifierPack } from '../../src/core/themes';
import type { Tier } from '../../src/core/types';
import { buildStatusView, GHOST_ICON_TEXT } from './statusView';

const MODIFIERS: ModifierPack[] = [
  { id: 'mild', name: 'Mild', ceiling: 1 },
  { id: 'intense', name: 'Intense', ceiling: 2 },
];
const base = { costume: 'coven', colour: null, scareLevel: 'intense' } as const;
const snap = (today: number, continuous: number, tier: Tier) => ({
  totals: { todayMinutes: today, weekMinutes: today, perGame: {} },
  continuousMinutes: continuous,
  tier,
});

describe('status view', () => {
  it('the icon item shows the cc-ghost font icon and the minutes item whole minutes of today', () => {
    expect(GHOST_ICON_TEXT).toBe('$(cc-ghost)');
    const view = buildStatusView(snap(42.9, 5, 0), base, MODIFIERS);
    expect(view.iconText).toBe('$(cc-ghost)');
    expect(view.text).toBe('42 min');
    expect(buildStatusView(snap(0, 0, 0), base, MODIFIERS).text).toBe('0 min');
  });

  it('the minutes text has no icon and no emoji', () => {
    const view = buildStatusView(snap(1, 1, 0), base, MODIFIERS);
    expect(view.text).not.toContain('$(');
    expect(view.text).not.toContain('👻');
  });

  it('colours the text per costume', () => {
    expect(buildStatusView(snap(1, 1, 0), base, MODIFIERS).color).toBe('#8a63d2');
    expect(buildStatusView(snap(1, 1, 0), { ...base, costume: 'prism' }, MODIFIERS).color).toBe('#00e5ff');
    expect(buildStatusView(snap(1, 1, 0), { ...base, costume: 'christmas' }, MODIFIERS).color).toBe('#c8102e');
  });

  it('the colour override beats the costume colour', () => {
    expect(buildStatusView(snap(1, 1, 0), { ...base, colour: '#123456' }, MODIFIERS).color).toBe('#123456');
  });

  it('background: none at tier 0, warning at tier 1, error at tier 2', () => {
    expect(buildStatusView(snap(1, 1, 0), base, MODIFIERS).background).toBeNull();
    expect(buildStatusView(snap(1, 1, 1), base, MODIFIERS).background).toBe('statusBarItem.warningBackground');
    expect(buildStatusView(snap(1, 1, 2), base, MODIFIERS).background).toBe('statusBarItem.errorBackground');
  });

  it('Mild caps the tier at 1, in background and mood', () => {
    const view = buildStatusView(snap(1, 1, 2), { ...base, scareLevel: 'mild' }, MODIFIERS);
    expect(view.background).toBe('statusBarItem.warningBackground');
    expect(view.tooltip).toContain('Mood: scary');
  });

  it('tooltip has today, continuous and the mood word', () => {
    expect(buildStatusView(snap(61.5, 30.2, 0), base, MODIFIERS).tooltip).toBe('Today: 61 min\nContinuous: 30 min\nMood: spooky');
    expect(buildStatusView(snap(1, 1, 1), base, MODIFIERS).tooltip).toContain('Mood: scary');
    expect(buildStatusView(snap(1, 1, 2), base, MODIFIERS).tooltip).toContain('Mood: nightmare');
  });
});
