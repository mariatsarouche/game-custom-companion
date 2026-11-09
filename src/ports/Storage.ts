/**
 * Persistence port. Concrete implementations live in adapters (web
 * localStorage, Electron file storage) and an in-memory version for tests.
 * The engine holds only this interface, never a concrete store.
 */
export interface Storage {
  /** Returns the saved document, or null if nothing has been saved yet. */
  load(): Promise<string | null>;
  /** Persists the document. */
  save(data: string): Promise<void>;
  /** Preserves a copy of raw data (used to back up corrupt documents before falling back to defaults). */
  backup(data: string): Promise<void>;
}
