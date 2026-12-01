import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../src/core/clock';
import { createActivityTracker, DEFAULT_IDLE_MINUTES } from './activity';

const START = 1_000_000;
const MIN = 60_000;

function setup(opts: { focused?: boolean; idleMinutes?: number } = {}) {
  const clock = new SimulatedClock(START);
  const tracker = createActivityTracker({ clock, ...opts });
  return { clock, tracker };
}

describe('activity tracker', () => {
  it('the default idle cut-off is 5 minutes', () => {
    expect(DEFAULT_IDLE_MINUTES).toBe(5);
  });

  it('is inactive before any activity', () => {
    expect(setup().tracker.isActive()).toBe(false);
  });

  it('is active right after activity in a focused window', () => {
    const { tracker } = setup();
    tracker.onActivity();
    expect(tracker.isActive()).toBe(true);
  });

  it('stays active one ms before the idle cut-off and stops exactly at 5 minutes', () => {
    const { clock, tracker } = setup();
    tracker.onActivity();
    clock.advance(5 * MIN - 1);
    expect(tracker.isActive()).toBe(true);
    clock.advance(1);
    expect(tracker.isActive()).toBe(false);
  });

  it('uses the idleMinutes it is given', () => {
    const { clock, tracker } = setup({ idleMinutes: 1 });
    tracker.onActivity();
    clock.advance(MIN - 1);
    expect(tracker.isActive()).toBe(true);
    clock.advance(1);
    expect(tracker.isActive()).toBe(false);
  });

  it('setIdleMinutes changes the cut-off at once, for the last activity too', () => {
    const { clock, tracker } = setup({ idleMinutes: 5 });
    tracker.onActivity();
    clock.advance(3 * MIN);
    expect(tracker.isActive()).toBe(true);
    tracker.setIdleMinutes(2);
    expect(tracker.isActive()).toBe(false);
    tracker.setIdleMinutes(60);
    expect(tracker.isActive()).toBe(true);
    clock.advance(57 * MIN - 1);
    expect(tracker.isActive()).toBe(true);
    clock.advance(1);
    expect(tracker.isActive()).toBe(false);
  });

  it('new activity restarts the idle time', () => {
    const { clock, tracker } = setup();
    tracker.onActivity();
    clock.advance(4 * MIN);
    tracker.onActivity();
    clock.advance(4 * MIN);
    expect(tracker.isActive()).toBe(true);
  });

  it('is inactive while the window is not focused, even with fresh activity', () => {
    const { tracker } = setup();
    tracker.onActivity();
    tracker.setFocused(false);
    expect(tracker.isActive()).toBe(false);
  });

  it('is active again when focus returns inside the idle time', () => {
    const { clock, tracker } = setup();
    tracker.onActivity();
    tracker.setFocused(false);
    clock.advance(30_000);
    tracker.setFocused(true);
    expect(tracker.isActive()).toBe(true);
  });

  it('activity while unfocused still counts once focus returns inside the idle time', () => {
    const { tracker } = setup({ focused: false });
    tracker.onActivity();
    expect(tracker.isActive()).toBe(false);
    tracker.setFocused(true);
    expect(tracker.isActive()).toBe(true);
  });

  it('focus alone without activity is not activity', () => {
    const { tracker } = setup({ focused: true });
    tracker.setFocused(true);
    expect(tracker.isActive()).toBe(false);
  });

  it('activeUntil: null before activity, last activity plus idle time after', () => {
    const { clock, tracker } = setup({ idleMinutes: 5 });
    expect(tracker.activeUntil()).toBeNull();
    tracker.onActivity();
    expect(tracker.activeUntil()).toBe(START + 5 * MIN);
    clock.advance(MIN);
    tracker.onActivity();
    expect(tracker.activeUntil()).toBe(START + 6 * MIN);
  });

  it('activeUntil: the moment focus was lost when that came first; cleared when focus returns', () => {
    const { clock, tracker } = setup({ idleMinutes: 5 });
    tracker.onActivity();
    clock.advance(2 * MIN);
    tracker.setFocused(false);
    clock.advance(10 * MIN);
    expect(tracker.activeUntil()).toBe(START + 2 * MIN);
    tracker.setFocused(true);
    expect(tracker.activeUntil()).toBe(START + 5 * MIN);
  });
});
