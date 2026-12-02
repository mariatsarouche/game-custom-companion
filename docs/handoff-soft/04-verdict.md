# Verdict 04: commit 1d74d1e (spec text for Undo and restore prompt)

**PASS**

Read-only verification on branch soft-delete. No source, test or spec file edited; no commit, checkout, stash, reset or restore.

## 1. New spec text vs code

| Claim | Evidence |
|---|---|
| 5 s hold only for removals, other notes 2 s | forms.ts `UNDO_NOTE_MS = 5000`, `SAVED_NOTE_MS = 2000`; LibraryCard.tsx:220 `ms` is set only while `undo !== null`; GlassCard.tsx SavedNote reads `holdMs` into `createSavedFlag` (forms.ts:34) |
| Undo is a normal button next to the note, goes with it | GlassCard.tsx: `<button type="button">` after the status span, shown while `state !== 'idle'` (so also during the 300 ms fade; spec "goes with it" is consistent) |
| "Restored <name>", no check mark, 2 s | LibraryCard.tsx:117 `Restored ${name}`; `setUndo(null)` at :108 makes `ms` undefined, so the 2000 ms default applies |
| Undo cleared by Added and Saved | LibraryCard.tsx:82 (Add), :155 (saveEdit) |
| Undo dispatches GameRestored, focus goes to the restored name button once the row exists | :110, :116, effect at :41-48 |
| MATCHES_REMOVED prompt text and condition | engine.ts (Warning MATCHES_REMOVED with `gameId`); library.ts `sameGame` (steamAppId or trimmed lower-case executable), `hasActiveMatch` check before `findRemovedMatch`; LibraryCard.tsx:241 "You removed {removedName} before." (removed game's name, :79); nothing added, no note, form kept (:76-80) |
| Prompt is role="status", always in page, no space when empty | LibraryCard.tsx:238 always rendered; glass.css:434 `.restore-prompt:empty { display: none }`; placed after the `form-buttons` div (under the buttons) |
| Restore sends the form name as the only edit, then clears form, note, focus | :128 `{ name: prompt.name }`, `clearForm()`, :116-118 |
| Cancel keeps values, focuses Name | :130-133 |
| Typing or pressing a game name closes the prompt | :59-66, :136 |
| Refused restore: engine message in form errors, form kept, Undo and prompt used up | :108-109 before dispatch, :111-114 (engine.ts GameRestored refusal is a Warning INVALID_EVENT, forms.ts `rejectedMessages`), :128 clearForm skipped |
| No new colours or animation | glass.css:422-436 uses `--text`, `--card-border`, `--radius`, `--pad` (all in tokens.css:3-11); no transition or animation rule added |
| Task 13 E: any letter case, Demo game not re-seeded, "demodemo" offers Restore | library.ts `sameGame` lower-cases; buildWebApp.ts:122-124 seeds only when `games.length < 1` (removed games count) |
| Core-engine Task 3 notes | library.ts / engine.ts / types.ts match: `{ ok: false, errors, matchesRemoved }`, no id consumed (check precedes `newId()`), Warning with `gameId`, restoreGame ignores `id` and `removedAt`, conflicts against active games only (`findConflicts` on the library), refusals warn INVALID_EVENT |

No wrong claims found.

Nits, not blocking:
- glass.css:428-429 uses `font-size: 0.875rem` and a `1px` border, which are literal values, not tokens. The spec says "only existing tokens" for the new elements; no colours are new, so the intent holds.
- The "uses up the Undo and the prompt" and "no note after a refused restore" claims are in the spec but only code-verified here (tests are source-text assertions, as noted in verdict 03).

## 2. Checkboxes
`git diff HEAD~1 -- .kiro/specs | grep '\[[ x~-]\]'` shows only the two added `- [x]` lines (core-engine tasks.md:48 and its sibling restoreGame line) and the removed "Parked" line, which had no checkbox. The Task 3 header checkbox is not in the diff, so it is unchanged. No other checkbox changed in any spec.

## 3. Scope
`git diff 67e68f3 HEAD --stat`: 21 files, only the three spec files, docs/handoff-soft/01-03 verdicts, and the expected src files (core library/engine/types and tests, ui GlassCard/LibraryCard/forms/glass.css/shell and tests, glassCss.test.ts). No change under .kiro/steering (empty stat). There is no local `main` or `origin/main` ref in this clone (`git branch -a`: only `soft-delete` and `remotes/origin/soft-delete`), so main could not be compared; 67e68f3 is the branch base and is an ancestor in `git log`. `git status --short` is clean before this file.

## 4. `npm run verify`
Outer `EXIT 0`; typecheck `exit=0`, lint `exit=0`, tests `exit=0`.
```
Test Files  89 passed (89)
     Tests  1356 passed (1356)
```
Matches the expected 1356 in 89 (baseline 1307 in 87).
