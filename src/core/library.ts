import type { Game, GameSource, Ms } from './types';

/**
 * Game library (R1). Pure functions over a `readonly Game[]`: nothing is
 * mutated, every successful operation returns a fresh array. Ids come only
 * from an injected generator, so the module reads no time or randomness.
 *
 * The library never touches sessions. Removal archives the game (sets
 * `removedAt`) instead of deleting it, so past sessions keep their game (R1.3).
 */

/** Produces a new game id. Injected so core stays deterministic. */
export type IdGenerator = () => string;

/**
 * Outcome of add/edit. On success: the new library, the stored game, and any
 * OTHER games sharing its executable (R1.5; empty when none). On failure: one
 * readable error per problem, and the caller keeps its old library. An add that
 * only matches a REMOVED game fails with `matchesRemoved` set to that game (R1.6).
 */
export type LibraryResult =
  | { ok: true; library: Game[]; game: Game; conflicts: Game[] }
  | { ok: false; errors: string[]; matchesRemoved?: Game };

type Normalized =
  | { ok: true; fields: Omit<Game, 'id'> }
  | { ok: false; errors: string[] };

/** A steam app id is valid only if it is a positive integer (R1.4). */
function isValidSteamAppId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isGameSource(value: unknown): value is GameSource {
  return value === 'manual' || value === 'steam';
}

/** Trimmed string, or '' when the value is not a string. */
function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Validate and normalize an untrusted game candidate. Trims name and
 * executable and drops fields that do not apply to the source (manual never
 * keeps steamAppId; steam keeps executable only if non-empty after trim).
 */
function normalizeGame(input: unknown): Normalized {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, errors: ['game must be an object'] };
  }

  const record = input as Record<string, unknown>;
  const errors: string[] = [];
  const source = record.source;
  const name = trimmed(record.name);
  const executable = trimmed(record.executable);

  if (name === '') {
    errors.push('name must be a non-empty string');
  }

  if (!isGameSource(source)) {
    errors.push(`source must be 'manual' or 'steam', got ${String(source)}`);
    return { ok: false, errors };
  }

  if (source === 'manual') {
    if (executable === '') {
      errors.push('executable must be a non-empty string for a manual game');
    }
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, fields: { name, source, executable } };
  }

  const steamAppId = record.steamAppId;
  if (!isValidSteamAppId(steamAppId)) {
    errors.push(`steamAppId must be a positive integer for a steam game, got ${String(steamAppId)}`);
  }
  if (errors.length > 0 || !isValidSteamAppId(steamAppId)) {
    return { ok: false, errors };
  }
  const fields: Omit<Game, 'id'> = { name, source, steamAppId };
  if (executable !== '') fields.executable = executable;
  return { ok: true, fields };
}

/** Other ACTIVE games whose executable matches (trimmed, case-insensitive). Removed games are ignored (R1.5). */
function findConflicts(library: readonly Game[], game: Game): Game[] {
  if (game.executable === undefined) return [];
  const key = game.executable.trim().toLowerCase();
  return library.filter(
    (other) =>
      other.id !== game.id &&
      other.removedAt === undefined &&
      other.executable !== undefined &&
      other.executable.trim().toLowerCase() === key,
  );
}

/** True when the two games share an executable (trimmed, case-insensitive) or a steam app id (R1.6). */
function sameGame(a: Omit<Game, 'id'>, b: Omit<Game, 'id'>): boolean {
  if (a.steamAppId !== undefined && a.steamAppId === b.steamAppId) return true;
  if (a.executable === undefined || b.executable === undefined) return false;
  return a.executable.trim().toLowerCase() === b.executable.trim().toLowerCase();
}

/**
 * The removed game a new game matches, or undefined. The most recently removed one wins; on equal
 * `removedAt` the one later in the library wins (R1.6).
 */
function findRemovedMatch(library: readonly Game[], fields: Omit<Game, 'id'>): Game | undefined {
  let best: Game | undefined;
  for (const other of library) {
    if (other.removedAt === undefined || !sameGame(other, fields)) continue;
    if (best === undefined || (best.removedAt ?? 0) <= other.removedAt) best = other;
  }
  return best;
}

/**
 * Add a game (R1.1, R1.2, R1.4). Invalid input or an id collision yields
 * `{ ok: false }` and the library is untouched. A shared executable does not
 * block the add; the other games are reported in `conflicts` (R1.5).
 * When the game matches a removed game (same executable or steam app id) and
 * no active game matches, nothing is created and NO id is consumed: the result
 * is `{ ok: false, matchesRemoved }` with the removed game (R1.6). An active
 * match too means a normal add.
 */
export function addGame(
  library: readonly Game[],
  input: unknown,
  newId: IdGenerator,
): LibraryResult {
  const normalized = normalizeGame(input);
  if (!normalized.ok) return normalized;

  const hasActiveMatch = library.some((g) => g.removedAt === undefined && sameGame(g, normalized.fields));
  if (!hasActiveMatch) {
    const removed = findRemovedMatch(library, normalized.fields);
    if (removed !== undefined) {
      return {
        ok: false,
        errors: [`'${removed.name}' was removed before; restore it instead`],
        matchesRemoved: removed,
      };
    }
  }

  const id = newId();
  // Looks at ALL games, removed included, so ids are never reused (R1.3).
  if (library.some((g) => g.id === id)) {
    return { ok: false, errors: [`generated id '${id}' already exists in the library`] };
  }

  const game: Game = { id, ...normalized.fields };
  return {
    ok: true,
    library: [...library, game],
    game,
    conflicts: findConflicts(library, game),
  };
}

