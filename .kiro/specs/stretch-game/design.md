# Design Document: Ghost jump (stretch game)

## Overview
Pure rules in one module. A thin frame loop, a session link and an overlay controller, each
free of React and tested with fakes. React draws the canvas and wires events. Nothing in
`src/core`, `src/ports`, `src/adapters` (except one small wiring edit in `src/app`) changes.

## What I found in the code (facts the design depends on)
- `App.tsx` receives `platform`, `shell`, `engine`, `scheduler`, `toasts`, `log`. It computes
  `demo = platform.capabilities.demoControls ? platform.demo : undefined`. The Demo card renders
  only when `demo` exists. That is the web gate, and the game uses the same one.
- `DemoCard` Start/Stop: Run demo calls `demo.stopGame(gameId)` then `demo.startGame(gameId)`.
  `gameId = demoGameId(snapshot.games)` (the active game named exactly "Demo game"). The web
  watcher ignores a start for a running game and a stop for a stopped one, so both are idempotent.
- Fast-forward is `shell.advance(ms)` with `FAST_FORWARD_STEPS` from `src/ui/forms.ts`.
- `ToastHost` renders inside `<main>`, next to the page grid, in `.stage-content`
  (`z-index: 4`, `position: relative`). `.toast-host` is `position: fixed; z-index: 10`. At
  1100 px and up the toasts sit in a reserved right column. Below 900 px they sit at the bottom
  right, 320 px wide. Because the overlay is in the same stacking context with a lower z-index,
  toasts always paint above it.
- `glass.css` ends with one `@media (prefers-reduced-motion: no-preference)` block, "stays last".
  `cssScan.test.ts` and `glassCss.test.ts` check that nothing animates outside it. The game CSS
  follows this rule.
- The ghost art is `src/ui/ghost/ghost.svg` (viewBox 0 0 200 260). Its fills are hard-coded
  black and `#f4f1ea`; the page recolours them with CSS (`.ghost-body`, `.eye-left`), and CSS
  does not reach into an image. The canvas version is therefore built as an SVG text with an
  embedded `<style>` (see Sprites).
- `Rng` and `SeededRng` (mulberry32) live in `src/core/rng.ts`. `platform.rng` exists.
- `src/ui/theme/contrast.ts` has `contrastRatio(fg, bg)`.
- **Test environment: Vitest in Node. There is no jsdom, no Testing Library, and no existing
  `.test.tsx`.** The UI tests in this repo are pure `.ts` tests. This design follows that: all
  behaviour sits in framework-free modules that take fakes, and React is checked with
  `renderToStaticMarkup` from `react-dom/server` (already a dependency). Task 1 proves that
  `.test.tsx` with `renderToStaticMarkup` runs here before anything depends on it.

## Files
```
src/ui/game/jumpGame.ts          pure rules: config, state, step, jump, collision, spawn, score
src/ui/game/jumpGame.test.ts     (+ jumpGame.property.test.ts)
src/ui/game/frameLoop.ts         rAF driver with injected frame source, clock and visibility
src/ui/game/gameSession.ts       open/close session link (demo + gameId), pagehide
src/ui/game/overlayController.ts open/close, Escape, focus in/out, Tab wrap, key mapping
src/ui/game/bestScore.ts         optional best score over a tiny key-value store
src/ui/game/sprites.ts           ghost and pumpkin SVG text for the canvas, palette, pumpkin glob
src/ui/game/draw.ts              canvas drawing (no rules); a ctx-like interface so it can be faked
src/ui/game/GameOverlay.tsx      React: panel, canvas, score text, buttons, wiring
src/ui/game/round.ts             a new round: reduced motion read now, new seed from the seed source
src/ui/game/openGame.ts          reads "already running" from the snapshot and opens the session link
src/ui/game/gameHost.ts          app-side open/close/dispose of the session, plus shouldReturnFocus
src/ui/game/browserAdapters.ts   the DOM side: rAF, visibility, keys, pagehide, image decoding
src/ui/game/pumpkin.svg          OPTIONAL, supplied by the user. Absent is a valid state.
src/ui/cards/DemoCard.tsx        (edit) "Play a game" button
src/ui/App.tsx                   (edit) open state, overlay next to ToastHost, inert on the grid
src/ui/glass.css                 (edit) .jump-* rules; motion rules inside the existing block
src/app/buildWebApp.ts, main.web.tsx   (edit, small) pass a best-score store to App
```
`src/ui/game/*` is shared UI code, so it is in the desktop bundle as dead weight only if
imported. `GameOverlay` is imported by `App`, which is shared. To keep the desktop build free of
game code, `App` loads it with `React.lazy(() => import('./game/GameOverlay'))` and renders it
only when `demo !== undefined` and the overlay is open. Named exports are the rule, so the lazy
call maps the named export: `import('./game/GameOverlay').then((m) => ({ default: m.GameOverlay }))`.
(Task 7 checks that `vite build` still passes and that the desktop entry has no game chunk
reference. Decided: lazy import first; a static import only if lint rejects the lazy one.)

