# Verdict 02: commit cea8894 (UI: Undo on Removed note, restore prompt on Add)

**REDO** (small fixes; the wiring and tests are otherwise sound)

Branch soft-delete, read-only verification. No source or test file edited, no commit, checkout, stash, reset or restore.

## Evidence

`npm run verify`, raw: `EXIT 0`, inner typecheck `exit=0`, lint `exit=0`, tests `exit=0`
```
Test Files  89 passed (89)
     Tests  1356 passed (1356)
```
Core step ended at 1334 tests / 88 files. Now +22 tests, +1 file (src/ui/softDeleteUi.test.ts). The count matches the diff (shell.test.ts adds 3, softDeleteUi.test.ts adds 19).

### Mutations (run one at a time; originals saved with cp under /projects/sandbox/.mut/m<N>.orig, restored with cp, `cmp` ok each time)
Each run: `vitest run src/ui/softDeleteUi.test.ts src/ui/shell.test.ts src/app/glassCss.test.ts`, 114 tests; every mutation gave exit 1.

| # | File | Mutation | Result |
|---|------|----------|--------|
| 1 | cards/LibraryCard.tsx | drop `setUndo(null)` in saveEdit | 1 failed |
| 2 | cards/LibraryCard.tsx | drop `focusAfterRestore.current = gameId` | 1 failed |
| 3 | GlassCard.tsx | createSavedFlag no longer gets `holdMs.current` | 1 failed (glassCss.test) |
| 4 | forms.ts | UNDO_NOTE_MS 5000 -> 2000 | 1 failed |
| 5 | shell.ts | dispatch `return out` -> `return []` | 1 failed |
| 6 | glass.css | `transition` added to .restore-prompt | 3 failed |
| 7 | cards/LibraryCard.tsx | Restore without `{ name }` edit | 1 failed |
| 8 | forms.ts | matchedRemovedId checks wrong code | 1 failed |
| 9 | cards/LibraryCard.tsx | cancelPrompt no longer closes prompt | 1 failed |

### Changes to existing tests: justified, not weakened
- glassCss.test.ts createSavedFlag expectation: new fourth argument `holdMs.current` is exactly what the code now passes. Still an exact `toContain`.
- SavedNote regex: the single-line match became a multi-line one (`\s*` between props). Same props are still required in order (scheduler, saves, text); the added props are `ms`/`action`. Fine. Prettier-style wrapping is the reason.
- setSaves count 3 -> 4: a new restore path (restoreRemoved) legitimately counts one save. Exact count kept.
- shell.test.ts: only additions (dispatch returns events, redundant event returns [], GameRestored resyncs watcher).

## React trace: what is fine
- Throttled snapshot: the focus effect has no dependency list, runs after every render, and clears the ref only once the button exists (LibraryCard.tsx:42-48). A late row gets focus when it arrives. Good.
- holdMs ref: updated in an effect declared before the flash effect (GlassCard.tsx), so ms is current when `saves` changes. After Undo, `setUndo(null)` and `setSaves` batch, so the "Restored" note uses the 2000 ms default and has no Undo button. Good.
- Remove A then Remove B: undo is overwritten with B (line 98); Undo restores B only. Acceptable (A cannot be undone), not a bug against the request.
- Undo button sits as a sibling span/button in the `.form-buttons` flex row (gap var(--pad), `.saved-note` align-self center). Button is a plain `<button>`, in tab order before Add game. Works. Minor: the button stays for the 300 ms fade while the text is already fading.
- No new colours or motion: .restore-prompt uses tokens only, no transition/animation (checked by test and mutation 6).

## Problems (file:line)

1. **Rejected restore from the prompt loses its error.** LibraryCard.tsx:122-128 `restoreFromPrompt` calls `restoreRemoved`, which on INVALID_EVENT does `setErrors(rejected)` (line ~108), and then runs `clearForm()` (line 127), whose `setErrors([])` (line 53-56) wins. The user sees nothing, and the typed form is wiped. `restoreRemoved` returns void, so the caller cannot tell. Fix: return a boolean and only clear the form on success.
2. **Stale Undo on a prompt restore.** `restoreFromPrompt` never clears `undo` (state set at line 98). Remove A, then Add "A" (prompt), Restore: the "Restored A" note shows with an Undo button and a 5000 ms hold. Clicking Undo dispatches GameRestored for an active game, which gives an INVALID_EVENT error. Fix: `setUndo(null)` in `restoreRemoved` (or in `restoreFromPrompt`).
3. **Stale prompt after Undo.** `undoRemove` (116-121) and `removeGame` (89-) do not clear `prompt`. Remove A, Add "A" (prompt shown), click Undo: A is back but the prompt "You removed A before" stays; Restore then hits an active game (same INVALID_EVENT, and by problem 1 the error is hidden). Fix: `setPrompt(null)` in `restoreRemoved`.
4. Minor: `focusAfterRestore` (line 32) is never cleared if the restored row never appears (for example the game is removed again first). Focus could jump later when a game of that id returns. Low risk.
5. Tests miss problems 1-3: they are source-text only, and no mutation of those paths (for example deleting `clearForm()` ordering) is covered. Add text expectations for the fixes (setUndo/setPrompt in restoreRemoved; clearForm only on success).

## Not verified
Browser behaviour (actual focus, layout of the flex row, fade visuals). No browser was run.

## Final state
`git status --short` before and after the mutation runs: empty apart from this file (docs/handoff-soft/02-verdict.md).
