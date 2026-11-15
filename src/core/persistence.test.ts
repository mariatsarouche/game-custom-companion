import { describe, expect, expectTypeOf, it } from 'vitest';
import { SCHEMA_VERSION, loadSavedData, parseSavedData, saveSavedData, savedDataSchema, serializeSavedData } from './persistence';
import type { SavedData } from './persistence';
import { createMemoryStorage } from './test-helpers';
import type { Game, Session, Storage } from './types';

/** Hand-written document with a literal schemaVersion, never the constant. */
const BASE = {
  schemaVersion: 1,
  games: [
    { id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe' },
    { id: 'g2', name: 'Beta', source: 'manual', executable: 'beta.exe', removedAt: 5000 },
  ],
  goals: { dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 7 },
  activePackIds: ['pack-b'],
  notificationSettings: { enabled: false, muted: true },
  sessions: [
    { id: 's1', gameId: 'g1', startedAt: 1000, endedAt: 2000, lastSeenAt: 2000 },
    { id: 's2', gameId: 'g1', startedAt: 3000, endedAt: null, lastSeenAt: 3500 },
  ],
  reminderState: {
    runStart: 3000,
    lastReminderTier: 1,
    ignoredReminders: 0,
    pending: [{ reminderId: 'r1', tier: 1, issuedAt: 3200, deadline: 3800 }],
  },
};

function without(key: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...BASE };
  delete copy[key];
  return copy;
}

describe('savedDataSchema', () => {
  it('schema accepts valid document', () => {
    expect(SCHEMA_VERSION).toBe(1);
    expect(savedDataSchema.safeParse(BASE).success).toBe(true);
    // removedAt present (g2) and absent (g1) are both in BASE.
    const parsed = savedDataSchema.parse(BASE);
    expect(parsed.games[0]?.removedAt).toBeUndefined();
    expect(parsed.games[1]?.removedAt).toBe(5000);
    // runStart number (BASE) and null.
    const idle = { ...BASE, reminderState: { ...BASE.reminderState, runStart: null } };
    expect(savedDataSchema.safeParse(idle).success).toBe(true);
    expect(parsed.activePackIds).toEqual(['pack-b']);
  });

  it('schema rejects bad schemaVersion', () => {
    expect(savedDataSchema.safeParse(without('schemaVersion')).success).toBe(false);
    for (const bad of [1.5, '1', NaN]) {
      expect(savedDataSchema.safeParse({ ...BASE, schemaVersion: bad }).success).toBe(false);
    }
    // Any integer is accepted by the schema; parseSavedData owns the current-version check.
    expect(savedDataSchema.safeParse({ ...BASE, schemaVersion: 2 }).success).toBe(true);
    expect(savedDataSchema.safeParse({ ...BASE, schemaVersion: -1 }).success).toBe(true);
  });

  it('schema rejects invalid lastSeenAt', () => {
    for (const bad of [-1, 1.5, NaN]) {
      const doc = {
        ...BASE,
        sessions: [{ id: 's1', gameId: 'g1', startedAt: 1000, endedAt: null, lastSeenAt: bad }],
      };
      expect(savedDataSchema.safeParse(doc).success).toBe(false);
    }
  });

  it('schema rejects one bad field per section', () => {
    const rows: { name: string; doc: unknown; ok: boolean }[] = [
      // Rejected: one thing changed per row.
      { name: 'game without name', ok: false, doc: { ...BASE, games: [{ id: 'g1', source: 'manual', executable: 'a.exe' }] } },
      { name: 'game with steamAppId 0', ok: false, doc: { ...BASE, games: [{ id: 'g1', name: 'A', source: 'steam', steamAppId: 0 }] } },
      { name: 'game with source "other"', ok: false, doc: { ...BASE, games: [{ id: 'g1', name: 'A', source: 'other' }] } },
      { name: 'session without id', ok: false, doc: { ...BASE, sessions: [{ gameId: 'g1', startedAt: 1000, endedAt: null, lastSeenAt: 1000 }] } },
      { name: 'session with endedAt "x"', ok: false, doc: { ...BASE, sessions: [{ id: 's1', gameId: 'g1', startedAt: 1000, endedAt: 'x', lastSeenAt: 1000 }] } },
      { name: 'pending reminder with tier 3', ok: false, doc: { ...BASE, reminderState: { ...BASE.reminderState, pending: [{ reminderId: 'r1', tier: 3, issuedAt: 3200, deadline: 3800 }] } } },
      { name: 'lastReminderTier 3', ok: false, doc: { ...BASE, reminderState: { ...BASE.reminderState, lastReminderTier: 3 } } },
      { name: 'goals as a string', ok: false, doc: { ...BASE, goals: 'x' } },
      { name: 'activePackIds containing a number', ok: false, doc: { ...BASE, activePackIds: [1] } },
      { name: 'notificationSettings.enabled as a string', ok: false, doc: { ...BASE, notificationSettings: { enabled: 'yes', muted: false } } },
      { name: 'notificationSettings.muted as a string', ok: false, doc: { ...BASE, notificationSettings: { enabled: true, muted: 'yes' } } },
      { name: 'notificationSettings with muted missing', ok: false, doc: { ...BASE, notificationSettings: { enabled: true } } },
      // Accepted: positive controls, so rejecting everything cannot pass.
      { name: 'control: valid document', ok: true, doc: BASE },
      { name: 'control: enabled false and muted true', ok: true, doc: { ...BASE, notificationSettings: { enabled: false, muted: true } } },
      { name: 'control: steam game with steamAppId 7', ok: true, doc: { ...BASE, games: [{ id: 'g1', name: 'A', source: 'steam', steamAppId: 7 }] } },
      { name: 'control: goals 0, -5, 1.5 (validateGoals owns validity)', ok: true, doc: { ...BASE, goals: { dailyLimitMinutes: 0, maxContinuousMinutes: -5, breakMinutes: 1.5 } } },
      { name: 'control: unknown extra key', ok: true, doc: { ...BASE, extra: 'x' } },
    ];
    for (const row of rows) {
      const result = savedDataSchema.safeParse(row.doc);
      expect(result.success, `row "${row.name}" should be ${row.ok ? 'accepted' : 'rejected'}`).toBe(row.ok);
    }
    // An unknown key is accepted, then stripped.
    const stripped = savedDataSchema.parse({ ...BASE, extra: 'x' });
    expect('extra' in stripped).toBe(false);
  });

  it('SavedData games and sessions match the Game and Session types', () => {
    // Verified by tsc; vitest does not type-check at runtime.
    expectTypeOf<SavedData['games'][number]>().toEqualTypeOf<Game>();
    expectTypeOf<SavedData['sessions'][number]>().toEqualTypeOf<Session>();
  });
});

