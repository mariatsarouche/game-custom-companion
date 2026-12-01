import { describe, expect, it } from 'vitest';
import { SimulatedClock } from '../../src/core/clock';
import { SeededRng } from '../../src/core/rng';
import { fixedOffsetLocalTime } from '../../src/core/test-helpers';
import type { OutgoingEvent } from '../../src/core/types';
import { createActivityTracker } from './activity';
import { createHost } from './host';
import { loadBundledPacks } from './packs';
import { ACK_BUTTON, createReminders, GAME_TEXT, placeGameText, REMINDER_TITLE } from './reminders';
import type { MessageApi } from './reminders';
import { resolveSettings } from './settings';

const packs = loadBundledPacks();
const covenLines = packs.characters[0].lines;
const config = (values: Record<string, unknown>) => ({ get: <T>(key: string) => values[key] as T | undefined });
const issued = (tier: 1 | 2, id = 'r1'): OutgoingEvent => ({ type: 'ReminderIssued', reminderId: id, tier, at: 0 });

function setup(opts: { scare?: 'mild' | 'intense'; click?: string; enabled?: boolean } = {}) {
  const calls: { kind: 'info' | 'warning'; message: string; items: string[] }[] = [];
  const acknowledged: { reminderId: string; at: number }[] = [];
  const messages: MessageApi = {
    showInformationMessage: async (message, ...items) => {
      calls.push({ kind: 'info', message, items });
      return opts.click;
    },
    showWarningMessage: async (message, ...items) => {
      calls.push({ kind: 'warning', message, items });
      return opts.click;
    },
  };
  const reminders = createReminders({
    messages,
    characters: packs.characters,
    modifiers: packs.modifiers,
    rng: new SeededRng(7),
    getSettings: () => resolveSettings(config({ scareLevel: opts.scare ?? 'intense' }), ['coven']),
    getStatus: () => ({
      continuousMinutes: 95.4,
      notificationSettings: { enabled: opts.enabled ?? true, muted: false },
    }),
    acknowledge: (reminderId, at) => void acknowledged.push({ reminderId, at }),
    now: () => 42,
  });
  return { calls, acknowledged, reminders };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const fromPool = (message: string, pool: readonly string[] | undefined) =>
  (pool ?? []).some(
    (line) =>
      message === `${REMINDER_TITLE}: ${line.replace(/\{game\}/g, 'your code').replace(/(^|[.!?] )your code/g, '$1Your code').replace(/\{minutes\}/g, '95')}`,
  );

describe('reminders', () => {
  it('tier 1 uses showInformationMessage with a coven tier 1 line and the title', () => {
    const s = setup();
    s.reminders.handle([issued(1)]);
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0].kind).toBe('info');
    expect(s.calls[0].message.startsWith('Costume Companion: ')).toBe(true);
    expect(fromPool(s.calls[0].message, covenLines.tier1)).toBe(true);
    expect(s.calls[0].items).toEqual([ACK_BUTTON]);
  });

  it('tier 2 uses showWarningMessage with a coven tier 2 line', () => {
    const s = setup();
    s.reminders.handle([issued(2)]);
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0].kind).toBe('warning');
    expect(fromPool(s.calls[0].message, covenLines.tier2)).toBe(true);
  });

  it('fills {game} and {minutes} (no raw placeholders left)', () => {
    const s = setup();
    s.reminders.handle([issued(1), issued(2, 'r2')]);
    for (const c of s.calls) expect(c.message).not.toMatch(/\{(game|minutes)\}/);
  });

  it('Mild caps tier 2 to an information message with a tier 1 line', () => {
    const s = setup({ scare: 'mild' });
    s.reminders.handle([issued(2)]);
    expect(s.calls[0].kind).toBe('info');
    expect(fromPool(s.calls[0].message, covenLines.tier1)).toBe(true);
  });

  it('ignores events that are not ReminderIssued', () => {
    const s = setup();
    s.reminders.handle([
      { type: 'TierChanged', from: 0, to: 1, at: 0 },
      { type: 'Warning', code: 'X', message: 'm' },
    ]);
    expect(s.calls).toEqual([]);
  });

  it('shows nothing when notifications are disabled', () => {
    const s = setup({ enabled: false });
    s.reminders.handle([issued(1)]);
    expect(s.calls).toEqual([]);
  });

  it('Got it acknowledges the reminder', async () => {
    const s = setup({ click: ACK_BUTTON });
    s.reminders.handle([issued(1, 'abc')]);
    await flush();
    expect(s.acknowledged).toEqual([{ reminderId: 'abc', at: 42 }]);
  });

  it('a dismissed message does not acknowledge', async () => {
    const s = setup({ click: undefined });
    s.reminders.handle([issued(1)]);
    await flush();
    expect(s.acknowledged).toEqual([]);
  });

  it('does not repeat a line until 4 others were shown', () => {
    const s = setup();
    for (let i = 0; i < 5; i += 1) s.reminders.handle([issued(1, `r${i}`)]);
    expect(new Set(s.calls.map((c) => c.message)).size).toBe(5);
  });
});

