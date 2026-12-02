VERDICT: PASS

Task 3 (R8.1, Coven backdrop and gold rim). Reviewed `git show HEAD` (082e7f9). Nothing was edited except this file.

## Verify run
- `SPEC=pack-worlds npm run verify`: exit 0. Typecheck `exit=0`, lint `exit=0`, tests `exit=0`. Vitest: 71 files passed (71), 1026 tests passed (1026). That is one more test than task 2 (1025), which is the new 'pack looks' test.
- The task tick check printed the list with task 3 still unticked. It did not fail.

## Findings
- Diff is small: `src/packs/character/coven/pack.json:8` adds `"rim": "#d4af37"`, and `src/app/allPacks.test.ts:69-75` adds `describe('pack looks')`. The commit also ticks task 2 in `.kiro/specs/pack-worlds/tasks.md`.
- `backdrop.webp` for Coven was added earlier (d4ff92b) and is declared at `coven/pack.json:7`. The file exists in `src/packs/character/coven/`.
- Contrast, recomputed by me with WCAG relative luminance: `#d4af37` against `--card-fill-solid: #161a28` (`src/ui/tokens.css:6`) is 8.24:1. The minimum is `MIN_BORDER = 3` (`src/app/tierContrast.test.ts:12`). It passes.
- The rim test (`tierContrast.test.ts:300-310`) uses `pack.rim ?? tiers[0].accent` for every pack. Coven now takes the `rim` branch, so the test covers the gold value. It also asserts that a dark rim (`#3a3a55`) fails, so the checker can reject.
- The new 'pack looks' test asserts `rim === '#d4af37'` and `backdrop` matches `/backdrop.*\.webp$/`. It looks the pack up by id and fails if Coven is missing (`coven?.rim` would be undefined), so it is not vacuous. It passed.
- Coven is still the default: `DEFAULT_CHARACTER_ID = 'coven'` (`src/core/themes.ts:52`) and the fallback at `themes.ts:302` is unchanged. `src/app/buildWebApp.ts:115` still passes it as `defaultPackId`. No code under `src/core` or `src/app` (non-test) changed. The default is selected by id, not by list order, so the rim and backdrop additions cannot change it.
- `desktop/` and `extension/` do not exist in this repo. `git diff 2f3ebd1 HEAD --name-only` lists only the three files above.

## Minor, not defects
1. The 'pack looks' test checks only that the backdrop string ends in `.webp`. It does not check the image decodes. Task 2's loader tests cover the missing file case.
2. Task 3 is not ticked in `tasks.md` in this commit. The next commit can tick it, as in earlier tasks.
