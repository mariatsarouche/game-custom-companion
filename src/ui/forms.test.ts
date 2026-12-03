import { describe, expect, it } from 'vitest';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Session } from '../core/types';
import { createSavedFlag, FAST_FORWARD_STEPS, isGameRunning, nextActiveIds, parseGameForm, parseGoalsForm, plainGoalsError, SAVED_FADE_MS, SAVED_NOTE_MS, savedFadeMs } from './forms';
import type { SavedState } from './forms';
import { validateGoals } from '../core/goals';

describe('parseGameForm', () => {
  it('parseGameForm trims and accepts a valid game', () => {
    expect(parseGameForm({ name: '  Doom ', executable: ' doom.exe ' })).toStrictEqual({
      ok: true,
      game: { name: 'Doom', source: 'manual', executable: 'doom.exe' },
    });
  });

  it('parseGameForm rejects a blank name and names the field', () => {
    expect(parseGameForm({ name: '   ', executable: 'doom.exe' })).toStrictEqual({
      ok: false,
      errors: ['Enter a game name.'],
    });
  });

  it('parseGameForm rejects a blank executable and names the field', () => {
    expect(parseGameForm({ name: 'Doom', executable: '  ' })).toStrictEqual({
      ok: false,
      errors: ['Enter a process name, for example game.exe.'],
    });
  });
});

describe('parseGoalsForm', () => {
  it('parseGoalsForm maps trimmed digit strings to the right goals', () => {
    expect(
      parseGoalsForm({ dailyLimitMinutes: ' 60 ', maxContinuousMinutes: '30', breakMinutes: '5' }),
    ).toStrictEqual({
      ok: true,
      goals: { dailyLimitMinutes: 60, maxContinuousMinutes: 30, breakMinutes: 5 },
    });
  });

  it('parseGoalsForm rejects 0, 1.5, empty, text, 1e2, 0x10, -1 and +5', () => {
    for (const bad of ['0', '1.5', '', 'abc', '1e2', '0x10', '-1', '+5']) {
      const result = parseGoalsForm({
        dailyLimitMinutes: bad,
        maxContinuousMinutes: '30',
        breakMinutes: '5',
      });
      expect(result.ok, `value '${bad}'`).toBe(false);
    }
  });

  it('parseGoalsForm errors name each offending field', () => {
    for (const bad of ['1.5', '0']) {
      const result = parseGoalsForm({
        dailyLimitMinutes: bad,
        maxContinuousMinutes: bad,
        breakMinutes: bad,
      });
      if (result.ok) throw new Error(`value '${bad}' was accepted`);
      expect(result.errors).toHaveLength(3);
      // Plain words with the names the card shows, no field identifiers.
      const words = bad === '0' ? 'must be at least 1 minute.' : 'minutes for';
      expect(result.errors[0]).toContain('Daily limit');
      expect(result.errors[1]).toContain('Max continuous');
      expect(result.errors[2]).toContain('Break length');
      for (const error of result.errors) expect(error).toContain(words);
    }
  });
});

describe('FAST_FORWARD_STEPS', () => {
  it('FAST_FORWARD_STEPS lists 15 min, 1 h and 3 h in ms, in order', () => {
    expect(FAST_FORWARD_STEPS).toStrictEqual([
      { label: '15 min', ms: 900_000 },
      { label: '1 h', ms: 3_600_000 },
      { label: '3 h', ms: 10_800_000 },
    ]);
  });
});

