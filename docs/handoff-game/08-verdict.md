VERDICT: PASS

# Task 8 verdict (verifier, read-only except this file)

## Evidence (raw, from this turn)

Branch `stretch-game`. `git status --short`:
```
 M .kiro/specs/stretch-game/design.md
 M .kiro/specs/stretch-game/requirements.md
 M docs/future-work.md
 M src/ui/game/GameOverlay.tsx
?? docs/handoff-game/browser-check.md
?? docs/handoff-game/screenshots/
?? src/ui/game/round.test.ts
?? src/ui/game/round.ts
```
`git diff --stat`:
```
 .kiro/specs/stretch-game/design.md       | 24 ++++++++++++++----------
 .kiro/specs/stretch-game/requirements.md |  4 ++--
 docs/future-work.md                      |  3 ++-
 src/ui/game/GameOverlay.tsx              | 13 +++++--------
 4 files changed, 23 insertions(+), 21 deletions(-)
```
`SPEC=stretch-game npm run verify` tail: typecheck exit=0, lint exit=0,
```
 Test Files  86 passed (86)
      Tests  1180 passed (1180)
```
Baseline 85 files / 1174 tests; builder reports 86 / 1180. Matches (+1 file, +6 tests, round.test.ts has 6 tests).
Tasks are all still unticked (verify "task ticks" lines show `[ ]` for 1 to 8).

`git log --oneline -12` top: 65a0afa (task 7), 15f022a, b69cb5c, 0461ce6, c53e1b5, 9395f58, 2f62bb8, b5c444a (spec), f6bee59, 4c84580, 1d1e914, d7a71de.
Task 8 is not committed yet (working tree only), as expected.

Whole-feature checks:
- `git diff --stat b5c444a..HEAD -- src/core src/ports src/adapters electron`: empty output. PASS.
- `ls src/ui/game/pumpkin.svg`: `No such file or directory`. PASS.
- Forbidden-word grep (Date|window|document|requestAnimationFrame|Math.random) over jumpGame.ts, round.ts, gameSession.ts, overlayController.ts, frameLoop.ts: no matches (grep exit 1). PASS.
- `npm run build:web`: `✓ built in 176ms`. PASS. No `dist` entry shows in git status.
- `npx vitest run src/ui/game src/app`: `Test Files 24 passed (24)`, `Tests 300 passed (300)`, no skipped.

## GameOverlay review
- The only change in GameOverlay.tsx is the removal of the `SeededRng`/`createGame` imports and `newSeed`, plus `const game = startRound(rng, motionAllowed);` (line 144) and `gameRef` typed `Round`.
- The call sits in the round effect, whose dependency list is `[round, rng, best, publish]` (line 167), comment on lines 121-122. Reduced motion is read only there, per round, and nowhere else in the file (grep for `motionAllowed` finds the import on line 3 and this call).
- grep for `setTimeout|setInterval|animate|flash|shake` in non-test files of src/ui/game (ts, tsx, css): no matches. No JS animation or flash path.

## Criteria table