## The pure module: `jumpGame.ts`
No imports except `type Rng` from `../../core/rng`. Nothing reads time or the DOM.

```ts
export interface GameConfig {
  worldWidth: 320; worldHeight: 160; groundY: 130;          // world units
  ghost: { x: 48; width: 26; height: 34 };                  // drawn size; hitbox is 80 %
  gravity: 2600;            // units/s^2
  jumpVelocity: 620;        // units/s upward
  startSpeed: 180; maxSpeed: 420;
  speedUpPerSecond: 3;      // normal: reaches 420 after 80 s
  reducedSpeedFactor: 0.4;  // reduced: 1.2 units/s per second, reaches 420 after 200 s
  obstacleSizes: readonly { width: number; height: number }[]; // small fixed list, e.g. 3
  gapMarginFactor: 1.15;    // gap >= jumpDistance(speed) * 1.15 + pumpkin width
  gapRandomExtra: 90;       // extra random gap, units
  hitboxFactor: 0.8;
  unitsPerPoint: 10;        // score = floor(distance / unitsPerPoint), no float rounding
}
export type Phase = 'ready' | 'running' | 'over';
export interface Obstacle { x: number; width: number; height: number }
export interface GameState {
  phase: Phase; reduced: boolean;
  ghostY: number;           // height above ground, 0 on the ground
  ghostVy: number;
  speed: number; distance: number; elapsed: number;
  obstacles: readonly Obstacle[];
  nextSpawnAt: number;      // distance at which the next obstacle enters
  score: number;            // floor(distance / unitsPerPoint)
}
export function createGame(options: { reduced: boolean }, config?: GameConfig): GameState
export function jump(state: GameState, config?: GameConfig): GameState   // ready -> running + jump; grounded only
export function step(state: GameState, dtMs: number, rng: Rng, config?: GameConfig): GameState
export function jumpDistance(speed: number, config?: GameConfig): number
export function hits(ghostY: number, obstacle: Obstacle, config?: GameConfig): boolean
// config defaults to DEFAULT_CONFIG. Obstacles are named Obstacle (not Pumpkin) in the rules.
```
- **Immutable style:** `step` returns a new state. The random source is the injected `Rng`. The
  state does not hold the Rng, so the caller owns it; determinism comes from the same seed and
  the same sequence of `step` and `jump` calls.
- **Time:** `step` takes `dtMs` and clamps it to `[0, 50]`. The module never knows the wall time.
  `ready` and `over` phases ignore `step` (the same state comes back).
- **Physics:** semi-implicit Euler on `ghostY`/`ghostVy` with `gravity` and `jumpVelocity`; land
  at `ghostY <= 0` and set both to 0. Airtime = `2 * jumpVelocity / gravity` (about 0.477 s).
  `jumpDistance(speed) = speed * airtime`: about 86 units at 180 and 200 units at 420, so the
  minimum gap is about 130 to 260 units and one to two pumpkins are on screen (320 wide). The
  jump peak is `jumpVelocity^2 / (2 * gravity)`, about 74 units, against a tallest pumpkin of 30.
  The values are a starting point: task 1 checks these numbers in tests and may tune them, but
  the fair-gap rule and the peak-above-tallest-pumpkin check (by at least 10 units) stay.
