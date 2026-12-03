# Verdict 01: commit b8b994b (MATCHES_REMOVED, restoreGame, GameRestored)

**PASS**

Branch soft-delete, read-only verification. No source or test file edited.

## Evidence

`npm run verify` (scripts/verify.sh), raw: `EXIT 0`, inner steps `exit=0` x3
```
Test Files  88 passed (88)
     Tests  1334 passed (1334)
```
Baseline was 1307 tests / 87 files: +27 tests, +1 file. The diff adds no new test file, so the extra file is not explained by this commit (not a defect, just unexplained).

### Mutations (each: cp backup to /projects/sandbox/.mut/, sed edit, `npx vitest run src/core`, cp restore, `cmp` against the original = identical; run sequentially)
| # | File | Mutation | Result |
|---|------|----------|--------|
| m1 | library.ts addGame | `hasActiveMatch = false` (active match ignored) | 5 failed / 628 |
| m2 | library.ts findRemovedMatch | tie-break/recency `<=` to `>=` | 1 failed |
| m3 | library.ts sameGame | drop steamAppId match | 3 failed |
| m4 | library.ts findConflicts | count removed games as conflicts (affects restore) | 6 failed |
| m5 | library.ts restoreGame | keep removedAt on restored game | 157 failed |
| m6 | engine.ts | MATCHES_REMOVED code changed to INVALID_EVENT | 2 failed |
| m7 | library.ts restoreGame | restoring an active game returns ok | 3 failed |

All 7 killed. `git status --short` clean after the run (only docs/handoff-soft/ added by this verdict).

## Spec check (R1.6, R1.7)
- restoreGame (library.ts:~218-259): clears removedAt (new Game built without it), keeps id and array slot (`library.map` by index), reads only name/source/executable/steamAppId from edits (id, removedAt, unknown and prototype-less keys ignored; `undefined` = not given), validates through normalizeGame, rejects unknown id, active id, non-object/array edits; conflicts via findConflicts = active games only, excluding itself.
- addGame (library.ts:~101-148): sameGame (executable trimmed+lowercase, or equal steamAppId). Active match present => normal add. Otherwise removed match => `{ok:false, matchesRemoved}` returned BEFORE `newId()`, so no id consumed. Most recently removed wins; equal removedAt => later in library.
- Engine: GameAdded -> Warning MATCHES_REMOVED with gameId (engine.ts:~120-131); GameRestored (engine.ts:~174-196) replaces state.games, so the existing before/after reference check saves and notifies; rejects return INVALID_EVENT without touching state (no save). Conflict yields EXECUTABLE_CONFLICT warning like GameUpdated. types.ts adds the event and `gameId?` on Warning.
- Seed 'Demo game' (buildWebApp.ts:124) only runs when `games.length < 1`, untouched by the diff, and goes through GameAdded with a fresh executable, so unaffected.

## Problems found
None blocking. Observations (no action required by spec):
1. library.ts `sameGame`/R1.5: an active steamAppId-only match suppresses MATCHES_REMOVED (correct per R1.6) but produces no conflict report, since findConflicts only compares executables. Matches spec text ("conflict as R1.5").
2. library.ts restoreGame: edits that make the game match ANOTHER removed game are accepted (no check against removed games). Spec says conflicts are against active games only, so this is consistent.
3. restoreGame with edits that match an active game by steamAppId only returns no conflict (same reason as 1).
4. File count rose 87 -> 88 with no new test file in the commit; origin not investigated.
