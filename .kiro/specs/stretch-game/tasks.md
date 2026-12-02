# Implementation Plan: Ghost jump (stretch game)

## Overview
Branch `stretch-game` only. Never touch `main`, `electron/` or the extension. This file, and
the task message that created it, win over `.kiro/steering/workflow.md` on this branch where
they differ. Steering files are not edited.

Each task is small and ships its code and its tests together. One task at a time, in order.
After each task: `SPEC=stretch-game npm run verify` (typecheck, lint, tests; the script then
lists the ticks of this file). Ticks, commits and pushes are done by the user.

Files the user creates before a task starts are named in that task ("Create:"). A builder that
finds a file missing stops and says its path. `src/ui/game/pumpkin.svg` is **optional** and is
never created by a builder.

## Task Dependency Graph
```json
{
  "waves": [
    { "wave": 1, "tasks": ["1"], "dependsOn": [] },
    { "wave": 2, "tasks": ["2", "3", "4", "5"], "dependsOn": ["1"] },
    { "wave": 3, "tasks": ["6"], "dependsOn": ["2", "3", "4", "5"] },
    { "wave": 4, "tasks": ["7"], "dependsOn": ["6"] },
    { "wave": 5, "tasks": ["8"], "dependsOn": ["7"] }
  ]
}
```
Task 1 is the pure module (the only dependency of the rest). Tasks 2 to 5 do not touch each
other's files, so they can be done in any order.

## Rules for every task

### Deliberate failures (mutations)
Each task lists mutations that must make a named test fail. The builder runs each one:
`cp <file> /tmp/<name>.orig`, apply the edit, run only the named test file with
`npx vitest run <file> -t "<escaped name>"` (escape regex characters; print the skipped count,
and redo a run in which an unexpected test was skipped), then `cp` back and `cmp` to confirm
the file is restored. Never run `npm run verify` while a mutation is in place. A mutation that
passes where it should fail is reported, never fixed. Property tests also need coverage guards,
a liveness check, and detection of at least 18 of 20 runs (see `workflow.md`).

### Verifier step (every task)
After the builder reports done and `verify` is green, the builder dispatches one
`general-task-execution` sub-agent with `invoke_sub_agent`. The sub-agent is read-only for the
repo except for one new file, `docs/handoff-game/NN-verdict.md` (NN = the two-digit task number;
the task id `6` gives `06-verdict.md`). The prompt contains: the task text and its requirement
numbers, the list of expected files, and these rules:
1. Do not edit, create or delete anything except the verdict file. No checkout, switch, stash,
   reset, clean, restore, commit, push or tick.
2. Run `git status --short`, `git diff --stat`, `SPEC=stretch-game npm run verify` and paste the
   raw output. Compare the test count with the count the builder reported.
3. Check each acceptance criterion of the task one by one: name the test (file and test name)
   that covers it, or write "NOT COVERED".
4. Re-run every listed mutation yourself, with the save/restore/cmp protocol, and report each as
   FAILED-AS-EXPECTED or PASSED-UNEXPECTEDLY, with the skipped count.
5. Check the forbidden names for pure code (`Date`, `Math.random`, `window`, `document`,
   `requestAnimationFrame`, `any`) with `grep` in the files the task lists.
6. Write the verdict file with the first line `VERDICT: PASS` or `VERDICT: REDO`, then the
   evidence, then (for REDO) a numbered list of what to fix.
7. If `docs/handoff-game/NN-verdict.md` already exists, **never overwrite it**: write
   `NN-verdict-2.md`, `NN-verdict-3.md` and so on.
The builder pastes the verdict's first line and the REDO list to the user and stops.

### REDO rule
A REDO means the builder fixes the listed items, runs `verify` again and dispatches a new
verifier (a new verdict file). **Two REDOs on the same task = STOP.** The builder does not try a
third time. It reports both verdict files and waits for the user.

### Report format after each task
`git status --short`, `git diff --stat`, the `verify` tail with the test count (and the count
before the task), the criteria-to-tests table, the mutation results, the verdict first line.

---

## Tasks

