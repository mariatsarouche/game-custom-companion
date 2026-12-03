VERDICT: PASS

Verifier run on branch stretch-game, uncommitted tree. Browser items: NOT RUN BY AGENT (screenshots read only).

## 1. Evidence
`git status --short` (before and after all mutations, identical):
```
 M .kiro/specs/stretch-game/design.md
 M docs/handoff-game/browser-check.md
 M src/ui/game/GameOverlay.tsx
 M src/ui/game/draw.test.ts
 M src/ui/game/draw.ts
 M src/ui/game/gameCss.test.ts
 M src/ui/glass.css
?? docs/handoff-game/screenshots/jump-layout-1366x768.png
?? docs/handoff-game/screenshots/jump-layout-360.png
```
`git diff --stat`: 7 files changed, 314 insertions(+), 27 deletions(-). `git diff -- src/ui/tokens.css src/core src/ports src/adapters electron` and `git diff -- src/app`: 0 lines. The glass.css hunks (@@ -266, -594..-613, -646, -687) never touch the `.glass-card` rule.

`SPEC=stretch-game npm run verify`: typecheck exit=0, lint exit=0, tests `Test Files 86 passed (86)`, `Tests 1198 passed (1198)` (matches builder; baseline 1182). Task ticks untouched (all `[ ]`).

Final `npx vitest run src/ui src/app`: 45 files, 485 tests passed, none failed.

## 2. Review
- draw.ts: `draw` now does `ctx.clearRect(0,0,worldWidth,worldHeight)` after the one `scale(scale,scale)`; no sky fill. `canvasBacking(cssWidth, pixelRatio, config)` returns width = round(cssWidth*ratio) (ratio clamped 1..3, invalid -> 1), height from the same scale, and a bad width falls back to 320x160 scale 1. Pure and sound.
- GameOverlay.tsx: `fitBitmap` reads `canvas.clientWidth` and `devicePixelRatio`, sets width, height and `scale`. `onFrame` calls `draw(..., scale)` with that same closure variable. The ResizeObserver callback calls `fitBitmap` and then redraws `game.state`, so the cleared canvas is repainted. The observer is guarded for a missing `ResizeObserver` and `disconnect()`ed in the effect cleanup. No loop risk: the canvas has CSS width 100% (or the min() cap) plus `aspect-ratio: 2/1`, so bitmap attributes do not change the layout size. Focus, Esc and inert code is not in the diff, and App.tsx is not in the diff, so toast order is unchanged.
- glass.css: the backdrop is `position: fixed; inset: 0; z-index: 5` with `display: grid; place-items: center; place-items: safe center` and the prefixed blur line before the plain one. The panel carries the card declarations (`--card-fill`, specular and sheen gradients, rim border colours, shadow plus insets, blur), prefixed line first. The canvas uses `box-shadow: 0 0 0 2px var(--accent)` instead of a border, so the 2:1 ratio is exact. The tint is `color-mix(in srgb, var(--bg-base) 70%, transparent)` with blur. The `@supports not` block gives a 92% backdrop, a solid panel and an opaque canvas. The `@media (min-width: 900px)` block holds `--jump-chrome: 216px`, panel `width: min(90vw, 760px)`, canvas `width: min(100%, calc((100vh - var(--jump-chrome)) * 2))` and `margin-inline: auto`. The max-width 400 block is untouched. The base rules (panel `min(680px, 100%)`, canvas `100%`) match 63c24bc, so the below-900 size is unchanged.

## 3. Brief-to-test table (all in src/ui/game/ unless noted)
| # | Brief | Covering tests |
|---|---|---|
| 1 | Centred both ways | gameCss.test.ts "the backdrop is a fixed full-viewport layer that centres the panel both ways"; "the panel is not pushed down from the top". Browser: panel centre offset 0,0 (claimed, not run). |
| 2 | 900 px width, ratio, height cap | "from 900 px the panel is min(90vw, 760px) wide and the canvas keeps the ratio, capped by the viewport height"; "the chrome allowance is at least what was measured, and panel plus buttons fit at 1366x768, 1280x720 and 900x500" (also loops 1920x1080). |
| 3 | Below 900 unchanged | "below 900 px nothing changes: the wide rules exist only inside the 900 px block"; the existing "the panel width is capped to the viewport". |
| 4 | Crisp (DPR) | draw.test.ts "canvasBacking" (4 tests: ratio, DPR 1/1.5/2, cap 3, bad width) and "draw at a larger size" (2 tests). GameOverlay's use of `canvas.clientWidth` and `devicePixelRatio` and the ResizeObserver has no unit test (jsdom). Browser check only. |
| 5 | Toasts, focus, Esc, inert | Existing tests unchanged and green (GameOverlay.test.tsx, the "z-index" pin in gameCss.test.ts, App tests). Diff leaves that code untouched. |
| 6 | Glass, tint, contrast | "the panel has the card glass..."; "the play area is a translucent tint of --bg-base (60 to 80 percent) with blur, never opaque"; "the prefixed blur line comes first..."; "without blur support ... solid fills"; "the ghost keeps 3:1 contrast against the tint over the brightest backdrop pixel". The contrast test parses the percentage from the CSS and uses `compositeOver(PALETTE_FALLBACK.sky, pct/100, '#ffffff')` and `contrastRatio(PALETTE_FALLBACK.text, ...)`. |
| 7 | Tests listed | All present (CSS pins, draw test at a larger size, contrast test). |

