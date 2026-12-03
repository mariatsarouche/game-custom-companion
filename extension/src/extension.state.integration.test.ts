import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Fake } from './fakeVscode.test-helper';
import { makeContext, makeMemento } from './fakeVscode.test-helper';

const fake: Fake = await vi.hoisted(async () => (await import('./fakeVscode.test-helper')).createFake());
vi.mock('vscode', () => fake.vscode);

const MIN = 60_000;
const TICK = 15_000;
const SELECTION = { textEditor: { document: { uri: { scheme: 'file' } } } };

type Context = ReturnType<typeof makeContext>;

async function activateWith(globalState = makeMemento()): Promise<Context> {
  const { activate } = await import('./extension');
  const context = makeContext(globalState);
  await activate(context as never);
  return context;
}

async function deactivate(context: Context): Promise<void> {
  const ext = await import('./extension');
  ext.deactivate();
  context.subscriptions.forEach((s) => s.dispose());
  await vi.advanceTimersByTimeAsync(0); // let pending globalState writes finish
}

/** Activity every 15 s for `minutes`, with the 15 s tick running. */
async function codeFor(minutes: number): Promise<void> {
  for (let t = 0; t < minutes * MIN; t += TICK) {
    fake.handlers.get('selection')?.(SELECTION);
    await vi.advanceTimersByTimeAsync(TICK);
  }
}

/** No activity for `minutes`, ticks keep running. */
async function idleFor(minutes: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(minutes * MIN);
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 2, 9, 0, 0) });
  fake.reset({ maxContinuous: 10, dailyLimit: 240, breakLength: 10, idleMinutes: 1 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('state after a window reload (same globalState)', () => {
  it('today, continuous and tier are consistent right after activate, at tier 2', async () => {
    const memento = makeMemento();
    const first = await activateWith(memento);
    await codeFor(11);
    expect(fake.readStatus().tier).toBe(2);
    expect(fake.messages.map((m) => m.kind)).toEqual(['info', 'warning']);
    await deactivate(first);

    fake.reset(fake.state.settings);
    const second = await activateWith(memento); // no tick yet
    const s = fake.readStatus();
    expect(s.continuous).toBeLessThanOrEqual(s.today);
    expect(s.today).toBeGreaterThanOrEqual(10);
    expect(s.tier).toBe(2);
    expect(s.mood).toBe('nightmare');
    await deactivate(second);
  });

  it('a reload after an idle gap shorter than the break: continuous never exceeds today', async () => {
    const memento = makeMemento();
    const first = await activateWith(memento);
    await codeFor(4);
    await idleFor(6); // counting stops after 1 idle minute, 5 minute gap < 10 minute break
    await codeFor(4);
    await deactivate(first);

    fake.reset(fake.state.settings);
    const second = await activateWith(memento);
    const s = fake.readStatus();
    expect(s.continuous).toBeLessThanOrEqual(s.today);
    await deactivate(second);
  });

  it('after a reload the run keeps its reminders: no repeat at the same tier, no silent climb', async () => {
    const memento = makeMemento();
    const first = await activateWith(memento);
    await codeFor(8); // tier 1
    expect(fake.messages.map((m) => m.kind)).toEqual(['info']);
    await deactivate(first);

    fake.reset(fake.state.settings);
    const second = await activateWith(memento);
    expect(fake.readStatus().tier).toBe(1);
    await codeFor(3); // past 10 minutes of coding: tier 2
    expect(fake.messages.map((m) => m.kind)).toEqual(['warning']);
    await deactivate(second);
  });

  it('a reload after a real break starts a new run: continuous 0, tier 0, reminders again', async () => {
    const memento = makeMemento();
    const first = await activateWith(memento);
    await codeFor(11);
    await deactivate(first);
    vi.setSystemTime(Date.now() + 20 * MIN); // the window was closed for 20 minutes

    fake.reset(fake.state.settings);
    const second = await activateWith(memento);
    const s = fake.readStatus();
    expect(s.continuous).toBe(0);
    expect(s.tier).toBe(0);
    await codeFor(11);
    expect(fake.messages.map((m) => m.kind)).toEqual(['info', 'warning']);
    await deactivate(second);
  });
});

describe('settings change mid-run', () => {
  it('maxContinuous 120 -> 2 after 1 minute: tier 1 and tier 2 messages still appear', async () => {
    fake.reset({ ...fake.state.settings, maxContinuous: 120 });
    const context = await activateWith();
    await codeFor(1);
    fake.setSettings({ maxContinuous: 2 });
    await codeFor(2);
    expect(fake.messages.map((m) => m.kind)).toEqual(['info', 'warning']);
    expect(fake.readStatus().tier).toBe(2);
    await deactivate(context);
  });

  it('the status bar shows the new tier as soon as the setting changes', async () => {
    fake.reset({ ...fake.state.settings, maxContinuous: 120 });
    const context = await activateWith();
    await codeFor(3);
    fake.setSettings({ maxContinuous: 2 });
    expect(fake.readStatus().tier).toBe(2);
    await deactivate(context);
  });
});

describe('idle time is not continuous', () => {
  it('a gap shorter than the break is not counted as continuous', async () => {
    const context = await activateWith();
    await codeFor(3);
    await idleFor(6);
    await codeFor(1);
    const s = fake.readStatus();
    expect(s.continuous).toBe(s.today);
    expect(s.continuous).toBeLessThan(8);
    await deactivate(context);
  });

  it('continuous goes to 0 after a break, today keeps the total', async () => {
    const context = await activateWith();
    await codeFor(3);
    await idleFor(12);
    const s = fake.readStatus();
    expect(s.continuous).toBe(0);
    expect(s.today).toBeGreaterThanOrEqual(3);
    await deactivate(context);
  });

  it('a sleep with no ticks is not counted, neither in today nor in continuous', async () => {
    const context = await activateWith();
    await codeFor(3);
    vi.setSystemTime(Date.now() + 60 * MIN); // laptop asleep: wall time moves, no timers ran
    await vi.advanceTimersByTimeAsync(TICK);
    const s = fake.readStatus();
    expect(s.today).toBeLessThanOrEqual(5);
    expect(s.continuous).toBeLessThanOrEqual(s.today);
    await deactivate(context);
  });
});

describe('saved run state', () => {
  it('invalid saved run state starts a new run and is logged', async () => {
    const memento = makeMemento();
    await memento.update('costumeCompanion.run', '{broken');
    const context = await activateWith(memento);
    expect(fake.outputLines.some((l) => l.includes('RUN_STATE_INVALID'))).toBe(true);
    expect(fake.readStatus().continuous).toBe(0);
    await deactivate(context);
  });
});

describe('reminders only while counting', () => {
  it('a tier reached while counting pauses gives no message until counting resumes', async () => {
    fake.reset({ ...fake.state.settings, maxContinuous: 120 });
    const context = await activateWith();
    await codeFor(3);
    await idleFor(3); // counting paused (idle 1 minute), run kept (break 10)
    fake.setSettings({ maxContinuous: 2 }); // tier 2 at once, but nobody is counting
    await vi.advanceTimersByTimeAsync(4 * TICK);
    expect(fake.readStatus().tier).toBe(2);
    expect(fake.messages).toEqual([]);
    await codeFor(1); // counting again: one warning
    expect(fake.messages.map((m) => m.kind)).toEqual(['warning']);
    await deactivate(context);
  });
});