describe('serializeSavedData', () => {
  it('serialize stamps schemaVersion', () => {
    const stale: SavedData = {
      schemaVersion: 99,
      games: [],
      goals: { dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 7 },
      activePackIds: ['pack-b'],
      notificationSettings: { enabled: true, muted: false },
      sessions: [],
      reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
    };
    const out: unknown = JSON.parse(serializeSavedData(stale));
    expect(out).toMatchObject({ schemaVersion: 1 });
    expect(SCHEMA_VERSION).toBe(1);
  });

  it('serialize output validates and keeps all sections', () => {
    const state: SavedData = {
      schemaVersion: 1,
      games: [{ id: 'g9', name: 'Gamma', source: 'steam', steamAppId: 7, removedAt: 4000 }],
      goals: { dailyLimitMinutes: 30, maxContinuousMinutes: 20, breakMinutes: 4 },
      activePackIds: ['pack-c'],
      notificationSettings: { enabled: false, muted: true },
      sessions: [{ id: 's9', gameId: 'g9', startedAt: 100, endedAt: null, lastSeenAt: 250 }],
      reminderState: {
        runStart: 100,
        lastReminderTier: 2,
        ignoredReminders: 3,
        pending: [{ reminderId: 'r9', tier: 2, issuedAt: 200, deadline: 800 }],
      },
    };
    const parsed: unknown = JSON.parse(serializeSavedData(state));
    expect(savedDataSchema.safeParse(parsed).success).toBe(true);
    expect(parsed).toEqual({
      schemaVersion: 1,
      games: [{ id: 'g9', name: 'Gamma', source: 'steam', steamAppId: 7, removedAt: 4000 }],
      goals: { dailyLimitMinutes: 30, maxContinuousMinutes: 20, breakMinutes: 4 },
      activePackIds: ['pack-c'],
      notificationSettings: { enabled: false, muted: true },
      sessions: [{ id: 's9', gameId: 'g9', startedAt: 100, endedAt: null, lastSeenAt: 250 }],
      reminderState: {
        runStart: 100,
        lastReminderTier: 2,
        ignoredReminders: 3,
        pending: [{ reminderId: 'r9', tier: 2, issuedAt: 200, deadline: 800 }],
      },
    });
  });
});