describe('the game name in messages', () => {
  const tier1 = covenLines.tier1 ?? [];
  const candles = tier1.findIndex((l) => l.startsWith('The candles flicker. {game} has had you'));
  const psst = tier1.findIndex((l) => l.startsWith("Psst. The coven noticed you've been at {game}"));

  /** Shows tier 1 reminders until the given line comes up (the picker never repeats within 5). */
  function messageFor(index: number): string {
    const s = setup();
    for (let i = 0; i < 40; i += 1) {
      s.reminders.handle([issued(1, `r${i}`)]);
      const text = s.calls[s.calls.length - 1].message;
      const line = tier1[index].split('{game}')[1].replace('{minutes}', '95');
      if (text.endsWith(line)) return text;
    }
    throw new Error(`line ${index} never picked`);
  }

  it('the real coven lines used here exist', () => {
    expect(candles).toBeGreaterThanOrEqual(0);
    expect(psst).toBeGreaterThanOrEqual(0);
    expect(GAME_TEXT).toBe('your code');
  });

  it('after ". " it starts a sentence: "Your code has had you"', () => {
    expect(messageFor(candles)).toBe('Costume Companion: The candles flicker. Your code has had you for 95 minutes, darling.');
  });

  it('mid-sentence it stays lower case: "been at your code"', () => {
    expect(messageFor(psst)).toBe("Costume Companion: Psst. The coven noticed you've been at your code for 95 minutes.");
  });

  it('no message ever says "coding" or leaves the marker', () => {
    const s = setup();
    for (let i = 0; i < 30; i += 1) s.reminders.handle([issued(((i % 2) + 1) as 1 | 2, `r${i}`)]);
    for (const c of s.calls) {
      expect(c.message).not.toContain('coding');
      expect(c.message).not.toContain('\uE000');
    }
  });

  it('placeGameText: start of text, after . ! ? and a space, and mid-sentence', () => {
    expect(placeGameText('\uE000 will wait.')).toBe('Your code will wait.');
    expect(placeGameText('Stop. \uE000 waits.')).toBe('Stop. Your code waits.');
    expect(placeGameText('Stop!  \uE000 waits.')).toBe('Stop!  Your code waits.');
    expect(placeGameText('Done? \uE000 waits.')).toBe('Done? Your code waits.');
    expect(placeGameText('Whisper: \uE000 waits, and \uE000 too.')).toBe('Whisper: your code waits, and your code too.');
    expect(placeGameText('Stop.\uE000')).toBe('Stop.your code');
    expect(placeGameText('step away from \uE000 before')).toBe('step away from your code before');
  });
});

describe('one reminder per tier (engine rule, through the host)', () => {
  it('two hours of coding gives one tier 1 and one tier 2 message', async () => {
    const clock = new SimulatedClock(Date.UTC(2026, 11, 2, 8));
    const data = new Map<string, unknown>();
    const tracker = createActivityTracker({ clock });
    let n = 0;
    const host = await createHost({
      clock,
      rng: new SeededRng(1),
      ids: () => `id-${++n}`,
      localTime: fixedOffsetLocalTime(0),
      memento: { get: <T>(k: string) => data.get(k) as T | undefined, update: async (k, v) => void data.set(k, v) },
      tracker,
    });
    const calls: string[] = [];
    const reminders = createReminders({
      messages: {
        showInformationMessage: async () => (calls.push('info'), undefined),
        showWarningMessage: async () => (calls.push('warning'), undefined),
      },
      characters: host.characters,
      modifiers: host.modifiers,
      rng: new SeededRng(3),
      getSettings: () => resolveSettings(config({}), ['coven']),
      getStatus: () => host.status(),
      acknowledge: (reminderId, at) => host.acknowledge(reminderId, at),
      now: () => clock.now(),
    });
    tracker.onActivity();
    for (let t = 0; t <= 130 * 60_000; t += 15_000) {
      if (t % 60_000 === 0) tracker.onActivity();
      reminders.handle(host.poll());
      clock.advance(15_000);
    }
    expect(calls).toEqual(['info', 'warning']);
  });
});