| Criterion | Covering test | Status |
|---|---|---|
| Reduced round speed 228 at 40 s (G5.2) | round.test.ts "a reduced round reaches speed 228 at 40 s where a normal round reaches 300"; jumpGame.test.ts "reduced motion speeds up at 40 percent of the rate: 228 at 40 s, the cap at 200 s" | covered |
| Setting read per round (G5.4) | round.test.ts "the setting is read when each round is created: a change between two rounds shows in the second"; also "motion allowed gives a normal round..." | covered (pure `startRound`) |
| No shake/flash in config or state (G5.1) | round.test.ts "the game has no shake or flash setting at all..." (checks keys of DEFAULT_CONFIG and of a reduced state) | covered. Wording differs from G5.1 ("`shake: false`"), see weaknesses |
| Only game animation in the no-preference block, runs once (G5.1, G5.3) | gameCss.test.ts "no .jump-* rule has animation or transition outside the no-preference block" (with liveness count), "the one game animation is a 300 ms shake that runs once, inside the no-preference block", "the no-preference block is still the last block"; cssScan.test.ts "no css file has animation or transition or keyframes outside the no-preference block" | covered |
| Reduced factor (G5.2) | jumpGame.test.ts "a running round reaches the speed for its elapsed time (normal and reduced)", the 228 test above, round.test.ts "the reduced speed never exceeds the normal speed" | covered |
| New seed per round (support) | round.test.ts "each round takes a new seed from the seed source..." | covered |
| G5.5 colours (outside Task 8 tests list) | not re-checked here (done in tasks 5/6) | not part of this task |
| G8.1 tests per task | round.test.ts (6 tests) added | met |
| G8.2 verify green, count not below start | 1174 to 1180, typecheck/lint/tests exit 0 | met |
| Manual checklist | not run by an agent | NOT RUN BY AGENT (the builder's Playwright subset is assessed below) |

## Mutations
Protocol: copy to /projects/sandbox/.tools/v8.orig, edit, run only the 5 named test files, copy back, `cmp` (all printed restored with no diff). Skipped count: none reported in any run (no "skipped" in the output).

| # | Mutation | Result | Failed | Failing tests |
|---|---|---|---|---|
| a | round.ts `reduced: !motionAllowed()` to `reduced: false` | FAILED-AS-EXPECTED | 3 | round.test.ts: 228 test, "motion allowed gives...", "setting is read when each round is created" |
| b | `reduced: motionAllowed()` | FAILED-AS-EXPECTED | 3 | same three |
| c | jumpGame.ts `reducedSpeedFactor: 0.4` to `1` | FAILED-AS-EXPECTED | 3 | jumpGame.test.ts (2), round.test.ts 228 test |
| d | round.ts seed line to `rng: new SeededRng(1),` | FAILED-AS-EXPECTED | 1 | round.test.ts "each round takes a new seed..." |
| e | glass.css line 703 header to `@media (min-width: 1px) {` | FAILED-AS-EXPECTED | 11 | cssScan.test.ts (1), glassCss.test.ts (7), gameCss.test.ts (3: outside-block, one-animation, last-block) |

The tasks.md mutation "mode read once at mount instead of per round" was not on the verifier's list. It is the same detection path as a/b only partly: `startRound` takes `motionAllowed` as a function, so a mount-time read in GameOverlay.tsx itself would not be caught by any test. Wiring is checked only by reading code (line 144, in the `[round, ...]` effect) and by the browser check.

## Browser-check assessment (docs/handoff-game/browser-check.md)
Plausible and consistent with the code:
- Hint "Esc to close" (GameOverlay.tsx line 180) and live region "Game over, score N" (line 214) exist.
- Screenshots: `jump-open-1280.png` and the 360 one were not all opened. I opened two.
  - `jump-360.png` (360x640): panel at the top of the screen, title "Ghost jump", "Esc to close", Score 0 / Best 0, canvas with "Press Space, tap or click to start", ghost drawn from the svg, purple ground line, row Close / 15 min / 1 h / 3 h inside the viewport, Demo controls with "Play a game" dimmed behind. Supports the 344/324 width and no-overflow claims visually.
  - `jump-over.png` (1280x900): "Game over", "Score: 49", focused "Play again" (focus ring), Score 49 / Best 49, ghost touching a purple circle obstacle (accent circle fallback, no pumpkin picture), empty strip under the ground line (gap 2 is real). Matches "Play again focused" and "best 49 kept".
- Tab order Close, 15 min, 1 h, 3 h matches the buttons visible in the screenshots.
- The claim "Reduced motion emulated: canvas animation-name is none (normal: jump-shake)" matches gameCss.test.ts (shake only in the no-preference block, `.jump-canvas[data-over='true']`).

Claims not fully supported or over-reaching:
- It says "3 h inside the game: tier 1 and tier 2 toasts appear" in the checks table, while the task text says "1 h". Not wrong, only a different button.
- "Session link, game started the session" is inferred from the Demo tier after closing; fine, but it says nothing about "Run demo then play" (honestly listed as not checked).
- It does not claim anything about pumpkin with or without `pumpkin.svg`, the Wardrobe pack switch (accent at next round), the "1 h" toast above the canvas at 360, reload (pagehide), and background tab pause. It lists the last three as not checked. Pack switch and the pumpkin-with-file case are simply missing from both lists. Reduced-motion slower speed-up is correctly marked "unit tests only".
- Gap 1 (toasts cover the panel at 360 px) is honestly reported and is in future-work.md.
- I could not verify any of these in a browser myself: NOT RUN BY AGENT for the whole manual checklist (tap vs click vs touch, Safari/Firefox, background tab, reload, pack switch, pumpkin.svg present).

## Weaknesses (not blocking)
1. G5.1 says the reduced config has `shake: false`; the code has no shake key at all, so the test checks for absence (names with shake/flash/pulse/blink). This is an acceptable reading, and requirements.md was synced.
2. The "read once at mount" mutation (GameOverlay itself) has no automated test, because the effect is in a React component. The `startRound` extraction covers the logic but not the call site.
3. The manual checklist items "pack switch next round" and "pumpkin with/without pumpkin.svg" are absent from browser-check.md.
4. Strict Mode double effect (dev server) was not run by the builder and is stated as such.
5. Screenshot `jump-open-1280.png` not opened by me.

## REDO fix list
None.
