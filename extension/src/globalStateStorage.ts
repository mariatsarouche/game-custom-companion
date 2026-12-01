import type { Storage } from '../../src/core/types';

/** The part of vscode.Memento we use. context.globalState fits. */
export interface MementoLike {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): PromiseLike<void>;
}

export const STATE_KEYS = { data: 'costumeCompanion.data', backup: 'costumeCompanion.backup' } as const;

/** Engine Storage port over globalState. The saved document holds the day and week totals. */
export function createGlobalStateStorage(memento: MementoLike): Storage {
  const read = (key: string): string | null => {
    const value = memento.get<unknown>(key);
    return typeof value === 'string' ? value : null;
  };
  return {
    load: async () => read(STATE_KEYS.data),
    save: async (data) => {
      await memento.update(STATE_KEYS.data, data);
    },
    backup: async (data) => {
      await memento.update(STATE_KEYS.backup, data);
    },
  };
}