describe('createMemoryStorage', () => {
  it('memory storage round-trips', async () => {
    const storage = createMemoryStorage();
    expect(await storage.load()).toBeNull();
    await storage.save('{"a":1}');
    expect(await storage.load()).toBe('{"a":1}');
    await storage.save('{"a":2}');
    expect(await storage.load()).toBe('{"a":2}');
    expect(await createMemoryStorage('seed').load()).toBe('seed');
  });

  it('memory backup is separate', async () => {
    const storage = createMemoryStorage('main-doc');
    await storage.backup('raw-1');
    await storage.backup('raw-2');
    expect(storage.backups()).toEqual(['raw-1', 'raw-2']);
    expect(await storage.load()).toBe('main-doc');
    expect(storage.stored()).toBe('main-doc');
  });

  it('memory storage failure rejects without change', async () => {
    const storage = createMemoryStorage('kept');
    await storage.backup('b0');

    storage.failures.save = true;
    await expect(storage.save('new')).rejects.toThrow('save failed');
    expect(storage.stored()).toBe('kept');
    expect(await storage.load()).toBe('kept');
    storage.failures.save = false;

    storage.failures.backup = true;
    await expect(storage.backup('b1')).rejects.toThrow('backup failed');
    expect(storage.backups()).toEqual(['b0']);
    expect(storage.stored()).toBe('kept');
    storage.failures.backup = false;

    storage.failures.load = true;
    await expect(storage.load()).rejects.toThrow('load failed');
    storage.failures.load = false;
    expect(await storage.load()).toBe('kept');

    // Switches are independent: failing load leaves save and backup working.
    storage.failures.load = true;
    await storage.save('after');
    await storage.backup('b2');
    expect(storage.stored()).toBe('after');
    expect(storage.backups()).toEqual(['b0', 'b2']);
  });
});

