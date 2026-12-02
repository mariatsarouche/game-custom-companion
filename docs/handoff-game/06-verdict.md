VERDICT: PASS

# Task 6 verdict (verifier, independent)

## 1. Raw evidence

`git status --short` (before and after all mutations, identical):
```
 M src/ui/glass.css
?? src/ui/game/GameOverlay.test.tsx
?? src/ui/game/GameOverlay.tsx
?? src/ui/game/browserAdapters.ts
?? src/ui/game/gameCss.test.ts
```
`git diff --stat`:
```
 src/ui/glass.css | 130 +++++++++++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 130 insertions(+)
```
`git diff --stat -- src/ui/tokens.css`: empty (tokens.css UNCHANGED).

`SPEC=stretch-game npm run verify` (tail):
```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  82 passed (82)
      Tests  1147 passed (1147)
exit=0
```
Matches the builder's 82 / 1147 (baseline 80 / 1123: +2 files, +24 tests = 13 + 11). Task ticks are all still `[ ]`.

`npx vitest run src/app`: 9 files, 130 tests passed, including cssScan (3), glassCss (44), tierContrast (12).

Final `npx vitest run src/ui/game`: 11 files, 137 tests passed, 0 failed (GameOverlay.test.tsx 13, gameCss.test.ts 11).

## 2. Criteria table

| Requirement / bullet | Covering test | Status |
|---|---|---|
| Visible hint "Esc to close" | GameOverlay.test.tsx "shows the visible hint ..." | covered (mutation i) |
| `role="dialog"` + `aria-labelledby` + heading "Ghost jump" | "is a dialog labelled by its visible heading" (checks the id in the attribute equals the h2 id) | covered (mutation e) |
| No `<dialog` element | "is not a top-layer dialog" (also no `popover`, no `aria-modal`) | covered (mutation f) |
| Close button | same hint test (`>Close</button>`) | covered markup only; click not tested |
| Three fast-forward buttons, labels equal `FAST_FORWARD_STEPS` | "has the three fast-forward buttons ... in order, after Close"; "FastForwardButtons pressing each button ..." | covered (g, j) |
| Canvas `role="img"` + label | "has a canvas that is an image with a label" | covered |
| Score and best as text | "shows the score as text, and the best score only when ..." | covered |
| `aria-live="polite"` element | "has a polite live region, empty while playing"; over-state test | covered (h) |
| Ready text "Press Space, tap or click to start" | "in the ready state ..." | covered |
| Over state: "Game over", score, "Play again" | "in the over state ..." (via `initialView`) | covered |
| z-index below toast host, above stage layers | gameCss.test.ts "the overlay stacks above ... below the toast host" | covered (a) |
| Canvas `max-width` and `aspect-ratio` | "the canvas scales to the panel ..." | covered |
| Panel width capped to viewport | "the panel width is capped to the viewport" | covered as text |
| No animation/transition on overlay rules outside no-preference block | "no .jump-* rule has animation or transition outside ..." (liveness: >8 rules scanned) | covered (c) |
| cssScan / glassCss stay green | `npx vitest run src/app` | covered |
| No-preference block still last | "the no-preference block is still the last block" | covered |
| 360 px rule exists | "there is a 360 px rule for the panel" | covered as text only |
| `touch-action: none` | canvas CSS test | covered (b) |
| Shake once, 300 ms, in the block | "the one game animation is a 300 ms shake ..." | covered (d) |
| No game rules in component | no test; code review (3a) | review only |
| G2.1, G2.2, G3.5, G4.1, G4.7, G4.9, G4.11, G5.1, G5.3 | Mapped by the bullets above. I could not grep the IDs in requirements.md: the file does not contain the `G2.1` style strings. I did not map any ID to its text. | see note |

Note on IDs: `grep -n "G2\.1\|G2\.2\|..." requirements.md` returned nothing, so the requirement numbering could not be checked against the file. The mapping rests on the Task 6 bullets only.