Constants: MEASURED_CHROME 179 matches the browser-check table (541 panel - 362 canvas = 179). BACKDROP_PADDING 32 equals 2 x `--pad`. The fit test subtracts 36 for the panel's padding and border; the cap formula matches the CSS. The constants are honest, but the test is arithmetic on constants. It checks that `--jump-chrome` >= 179 and that the model fits; it does not lay anything out. At 1366x768 and 1280x720 the height cap does not bind (the width cap 724 does); it binds only below about 470 px of height.

## 4. Mutations
Each run: `npx vitest run gameCss draw GameOverlay cssScan glassCss` (5 files, 97 tests). Skipped: 0 in every run. File restored and `cmp` clean each time. Unmutated: 97 pass.

| Mutation | Failed / skipped | Catching tests |
|---|---|---|
| (a) panel back at top (flex, flex-start) | 1 / 0 | gameCss "the backdrop is a fixed full-viewport layer that centres the panel both ways" |
| (b) base `.jump-panel` (first occurrence, glass.css line 621) width -> `min(90vw, 760px)` | 2 / 0 | "Ghost jump css > the panel width is capped to the viewport"; "below 900 px nothing changes: the wide rules exist only inside the 900 px block" |
| (c) canvas background opaque `var(--bg-base)` | 2 / 0 | "the play area is a translucent tint ... never opaque" (percentage NaN); "the ghost keeps 3:1 contrast ..." (RangeError on NaN colour) |
| (d) `--jump-chrome` 100px | 1 / 0 | "the chrome allowance is at least what was measured ..." |
| (e) canvas cap -> `width: 100%` | 1 / 0 | "from 900 px the panel is min(90vw, 760px) wide ..." |
| (f) canvasBacking unscaled | 3 / 0 | draw.test "a 724 px wide canvas at pixel ratio 1 scales ... by 2.2625"; canvasBacking "multiplies the CSS width by the device pixel ratio"; "caps the pixel ratio at 3 ..." |
| (g) opaque sky fill in draw | 3 / 0 | "fills the sky, then draws the ground line" (old name, now asserts clearRect); "a frame with one circle obstacle makes exactly these calls"; "a 724 px wide canvas ... scale" (needs clearRect) |
| (h) blur line order swapped in `.jump-canvas` | 1 / 0 | "the prefixed blur line comes first, so the build keeps both" |

All eight mutations are valid detections (assertion failures; (c) fails through NaN, which is still a test failure, not a syntax error).

## 5. Builds
`npm run build:web`: passes (built in 195ms). Production CSS, `.jump-panel{...}`:
```
-webkit-backdrop-filter:blur(var(--blur))
backdrop-filter:blur(var(--blur))
```
`.jump-backdrop` and `.jump-canvas` list the same two lines. `.glass-card{...}` in dist: `-webkit-backdrop-filter:blur(var(--blur))` only; the plain line is lost to the minifier. This is the pre-existing issue the builder reports. It is unfixed and out of scope.

Screenshots (read, not browser-verified by me): jump-layout-1366x768.png shows a panel centred in the viewport (about x 304-1062, y 115-655), a blurred dark page behind it, a glass-like panel with a light rim, a dark translucent play area with a purple outline and ground line, the ghost bottom-left, and the Close, 15 min, 1 h and 3 h buttons visible with no scroll. jump-layout-360.png shows a centred, narrower panel with the same look, fitted to 360 px. The browser-check.md figures (panel 760 x 541, canvas 724 x 362, 899 px case 680 x 501 / 644 x 322) are consistent with the CSS: 760 - 36 = 724, and 680 - 36 = 644.

## 6. Weaknesses (none blocking)
- The fit test is a model calculation, not a layout. A change to the panel's real height (new row, bigger font) would not fail it unless someone updates MEASURED_CHROME.
- Many pins are string matches (`'width: min(90vw, 760px)'`, `'margin-inline: auto'`). A harmless reformat fails them (brittle), but they fail loudly.
- No automated test for GameOverlay's fitBitmap/ResizeObserver wiring (observer disconnect, redraw on resize). It was reviewed by reading only.
- `canvasBacking` caps the ratio at 3, which the old code capped at 2. This is a deliberate change. A 760 px wide canvas at ratio 3 is a 2172 px bitmap, which is acceptable.
- Not checked: Safari, Firefox, a real dense screen, accent colours over white (the browser-check notes say so).
- `.glass-card` minifier issue left as is.

## 7. Final state
`git status --short` and `git diff --stat` are identical to section 1; no mutation is left. This verdict file is the only file I created (the temporary script /projects/sandbox/.tools/v10run.sh and v10.orig are outside the repo).

REDO list: none.
