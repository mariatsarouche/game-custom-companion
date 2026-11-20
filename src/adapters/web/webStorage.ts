import type { Storage } from '../../ports/Storage';
import type { KeyValueStore } from './keyValueStore';

export const STORAGE_KEYS = { data: 'gcc.data', backup: 'gcc.backup' } as const;

export function createWebStorage({
  store,
  keys = STORAGE_KEYS,
  onFallback,
}: {
  store: KeyValueStore;
  keys?: { data: string; backup: string };
  onFallback?: () => void;
}): Storage {
  const memory = new Map<string, string>();
  let fellBack = false;
  let readBroken = false;

  function fall(): void {
    if (fellBack) return;
    fellBack = true;
    onFallback?.();
  }

  function read(k: string): string | null {
    if (!fellBack) {
      try {
        return store.getItem(k);
      } catch {
        readBroken = true;
        fall();
      }
    }
    const kept = memory.get(k);
    if (kept !== undefined) return kept;
    if (readBroken) return null;
    try {
      return store.getItem(k);
    } catch {
      readBroken = true;
      return null;
    }
  }

  function write(k: string, v: string): void {
    if (!fellBack) {
      try {
        store.setItem(k, v);
        return;
      } catch {
        fall();
      }
    }
    memory.set(k, v);
  }

  return {
    load: async () => read(keys.data),
    save: async (data) => write(keys.data, data),
    backup: async (data) => write(keys.backup, data),
  };
}