### What static markup cannot show (manual checklist, NOT RUN BY AGENT)
- Real focus: panel gets focus on open, Space jumps at once, Tab wraps, Escape closes and focus returns to "Play a game", Play again receives focus at game over.
- rAF loop, real drawing, sprite loading (ghost and pumpkin images) and the circle fallback.
- Pointer: `pointerdown` on the canvas jumps with mouse and touch; taps pass through `.jump-message` (pointer-events none) while the Play again button stays clickable.
- Strict Mode (dev): no close on the extra effect run, no stray focus move, no double loop.
- Real layout at 360 x 640 and 1280 x 800: no sideways scroll, Close and fast-forward buttons visible, panel clear of the toast column; toast above overlay and clickable; `touch-action` stops scroll and zoom on a phone.
- Reduced motion: no shake, the shake plays once with no preference.
- Visibility pause (background the tab), pagehide, best score persistence, palette change on the next round.

## 3. Code review

(a) No game rules. GameOverlay.tsx only calls `createGame`, `jump`, `step`, `DEFAULT_CONFIG` from jumpGame, and `createFrameLoop`, `draw`, `readPalette`. `newSeed` is `Math.floor(rng.next() * 4294967296)`, a seed conversion, not a rule. OK.

(b) Strict Mode. The controller effect (GameOverlay.tsx, `useEffect(..., [jumpInput])`) sets `disposed = true` before `controller.close()`. `returnTo` returns null when disposed and `onClose` is guarded by `!disposed`, so teardown neither calls the caller's `onClose` nor moves focus to the return target. `controllerRef` is nulled. The round effect's cleanup sets `cancelled = true` and calls `loop.stop()`. One small point: the second Strict Mode run of the round effect draws another seed from `rng`, which is harmless. Reading `controller.close()` internals was not part of this check; the guard is in the component.

(c) Dependencies `[round, rng, best, publish]`. `publish` is a stable `useCallback([])`. `jumpInput` is stable. `onClose` and `returnTo` go through refs, so changing them does not restart anything. The caller MUST keep `rng` and `best` referentially stable (create once, e.g. `useMemo` or module/app level). If the caller passes a new `best` or `rng` object on any App re-render (for example an inline `{ get, submit }` or `new SeededRng()` in JSX), the round effect re-runs and resets the running game to "ready" with a new seed in the middle of play. The component does not guard against that. Task 7 wiring must be checked for this. `shell` is not in any dependency list; it is used only in the click handler.

(d) `grep -nE "#[0-9a-fA-F]{3,8}\b|Math\.random|Date\." src/ui/game/GameOverlay.tsx src/ui/game/browserAdapters.ts` returned no matches (exit 1). Colours come from `readPalette` reading CSS tokens.

(e) `grep -n "game-actions" src/ui/glass.css src/ui/game/GameOverlay.tsx`:
```
src/ui/glass.css:360:.game-actions {
src/ui/glass.css:366:.game-actions .glass-button {
```
Both hits are the existing rules for the Demo card rows (lines 360 and 366 are outside the diff, which only adds from line 587). GameOverlay.tsx does not use the name; it uses `.jump-actions`. OK.

Other notes:
- Deviations from the spec text: classes are `.jump-*`, not `.game-*` (deliberate, avoids the `.game-*` collision in (e)); the backdrop fill is `color-mix(in srgb, var(--bg-base) 70%, transparent)` instead of a new `--game-backdrop` token, so tokens.css stays unchanged (as the verifier brief expects). The CSS test checks `var(--bg-base)` accordingly. The task text still lists `tokens.css (--game-backdrop)`; the spec author should know this was dropped.
- The component's props differ from the task text (`session`, `palette` source, `reducedMotion` function are not props; reduced motion is read through `motionAllowed()` at round creation, the palette from computed style). This fits the design and keeps the round-start reading of the setting.
- `browserAdapters.ts` is thin DOM wrappers. `browserKeys` ignores events with Ctrl/Alt/Meta. `document.activeElement as HTMLButtonElement` is a cast, harmless because `indexOf` returns -1 for anything else.
- Best is submitted once per round (the loop stops on over).

## 4. Mutations