- [ ] 1. Pure game module and the test harness check
  - Create: `src/ui/game/jumpGame.ts`, `src/ui/game/jumpGame.test.ts`,
    `src/ui/game/jumpGame.property.test.ts`, `src/ui/game/harness.test.tsx`.
  - `jumpGame.ts`: `GameConfig` with a default config, `GameState`, `createGame`, `jump`,
    `step`, `jumpDistance`. Imports only `type Rng`. No other import. (design: "The pure module")
  - `harness.test.tsx`: one throwaway-proof test that `renderToStaticMarkup` from
    `react-dom/server` renders a trivial component in this Vitest setup. It stays as a guard for
    tasks 6 and 7. If it fails to run, STOP and report: later tasks depend on it.
  - Unit tests: `createGame` starts in `ready` with speed 180 and score 0; `step` in `ready` and
    `over` returns the same state; first `jump` goes `ready` to `running` with upward velocity;
    gravity and landing (exact landing frame, `ghostY` never below 0); no double jump; `dtMs`
    clamp (a 1000 ms step moves like a 50 ms step; a negative step moves nothing); speed after 0,
    40 and 80 s (180, 300, 420) and the 420 cap at 200 s; reduced speed after 40 s (216) and the
    cap reached later; score is `floor(distance / 10)`; collision boundaries (edges touching: no
    hit; 1 unit overlap: hit; 1 unit apart: none; ghost high enough: none; ghost just below the
    pumpkin top: hit); `phase` becomes `over` and the score freezes; first pumpkin enters at
    distance 240; pumpkins leave the left edge; sizes come only from the fixed list; the jump
    peak clears the tallest pumpkin by at least 10 units.
  - Property tests (J1 to J5 in the design): determinism, fair gaps with a perfect bot that
    survives 120 s on 20 seeds and a late bot that dies (liveness), monotonic values and bounds,
    reduced slower than normal, no double jump. Coverage guards: generated runs include speeds
    near both ends, seeds 0 and 2^32 - 1, and runs of 0 and many steps.
  - Source scan test: `jumpGame.ts` contains none of `Date`, `Math.random`, `window`,
    `document`, `requestAnimationFrame`, `react`, `any` (word-bounded).
  - Mutations that must fail: `>` to `>=` in the collision overlap (boundary test); hitbox
    factor 0.8 to 1.0 (the graze test); `Math.min` to `Math.max` on the speed cap; reduced factor
    ignored; `dt` clamp removed; gap margin 1.15 to 1.0 (J2, the perfect bot dies); gap random
    term using a second rng call order swap (determinism golden value); score `floor` to `round`;
    jump allowed while airborne; `step` running in `over`; `pointsPerUnit` 0.1 to 0.01.
  - _Requirements: G4.1, G4.2, G4.5, G4.6, G4.7, G4.8, G4.12, G5.2, G6.1_

- [ ] 2. Frame loop with injected frames and visibility
  - Create: `src/ui/game/frameLoop.ts`, `src/ui/game/frameLoop.test.ts`.
  - `createFrameLoop({ frames, visibility, onFrame })` as in the design.
  - Unit tests (fake frame queue that the test advances by hand, fake visibility): first frame
    gives `dt` 0; later frames give the timestamp difference; `stop` cancels the pending frame
    and no callback runs after it; hidden cancels the frame and no `onFrame` runs while hidden;
    visible again resumes with `dt` 0 (no jump, even after a 10 s pause); `start` while running
    does not queue two frames; hidden at `start` waits until visible; `stop` removes the
    visibility listener (listener count back to 0); a throwing `onFrame` does not leave a
    dangling frame request (the loop stops and the error is rethrown).
  - Mutations that must fail: resume without the zero-first-frame rule; not cancelling on
    hidden; not removing the listener on stop; queueing a frame inside `start` when already
    running; passing `t` instead of `t - last`.
  - _Requirements: G4.10, G4.12_

- [ ] 3. Session link
  - Create: `src/ui/game/gameSession.ts`, `src/ui/game/gameSession.test.ts`.
  - `createGameSession` as in the design.
  - Unit tests (fake demo recording calls, fake page event source): `open(false)` calls
    `startGame` once with the id and `startedByGame()` is true; a second `open` does nothing;
    `close` calls `stopGame` once, a second `close` does nothing; `close` before `open` does
    nothing; **already running case:** `open(true)` calls no `startGame`, and `close`, and
    `pagehide`, call no `stopGame`, `startedByGame()` false; `pagehide` while open stops it once
    and unsubscribes; `pagehide` after close does nothing; a `visibilitychange`-style event (a
    different callback) does not stop it; "game over" is not an input of this module (a test
    that the public API has only `open`, `close`, `isOpen`); a throwing `startGame` or
    `stopGame` is swallowed and `isOpen` still flips; reopen after close starts again;
  - Mutations that must fail: `stopGame` called on `open`; ignoring `alreadyRunning` (start or
    stop anyway); no idempotence on `open` (double start); not unsubscribing from `pagehide` on close; swallowing removed (the throw test);
    `close` without the `isOpen` guard; wrong id passed.
  - _Requirements: G3.1, G3.2, G3.3, G3.4, G3.6, G3.7_