/**
 * Edit a game by full replacement (R1.3). The input is validated as a whole,
 * the id is kept, and the source may change. Checked in order: unknown id,
 * removed game (R1.3), then input validation; each yields `{ ok: false }`. The edited game is excluded from conflict checks.
 * Sessions are not affected.
 */
export function editGame(
  library: readonly Game[],
  id: string,
  input: unknown,
): LibraryResult {
  const index = library.findIndex((g) => g.id === id);
  if (index === -1) {
    return { ok: false, errors: [`no game with id '${id}'`] };
  }
  if (library[index]?.removedAt !== undefined) {
    return { ok: false, errors: [`game '${id}' is removed`] };
  }

  const normalized = normalizeGame(input);
  if (!normalized.ok) return normalized;

  const game: Game = { id, ...normalized.fields };
  const next = library.map((g, i) => (i === index ? game : g));
  return { ok: true, library: next, game, conflicts: findConflicts(library, game) };
}

/**
 * Rename a game and change its executable (D-29), keeping its id, source, steam app id and sessions.
 * Same validation as addGame: the name and the executable must be non-empty after trimming (also for a
 * steam game, whose executable is optional when it is added). Unknown id and removed game are
 * rejected by editGame. A shared executable does not block the update: the other active games that
 * share it (trimmed, case-insensitive; the updated game excluded) are returned in `conflicts` (R1.5).
 */
export function updateGame(
  library: readonly Game[],
  id: string,
  patch: { name: unknown; executable: unknown },
): LibraryResult {
  const existing = library.find((g) => g.id === id);
  if (existing === undefined) {
    return { ok: false, errors: [`no game with id '${id}'`] };
  }
  if (existing.removedAt !== undefined) {
    return { ok: false, errors: [`game '${id}' is removed`] };
  }
  if (trimmed(patch.executable) === '') {
    return { ok: false, errors: ['executable must be a non-empty string'] };
  }
  const input: Record<string, unknown> = { source: existing.source, name: patch.name, executable: patch.executable };
  if (existing.steamAppId !== undefined) input.steamAppId = existing.steamAppId;
  return editGame(library, id, input);
}

/**
 * Restore a removed game (R1.7): clears `removedAt`, keeps the id (so past sessions reattach) and the
 * position in the library. `edits` may change name, source, executable and steamAppId; `id` and
 * `removedAt` in it are ignored and `undefined` values count as not given. The edited game is
 * validated as a whole, like an add. Conflicts are reported against ACTIVE games only. Unknown id,
 * an active game, a non-object `edits` or invalid edits give `{ ok: false }` and the library is untouched.
 * Sessions are not touched.
 */
export function restoreGame(
  library: readonly Game[],
  id: string,
  edits?: unknown,
): LibraryResult {
  const index = library.findIndex((g) => g.id === id);
  const existing = library[index];
  if (existing === undefined) {
    return { ok: false, errors: [`no game with id '${id}'`] };
  }
  if (existing.removedAt === undefined) {
    return { ok: false, errors: [`game '${id}' is not removed`] };
  }
  const merged: Record<string, unknown> = { name: existing.name, source: existing.source };
  if (existing.executable !== undefined) merged.executable = existing.executable;
  if (existing.steamAppId !== undefined) merged.steamAppId = existing.steamAppId;
  if (edits !== undefined) {
    if (typeof edits !== 'object' || edits === null || Array.isArray(edits)) {
      return { ok: false, errors: ['edits must be an object'] };
    }
    const given = edits as Record<string, unknown>;
    // Only the four editable fields are read: id, removedAt and anything unknown are ignored.
    for (const key of ['name', 'source', 'executable', 'steamAppId'] as const) {
      if (given[key] !== undefined) merged[key] = given[key];
    }
  }
  const normalized = normalizeGame(merged);
  if (!normalized.ok) return normalized;

  const game: Game = { id, ...normalized.fields };
  const next = library.map((g, i) => (i === index ? game : g));
  return { ok: true, library: next, game, conflicts: findConflicts(library, game) };
}

/** Games that have not been removed (a game is removed iff `removedAt` is set). */
export function activeGames(library: readonly Game[]): Game[] {
  return library.filter((g) => g.removedAt === undefined);
}

/** Outcome of removeGame. On failure the caller keeps its old library. */
export type RemoveResult =
  | { ok: true; library: Game[]; game: Game }
  | { ok: false; errors: string[] };

/**
 * Remove a game by archiving it (R1.3): the game stays in the library with
 * `removedAt = at`, keeping its id, so past sessions keep their game.
 * Sessions are not touched here. Callers MUST also call
 * `closeSessionsForGame` (sessions.ts) in the same dispatch, so no session
 * stays open for a removed game (R3.7). The engine wires this in Task 12.
 *
 * Fails, leaving the library untouched, when (checked in this order):
 * `at` is not a non-negative integer; the id is unknown; the game is already
 * removed (its original `removedAt` is kept).
 */
export function removeGame(library: readonly Game[], id: string, at: Ms): RemoveResult {
  if (typeof at !== 'number' || !Number.isInteger(at) || at < 0) {
    return { ok: false, errors: [`at must be a non-negative integer, got ${String(at)}`] };
  }
  const existing = library.find((g) => g.id === id);
  if (existing === undefined) {
    return { ok: false, errors: [`no game with id '${id}'`] };
  }
  if (existing.removedAt !== undefined) {
    return { ok: false, errors: [`game '${id}' is already removed`] };
  }
  const game: Game = { ...existing, removedAt: at };
  return { ok: true, library: library.map((g) => (g === existing ? game : g)), game };
}
