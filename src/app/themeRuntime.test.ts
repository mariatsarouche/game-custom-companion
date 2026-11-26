import { describe, expect, it, vi } from 'vitest';
import type { Rng } from '../core/rng';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { ReminderNotification } from '../ports/Notifier';
import { createThemeRuntime } from './themeRuntime';

function character(
  id: string,
  sounds: [string, string],
  tier1: string,
  tier2: string,
): CharacterPack {
  const look = (sound: string | null) => ({ background: null, accent: '#112233', sound });
  const five = (prefix: string, tail: string) => [1, 2, 3, 4, 5].map((i) => `${prefix}${String(i)}${tail}`);
  return {
    id,
    name: id,
    setting: 'test',
    tone: 'test',
    accessory: null,
    room: null,
    pattern: null,
    tiers: { 0: look(null), 1: look(sounds[0]), 2: look(sounds[1]) },
    lines: { tier1: five(tier1, ' {game}'), tier2: five(tier2, ' {game}') },
  };
}

const CH: CharacterPack = {
  ...character('coven', ['/s/t1.mp3', '/s/t2.mp3'], 'A', 'B'),
  lines: {
    tier1: [1, 2, 3, 4, 5].map((i) => `A${String(i)} {game} {minutes}`),
    tier2: [1, 2, 3, 4, 5].map((i) => `B${String(i)} {game}`),
  },
};
const MOTH = character('moth', ['/s/m1.mp3', '/s/m2.mp3'], 'M', 'N');
const MILD: ModifierPack = { id: 'mild', name: 'Mild', ceiling: 1 };
const INTENSE: ModifierPack = { id: 'intense', name: 'Intense', ceiling: 2 };
const ZERO: Rng = { next: () => 0 };
const N: ReminderNotification = { reminderId: 'r1', tier: 1, at: 5_000_000, gameNames: ['Doom'] };

function setup(ids: string[], minutes = 95.9, modifiers: ModifierPack[] = [MILD, INTENSE], rng: Rng = ZERO, characters: CharacterPack[] = [CH, MOTH]) {
  const snapshot = { continuousMinutes: minutes, activePackIds: ids };
  const inner = vi.fn<(n: ReminderNotification) => void>();
  const runtime = createThemeRuntime({
    characters,
    modifiers,
    rng,
    getSnapshot: () => ({ ...snapshot }),
    inner: { notify: inner },
  });
  return { snapshot, inner, runtime };
}

const lastMessage = (inner: ReturnType<typeof setup>['inner']): string | undefined =>
  inner.mock.calls[inner.mock.calls.length - 1]?.[0].message;

describe('createThemeRuntime notify', () => {
  it('the inner notifier gets the tier and message and keeps the other fields', () => {
    const { inner, runtime } = setup(['coven', 'intense']);
    runtime.notifier.notify(N);
    expect(inner).toHaveBeenCalledTimes(1);
    expect(inner.mock.calls[0]?.[0]).toStrictEqual({
      reminderId: 'r1',
      tier: 1,
      at: 5_000_000,
      gameNames: ['Doom'],
      message: 'A1 Doom 95',
    });
  });

  it('minutes come from the snapshot floored', () => {
    const { inner, runtime } = setup(['coven', 'intense'], 95.9);
    runtime.notifier.notify(N);
    expect(lastMessage(inner)).toBe('A1 Doom 95');
  });

  it('the snapshot is read on every notify', () => {
    const { snapshot, inner, runtime } = setup(['coven', 'intense'], 10);
    runtime.notifier.notify(N);
    expect(lastMessage(inner)).toBe('A1 Doom 10');
    snapshot.continuousMinutes = 20;
    runtime.notifier.notify(N);
    expect(lastMessage(inner)).toBe('A2 Doom 20');
  });

  it('a reversed id list resolves both kinds', () => {
    const { inner, runtime } = setup(['mild', 'moth']);
    runtime.notifier.notify({ ...N, tier: 2 });
    expect(inner.mock.calls[0]?.[0].tier).toBe(1);
    expect(lastMessage(inner)).toBe('M1 Doom');
  });
});

describe('createThemeRuntime modifier ceiling', () => {
  it('a mild modifier at tier 2 gives tier 1 and a tier1 line', () => {
    const { inner, runtime } = setup(['coven', 'mild']);
    runtime.notifier.notify({ ...N, tier: 2 });
    expect(inner.mock.calls[0]?.[0].tier).toBe(1);
    expect(lastMessage(inner)).toBe('A1 Doom 95');
  });

  it('no modifier loaded uses the local fallback with ceiling 2', () => {
    const { inner, runtime } = setup(['coven'], 95.9, []);
    runtime.notifier.notify({ ...N, tier: 2 });
    expect(inner.mock.calls[0]?.[0].tier).toBe(2);
    expect(lastMessage(inner)).toBe('B1 Doom');
  });

  it('an unknown modifier id falls back to intense', () => {
    const { inner, runtime } = setup(['coven', 'gone']);
    runtime.notifier.notify({ ...N, tier: 2 });
    expect(inner.mock.calls[0]?.[0].tier).toBe(2);
    expect(lastMessage(inner)).toBe('B1 Doom');
  });
});

