# Browser check of Ghost jump (run by the builder with Playwright, production build)

Method: `npm run build:web`, then Chromium (headless, Playwright) loaded `dist/index.web.html` with the files
served through request routing. Not run: the Vite dev server (React Strict Mode double effects), a real
touch device, Safari and Firefox, a real background tab.

| Check | Result |
|---|---|
| Demo controls card has "Play a game", enabled with the seeded Demo game | pass |
| Open: panel centred, heading "Ghost jump", hint "Esc to close", focus on the panel, page grid `inert` | pass (focus on `jump-panel`, grid inert) |
| No console errors or warnings during open, play, game over, Play again, close | pass (none logged) |
| Space starts the round; score rises; ghost drawn from ghost.svg; circle obstacles in the pack accent | pass (screenshots in `screenshots/`) |
| Game over: "Game over", score, "Play again" focused, live region reads "Game over, score 49", best score 49 kept | pass |
| Play again: new round in ready state, focus back on the panel, best kept | pass |
| "3 h" inside the game: tier 1 and tier 2 toasts appear, topmost element at the toast is the toast host | pass (1280 px) |
| Tab order: Close, 15 min, 1 h, 3 h, Close, 15 min (wraps); Shift+Tab goes back | pass |
| Escape closes; focus returns to "Play a game"; page grid no longer inert | pass |
| Session link, game started the session: open, close, then "3 h" on the card gives tier 0 and no toast (session stopped) | pass |
| Session link while open: "3 h" gives two toasts (session running) | pass |
| 360 x 640: no horizontal scroll (scrollWidth 360), panel 344 wide, canvas 324 x 162, Close row inside the viewport, tap on the canvas starts the game | pass |
| 360 x 640 with toasts: toasts are above the game and clickable | pass, but see gap 1 |
| Reduced motion emulated: canvas `animation-name` is `none` (normal: `jump-shake`); game plays | pass |

Not checked in a browser: "already running" session (Run demo, then play) and `pagehide` (covered by unit tests only);
background tab pause (covered by the frame loop tests only); the slower speed-up under reduced motion (unit tests only).

## Known gaps seen in the browser
1. At 360 px the existing toast cards are 347 px tall and stack from the bottom right. Two toasts cover
   the whole game panel (the first one is even cut off above the top of the screen). They are above the game as
   required, and "Dismiss" clears them, but the game is hidden until then. The toast layout belongs to the
   shell spec and was not changed.
2. The ground leaves an empty strip under the line (world is 320 x 160, ground at 130).

## Layout and look update (Chromium, production build)
| Viewport | Panel | Canvas (CSS px, bitmap px) | Backdrop scrolls | Panel centre vs viewport centre |
|---|---|---|---|---|
| 1366 x 768 | 760 x 541 | 724 x 362, 724 x 362 | no | 0, 0 |
| 1280 x 720 | 760 x 541 | 724 x 362, 724 x 362 | no | 0, 0 |
| 1000 x 560 | - x 523 | 688 x 344 | no | 0, 0 |
| 900 x 500 | - x 463 | 568 x 284 | no | 0, 0 |
| 899 x 700 | 680 x 501 | 644 x 322 (unchanged size rule) | no | 0, 0 |
| 360 x 640 | 344 x 301 | 324 x 162 (unchanged) | no | 0, 0 |

- The bitmap follows the CSS width times the pixel ratio (this headless run has ratio 1, so 724 px). Ratio 2 and 3 are covered by the `canvasBacking` unit tests only, not by a real dense screen.
- Blur: `backdrop-filter` computes to `blur(14px)` on the backdrop, panel and canvas.
- **Found while doing this:** the production CSS minifier keeps only the LAST of two lines `backdrop-filter` and `-webkit-backdrop-filter` in a rule. The existing `.glass-card` rule writes the unprefixed line first, so in a production build it ships only the `-webkit-` line, which Chrome ignores (the cards lose their blur in a Chrome production build; `npm run dev` is not affected). The `.jump-*` rules write the prefixed line first on purpose, and a test pins that. The `.glass-card` rule was not changed (out of scope); the one-line fix is to swap its two lines.
- Not checked: Safari and Firefox, a real dense screen, the accent colours against a white backdrop (the purple accent would be about 1.5:1 against the tint over pure white; the page backdrop is dark, so only the ghost is held to 3:1 against that worst case, as asked).

## Wind streaks (Chromium, production build, 1280 x 720)
Method: count canvas pixels in the top half of the bitmap with alpha 40 to 60 and a light red channel (a 0.2 alpha line in the
text colour), read with `getImageData`.

| Moment | Streak pixels |
|---|---|
| Panel open, before the first jump | 0 |
| Running, 1.3 s after the first jump | 228 (and 229 a moment later: they move) |
| After game over | 0 |
| Play again with reduced motion emulated, running 1.3 s | 0 |

The lines are faint by design (alpha 0.2): visible in `screenshots/jump-streaks.png`, easy to miss on a quick look.