- [ ] 4. Overlay controller, keys and focus
  - Create: `src/ui/game/overlayController.ts`, `src/ui/game/overlayController.test.ts`.
  - `createOverlayController`, `nextFocusIndex`, `keyAction` as in the design.
  - Unit tests: `open` focuses the panel once and subscribes; `close` unsubscribes, focuses the
    `returnTo` target, calls `onClose` once, from each route (Escape, direct `close`); Escape
    while closed does nothing and does not call `onClose`; a second Escape after close does
    nothing; `returnTo` returning null does not throw; `nextFocusIndex` for counts 0, 1, 2, 5
    forward and backward from every index, from "none focused", and the wrap at both ends;
    `keyAction` for Space and ArrowUp on a non-button (jump) and on a button (Space: activate,
    ArrowUp: jump), for Enter, Tab and letters (none); `preventDefault` called for `jump` and
    for a Tab that moves focus, not for others and not for Escape handling that is a no-op.
  - Mutations that must fail: Tab wrap `%` removed; Shift direction swapped; `returnTo` focus
    skipped; Escape handled while closed; Space on a button treated as jump; listener not
    removed on close; `onClose` called twice on Escape plus unmount.
  - _Requirements: G2.3, G2.4, G2.5, G2.6, G2.8_

- [ ] 5. Best score, sprites, palette, drawing
  - Create: `src/ui/game/bestScore.ts`, `src/ui/game/bestScore.test.ts`,
    `src/ui/game/sprites.ts`, `src/ui/game/sprites.test.ts`, `src/ui/game/draw.ts`,
    `src/ui/game/draw.test.ts`.
  - `bestScore.ts`: `createBestStore(kv)` with `get()` and `submit(score)`; key
    `costume-companion.ghost-jump.best`. Hostile values: negative, `NaN`, `"abc"`, `"12.5"`,
    `"1e99"`, an object string, empty, a throwing `getItem`, a throwing `setItem`. `submit`
    stores only a higher whole score and returns the best.
  - `sprites.ts`: `readPalette`, `ghostSprite`, `pumpkinSprite` as in the design.
  - `draw.ts`: `draw(ctx, state, assets, palette)` over a ctx-like interface.
  - Unit tests: palette reads each variable and falls back per variable when empty; a source
    scan that hex literals in `src/ui/game` (except `sprites.ts` fallback table) are absent;
    `ghostSprite` accepts the real `ghost.svg` (read with `import.meta.glob`, like
    `ghostAsset.test.ts`), contains the `<style>` with the palette colours and a viewBox, and
    returns null for an SVG with a `<script>`; `pumpkinSprite` returns null for `{}`, null for a
    file with `<script>` or an external href, the text for a valid one, and uses the first of
    several; `draw` records calls: ground line uses the accent, **an obstacle with no sprite draws
    one filled circle (`arc` + `fill`) in the accent and nothing else (no stem, no extra shapes)**, a pumpkin with a sprite calls `drawImage`, a ghost with no
    sprite draws the fallback rectangle; coordinates scale by one `scale` call only. Contrast:
    for every pack accent in `src/packs/character/*/pack.json`, `contrastRatio(accent, sky)` and
    `contrastRatio(text, sky)` are at least 3 using the token fallbacks.
  - Mutations that must fail: circle drawn in the wrong colour; a second shape drawn with the
    circle; best stored when lower; best stored when equal and a float; bad
    value returned as the best; a throwing store not caught; palette fallback swapped between two
    variables; sprite style colour for body and eyes swapped; accent not used for the ground;
    a pumpkin sprite accepted with a `<script>`.
  - _Requirements: G4.3, G4.4, G5.5, G5.6, G7.1, G7.2, G7.3_

- [ ] 6. Overlay component and CSS
  - Create: `src/ui/game/GameOverlay.tsx`, `src/ui/game/GameOverlay.test.tsx`,
    `src/ui/game/gameCss.test.ts`. Edit: `src/ui/glass.css` (a `.game-*` block, with the motion
    rule inside the existing last no-preference block), `src/ui/tokens.css` (`--game-backdrop`).
  - `GameOverlay` props: `shell`, `session`, `controller`-ready callbacks, `best`, `palette` source,
    `rng`, `reducedMotion` function. It builds the canvas, the frame loop (real rAF and
    visibility adapters inside this file), the pointer handler, the score and live-region text
    and the Close, Play again and fast-forward buttons. It contains no game rules.
  - Markup tests (`renderToStaticMarkup`): the visible hint "Esc to close"; `role="dialog"` with `aria-labelledby` and a heading
    "Ghost jump"; no `<dialog` element; a Close button; three fast-forward buttons whose labels
    equal `FAST_FORWARD_STEPS`; a canvas with `role="img"` and a label; score and best as text;
    an `aria-live="polite"` element; "Press Space, tap or click to start" in the ready state;
    "Game over", the score and a "Play again" button in the over state (render with an injected
    initial state).
  - CSS tests: the overlay z-index is lower than the toast host's and higher than the stage
    content layers; `.game-canvas` has `max-width` and `aspect-ratio`; the panel width is capped
    to the viewport; no `animation` or `transition` on `.game-*` outside the no-preference block;
    the existing `cssScan` and `glassCss` tests stay green; the no-preference block is still the
    last block in the file; a 360 px rule exists.
  - Mutations that must fail: overlay z-index above the toast host's; an `animation` on
    `.game-canvas` outside the block; remove `aria-labelledby`; use `<dialog>`; change one
    fast-forward label; remove the live region; remove `touch-action: none`.
  - _Requirements: G2.1, G2.2, G3.5, G4.1, G4.7, G4.9, G4.11, G5.1, G5.3_

