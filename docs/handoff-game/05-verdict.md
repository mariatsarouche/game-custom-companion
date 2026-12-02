VERDICT: PASS

Verifier for Task 5 (stretch-game), branch stretch-game. Only this file was added. Mutation files were restored and checked with `cmp` after each run.

## 1. Raw evidence

`git status --short` (before and after the mutations, identical):
```
?? src/ui/game/bestScore.test.ts
?? src/ui/game/bestScore.ts
?? src/ui/game/draw.test.ts
?? src/ui/game/draw.ts
?? src/ui/game/sprites.test.ts
?? src/ui/game/sprites.ts
```
`git diff --stat`: empty (no tracked file changed), before and after.

`SPEC=stretch-game npm run verify` (run 2; trimmed to the key lines):
```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  80 passed (80)
      Tests  1122 passed (1122)
exit=0
```
The 80 files / 1122 tests match the builder's report. Baseline is 77 / 1086, so Task 5 added 3 files and 36 tests.

Flaky note: verify run 1 had one failure in a file this task did not touch.
```
FAIL src/core/engine.property.test.ts > P11 determinism > tier 1 is reached
AssertionError: expected 0 to be greater than 0
Test Files  1 failed | 79 passed (80)   Tests  1 failed | 1121 passed (1122)
```
Verify run 2 passed. I then ran that file alone twice and it passed both times (25/25). The file is outside Task 5 and has no tracked change. I judged it a pre-existing flaky test and not a Task 5 defect. It is worth a separate look.

`ls src/ui/game/pumpkin.svg` -> `No such file or directory` (so `bundledPumpkinSprite()` is null in this repo).

Forbidden names grep (`Date|Math.random|window|document|requestAnimationFrame|any`) over bestScore.ts, sprites.ts and draw.ts: no matches.

Hex grep (`grep -nE "#[0-9a-fA-F]{3,8}\b" src/ui/game/*.ts | grep -v test`):
```
src/ui/game/sprites.ts:14:  accent: '#8a63d2',
src/ui/game/sprites.ts:15:  text: '#e8e8f0',
src/ui/game/sprites.ts:16:  sky: '#0b0d14',
src/ui/game/sprites.ts:17:  panel: '#161a28',
```
These are only the PALETTE_FALLBACK table. The `border` entry is `rgba(...)`, which has no hex.

Final `npx vitest run src/ui/game`: `Test Files 9 passed (9)`, `Tests 112 passed (112)`.

Packs: `src/packs/character` has `coven/pack.json` (accents `#8a63d2`, `#e0902e`, `#ff5c7a`). `prism` and `xmas` have no pack.json on this branch.

## 2. Criteria table

| Criterion | Covering test (file: test name) |
|---|---|
| bestScore: key | bestScore.test.ts: "uses its own key, not the app saved data" (G7.3) |
| Hostile values (negative, NaN, "abc", "12.5", "1e99", object string, empty) | bestScore.test.ts: "treats hostile stored values as 0". The list also covers ' 7', '7 ', '99999999999999999999', '0x10' and '+3' (G7.2) |
| Throwing getItem | bestScore.test.ts: "treats a throwing getItem as 0" (G7.2) |
| Throwing setItem | bestScore.test.ts: "a throwing setItem does not throw and the score is still returned" (G7.2) |
| Stores only a higher whole score, returns best | "submit stores a higher score and returns it"; "submit does not store a lower or an equal score"; "submit ignores scores that are not whole numbers from 0 up"; "a first score of 0 stores nothing" (G7.1) |
| G7.3 (own key, nothing written to app data) | Key test above. Nothing else in the file touches the app Storage port. This is covered by construction, since the store only gets a kv. |
| readPalette reads each variable | sprites.test.ts: "reads each variable (trimmed) from its own token" (G5.5) |
| Per-variable fallback | sprites.test.ts: "falls back per variable when a token is empty, and keeps the others" (G5.5) |
| Fallback table equals tokens.css | sprites.test.ts: "matches the defaults in tokens.css, variable by variable" |
| Source scan for hex literals | sprites.test.ts: "no source file in src/ui/game has a hex colour except the fallback table in sprites.ts" (G5.5) |
| ghostSprite accepts the real ghost.svg, has `<style>` with palette colours and a viewBox | sprites.test.ts: "accepts the real ghost.svg: a viewBox, a size, the palette colours in a style" and "keeps the body and eye classes the style relies on" |
| ghostSprite returns null for `<script>` | sprites.test.ts: "rejects an SVG with a script, an external href or no viewBox" |
| pumpkinSprite null for `{}` | sprites.test.ts: "returns null when there is no file (the circle is used)" |
| pumpkinSprite null for script, external href, onload | sprites.test.ts: "returns null for a file with a script or an external href" |
| pumpkinSprite text for a valid file; first of several | "returns the SVG text, sized from its viewBox, ..."; "uses the first acceptable file when there are several" |
| draw: ground line in the accent | draw.test.ts: "fills the sky, then draws the ground line in the accent" (G4.3) |
| draw: no sprite means one filled circle (arc + fill) in the accent, nothing else (G4.4) | draw.test.ts: "an obstacle with no picture is one filled circle in the accent and nothing else" (lines 58-66). "a frame with one circle obstacle makes exactly these calls and no others" (lines 68-86) is the exact full call list with no stem or face. |
| Pumpkin with a sprite calls drawImage | draw.test.ts: "an obstacle with a picture is drawn as that image and no circle" |
| Ghost with no sprite draws a rectangle | draw.test.ts: "the ghost with no picture is a rectangle in the text colour, ..." |
| One `scale` call | draw.test.ts: "scales once, by the device pixel ratio, inside save and restore" |
| Contrast over pack accents (G5.6) | sprites.test.ts: "every bundled pack accent, and the ghost colour, has at least 3:1 contrast against the sky" |
| Circle fallback used when pumpkin.svg is absent | Covered by two tests in sequence, not by one joint test: `pumpkinSprite({})` is null (sprites.test.ts line 103-105), and `draw` with `obstacle: null` makes the circle (draw.test.ts line 58-66). The test that touches the real `bundledPumpkinSprite()` is conditional (see weakness 1). |