describe('nextActiveIds', () => {
  const character = (id: string): CharacterPack => ({
    id,
    name: id,
    setting: 'test',
    tone: 'test',
    accessory: null,
    room: null,
    pattern: null,
    tiers: {
      0: { background: null, accent: '#112233', sound: null },
      1: { background: null, accent: '#112233', sound: null },
      2: { background: null, accent: '#112233', sound: null },
    },
    lines: {},
  });
  const modifier = (id: string, ceiling: 1 | 2): ModifierPack => ({ id, name: id, ceiling });
  const characters = [character('coven'), character('moth')];
  const modifiers = [modifier('mild', 1), modifier('intense', 2)];

  it('changing the modifier keeps the resolved character', () => {
    expect(
      nextActiveIds(['moth', 'mild'], characters, modifiers, { kind: 'modifier', id: 'intense' }),
    ).toStrictEqual(['moth', 'intense']);
  });

  it('changing the character keeps the resolved modifier', () => {
    expect(
      nextActiveIds(['moth', 'mild'], characters, modifiers, { kind: 'character', id: 'coven' }),
    ).toStrictEqual(['coven', 'mild']);
  });

  it('a saved reversed list resolves both kinds', () => {
    expect(
      nextActiveIds(['mild', 'moth'], characters, modifiers, { kind: 'modifier', id: 'intense' }),
    ).toStrictEqual(['moth', 'intense']);
  });

  it('a missing kind uses the default pack', () => {
    expect(
      nextActiveIds(['moth'], characters, modifiers, { kind: 'character', id: 'coven' }),
    ).toStrictEqual(['coven', 'intense']);
  });

  it('equal ids are de-duplicated and the character comes first', () => {
    const both = nextActiveIds(
      ['dup'],
      [...characters, character('dup')],
      [...modifiers, modifier('dup', 2)],
      { kind: 'character', id: 'dup' },
    );
    expect(both).toStrictEqual(['dup']);
  });
});
describe('isGameRunning', () => {
  const open = (gameId: string): Session => ({ id: `s-${gameId}`, gameId, startedAt: 1, endedAt: null, lastSeenAt: 1 });
  it('isGameRunning is true only for the game with an open session', () => {
    expect(isGameRunning([open('a')], 'a')).toBe(true);
    expect(isGameRunning([open('a'), open('b')], 'b')).toBe(true);
    expect(isGameRunning([open('a')], 'b'), 'another game is open').toBe(false);
    expect(isGameRunning([], 'a'), 'no open session').toBe(false);
  });
  it('isGameRunning ignores a session that has ended', () => {
    expect(isGameRunning([{ ...open('a'), endedAt: 5 }], 'a')).toBe(false);
  });
});
const cardSources = import.meta.glob<string>('./cards/{LibraryCard,GoalsCard}.tsx', { query: '?raw', import: 'default', eager: true });
describe('form labels', () => {
  it('form labels are short so they stay on one line: Process name and goals in min', () => {
    const labels = Object.values(cardSources).flatMap((source) => [...source.matchAll(/<label>\s*<span>([^<]+)<\/span>/g)].map((m) => m[1] ?? ''));
    expect(labels.slice().sort(), 'the exact labels').toStrictEqual(
      ['Break length (min)', 'Daily limit (min)', 'Max continuous (min)', 'Name', 'Process name'],
    );
    for (const label of labels) expect(label.length, `${label} is short`).toBeLessThanOrEqual(22);
  });
});
function fakeScheduler() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimeout(fn: () => void, ms: number): unknown {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(handle: unknown): void {
      timers.delete(handle as number);
    },
    advance(ms: number): void {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) {
          timers.delete(id);
          timer.fn();
        }
      }
    },
    pending: () => timers.size,
  };
}
describe('createSavedFlag', () => {
  function setup(fadeMs: () => number = () => SAVED_FADE_MS) {
    const scheduler = fakeScheduler();
    const seen: SavedState[] = [];
    const flag = createSavedFlag(scheduler, (state) => seen.push(state), fadeMs);
    return { scheduler, seen, flag };
  }
  it('the note stays 2000 ms and fades 300 ms, and a fade time is 0 under reduced motion', () => {
    expect(SAVED_NOTE_MS).toBe(2000);
    expect(SAVED_FADE_MS).toBe(300);
    expect(savedFadeMs(true)).toBe(300);
    expect(savedFadeMs(false)).toBe(0);
  });
  it('flash shows the note, fades it after the wait, keeps the text for the fade and then clears it, each not a ms early', () => {
    const { scheduler, seen, flag } = setup();
    flag.flash();
    expect(seen).toStrictEqual(['visible']);
    scheduler.advance(SAVED_NOTE_MS - 1);
    expect(seen, '1 ms before the end of the wait').toStrictEqual(['visible']);
    scheduler.advance(1);
    expect(seen, 'the fade starts, the text stays').toStrictEqual(['visible', 'fading']);
    scheduler.advance(SAVED_FADE_MS - 1);
    expect(seen, '1 ms before the end of the fade').toStrictEqual(['visible', 'fading']);
    scheduler.advance(1);
    expect(seen, 'the text is cleared').toStrictEqual(['visible', 'fading', 'idle']);
    expect(scheduler.pending()).toBe(0);
  });
  it('under reduced motion the text is cleared at once, with no fading state', () => {
    const { scheduler, seen, flag } = setup(() => 0);
    flag.flash();
    scheduler.advance(SAVED_NOTE_MS);
    expect(seen).toStrictEqual(['visible', 'idle']);
    expect(scheduler.pending(), 'no clear timer is left').toBe(0);
  });
  it('the fade time is read when the fade starts, so a changed motion setting counts', () => {
    let fade = SAVED_FADE_MS;
    const { scheduler, seen, flag } = setup(() => fade);
    flag.flash();
    fade = 0;
    scheduler.advance(SAVED_NOTE_MS);
    expect(seen).toStrictEqual(['visible', 'idle']);
  });
  it('a new save during the wait restarts it and leaves only one timer', () => {
    const { scheduler, seen, flag } = setup();
    flag.flash();
    scheduler.advance(1500);
    flag.flash();
    expect(scheduler.pending(), 'the first timer is cancelled').toBe(1);
    scheduler.advance(1500);
    expect(seen, 'the first timer would have started the fade by now').toStrictEqual(['visible', 'visible']);
    scheduler.advance(500);
    expect(seen).toStrictEqual(['visible', 'visible', 'fading']);
  });
  it('a new save during the fade cancels the clear and shows the note again', () => {
    const { scheduler, seen, flag } = setup();
    flag.flash();
    scheduler.advance(SAVED_NOTE_MS);
    scheduler.advance(100);
    expect(seen).toStrictEqual(['visible', 'fading']);
    flag.flash();
    expect(scheduler.pending(), 'the clear timer is cancelled').toBe(1);
    expect(seen.at(-1)).toBe('visible');
    scheduler.advance(SAVED_FADE_MS);
    expect(seen, 'the old clear does not fire').toStrictEqual(['visible', 'fading', 'visible']);
    scheduler.advance(SAVED_NOTE_MS - SAVED_FADE_MS);
    scheduler.advance(SAVED_FADE_MS);
    expect(seen.slice(-2), 'the new cycle fades and clears').toStrictEqual(['fading', 'idle']);
  });
  it('dispose cancels a pending step, in the wait and in the fade', () => {
    const wait = setup();
    wait.flag.flash();
    wait.flag.dispose();
    expect(wait.scheduler.pending()).toBe(0);
    wait.scheduler.advance(10_000);
    expect(wait.seen).toStrictEqual(['visible']);
    const fading = setup();
    fading.flag.flash();
    fading.scheduler.advance(SAVED_NOTE_MS);
    fading.flag.dispose();
    expect(fading.scheduler.pending()).toBe(0);
    fading.scheduler.advance(10_000);
    expect(fading.seen).toStrictEqual(['visible', 'fading']);
    fading.flag.dispose();
  });
  it('uses the wait it is given', () => {
    const scheduler = fakeScheduler();
    const seen: SavedState[] = [];
    createSavedFlag(scheduler, (state) => seen.push(state), () => 0, 500).flash();
    scheduler.advance(500);
    expect(seen).toStrictEqual(['visible', 'idle']);
  });
});

