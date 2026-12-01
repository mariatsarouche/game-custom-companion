import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../src/core/clock';
import { ACTIVITY_WINDOW_MS, createActivityTracker } from './activity';

const START = 1_000_000;

function setup(focused?: boolean) {
  const clock = new SimulatedClock(START);
  const tracker = createActivityTracker({ clock, focused });
  return { clock, tracker };
}

describe('activity tracker', () => {
  it('uses a 2 minute window', () => {
    expect(ACTIVITY_WINDOW_MS).toBe(120_000);
  });

  it('is inactive before any edit', () => {
    expect(setup().tracker.isActive()).toBe(false);
  });

  it('is active right after an edit in a focused window', () => {
    const { tracker } = setup();
    tracker.onEdit();
    expect(tracker.isActive()).toBe(true);
  });

  it('stays active one ms before the window ends and stops exactly at 2 minutes', () => {
    const { clock, tracker } = setup();
    tracker.onEdit();
    clock.advance(ACTIVITY_WINDOW_MS - 1);
    expect(tracker.isActive()).toBe(true);
    clock.advance(1);
    expect(tracker.isActive()).toBe(false);
  });

  it('a new edit restarts the window', () => {
    const { clock, tracker } = setup();
    tracker.onEdit();
    clock.advance(100_000);
    tracker.onEdit();
    clock.advance(100_000);
    expect(tracker.isActive()).toBe(true);
  });

  it('is inactive while the window is not focused, even with a fresh edit', () => {
    const { tracker } = setup();
    tracker.onEdit();
    tracker.setFocused(false);
    expect(tracker.isActive()).toBe(false);
  });

  it('is active again when focus returns inside the window', () => {
    const { clock, tracker } = setup();
    tracker.onEdit();
    tracker.setFocused(false);
    clock.advance(30_000);
    tracker.setFocused(true);
    expect(tracker.isActive()).toBe(true);
  });

  it('edits while unfocused still count once focus returns inside the window', () => {
    const { tracker } = setup(false);
    tracker.onEdit();
    expect(tracker.isActive()).toBe(false);
    tracker.setFocused(true);
    expect(tracker.isActive()).toBe(true);
  });

  it('focus alone without an edit is not activity', () => {
    const { tracker } = setup(true);
    tracker.setFocused(true);
    expect(tracker.isActive()).toBe(false);
  });
});