Protocol: copy to `/projects/sandbox/.tools/v6.orig`, edit, run only `npx vitest run src/ui/game/GameOverlay.test.tsx src/ui/game/gameCss.test.ts`, copy back, `cmp`. Every run showed "restored-identical". Vitest printed no "skipped" count in any run, meaning 0 skipped. All edits kept valid syntax (CSS value changes; JSX attribute, element, text and expression edits), so each failure is an assertion failure, not a parse error.

| # | Mutation | Failed / skipped | Failing test | Result |
|---|---|---|---|---|
| a | `.jump-backdrop` z-index 5 -> 11 | 1 failed, 0 skipped (23 passed) | gameCss "the overlay stacks above ... below the toast host" (expected 11 to be less than 10) | FAILED-AS-EXPECTED |
| b | remove `touch-action: none;` from `.jump-canvas` | 1 failed, 0 skipped | gameCss "the canvas scales to the panel ..." | FAILED-AS-EXPECTED |
| c | add `animation: jump-shake ...` to `.jump-canvas` outside the block | 1 failed, 0 skipped | gameCss "no .jump-* rule has animation or transition outside ..." | FAILED-AS-EXPECTED |
| d | shake `ease-in-out 1` -> `ease-in-out infinite` | 1 failed, 0 skipped | gameCss "the one game animation is a 300 ms shake ..." | FAILED-AS-EXPECTED |
| e | remove ` aria-labelledby={headingId}` | 1 failed, 0 skipped | GameOverlay "is a dialog labelled by ..." | FAILED-AS-EXPECTED |
| f | add `<dialog hidden />` before `jump-header` | 1 failed, 0 skipped | GameOverlay "is not a top-layer dialog ..." | FAILED-AS-EXPECTED |
| g | label `{item.label}!` | 2 failed, 0 skipped | "has the three fast-forward buttons ..." and "FastForwardButtons pressing each button ..." | FAILED-AS-EXPECTED |
| h | remove ` aria-live="polite"` | 2 failed, 0 skipped | "has a polite live region ..." and "in the over state ..." | FAILED-AS-EXPECTED |
| i | remove `<span className="jump-hint">Esc to close</span>` | 1 failed, 0 skipped | "shows the visible hint ..." | FAILED-AS-EXPECTED |
| j | `shell.advance(item.ms)` -> `item.ms * 2` | 1 failed, 0 skipped | "FastForwardButtons pressing each button ..." (got 1800000, 7200000, 21600000) | FAILED-AS-EXPECTED |

## 5. Weaknesses

- The Close button, Play again button and the pointer handler are only checked as markup. Nothing tests that Close calls `controller.close()`, that `onPointerDown` jumps, that Play again starts a new round, or that the over state focuses Play again.
- The `FastForwardButtons` test calls the component as a function and walks the React element tree (`tree.props.children`). It breaks if the component gets a wrapper element or a hook, and it does not render the real DOM click path.
- Several checks are exact-string markup matches (`<span class="jump-hint">Esc to close</span>`, `<h2 id=... class="jump-title">`, `<p class="jump-live" aria-live="polite"></p>`). A harmless class or attribute change fails them.
- The tests read raw CSS with a small regex rule parser that does not handle nested braces; fine for the current file, fragile if the CSS changes shape.
- The 360 px test only finds `@media (max-width: 400px)` containing `.jump-panel` and `.jump-backdrop`. It does not check what the rule sets, so replacing its declarations with unrelated ones would pass. No real layout is tested.
- "Panel width capped" and "backdrop is token-based" are text matches on declarations, not computed styles.
- The shake test requires the exact string `ease-in-out 1`; `animation-iteration-count` written differently would fail even though it is equivalent.
- No test covers the effect dependency risk in 3(c), the Strict Mode `disposed` guard, the `canvasMissing` message, or best-score submission on game over. They rely on review and the manual run.
- `initialView` is a test-only prop on the production component.

## 6. REDO fix list

None. Items for later tasks (not blockers for Task 6): Task 7 must pass a stable `rng` and `best` (3c); the manual checklist in section 2 is NOT RUN BY AGENT.