- **Speed:** `speed = min(maxSpeed, startSpeed + speedUpPerSecond * k * elapsedSeconds)` where
  `k = 1` normal and `k = reducedSpeedFactor` reduced. Linear, no jumps.
- **Spawning:** pumpkins move left by `speed * dt`. A new pumpkin enters at the right edge when
  `distance >= nextSpawnAt`. After a spawn, `nextSpawnAt = distance + jumpDistance(speed) *
  gapMarginFactor + width + rng.next() * gapRandomExtra`. The size comes from `rng.next()` too.
  First spawn at `distance = 240`. Pumpkins left of `-width` are dropped.
- **Collision:** axis-aligned boxes. Ghost box: `x + w*0.1 .. x + w*0.9`, bottom at `ghostY`.
  Pumpkin box likewise. Overlap needs a strict overlap on both axes (touching edges is no hit).
  A hit sets `phase = 'over'`.
- **Score:** `floor(distance / unitsPerPoint)`, never decreases, frozen when over.
- **Reduced motion** is a field of the state set at `createGame`. It changes only the speed-up
  rate. Shake and flash are not in the rules at all (they are CSS), so the pure module cannot
  produce them.

## Frame loop: `frameLoop.ts`
```ts
interface FrameSource { request(cb: (t: number) => void): unknown; cancel(h: unknown): void }
interface VisibilitySource { hidden(): boolean; onChange(fn: () => void): () => void }
createFrameLoop({ frames, visibility, onFrame(dtMs) }): { start(); stop(); isRunning(): boolean }
```
- Real adapters (in `GameOverlay.tsx`): `requestAnimationFrame`/`cancelAnimationFrame`, and
  `document.visibilityState` with the `visibilitychange` event. The `t` is the rAF timestamp, so
  no `performance.now()` call is needed and the "injected clock" is the frame timestamp.
- First frame after `start` or after a resume calls `onFrame(0)` (no time jump). Later frames
  call `onFrame(t - last)`. `stop` cancels the pending frame. Hidden: cancel the frame and ignore
  frames; visible again: restart with the "first frame is zero" rule.
- Cleanup is complete: after `stop`, no callback runs (tested).

## Session link: `gameSession.ts`
```ts
createGameSession({ demo: Pick<DemoControls,'startGame'|'stopGame'>, gameId: string,
                    page: { onPageHide(fn): () => void } })
  -> { open(alreadyRunning: boolean): void; close(): void; isOpen(): boolean; startedByGame(): boolean }
```
- `open` is idempotent: the first call starts the game and subscribes to `pagehide`; later calls
  do nothing. `close` is idempotent the same way: it stops once and unsubscribes.
- `startGame`/`stopGame` are wrapped in try/catch; a throw is swallowed (fail soft) and the state
  still flips, so the overlay can close.
- The session is **not** stopped by a game over, by `visibilitychange`, or by Play again. Only
  `close` and `pagehide` stop it.
- `App` creates the session in a ref when the user opens, and calls `close()` from the close
  handler and from an unmount cleanup. Start/stop are called from event handlers and cleanup, not
  from a render, so React Strict Mode's double effect run cannot double-start (and the calls are
  idempotent anyway).
- **Ownership rule (G3.6):** `open({ alreadyRunning })` takes a boolean the caller reads from the
  snapshot (`openSessions.some(s => s.gameId === gameId && s.endedAt === null)`) at the moment
  of the click. When it is true, `open` does not call `startGame`, the session records
  `startedByGame = false`, and neither `close` nor `pagehide` calls `stopGame`. When false,
  `open` calls `startGame`, records `startedByGame = true`, and `close`/`pagehide` call
  `stopGame` once. `isOpen()` reports the overlay state; `startedByGame()` the ownership.