describe('parseGoalsForm error words (plain, mapped in the form layer)', () => {
  it('a value that is not whole minutes says what to enter for that field', () => {
    for (const bad of ['', 'abc', '1.5', '-1', '+5', '1e2']) {
      expect(parseGoalsForm({ dailyLimitMinutes: bad, maxContinuousMinutes: '30', breakMinutes: '5' })).toStrictEqual({
        ok: false,
        errors: ['Enter a whole number of minutes for Daily limit.'],
      });
    }
    expect(parseGoalsForm({ dailyLimitMinutes: '60', maxContinuousMinutes: 'x', breakMinutes: '' })).toStrictEqual({
      ok: false,
      errors: ['Enter a whole number of minutes for Max continuous.', 'Enter a whole number of minutes for Break length.'],
    });
  });

  it('zero passes the digit check and core refuses it; the message is in plain words', () => {
    expect(parseGoalsForm({ dailyLimitMinutes: '60', maxContinuousMinutes: '0', breakMinutes: '5' })).toStrictEqual({
      ok: false,
      errors: ['Max continuous must be at least 1 minute.'],
    });
  });

  it('plainGoalsError maps the core wording and leaves other messages alone', () => {
    expect(plainGoalsError('breakMinutes must be a positive integer, got 0')).toBe('Break length must be at least 1 minute.');
    expect(plainGoalsError('dailyLimitMinutes is missing; expected a positive integer')).toBe('Daily limit must be at least 1 minute.');
    expect(plainGoalsError('goals must be an object with the three goal fields')).toBe('goals must be an object with the three goal fields');
  });

  it('core keeps its technical wording (the mapping is in the form layer only)', () => {
    expect(validateGoals({ dailyLimitMinutes: 0, maxContinuousMinutes: 30, breakMinutes: 5 })).toStrictEqual({
      ok: false,
      errors: ['dailyLimitMinutes must be a positive integer, got 0'],
    });
  });
});