describe('parseSavedData', () => {
  const OPTIONS = { knownPackIds: ['pack-a', 'pack-b'], defaultPackId: 'pack-a' };
  const GOALS_X = { dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 7 };
  const DOC_X = {
    schemaVersion: 1,
    games: [{ id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe' }],
    goals: GOALS_X,
    activePackIds: ['pack-b'],
    notificationSettings: { enabled: false, muted: true },
    sessions: [{ id: 's1', gameId: 'g1', startedAt: 1000, endedAt: 2000, lastSeenAt: 2000 }],
    reminderState: {
      runStart: null,
      lastReminderTier: 1,
      ignoredReminders: 2,
      pending: [{ reminderId: 'r1', tier: 1, issuedAt: 1500, deadline: 1900 }],
    },
  };

  it('null raw is a clean first start', () => {
    const first = parseSavedData(null, OPTIONS);
    expect(first.warnings).toEqual([]);
    expect(first.corruptRaw).toBeNull();
    expect(first.state).toEqual({
      schemaVersion: 1,
      games: [],
      goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
      activePackIds: ['pack-a'],
      notificationSettings: { enabled: true, muted: false },
      sessions: [],
      reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
    });
    // Fresh instances on every call, equal in content.
    const second = parseSavedData(null, OPTIONS);
    expect(second.state).toEqual(first.state);
    expect(second.state.games).not.toBe(first.state.games);
    expect(second.state.sessions).not.toBe(first.state.sessions);
    expect(second.state.activePackIds).not.toBe(first.state.activePackIds);
    expect(second.state.goals).not.toBe(first.state.goals);
    expect(second.state.notificationSettings).not.toBe(first.state.notificationSettings);
    expect(second.state.reminderState).not.toBe(first.state.reminderState);
    expect(second.state.reminderState.pending).not.toBe(first.state.reminderState.pending);
  });

  it('valid document loads unchanged', () => {
    const result = parseSavedData(JSON.stringify(DOC_X), OPTIONS);
    expect(result.state).toEqual(DOC_X);
    expect(result.warnings).toEqual([]);
    expect(result.corruptRaw).toBeNull();
  });

  it('unknown keys are stripped', () => {
    const raw = JSON.stringify({
      ...DOC_X,
      topExtra: 'x',
      games: [{ id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe', gameExtra: 'y' }],
    });
    const result = parseSavedData(raw, OPTIONS);
    expect(result.state).toEqual(DOC_X);
    expect('topExtra' in result.state).toBe(false);
    expect('gameExtra' in (result.state.games[0] ?? {})).toBe(false);
  });

  const DEFAULTS_A = {
    schemaVersion: 1,
    games: [],
    goals: { dailyLimitMinutes: 240, maxContinuousMinutes: 120, breakMinutes: 10 },
    activePackIds: ['pack-a'],
    notificationSettings: { enabled: true, muted: false },
    sessions: [],
    reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
  };

  function expectCorrupt(raw: string): void {
    const result = parseSavedData(raw, OPTIONS);
    expect(result.state, `raw ${raw}`).toEqual(DEFAULTS_A);
    expect(result.warnings, `raw ${raw}`).toHaveLength(1);
    expect(result.warnings[0], `raw ${raw}`).toMatchObject({ type: 'Warning', code: 'STORAGE_CORRUPT' });
    expect(result.corruptRaw, `raw ${raw}`).toBe(raw);
  }

  it('invalid JSON is corrupt', () => {
    for (const raw of ['{not json', '', '{"schemaVersion":1,']) {
      expectCorrupt(raw);
    }
    // Fresh defaults on the corrupt path too.
    const a = parseSavedData('{not json', OPTIONS);
    const b = parseSavedData('{not json', OPTIONS);
    expect(b.state.games).not.toBe(a.state.games);
    expect(b.state.activePackIds).not.toBe(a.state.activePackIds);
    expect(b.state.goals).not.toBe(a.state.goals);
    expect(b.state.reminderState).not.toBe(a.state.reminderState);
  });

  it('schema failure is corrupt', () => {
    for (const raw of ['[]', '"x"', '{}', 'null']) {
      expectCorrupt(raw);
    }
  });

  it('non-current schemaVersion is corrupt', () => {
    for (const version of [0, 2, -1]) {
      expectCorrupt(JSON.stringify({ ...DOC_X, schemaVersion: version }));
    }
    // Wrong version AND an invalid game: still exactly one warning.
    expectCorrupt(
      JSON.stringify({ ...DOC_X, schemaVersion: 2, games: [{ id: 'g1', source: 'manual' }] }),
    );
    // Wrong version AND an unknown pack id: only STORAGE_CORRUPT, no MISSING_PACK.
    expectCorrupt(JSON.stringify({ ...DOC_X, schemaVersion: 0, activePackIds: ['gone'] }));
  });

  it('valid stored goals are used', () => {
    // Differ from DEFAULT_GOALS (240/120/10) in every field, then the smallest valid value (1) for each field.
    for (const goals of [
      { dailyLimitMinutes: 1000, maxContinuousMinutes: 500, breakMinutes: 300 },
      { dailyLimitMinutes: 1, maxContinuousMinutes: 1, breakMinutes: 1 },
    ]) {
      const result = parseSavedData(JSON.stringify({ ...DOC_X, goals }), OPTIONS);
      expect(result.state).toEqual({ ...DOC_X, goals });
      expect(result.warnings).toEqual([]);
      expect(result.corruptRaw).toBeNull();
    }
  });

  it('invalid stored goals are corrupt via validateGoals', () => {
    // validateGoals has no upper bound, so there is no "just above the maximum" row.
    const valid = { dailyLimitMinutes: 90, maxContinuousMinutes: 45, breakMinutes: 7 };
    for (const field of ['dailyLimitMinutes', 'maxContinuousMinutes', 'breakMinutes']) {
      for (const bad of [0, -1, 1.5]) {
        expectCorrupt(JSON.stringify({ ...DOC_X, goals: { ...valid, [field]: bad } }));
      }
    }
  });

  it('known pack id is kept', () => {
    for (const ids of [['pack-b'], ['pack-a', 'pack-b']]) {
      const result = parseSavedData(JSON.stringify({ ...DOC_X, activePackIds: ids }), OPTIONS);
      expect(result.state).toEqual({ ...DOC_X, activePackIds: ids });
      expect(result.warnings).toEqual([]);
      expect(result.corruptRaw).toBeNull();
    }
  });

  it('unknown pack ids fall back in place, one warning', () => {
    const rows: { saved: string[]; expected: string[]; known?: string[] }[] = [
      { saved: ['gone'], expected: ['pack-a'] },
      { saved: ['pack-b', 'gone', 'old'], expected: ['pack-b', 'pack-a', 'pack-a'] },
      // knownPackIds[0] is not the default here, so "use the first known id" would differ.
      { saved: ['gone'], expected: ['pack-a'], known: ['pack-b', 'pack-a'] },
    ];
    for (const row of rows) {
      const options = { knownPackIds: row.known ?? OPTIONS.knownPackIds, defaultPackId: 'pack-a' };
      const result = parseSavedData(JSON.stringify({ ...DOC_X, activePackIds: row.saved }), options);
      const label = `saved ${JSON.stringify(row.saved)}`;
      expect(result.state, label).toEqual({ ...DOC_X, activePackIds: row.expected });
      expect(result.warnings, label).toHaveLength(1);
      expect(result.warnings[0], label).toMatchObject({ type: 'Warning', code: 'MISSING_PACK' });
      expect(result.corruptRaw, label).toBeNull();
    }
    // An empty saved list stays empty, with no warning.
    const empty = parseSavedData(JSON.stringify({ ...DOC_X, activePackIds: [] }), OPTIONS);
    expect(empty.state).toEqual({ ...DOC_X, activePackIds: [] });
    expect(empty.warnings).toEqual([]);
    expect(empty.corruptRaw).toBeNull();
  });

  it('empty known pack list', () => {
    const options = { knownPackIds: [] as string[], defaultPackId: 'pack-a' };
    const result = parseSavedData(JSON.stringify({ ...DOC_X, activePackIds: ['x'] }), options);
    expect(result.state).toEqual({ ...DOC_X, activePackIds: ['pack-a'] });
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatchObject({ code: 'MISSING_PACK' });
    expect(result.corruptRaw).toBeNull();
  });

  /** Wraps a memory storage and records every backup attempt (also failing ones). */
  function spyStorage(initial: string | null) {
    const base = createMemoryStorage(initial);
    const attempts: string[] = [];
    const storage: Storage = {
      load: () => base.load(),
      save: (d) => base.save(d),
      backup: (d) => {
        attempts.push(d);
        return base.backup(d);
      },
    };
    return { base, storage, attempts };
  }

  it('null load makes no backup', async () => {
    const empty = spyStorage(null);
    const result = await loadSavedData(empty.storage, OPTIONS);
    expect(result.state).toEqual(DEFAULTS_A);
    expect(result.warnings).toEqual([]);
    expect(result.corruptRaw).toBeNull();
    expect(empty.attempts).toEqual([]);

    // A pack fallback is not corruption: no backup either.
    const fallback = spyStorage(JSON.stringify({ ...DOC_X, activePackIds: ['gone'] }));
    const second = await loadSavedData(fallback.storage, OPTIONS);
    expect(second.warnings).toHaveLength(1);
    expect(second.warnings[0]).toMatchObject({ code: 'MISSING_PACK' });
    expect(fallback.attempts).toEqual([]);
  });

  it('corrupt data is backed up once, before returning', async () => {
    const raw = '[1,   2]'; // valid JSON, fails the schema, not canonical (re-serialising gives "[1,2]")
    const log: string[] = [];
    const backups: string[] = [];
    const storage: Storage = {
      load: () => {
        log.push('load');
        return Promise.resolve(raw);
      },
      save: () => Promise.resolve(),
      backup: async (data) => {
        log.push('backup-start');
        backups.push(data);
        for (let i = 0; i < 3; i += 1) await Promise.resolve();
        log.push('backup-done');
      },
    };
    const result = await loadSavedData(storage, OPTIONS);
    expect(log).toEqual(['load', 'backup-start', 'backup-done']);
    expect(backups).toEqual([raw]);
    expect(result.state).toEqual(DEFAULTS_A);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatchObject({ code: 'STORAGE_CORRUPT' });
    expect(result.corruptRaw).toBe(raw);
  });

  it('storage failures stay soft', async () => {
    // A rejecting load: defaults, no warning, no backup.
    const failingLoad = spyStorage('{"anything":true}');
    failingLoad.base.failures.load = true;
    const loaded = await loadSavedData(failingLoad.storage, OPTIONS);
    expect(loaded.state).toEqual(DEFAULTS_A);
    expect(loaded.warnings).toEqual([]);
    expect(loaded.corruptRaw).toBeNull();
    expect(failingLoad.attempts).toEqual([]);

    // A synchronously throwing load behaves the same.
    const throwing: Storage = {
      load: () => {
        throw new Error('sync boom');
      },
      save: () => Promise.resolve(),
      backup: () => Promise.resolve(),
    };
    const thrown = await loadSavedData(throwing, OPTIONS);
    expect(thrown.state).toEqual(DEFAULTS_A);
    expect(thrown.warnings).toEqual([]);

    // A rejecting backup on a corrupt raw: the corrupt result, one warning, one attempt.
    const raw = '{not json';
    const failingBackup = spyStorage(raw);
    failingBackup.base.failures.backup = true;
    const result = await loadSavedData(failingBackup.storage, OPTIONS);
    expect(result.state).toEqual(DEFAULTS_A);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatchObject({ code: 'STORAGE_CORRUPT' });
    expect(result.corruptRaw).toBe(raw);
    expect(failingBackup.attempts).toEqual([raw]);
  });
});

describe('saveSavedData', () => {
  // Input states carry schemaVersion 99 on purpose: the stored text must say 1.
  const STATE_A: SavedData = {
    schemaVersion: 99,
    games: [{ id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe' }],
    goals: { dailyLimitMinutes: 60, maxContinuousMinutes: 30, breakMinutes: 5 },
    activePackIds: ['pack-a'],
    notificationSettings: { enabled: true, muted: false },
    sessions: [],
    reminderState: { runStart: null, lastReminderTier: 0, ignoredReminders: 0, pending: [] },
  };
  const STATE_B: SavedData = {
    schemaVersion: 99,
    games: [
      { id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe', removedAt: 9000 },
      { id: 'g2', name: 'Beta', source: 'steam', steamAppId: 7 },
    ],
    goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 15 },
    activePackIds: ['pack-b'],
    notificationSettings: { enabled: false, muted: true },
    sessions: [{ id: 's1', gameId: 'g1', startedAt: 1000, endedAt: null, lastSeenAt: 4000 }],
    reminderState: {
      runStart: 1000,
      lastReminderTier: 1,
      ignoredReminders: 2,
      pending: [{ reminderId: 'r1', tier: 1, issuedAt: 2000, deadline: 2600 }],
    },
  };
  const EXPECTED_B = {
    schemaVersion: 1,
    games: [
      { id: 'g1', name: 'Alpha', source: 'manual', executable: 'alpha.exe', removedAt: 9000 },
      { id: 'g2', name: 'Beta', source: 'steam', steamAppId: 7 },
    ],
    goals: { dailyLimitMinutes: 180, maxContinuousMinutes: 90, breakMinutes: 15 },
    activePackIds: ['pack-b'],
    notificationSettings: { enabled: false, muted: true },
    sessions: [{ id: 's1', gameId: 'g1', startedAt: 1000, endedAt: null, lastSeenAt: 4000 }],
    reminderState: {
      runStart: 1000,
      lastReminderTier: 1,
      ignoredReminders: 2,
      pending: [{ reminderId: 'r1', tier: 1, issuedAt: 2000, deadline: 2600 }],
    },
  };

  it('save writes the full document', async () => {
    const calls: string[] = [];
    let stored: string | null = null;
    const storage: Storage = {
      load: () => {
        calls.push('load');
        return Promise.resolve(stored);
      },
      save: (data) => {
        calls.push('save');
        stored = data;
        return Promise.resolve();
      },
      backup: () => {
        calls.push('backup');
        return Promise.resolve();
      },
    };
    const result = await saveSavedData(storage, STATE_B);
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual(['save']);
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored ?? 'null')).toEqual(EXPECTED_B);
  });

  it('save failure returns ok false', async () => {
    const memory = createMemoryStorage('kept');
    memory.failures.save = true;
    expect(await saveSavedData(memory, STATE_B)).toEqual({ ok: false });
    expect(memory.stored()).toBe('kept');

    const throwing: Storage = {
      load: () => Promise.resolve(null),
      save: () => {
        throw new Error('sync boom');
      },
      backup: () => Promise.resolve(),
    };
    expect(await saveSavedData(throwing, STATE_B)).toEqual({ ok: false });

    // Rejects only after a few ticks: an un-awaited save would report ok true.
    const slow: Storage = {
      load: () => Promise.resolve(null),
      save: async () => {
        for (let i = 0; i < 3; i += 1) await Promise.resolve();
        throw new Error('late boom');
      },
      backup: () => Promise.resolve(),
    };
    expect(await saveSavedData(slow, STATE_B)).toEqual({ ok: false });
  });

  it('retry writes the latest full state', async () => {
    const memory = createMemoryStorage();
    memory.failures.save = true;
    expect(await saveSavedData(memory, STATE_A)).toEqual({ ok: false });
    expect(memory.stored()).toBeNull();

    memory.failures.save = false;
    expect(await saveSavedData(memory, STATE_B)).toEqual({ ok: true });
    expect(JSON.parse(memory.stored() ?? 'null')).toEqual(EXPECTED_B);
  });
});