- [ ] 7. Wiring: Play a game button, App state, session, best store
  - Edit: `src/ui/cards/DemoCard.tsx`, `src/ui/App.tsx`, `src/app/buildWebApp.ts`,
    `src/app/main.web.tsx` (only as needed), and their tests. Create:
    `src/ui/game/wiring.test.tsx`.
  - `DemoCard` gets `onPlay` and `playRef`; the button is disabled with a hint when there is no
    "Demo game". `App` holds the open state, creates the session and controller, sets `inert` on
    the page grid while open, renders the overlay beside `ToastHost` (lazy, per the design) and
    closes the session on unmount. `buildWebApp` passes a best store over the existing key-value
    store.
  - Tests (markup and fakes): `App` reads `alreadyRunning` from the snapshot's `openSessions`;
    the card with `demo` shows "Play a game"; the app markup without
    `demo` has no "Play a game", no `Ghost jump`, no `role="dialog"`; disabled and hint with no
    "Demo game"; opening with no open session calls `startGame` once and closing `stopGame` once; opening with
    an open session of the Demo game calls neither (through the real session and a fake demo); game over (a state flip) calls neither; the grid carries `inert`
    only while open and the toast host never does; the Demo card markup is otherwise unchanged
    (a snapshot-free assertion of its three fast-forward buttons and Reset); `buildWebApp`
    test: the best store uses the key `costume-companion.ghost-jump.best` and a throwing store
    leaves the app building. `npm run build:web` passes with and without `pumpkin.svg` (the
    builder runs it twice, moving the file only if the user already supplied one; otherwise
    once). Desktop build check: `npx vite build` lists no game code in the desktop entry (lazy import first; a
    static import only if lint rejects it, and the report says so).
  - Mutations that must fail: button rendered without `demo`; `startGame` called from render;
    `stopGame` skipped on unmount; `alreadyRunning` hard-coded to false; `stopGame` on game over; `inert` on the toast host's parent
    element; focus not returned (the controller `returnTo` wired to null); `gameId` of another
    game.
  - _Requirements: G1.1 to G1.4, G2.4, G2.7, G3.1 to G3.5, G6.2, G7.3_

- [ ] 8. Reduced motion pass, manual browser check, notes
  - Edit: `docs/asset-licenses.md` (a row for `pumpkin.svg` only if the user supplied one),
    `docs/future-work.md` (one line: game ideas not done).
  - Tests: reduced-motion end to end in pure code: with `reduced: true` the config the component
    passes has no shake or flash flag; the game created under reduced motion reaches speed 216
    at 40 s; a created round reads the setting at creation (changing the media query between two
    rounds changes the second); the CSS scan proves the only game animation sits in the
    no-preference block and runs once.
  - Manual checklist (the user runs it; the verifier lists it in its verdict as "NOT RUN BY
    AGENT" unless Playwright was used): at 360 x 640 and 1280 x 800: open, play, jump by Space,
    ArrowUp, click and tap; Tab wraps in the panel; Escape closes and focus is on "Play a game";
    press "1 h" inside the game and see a toast above the canvas, press its "I'm taking a break";
    game over, "Play again", the session still counts (Demo card engine tier changes); close and
    see the session end; reload while open (pagehide); background the tab and return (the game
    paused, no jump); reduced motion on (OS setting or browser emulation): no shake, slower
    speed-up; switch the pack in the Wardrobe, the next round uses the new accent; pumpkin with
    and without `pumpkin.svg`.
  - Mutations that must fail: reduced factor 0.4 to 1; shake rule moved outside the
    no-preference block; mode read once at mount instead of per round.
  - _Requirements: G4.11, G5.1 to G5.5, G8.1, G8.2_
