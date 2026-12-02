# Verdict 03: commit c692c7a (UI fix after REDO)

**PASS**

Branch soft-delete, read-only verification. No source or test file edited, no commit, checkout, stash, reset or restore. No browser was run by me (the builder's Playwright smoke test is taken as stated).

## Evidence

`npm run verify`, raw: outer `EXIT 0`, inner typecheck `exit=0`, lint `exit=0`, tests `exit=0`
```
Test Files  89 passed (89)
     Tests  1356 passed (1356)
```
Same counts as before (the fix changed existing tests only).

## Problems from 02-verdict.md

| # | Problem | Fixed in | Test (src/ui/softDeleteUi.test.ts) |
|---|---------|----------|------|
| 1 | Rejected prompt restore wiped form and error | LibraryCard.tsx:106-120 `restoreRemoved` returns boolean (`return false` at 114); :128 `if (restoreRemoved(...)) clearForm();` | :62-74 (`return false;...return true`, rejected regex), :131-134 (`if (restoreRemoved(...)) clearForm();`) |
| 2 | Stale Undo after prompt restore | :108 `setUndo(null)` before dispatch, on every path | :65-66 (index before `shell.dispatch`) |
| 3 | Stale prompt after Undo | :109 `setPrompt(null)` before dispatch | :67-68 |
| 4 | focusAfterRestore not cleared | :93 (removeGame), :135 (startEdit) | :147-148 |
| 5 | Tests missing | all of the above now asserted | see mutations |

## Re-trace of LibraryCard for new bugs
- `setUndo(null)`/`setPrompt(null)` run before dispatch in `restoreRemoved` (:108-109), so both are used up on accepted and refused restores. A refused Undo (game already active) shows the engine's error and the Undo button goes away; no crash, no loop.
- Prompt restore refused: prompt closes, typed name and process stay, error stays (clearForm skipped). Accepted: clearForm clears errors, name, process.
- Note text and 5 s hold only for removals: `ms` is `UNDO_NOTE_MS` only while `undo !== null` (:221); `setUndo(null)` and `setSaves` batch, so the "Restored X" note uses the 2000 ms default and has no action. Add (:82), saveEdit (:155) also clear undo. `holdMs` ref (GlassCard.tsx:48-55) is updated before the flash effect (checked in verdict 02).
- Remove sets `undo` after dispatch and the "Removed" text before `setSaves` (:98-101). Focus: removeGame focuses its own target and clears any pending restore focus.
- Focus effect (:41-48) clears the ref only once the button exists. A removal clears it, so a stale id cannot steal focus later.

Minor, not blocking (no fix required):
- A successful Undo does not clear `errors` (LibraryCard.tsx:116-119). An old form error (for example from an earlier invalid Add) stays visible until the next form action. Cosmetic.
- The tests for LibraryCard are source-text assertions, not rendered behaviour. They are tied to the code shape (so a rewrite that keeps behaviour may need test edits), and the behaviour itself rests on the builder's browser smoke test.

## Mutations on src/ui/cards/LibraryCard.tsx
Original saved with cp to /projects/sandbox/.mut/v3.orig, restored with cp, `cmp` ok after each. One at a time, `vitest run src/ui/softDeleteUi.test.ts` (19 tests):

| # | Mutation | Result |
|---|----------|--------|
| 1 | drop `setUndo(null)` in restoreRemoved | 1 failed, 18 passed |
| 2 | drop `setPrompt(null)` in restoreRemoved | 1 failed |
| 3 | restoreFromPrompt always calls `clearForm()` | 1 failed |
| 4 | drop `focusAfterRestore.current = null` in removeGame | 1 failed |
| 5 | drop `focusAfterRestore.current = null` in startEdit | 1 failed |
| 6 | refused restore `return false` -> `return true` | 1 failed |
| 7 | `ms` always `UNDO_NOTE_MS` (5 s hold on restores too) | 1 failed |

## Final state
`git status --short`: only docs/handoff-soft/03-verdict.md (this file) is untracked; no source or test changes.
