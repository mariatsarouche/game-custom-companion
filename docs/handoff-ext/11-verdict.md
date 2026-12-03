VERDICT: PASS

Verifier for Task 11, branch `extension`, commits c5040d1 and 69610f6. `git status` was clean at start and at the end.

| # | Criterion | Evidence | Result |
|---|-----------|----------|--------|
| 1 | `{game}` filled via marker + `placeGameText` | `extension/src/reminders.ts`: `GAME_MARKER='\uE000'` is passed as `gameNames`; `placeGameText` replaces each marker, using `/(^|[.!?]\s+)$/` on the text before it. `show(..., placeGameText(result.message))` | OK |
| 2 | Start of line and after `[.!?]`+whitespace give "Your code"; otherwise "your code" (also after `:` and `,`) | Regex above; the `placeGameText` test covers start, `. `, `! ` (two spaces), `? `, and `: ` / `, and` giving lower case | OK |
| 3 | Several occurrences in one line | `String.replace` with `/g`; test `'Whisper: \uE000 waits, and \uE000 too.'` gives two "your code" | OK |
| 4 | No marker leaks | The replace is global and covers every marker; real-line tests assert the exact final text; the private-use char does not appear in the packs | OK |
| 5 | Prefix is added after placement | `show()` builds `${REMINDER_TITLE}: ${text}` from the already placed text, so "Costume Companion: " never counts as a sentence start. Test `The candles flicker. Your code...` and the lower-case "Costume Companion: Psst..." line confirm it | OK |
| 6 | Edge cases | `...` or `?!` followed by a space: capital (the class matches the last char). `{minutes}` before `{game}` (pack line "Cold! {minutes} minutes of {game}"): minutes are digits, so "of your code". Marker after newline: `\s` includes `\n`, so capital. No whitespace (`Stop.{game}`): lower case, which the test asserts and the spec allows | OK |
| 7 | Tests use real coven lines, exact messages | `reminders.test.ts` takes `covenLines` from the real pack and asserts `Costume Companion: The candles flicker. Your code has had you for 95 minutes, darling.` and `Costume Companion: Psst. The coven noticed you've been at your code for 95 minutes.` Test "the real coven lines used here exist" guards the line text. All pass | OK |
| 8 | No diff vs f7223bb | `git diff f7223bb --stat -- src desktop .kiro/steering vite.config.ts index.web.html index.desktop.html` is empty | OK |
| 9 | costume keys | `extension/src/costumes.ts` has coven, prism, xmas. `grep -ri christmas` in `extension/` (excluding node_modules, dist) and `.kiro/specs/kiro-extension` finds nothing | OK |
| 10 | Version and vsix | `package.json` is 0.0.5. `git show --stat 69610f6` is one rename `costume-companion-0.0.4.vsix => 0.0.5.vsix`. `git ls-files` lists only the 0.0.5 vsix. README install step names 0.0.5 | OK |
| 11 | vsix js equals a fresh build | sha256 of `extension/dist/extension.js` after a fresh `npm run build` and of the one unzipped from the vsix (in `/projects/sandbox/scratch/v`) are both `f2e254b2111761b11a86f07adc6c20d568b0db55218756413893a24278260a0d`. The vsix `package.json` is 0.0.5 | OK |
| 12 | Gates | `npx vitest run extension`: 11 files / 118 tests passed. Extension typecheck exit 0, build OK. Root `npm run verify` exit 0 three times, final run 82 files / 1093 tests. `dist-hash.sh` gives `f80b1c8d...2ac3e36`, equal to the baseline | OK |
| 13 | Mutations (each restored with cmp, no .orig left) | (a) always lower case: 4 tests failed. (b) always capital: 3 failed. (c) `!` dropped from the class: 1 failed. (d) `show` called with `result.message`: 6 failed | OK, all caught |

## Findings (none blocking)
- Sentence starts are only recognised after `.`, `!` or `?` plus whitespace. A closing quote or a Unicode ellipsis `…` before the name (for example `Wait… {game}`) stays lower case. No current coven line has this pattern (the pack has `{game}` only after `. `, `: `, `! {minutes} minutes of`, and mid-sentence).
- The test helper `fromPool` (reminders.test.ts line 51) uses its own regex `(^|[.!?] )` with a single space, separate from `placeGameText`. The explicit `placeGameText` and real-line tests cover the multi-space case, so this is only a duplication.
- Mutation (c) is caught by only one test (the `placeGameText` unit test). No real coven line has `!` immediately before `{game}`. That is enough coverage.
- c5040d1 also edits `.kiro/specs/kiro-extension/design.md` and `requirements.md` (the id rename). That is within scope, and `.kiro/steering` is untouched.
- Running `npm run build` rewrote the gitignored `extension/dist/extension.js` with identical bytes. The `extension/src/reminders.ts` mutations were reverted and `git status` is clean.
