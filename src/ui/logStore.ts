import type { OutgoingEvent } from '../core/types';
import type { LogSink } from './log';

const MAX_ENTRIES = 200;

export interface LogStore extends LogSink {
  list(): OutgoingEvent[];
  subscribe(listener: () => void): () => void;
}

export function createLogStore(): LogStore {
  let entries: OutgoingEvent[] = [];
  const listeners = new Set<() => void>();
  return {
    append(event) {
      entries.push(event);
      if (entries.length > MAX_ENTRIES) {
        entries = entries.slice(entries.length - MAX_ENTRIES);
      }
      for (const listener of [...listeners]) {
        listener();
      }
    },
    list() {
      return [...entries];
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
