import { describe, expect, it } from 'vitest';
import { closeAtHeartbeat, EMPTY_RUN, heartbeat, startCounting, stopCounting, viewRun } from './run';
import { EMPTY_REMINDERS, loadRun, RUN_KEY, saveRun } from './runStore';

const MIN = 60_000;
const BREAK = 10 * MIN;
const T0 = 1_000_000_000;

describe('run tracker', () => {
  it('no run before counting starts', () => {
    expect(viewRun(EMPTY_RUN, T0, BREAK)).toEqual({ runStart: null, activeMinutes: 0, counting: false });
  });

  it('counts the open stretch up to now', () => {
    const run = startCounting(EMPTY_RUN, T0, BREAK);
    expect(viewRun(run, T0 + 3 * MIN, BREAK)).toEqual({ runStart: T0, activeMinutes: 3, counting: true });
  });

  it('a gap shorter than the break keeps the run, and the gap is not counted', () => {
    let run = startCounting(EMPTY_RUN, T0, BREAK);
    run = stopCounting(run, T0 + 3 * MIN);
    run = startCounting(run, T0 + 12 * MIN + 59_999, BREAK); // gap 9:59.999
    const view = viewRun(run, T0 + 14 * MIN + 59_999, BREAK);
    expect(view.runStart).toBe(T0);
    expect(view.activeMinutes).toBe(5);
  });

  it('a gap of exactly the break starts a new run', () => {
    let run = startCounting(EMPTY_RUN, T0, BREAK);
    run = stopCounting(run, T0 + 3 * MIN);
    run = startCounting(run, T0 + 13 * MIN, BREAK);
    expect(viewRun(run, T0 + 14 * MIN, BREAK)).toEqual({ runStart: T0 + 13 * MIN, activeMinutes: 1, counting: true });
  });

  it('while idle the run is kept until the break is reached, then there is none', () => {
    let run = startCounting(EMPTY_RUN, T0, BREAK);
    run = stopCounting(run, T0 + 4 * MIN);
    expect(viewRun(run, T0 + 14 * MIN - 1, BREAK)).toEqual({ runStart: T0, activeMinutes: 4, counting: false });
    expect(viewRun(run, T0 + 14 * MIN, BREAK)).toEqual({ runStart: null, activeMinutes: 0, counting: false });
  });

  it('stop never goes before the start; start and stop twice change nothing', () => {
    const open = startCounting(EMPTY_RUN, T0, BREAK);
    expect(startCounting(open, T0 + MIN, BREAK)).toBe(open);
    const closed = stopCounting(open, T0 - 5);
    expect(closed.activeMs).toBe(0);
    expect(stopCounting(closed, T0 + MIN)).toBe(closed);
  });

  it('closeAtHeartbeat ends an open stretch at its last heartbeat (reload, sleep)', () => {
    let run = startCounting(EMPTY_RUN, T0, BREAK);
    run = heartbeat(run, T0 + 2 * MIN);
    run = closeAtHeartbeat(run);
    expect(run.openSince).toBeNull();
    expect(run.activeMs).toBe(2 * MIN);
    expect(run.lastEnd).toBe(T0 + 2 * MIN);
    expect(closeAtHeartbeat(run)).toBe(run);
  });

  it('heartbeat moves only forward and only while counting', () => {
    const open = startCounting(EMPTY_RUN, T0, BREAK);
    expect(heartbeat(open, T0 - 1)).toBe(open);
    expect(heartbeat(EMPTY_RUN, T0)).toBe(EMPTY_RUN);
    expect(heartbeat(open, T0 + 5).lastSeen).toBe(T0 + 5);
  });
});

describe('run store', () => {
  const memento = () => {
    const data = new Map<string, unknown>();
    return { data, get: <T>(k: string) => data.get(k) as T | undefined, update: async (k: string, v: unknown) => void data.set(k, v) };
  };

  it('round-trips the run and the reminder state under its own key', async () => {
    const m = memento();
    const run = stopCounting(startCounting(EMPTY_RUN, T0, BREAK), T0 + MIN);
    const reminders = { runStart: T0, lastReminderTier: 1 as const, ignoredReminders: 1, pending: [{ reminderId: 'a', tier: 1 as const, issuedAt: T0, deadline: T0 + 1 }] };
    await saveRun(m, { run, reminders });
    expect([...m.data.keys()]).toEqual([RUN_KEY]);
    expect(loadRun(m)).toEqual({ run, reminders, invalid: false });
  });

  it('nothing saved: an empty run, not invalid', () => {
    expect(loadRun(memento())).toEqual({ run: EMPTY_RUN, reminders: EMPTY_REMINDERS, invalid: false });
  });

  it('invalid data: an empty run, flagged invalid', () => {
    for (const bad of ['{not json', '{"version":2}', 42, JSON.stringify({ version: 1, run: {}, reminders: {} })]) {
      const m = memento();
      m.data.set(RUN_KEY, bad);
      expect(loadRun(m)).toEqual({ run: EMPTY_RUN, reminders: EMPTY_REMINDERS, invalid: true });
    }
  });
});