## Overlay controller: `overlayController.ts`
Framework-free. All DOM access goes through small interfaces so tests use fakes.
```ts
interface FocusTarget { focus(): void }
createOverlayController({
  keys: { onKeyDown(fn: (e: KeyLike) => void): () => void },   // document keydown
  panel: { focusables(): readonly FocusTarget[]; isFocused(t): boolean; focusPanel(): void },
  returnTo: () => FocusTarget | null,                          // the "Play a game" button
  onClose(): void,
}) -> { open(): void; close(): void; isOpen(): boolean }
```
- `open`: subscribes to keydown, calls `focusPanel()`. `close`: unsubscribes, calls
  `returnTo()?.focus()`, calls `onClose` once. Every close route (Escape, Close button, unmount)
  goes through `close`.
- Escape closes only while open. Tab: `nextFocusIndex(count, current, shift)` is a pure function:
  wraps both ways, returns -1 for `count === 0` (the panel itself keeps focus), and 0 for one
  control. The controller calls `preventDefault` only when it moves focus itself.
- `keyAction(key, targetKind)` is pure and returns `'jump' | 'none' | 'activate'`: Space and
  ArrowUp give `'jump'` unless the target is a button, where Space gives `'activate'` (let the
  browser click it) and ArrowUp still jumps. Enter on a button is left to the browser.
  `preventDefault` is called for `'jump'` so the page never scrolls.
- Focus on open goes to the panel container (`tabIndex={-1}`), not to Close, so Space jumps at
  once and a screen reader reads the label first. On game over, `Play again` takes focus; when a
  new round starts, focus goes back to the panel container.
- The toast buttons are **not** in the Tab loop (they sit in the toast host, outside the panel).
  A keyboard user can still reach them by closing the game, and a pointer or touch user can press
  them at any time. This is decided. The panel shows the visible hint "Esc to close" next to the
  Close button.

## Sprites and palette: `sprites.ts`
- `readPalette(getVar: (name: string) => string)` returns `{ accent, text, sky, panel, border }`
  from `--accent`, `--text`, `--bg-base`, `--card-fill-solid`, `--card-border`, with fallbacks
  taken from `tokens.css` defaults (the only hex literals allowed in the folder). The component
  calls it with `getComputedStyle(stageElement).getPropertyValue` when a round starts, so the
  active pack's accent is used.
- `ghostSprite(raw, palette)`: `toInlineSvg(raw)`, then inserts
  `<style>.ghost-body,.ghost-body path{fill:TEXT}.eye-left,.eye-right{fill:SKY}</style>` after the
  root tag (the classes survive `toInlineSvg`), adds `width`/`height` for decoding, returns text or
  `null`. The ghost is drawn light on the dark sky, with the page's `--text` colour, which gives
  the 3:1 contrast in G5.6. If the SVG is rejected the drawing code falls back to a rounded
  rectangle in `--text`.
- `pumpkinSprite(files, palette)`: `files` is the result of
  `import.meta.glob('./pumpkin.svg', { query: '?raw', import: 'default', eager: true })`, which is
  `{}` when the file is absent, so the build never fails. It returns the first value that passes
  `toInlineSvg`, else `null` (shapes in code).
- Images: `new Image()` with `src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)`.
  A data URL is not a network request. The `onerror` path switches to the fallback shape.
- Fallback obstacle: one plain filled circle in `--accent`, drawn with `arc` and `fill` in
  `draw.ts`. No stem, no face. The circle's diameter is the pumpkin's `height`, centred in its box.

## Drawing: `draw.ts` and the canvas
- The canvas has a fixed `width`/`height` attribute of 320 x 160 times `devicePixelRatio` (capped
  at 2) and CSS `width: 100%; max-width: 640px; aspect-ratio: 2 / 1`. `draw(ctx, state, assets,
  palette)` takes a ctx-like interface (`fillRect`, `drawImage`, `fillText`, `arc` ...) so a test
  can record calls. It applies one `scale(dpr, dpr)`; all coordinates are world units.
- Drawing is: sky, ground line in the accent, pumpkins, ghost, then (HTML, not canvas) the
  score. The canvas has `role="img"` and an `aria-label` "Ghost jump game". The score, best and
  state text are real HTML next to the canvas, and a visually hidden `aria-live="polite"`
  element carries "Game over, score N". Text in the "ready" and "over" state is HTML over the
  canvas, not canvas text, so it is selectable and scales.
- Pointer: `pointerdown` on the canvas calls `jump` (covers mouse and touch with one handler);
  `touch-action: none` on the canvas stops scroll and double-tap zoom.
