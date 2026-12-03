# Requirements Document: Ghost jump (stretch game)

## Introduction
Ghost jump is a tiny game inside the web demo. A visitor opens it from the Demo controls card.
The ghost jumps over pumpkins while the page runs a real "Demo game" session, so the companion
counts play time and shows its reminder toasts over the game. The visitor feels the product
instead of reading about it. The game is small and polished. It exists only in the web build.

All requirements use the pattern: WHEN <event> THE SYSTEM SHALL <behavior>.
Each requirement ends with a Check line: auto (a Vitest test) or manual (a step in a browser).

## Scope
- In scope: the web demo (`platform.capabilities.demoControls` true and `platform.demo` present).
- Out of scope: the desktop app, the Electron and extension code, the engine and its rules
  (`src/core` is not edited), new packs, new sounds, multiplayer, any network access.
- No new dependency, runtime or dev. No network request of any kind.

## Glossary
- **Overlay**: the centred glass panel labelled "Ghost jump" that holds the game.
- **Session link**: the pair of calls `demo.startGame(id)` and `demo.stopGame(id)` for the game
  named "Demo game" (found with `demoGameId`). They are the same calls the Demo card uses.
- **World units**: the game's own coordinate system, fixed at 320 wide by 160 high. The canvas
  scales it to any CSS width, so the game plays the same at every screen size.
- **Pumpkin sprite**: the optional user-supplied picture `src/ui/game/pumpkin.svg`.
- **Reduced motion**: `prefers-reduced-motion` is not `no-preference`.

## Requirements

### G1: Entry button, web only
**User story:** As a visitor of the web demo, I want a "Play a game" button in the Demo controls
card, so that I can start the game.

1. WHEN the Demo controls card is rendered with a `demo` object THE SYSTEM SHALL show a button
   with the text "Play a game".
   Check: auto (render to static markup, button present).
2. WHEN the app is rendered without a `demo` object (desktop) THE SYSTEM SHALL render no
   "Play a game" button and no overlay markup, and SHALL not start any game code.
   Check: auto (render without demo, assert both absent).
3. WHEN no game named "Demo game" exists THE SYSTEM SHALL show the button disabled and one combined hint
   "Add a game named Demo game to run the demo or play." (it replaces the old Run demo hint).
   Check: auto (markup has `disabled` and the hint).
4. WHEN the visitor activates the button THE SYSTEM SHALL open the overlay (G2) and start the
   session (G3).
   Check: auto (controller test) and manual.

### G2: Overlay, focus and keyboard
**User story:** As a visitor, I want a clear game panel that I can leave at once, so that I never
feel trapped, and I want the reminders to stay visible while I play.

1. WHEN the overlay is open THE SYSTEM SHALL show a centred glass panel with the visible heading
   "Ghost jump", a Close button, and `role="dialog"` with `aria-labelledby` pointing at the heading.
   Check: auto (markup).