describe('createThemeRuntime line history', () => {
  const texts = (inner: ReturnType<typeof setup>['inner']) =>
    inner.mock.calls.map((call) => call[0].message);

  it('two reminders of one tier get different lines', () => {
    const { inner, runtime } = setup(['coven', 'intense']);
    runtime.notifier.notify(N);
    runtime.notifier.notify(N);
    expect(texts(inner)).toStrictEqual(['A1 Doom 95', 'A2 Doom 95']);
  });

  it('five reminders of tier 1 never repeat within four', () => {
    const { inner, runtime } = setup(['coven', 'intense']);
    for (let i = 0; i < 5; i += 1) runtime.notifier.notify(N);
    expect(texts(inner)).toStrictEqual([
      'A1 Doom 95',
      'A2 Doom 95',
      'A3 Doom 95',
      'A4 Doom 95',
      'A5 Doom 95',
    ]);
  });

  it('tier1 and tier2 histories stay separate', () => {
    const { inner, runtime } = setup(['coven', 'intense']);
    for (const tier of [1, 2, 1, 2] as const) runtime.notifier.notify({ ...N, tier });
    expect(texts(inner)).toStrictEqual(['A1 Doom 95', 'B1 Doom', 'A2 Doom 95', 'B2 Doom']);
  });

  it('two runtimes do not share history and use the rng', () => {
    const high: Rng = { next: () => 0.99 };
    const first = setup(['coven', 'intense'], 95.9, [MILD, INTENSE], high);
    const second = setup(['coven', 'intense'], 95.9, [MILD, INTENSE], high);
    first.runtime.notifier.notify(N);
    second.runtime.notifier.notify(N);
    expect(texts(first.inner)).toStrictEqual(['A5 Doom 95']);
    expect(texts(second.inner)).toStrictEqual(['A5 Doom 95']);
  });
});

describe('createThemeRuntime without a line', () => {
  const bare = { reminderId: 'r1', tier: 1, at: 5_000_000, gameNames: ['Doom'] };

  it('no default character gives the tier and no message key', () => {
    const { inner, runtime } = setup(['coven', 'mild'], 95.9, [MILD], ZERO, []);
    runtime.notifier.notify({ ...N, tier: 2 });
    expect(inner.mock.calls[0]?.[0]).toStrictEqual(bare);
  });

  it('a missing pool gives no message key', () => {
    const only: CharacterPack = {
      ...MOTH,
      id: 'only',
      lines: { tier2: ['T2 {game}', 'T2 {game}', 'T2 {game}', 'T2 {game}', 'T2 {game}'] },
    };
    const { inner, runtime } = setup(['only', 'intense'], 95.9, [MILD, INTENSE], ZERO, [only]);
    runtime.notifier.notify(N);
    expect(inner.mock.calls[0]?.[0]).toStrictEqual(bare);
  });

  it('an inner notifier that throws propagates', () => {
    const runtime = createThemeRuntime({
      characters: [CH],
      modifiers: [INTENSE],
      rng: ZERO,
      getSnapshot: () => ({ continuousMinutes: 1, activePackIds: ['coven', 'intense'] }),
      inner: {
        notify: () => {
          throw new Error('boom');
        },
      },
    });
    expect(() => {
      runtime.notifier.notify(N);
    }).toThrow('boom');
  });
});

describe('createThemeRuntime soundUrl', () => {
  it('intense returns the sound of each tier', () => {
    const { runtime } = setup(['coven', 'intense']);
    expect([runtime.soundUrl(1), runtime.soundUrl(2)]).toStrictEqual(['/s/t1.mp3', '/s/t2.mp3']);
  });

  it('soundUrl applies the ceiling from the snapshot at call time', () => {
    const { snapshot, runtime } = setup(['coven', 'mild']);
    expect(runtime.soundUrl(2)).toBe('/s/t1.mp3');
    snapshot.activePackIds = ['coven', 'intense'];
    expect(runtime.soundUrl(2)).toBe('/s/t2.mp3');
  });

  it('no character or no sound gives null', () => {
    const none = setup(['coven', 'intense'], 95.9, [MILD, INTENSE], ZERO, []);
    expect(none.runtime.soundUrl(1)).toBeNull();
    const withCharacter = setup(['coven', 'intense']);
    expect(withCharacter.runtime.soundUrl(0)).toBeNull();
  });
});