- Reduced motion: the ghost has no bob and the game over state has no shake or flash. In the
  no-preference block, `.jump-canvas[data-over='true']` plays a 300 ms horizontal shake once. The
  component sets `data-over` and never an inline animation.

## Overlay layout and CSS (in `glass.css`)
```
.jump-backdrop  position: fixed; inset: 0; z-index: 5; background: color-mix(in srgb, var(--bg-base) 70%, transparent)
                (no new token: tokens.css is unchanged); display: flex; justify-content: center;
                align-items: flex-start; padding: var(--pad); overflow-y: auto
.jump-panel     glass look: --card-fill-solid, --card-border, --radius, --shadow;
                width: min(680px, 100%); margin-top: 4vh
.jump-canvas    width: 100%; aspect-ratio: 2 / 1; touch-action: none; display: block
.jump-actions   flex row, wraps; Close, three fast-forward buttons; uses .glass-button
```
- `z-index: 5` is below `.toast-host` (10) and above the stage layers, in the same stacking
  context. The backdrop is aligned to the top so that at 360 x 640 the panel (about 16 to 330 px
  tall) stays clear of the bottom-right toast column (which starts near 430 px).
- Reduced motion rule: nothing in `.jump-*` has `animation` or `transition` outside the
  existing no-preference block. The only motion rule is the one-time shake in that block.
- No `backdrop-filter` on the backdrop (perf on phones), only a flat translucent fill.
- A `@media (max-width: 400px)` rule reduces the panel padding to `var(--pad)` and stacks the
  actions in a wrapping row so Close stays visible at 360 px.

## Fast-forward while playing
The page grid is `inert` while the overlay is open (G2.7), so the Demo card's own buttons cannot
be used. The panel therefore carries its own "15 min", "1 h", "3 h" buttons built from
`FAST_FORWARD_STEPS`. This keeps the "buttons keep working" requirement, shows the reminder
toasts over the game, and avoids reaching under the overlay. Rejected alternative: leave the grid
interactive. That would make Tab leave the panel, break the trap, and put clicks under the
backdrop.

## Wiring edits
- `DemoCard`: new props `onPlay: () => void` and `playRef: Ref<HTMLButtonElement>`. The button
  "Play a game" is in the first `field-row`, disabled when `gameId === null` (with the same hint
  pattern as Run demo). Because `DemoCard` is rendered only when `demo` exists, G1.1 and G1.2 hold
  by construction; the test renders `App`-level markup with and without `demo` to prove it.
- `App`: `const [playing, setPlaying] = useState(false)`. The overlay is a sibling of
  `<ToastHost>` inside `<main>`. The page grid gets `inert={playing}` (React 19 supports the
  attribute). `App` owns the session and controller instances in refs.