2. WHEN the overlay is open THE SYSTEM SHALL NOT use the top layer (no `<dialog>.showModal`, no
   popover), and SHALL stack below `.toast-host`, so every reminder toast stays visible and
   clickable above the game, at 360 px and at 1280 px.
   Check: auto (markup has no `<dialog>`; css scan: overlay z-index is lower than the toast host's)
   and manual (run Demo, press "1 h", the toast shows above the game).
3. WHEN the overlay opens THE SYSTEM SHALL move keyboard focus into the panel.
   Check: auto (focus controller test with a fake focus target).
4. WHEN the overlay closes by any route THE SYSTEM SHALL return focus to the "Play a game" button.
   Check: auto (focus controller test, every close route).
5. WHEN the visitor presses Escape while the overlay is open THE SYSTEM SHALL close it. Escape
   with the overlay closed SHALL do nothing.
   Check: auto.
6. WHEN the visitor presses Tab or Shift+Tab THE SYSTEM SHALL keep focus on the panel's own
   controls, wrapping from the last to the first and the reverse. The toast buttons are not in
   the loop (decided): they stay usable by pointer and touch, and by keyboard after Close.
   Check: auto (pure next-focus function, including a panel with one control and with none).
6a. WHILE the overlay is open THE SYSTEM SHALL show the visible hint "Esc to close" in the panel.
   Check: auto (markup).
7. WHILE the overlay is open THE SYSTEM SHALL mark the page grid (not the toast host) as `inert`,
   so the page behind cannot take focus or clicks. Clicking the backdrop SHALL NOT close the
   overlay.
   Check: auto (the attribute is set while open and removed after) and manual.
8. WHEN the visitor presses Space or ArrowUp THE SYSTEM SHALL jump, except that Space on a
   focused button (Close, Play again, a fast-forward button) SHALL activate that button and SHALL NOT jump. The page
   SHALL NOT scroll on Space or ArrowUp while the overlay is open.
   Check: auto (pure key-to-action function).

### G3: Session link
**User story:** As a visitor, I want my time in the game to count as a real session, so that the
companion reminds me like it would for a real game.

1. WHEN the overlay opens and the Demo game has no open session THE SYSTEM SHALL call
   `demo.startGame(gameId)` exactly once and remember that the game started it.
   Check: auto.
2. WHEN the overlay closes (Close button, Escape, or the component unmounting) and the game
   started the session THE SYSTEM SHALL call `demo.stopGame(gameId)` exactly once.
   Check: auto.
3. WHEN the page is hidden for good (`pagehide`) while the overlay is open and the game started
   the session THE SYSTEM SHALL call `demo.stopGame(gameId)`. A tab that only becomes hidden (`visibilitychange`) SHALL NOT stop
   the session.
   Check: auto (fake event target).
4. WHEN the game ends (the ghost hits a pumpkin) THE SYSTEM SHALL NOT call `stopGame`. The
   session keeps running until Close.
   Check: auto.
5. WHILE the overlay is open THE SYSTEM SHALL offer the "15 min", "1 h" and "3 h" buttons in the
   panel (the page behind is inert, G2.7). Each SHALL call `shell.advance` with the same
   `FAST_FORWARD_STEPS` values as the Demo controls card, and the toasts they cause SHALL show
   above the game. The card's own buttons SHALL be unchanged and work again after Close.
   Check: auto (the panel's three buttons are built from `FAST_FORWARD_STEPS`; a click calls
   `shell.advance(ms)`; the Demo card markup is unchanged) and manual (press "1 h" during play,
   the tier changes, a toast shows above the game).
6. WHEN the overlay opens while the Demo game already has an open session (Run demo, or any
   start) THE SYSTEM SHALL NOT call `startGame` and SHALL NOT call `stopGame` on close: the
   session keeps running. "Already running" is read from the snapshot (`openSessions` holds a
   session of the game with `endedAt === null`) at the moment of opening.
   Check: auto, both cases: (a) not running at open, so start on open and stop on close;
   (b) running at open, so no start and no stop on close, Escape, or `pagehide`.
7. WHEN `stopGame` or `startGame` throws THE SYSTEM SHALL keep the overlay usable and close
   normally (fail soft, no crash).
   Check: auto.

### G4: The game
**User story:** As a visitor, I want a short, fair, satisfying game, so that I enjoy the minute
before the reminder arrives.

1. WHEN the overlay opens THE SYSTEM SHALL draw the game on a `<canvas>` in the "ready" state
   with the text "Press Space, tap or click to start", and SHALL start moving only after the
   first jump input.
   Check: auto (state machine) and manual.
2. WHEN the visitor presses Space or ArrowUp, or clicks or taps the canvas, while the ghost is
   on the ground THE SYSTEM SHALL start a jump. A jump input while airborne SHALL be ignored (no
   double jump).
   Check: auto.
3. THE SYSTEM SHALL draw the ghost from `src/ui/ghost/ghost.svg` (the same file the Ghost
   component uses), drawn onto the canvas as an image made from the repository SVG text.
   Check: auto (the sprite builder accepts the real file and returns an SVG with a viewBox) and
   manual.
4. WHEN `src/ui/game/pumpkin.svg` exists and passes `toInlineSvg` THE SYSTEM SHALL draw the
   pumpkins from it. WHEN it is missing, rejected, or fails to load as an image THE SYSTEM SHALL
   draw each obstacle as a plain filled circle in the pack accent (`--accent`), with no stem and
   no face. Dropping the SVG file in later replaces the circle with no code change. The build SHALL succeed with or without the file.
   Check: auto (loader returns null for no file and for a rejected file, text for a valid one;
   a draw test shows the circle is used when no sprite is present) and manual (both cases).
5. THE SYSTEM SHALL spawn pumpkins with a gap that the ghost can always clear: for every speed
   the game reaches, the gap between two pumpkins is at least the distance the ghost travels in
   one full jump, times 1.15, plus the pumpkin width. Pumpkin sizes come from a small fixed list.
   Check: auto (property test over seeds and speeds).
6. WHEN the ghost's hitbox overlaps a pumpkin's hitbox THE SYSTEM SHALL end the round. The hitboxes
   are 80 % of the drawn size, centred, so a graze is forgiven.
   Check: auto (boundary tests: touching edges, 1 unit of overlap, 1 unit apart).
7. THE SYSTEM SHALL score by distance run (1 point per 10 world units, whole numbers) and show
   the score and the best score as text outside the canvas, so a screen reader can read it.
   Check: auto (score) and auto (markup).
8. THE SYSTEM SHALL speed up slowly: from 180 to at most 420 world units per second, at a
   fixed rate per second of play, never in jumps.
   Check: auto (speed after N seconds, the cap, monotonic).
9. WHEN the round ends THE SYSTEM SHALL show "Game over", the score, and a "Play again" button
   that gets keyboard focus, and SHALL announce "Game over, score N" in a polite live region.
   "Play again" SHALL start a new round with a new seed and the same session.
   Check: auto (state) and auto (markup has the live region).
10. WHEN the tab becomes hidden THE SYSTEM SHALL pause the game (no frames, no distance, no
    speed-up), and WHEN it becomes visible again SHALL resume without a jump in time (the first
    frame after a pause counts as zero elapsed time). A frame longer than 50 ms SHALL be counted
    as 50 ms.
    Check: auto (injected frame source and visibility).
11. THE SYSTEM SHALL be playable at a viewport 360 px wide: no horizontal scroll, the canvas fits
    the panel, the Close button and the score are visible without scrolling, and tapping the
    canvas jumps.
    Check: manual (360 x 640) and auto (css: the canvas has `max-width: 100%` and a fixed
    aspect ratio, the panel width is capped to the viewport).
12. THE SYSTEM SHALL read all randomness from an injected seeded `Rng` and all time from an
    injected frame clock. Same seed and same inputs SHALL give the same game.
    Check: auto (determinism property test).

### G5: Reduced motion and colours
**User story:** As a visitor who asks for less motion, I want a game that is still playable and
calm, so that it is not a problem for me.

1. WHILE reduced motion is on THE SYSTEM SHALL keep the game playable and SHALL NOT shake the
   screen or canvas, flash, or pulse. THE SYSTEM SHALL NOT use CSS animation or transition for
   the overlay outside the existing `@media (prefers-reduced-motion: no-preference)` block.
   Check: auto (css scan: no animation or transition on game selectors outside that block;
   the game config for reduced motion has `shake: false` and no flash) and manual.
2. WHILE reduced motion is on THE SYSTEM SHALL use a slower speed-up: 40 % of the normal rate,
   with the same cap of 420 reached later.
   Check: auto (speed after N seconds for both modes).
3. WHILE reduced motion is off THE SYSTEM MAY shake the canvas once for 300 ms when the round
   ends. The shake SHALL be a CSS animation in the no-preference block, never in the game code,
   and SHALL happen at most once per round.
   Check: auto (css scan) and manual.
4. WHEN the user changes the reduced-motion setting while the overlay is open THE SYSTEM SHALL
   apply it at the next round (and the CSS applies at once).
   Check: auto (the mode is read when a round is created).
5. THE SYSTEM SHALL take every colour from tokens: the panel from `--card-fill-solid` and
   `--card-border`, text from `--text`, the ground line and the fallback circles from `--accent`
   (which follows the active pack), the sky from `--bg-base`. Colours are read from the
   computed style when a round starts. No colour literal appears in the game files except a
   fallback for a missing token.
   Check: auto (a source scan for hex literals in `src/ui/game`, apart from the fallback table)
   and manual (switch the pack in the Wardrobe, the accent changes at the next round).
6. THE SYSTEM SHALL keep the ghost and the pumpkins at a contrast ratio of at least 3:1 against
   the sky for every bundled pack accent.
   Check: auto (`contrastRatio` over every pack accent in `src/packs/character`).

### G6: Code structure
1. THE SYSTEM SHALL keep the game rules (physics, spawning, collision, score, speed) in one
   pure module that imports only types and `Rng`, and that contains no `Date`, `Math.random`,
   `window`, `document`, `requestAnimationFrame` or React.
   Check: auto (source scan of the module for those names).
2. THE SYSTEM SHALL keep React code to drawing and wiring: components create no game rules.
   Check: review at the task audit.
3. Existing conventions apply: named exports only, no `any`, strict TypeScript, glass styling in
   `glass.css` and `tokens.css`, only `src/app` imports adapters.
   Check: auto (`npm run verify`).

### G7: Best score (optional)
1. WHEN a round ends with a score above the stored best THE SYSTEM SHALL store the new best in
   localStorage and show it.
   Check: auto (store with a fake key-value store).
2. WHEN localStorage is missing, full, or holds a bad value (not a whole number from 0 up)
   THE SYSTEM SHALL treat the best as 0 and keep playing without an error.
   Check: auto (hostile values: negative, NaN text, float, huge, an object, a throwing store).
3. THE SYSTEM SHALL NOT write the best score into the app's saved data (`Storage` port, schema
   version): the key is its own, `costume-companion.ghost-jump.best`.
   Check: auto.

### G8: Tests and verify
1. THE SYSTEM SHALL ship tests for each task as listed in tasks.md.
2. WHEN `npm run verify` runs at the end of each task THE SYSTEM SHALL show typecheck, lint and
   all tests green, and the test count SHALL not fall below the count at the start of the task.
   Check: auto (verify output).