No criterion is NOT COVERED.

## 3. Mutation table

Each run used only `npx vitest run src/ui/game/bestScore.test.ts src/ui/game/sprites.test.ts src/ui/game/draw.test.ts`. The file was restored and `cmp` confirmed it identical every time. No run printed a "skipped" count, which vitest omits when it is 0, so skipped = 0 in every run. Baseline for these three files: 36 tests.

| # | Mutation | Failed / passed | Result | Failing test |
|---|---|---|---|---|
| a | drop `\|\| score <= best` | 3 / 33 | FAILED-AS-EXPECTED | "submit does not store a lower or an equal score"; "ignores scores that are not whole numbers"; "a first score of 0 stores nothing" |
| b | drop `!Number.isSafeInteger(score)` | 1 / 35 | FAILED-AS-EXPECTED | "submit ignores scores that are not whole numbers from 0 up" (NaN) |
| c | drop `!/^\d+$/.test(raw)` | 1 / 35 | FAILED-AS-EXPECTED | "treats hostile stored values as 0" (-5) |
| d | get() catch rethrows | 1 / 35 | FAILED-AS-EXPECTED | "treats a throwing getItem as 0" |
| e | submit() catch rethrows | 1 / 35 | FAILED-AS-EXPECTED | "a throwing setItem does not throw and the score is still returned" |
| f | swap accent and text hex in PALETTE_FALLBACK | 1 / 35 | FAILED-AS-EXPECTED | "matches the defaults in tokens.css, variable by variable" |
| g | swap text and sky in the ghost style | 1 / 35 | FAILED-AS-EXPECTED | "accepts the real ghost.svg: ... palette colours in a style" |
| h | pumpkinSprite uses `raw` instead of `toInlineSvg(raw)` | 1 / 35 | FAILED-AS-EXPECTED | "returns null for a file with a script or an external href" |
| i | ground line accent -> text | 3 / 33 | FAILED-AS-EXPECTED | ground-line test; exact call list; "ghost with a picture..." |
| j | circle accent -> text | 2 / 34 | FAILED-AS-EXPECTED | "an obstacle with no picture is one filled circle in the accent..."; exact call list |
| k | extra fillRect after `fill()` in the circle branch | 1 / 35 | FAILED-AS-EXPECTED | exact call list |
| l | `scale(dpr, dpr)` -> `scale(1, 1)` | 1 / 35 | FAILED-AS-EXPECTED | "scales once, by the device pixel ratio..." |

No survivors.

## 4. Weaknesses (none blocking)

1. The only test that touches the real `bundledPumpkinSprite()` branches on its own result: `if (result !== null) {...} else { expect(result).toBeNull() }` (sprites.test.ts lines 126-134). The else branch asserts `null` is `null`, so the test cannot fail on the absent-file path. No test asserts that the glob finds nothing in this repo, and none joins `bundledPumpkinSprite()` to `draw`. The wiring is still sound by pieces: `pumpkinSprite({})` is null and `draw` with `obstacle: null` makes the circle. Task 6 or 7 wiring should add the joint check. This is the same gap that G4.4's "no pumpkin.svg" case implies.
2. The contrast test is only partly meaningful. It scans `packs/character/*/pack.json`, which finds only coven here (3 accents, guarded by `>= 3`). Prism and xmas have no pack.json on this branch, so they are not covered, and the guard would not catch them going missing as long as coven has 3. It checks accents and the fallback `text` against the fallback `sky` only. It does not check each pack's own sky. Pumpkins in the user's own colours are not checked either (the circle is the accent, so that case is covered). Text against sky is a real check (the ghost is drawn in `--text`).
3. The hex-scan test strips the PALETTE_FALLBACK table with a regex (`export const PALETTE_FALLBACK[\s\S]*?\n};`). A hex literal hidden inside that block, or a comment containing one, would pass. I judged this acceptable, and the grep in section 1 confirms only lines 14-17 of sprites.ts contain hex. The scan test was not itself mutated.
4. PALETTE_FALLBACK is read by tests in two places (the "falls back per variable" test and the tokens.css test). The tokens.css test compares against the CSS file, not the same constant, so it is not a tautology. The per-variable fallback test does read `PALETTE_FALLBACK[entry]`, which is the constant the code uses. The tokens.css test and mutation f cover that, so I count it as acceptable.
5. XSS-ish palette values: one case, `'red;}</style><script>'` on accent, plus a throwing reader. The `SAFE_COLOUR` allow-list is wider than that (letters, digits, `#(),.%-` and whitespace) and `url(`-style text such as `url(x)` would pass the regex. It cannot close a style rule, so I judged it low risk. There is no test for a 65-character value, an empty `getVar`-returned non-string, or `expression(...)`.
6. Hostile storage coverage is good (13 stored values plus both throwing paths). Not covered: `getItem` returning a non-string (a type escape, not reachable through `ScoreKeyValue`), and a stored value above `Number.MAX_SAFE_INTEGER` that is still all digits (the `99999999999999999999` case does cover this).
7. Unrelated flaky test noted above (`engine.property.test.ts` "tier 1 is reached"): one failure in four runs of that file under load.

## 5. REDO list

None.