- `best score`: `App` gets optional props `gameBest?: BestStore` and `gameRng?: Rng` (a separate rng, so the game never draws from the engine's). `buildWebApp` creates it from
  the existing web key-value store (`src/adapters/web/keyValueStore.ts`), key
  `costume-companion.ghost-jump.best`. Without the prop the best score is simply not shown.

## Error handling (fail soft)
| Case | Behaviour |
|---|---|
| No "Demo game" in the library | Button disabled with a hint; overlay cannot open |
| `pumpkin.svg` missing, rejected or fails to decode | Plain filled circle in the accent |
| `ghost.svg` rejected (should not happen) | Rounded rectangle in `--text` |
| `startGame` or `stopGame` throws | Swallowed; overlay opens and closes normally |
| localStorage missing, full, or a bad value | Best is 0, no write error shown |
| Obstacle sprite absent | Plain accent circle |
| Canvas 2D context is null | Show the text "The game needs a canvas, which this browser does not provide." and Close still works |
| `matchMedia` missing | Treated as reduced motion (`motionAllowed()` returns false) |
| Tab hidden | Loop cancelled; resumes with a zero first frame |

## Correctness properties (property tests, fast-check)
- **J1 Determinism:** the same seed and the same input script give the same final state.
- **J2 Fair gaps:** over any seed and any run length, every pair of consecutive spawned
  pumpkins is at least `jumpDistance(speed at spawn) * 1.15 + width` apart; consequently a bot
  that jumps at the right distance never dies (liveness: the bot survives 120 simulated
  seconds on 20 seeds, and a deliberately late bot dies).
- **J3 Monotonic:** `distance`, `score`, `elapsed` never decrease; `speed` stays within
  `[startSpeed, maxSpeed]`; `ghostY` never goes below 0.
- **J4 Reduced is slower:** for any `elapsed > 0` below the cap time, `speed(reduced) <
  speed(normal)`.
- **J5 No double jump:** any number of jump calls in the air does not change `ghostVy`.
Each follows `workflow.md` for properties: coverage guards, a liveness check, 18 of 20 mutation
runs detected.

## Testing approach
| Layer | How |
|---|---|
| `jumpGame` | plain Vitest and fast-check; seeded `SeededRng` |
| `frameLoop`, `gameSession`, `overlayController`, `bestScore` | Vitest with hand-written fakes (frame queue, event target, focus targets, key-value store) |
| `sprites`, `draw` | Vitest; the real `ghost.svg` through `import.meta.glob` like `ghostAsset.test.ts`; a recording ctx |
| React | `renderToStaticMarkup` (`.test.tsx`): button presence and absence, dialog markup, no `<dialog>`, hint text, live region, `inert` on the grid |
| CSS | the existing scan helpers: z-index order, no motion outside the no-preference block, canvas `max-width` |
| Browser behaviour that Node cannot show (real focus, real Tab, rAF, 360 px) | a manual checklist in task 8, run by the user, and optionally by the Playwright power |

## Layout and look update (after the first browser review)
- The backdrop is `position: fixed; inset: 0; display: grid; place-items: center` (with `safe center`, so a panel taller than the
  viewport scrolls instead of losing its top). The panel is no longer pushed down from the top.
- From 900 px: panel `width: min(90vw, 960px)`, canvas `width: min(100%, calc((100vh - var(--jump-chrome)) * 2))`, centred.
  `--jump-chrome` is 216 px: 179 px measured panel chrome, 32 px backdrop padding, a little room. Below 900 px nothing changes.
- The panel repeats the `.glass-card` glass (translucent fill, gloss, bevelled rim, shadows, blur). The backdrop blurs the inert page
  (`blur(var(--blur))` over a 70 percent `--bg-base` tint) so text behind cannot cross the panel's own. The play area is a 70 percent
  `--bg-base` tint with blur; `draw` clears the bitmap each frame instead of painting a sky. Without blur support the panel, play area
  and backdrop use solid fills.
- The bitmap is sized from the displayed width times the device pixel ratio (`canvasBacking`, ratio capped at 3, 2:1 kept), and a
  `ResizeObserver` resizes and redraws. `draw` takes one `scale` (bitmap pixels per world unit).
- The ghost is checked at 3:1 against the tint over a white backdrop pixel. Accents are checked against the plain `--bg-base` only.
- Build note: write `-webkit-backdrop-filter` BEFORE `backdrop-filter`, or the minifier drops the unprefixed line.

## Wind streaks (polish)
- `GameState.streaks` holds 4 thin lines (config `streakCount`, 3 to 5 allowed). They exist only while a round runs with motion
  allowed: none before the first jump, none after game over (`step` clears them on the hit), none under reduced motion.
- `step` moves them left at `speed * streakSpeedFactor (0.7) * dt`, so they speed up with the game. A streak that has left on the left is
  replaced by one at the right edge (`x` from the world width up to `streakSpawnSpread` beyond). Length, height and spawn offset come from a
  separate `streakRng` (fifth argument of `step`; `startRound` seeds it with a second draw), so the obstacles never change because of
  the wind. Without a `streakRng` there are no streaks.
- `draw` draws them first (behind the ground line, obstacles and ghost) as `fillRect(x, y, length, 1)` in `palette.text` at
  `globalAlpha = streakAlpha (0.2)`, then sets the alpha back to 1. `draw` also checks the phase and reduced flags itself.
- Contrast: the ghost keeps 3:1 against the worst case, a streak over the tint over white.
