import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../src/core/clock';
import { SeededRng } from '../../src/core/rng';
import { fixedOffsetLocalTime } from '../../src/core/test-helpers';
import { createActivityTracker } from './activity';
import { STATE_KEYS } from './globalStateStorage';
import { RUN_KEY } from './runStore';
import type { MementoLike } from './globalStateStorage';
import { createHost } from './host';
import { loadBundledPacks } from './packs';

const MIN = 60_000;
const STEP = 15_000;
// 2026-12-02 10:00 UTC; the local time is fixed at UTC so day boundaries are stable.
const START = Date.UTC(2026, 11, 2, 10, 0, 0);

function memoryMemento(): MementoLike & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: <T>(key: string) => data.get(key) as T | undefined,
    update: async (key, value) => {
      data.set(key, value);
    },
  };
}

async function setup(opts: { memento?: ReturnType<typeof memoryMemento>; clock?: SimulatedClock; focused?: boolean } = {}) {
  const clock = opts.clock ?? new SimulatedClock(START);
  const memento = opts.memento ?? memoryMemento();
  const tracker = createActivityTracker({ clock, focused: opts.focused });
  let n = 0;
  const host = await createHost({
    clock,
    rng: new SeededRng(1),
    ids: () => `id-${++n}-${clock.now()}`,
    localTime: fixedOffsetLocalTime(0),
    memento,
    tracker,
  });
  const events: ReturnType<typeof host.poll> = [];
  /** Moves time forward in 15 s steps, polling at each step. editEvery: minutes between activity, 0 = none. */
  function run(minutes: number, editEvery: number): void {
    for (let t = 0; t < minutes * MIN; t += STEP) {
      clock.advance(STEP);
      if (editEvery > 0 && (t + STEP) % (editEvery * MIN) === 0) tracker.onActivity();
      events.push(...host.poll());
    }
  }
  /** First edit, then an immediate poll, so the session starts at the edit. */
  function start(): void {
    tracker.onActivity();
    events.push(...host.poll());
  }
  return { clock, memento, tracker, host, events, run, start };
}

describe('host', () => {
  it('bundles the coven, prism and xmas characters and the mild and intense modifiers without warnings', () => {
    const packs = loadBundledPacks();
    expect(packs.warnings).toEqual([]);
    expect(packs.characters.map((c) => c.id)).toEqual(['coven', 'prism', 'xmas']);
    expect(packs.modifiers.map((m) => m.id).sort()).toEqual(['intense', 'mild']);
  });

  it('counts nothing without edits', async () => {
    const s = await setup();
    s.run(30, 0);
    expect(s.host.engine.getSnapshot().totals.todayMinutes).toBe(0);
    expect(s.host.engine.getSnapshot().openSessions).toHaveLength(0);
  });

  it('counts nothing while the window is not focused', async () => {
    const s = await setup({ focused: false });
    s.start();
    s.run(5, 1);
    expect(s.host.engine.getSnapshot().totals.todayMinutes).toBe(0);
  });

  it('counts activity time plus the 5 idle minutes after the last activity', async () => {
    const s = await setup();
    s.start();
    s.run(10, 1); // edits at 0 (manual) and every minute to minute 10
    expect(s.host.engine.getSnapshot().openSessions).toHaveLength(1);
    s.run(5, 0); // session closes when the idle time lapses, at minute 15
    const snap = s.host.engine.getSnapshot();
    expect(snap.openSessions).toHaveLength(0);
    expect(snap.totals.todayMinutes).toBe(15);
  });

  it('closes the session when focus is lost', async () => {
    const s = await setup();
    s.start();
    s.run(3, 1);
    s.tracker.setFocused(false);
    s.run(1, 0);
    const snap = s.host.engine.getSnapshot();
    expect(snap.openSessions).toHaveLength(0);
    expect(snap.totals.todayMinutes).toBe(3); // stops when focus was lost, not at the next poll
  });

  it('a pause shorter than the break keeps the run, but the pause itself is not counted', async () => {
    const s = await setup();
    s.start();
    s.run(10, 1);
    s.run(8, 0); // idle: counting ended at minute 15 (5 idle minutes), pause of 3 minutes by minute 18
    const before = s.host.status().continuousMinutes;
    expect(before).toBe(15);
    s.run(2, 1); // activity at minutes 19 and 20: same run, counting again
    const status = s.host.status();
    expect(status.continuousMinutes).toBeGreaterThan(before);
    expect(status.continuousMinutes).toBe(status.totals.todayMinutes);
  });

  it('no activity for the break length (10 min) counts as a break', async () => {
    const s = await setup();
    s.start();
    s.run(10, 1);
    s.run(30, 0); // idle well past 10 minutes
    s.run(2, 1);
    const status = s.host.status();
    expect(status.continuousMinutes).toBeLessThan(5);
    expect(status.totals.todayMinutes).toBeGreaterThanOrEqual(16);
  });

  it('issues one tier 1 reminder when continuous coding reaches 75% of the limit (90 min)', async () => {
    const s = await setup();
    s.start();
    s.run(95, 1);
    const issued = s.events.filter((e) => e.type === 'ReminderIssued');
    expect(issued).toHaveLength(1);
    expect(issued[0]).toMatchObject({ type: 'ReminderIssued', tier: 1 });
    expect(s.host.status().tier).toBe(1);
  });

  it('keeps today and week totals in globalState across a restart, and adds the game only once', async () => {
    const memento = memoryMemento();
    const clock = new SimulatedClock(START);
    const first = await setup({ memento, clock });
    first.start();
    first.run(10, 1);
    first.run(5, 0);
    await new Promise((r) => setTimeout(r, 0)); // let the serialized save finish
    expect(typeof memento.data.get(STATE_KEYS.data)).toBe('string');
    const second = await setup({ memento, clock });
    const snap = second.host.engine.getSnapshot();
    expect(snap.totals.todayMinutes).toBe(15);
    expect(snap.totals.weekMinutes).toBe(15);
    expect(snap.games).toHaveLength(1);
    expect(second.host.gameId).toBe(first.host.gameId);
  });

  it('a new host computes the tier from the saved run at once, before any poll or settings', async () => {
    const memento = memoryMemento();
    const clock = new SimulatedClock(START);
    const first = await setup({ memento, clock });
    first.start();
    first.run(95, 1); // tier 1 (75% of 120)
    await new Promise((r) => setTimeout(r, 0));
    const second = await setup({ memento, clock });
    expect(second.host.status().tier).toBe(1);
  });

  it('writes only to globalState keys it owns', async () => {
    const s = await setup();
    s.start();
    s.run(2, 1);
    await new Promise((r) => setTimeout(r, 0));
    for (const key of s.memento.data.keys()) expect([...Object.values(STATE_KEYS), RUN_KEY]).toContain(key);
  });
});
