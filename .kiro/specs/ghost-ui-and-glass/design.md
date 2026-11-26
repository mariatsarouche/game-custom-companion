# Design Document: Ghost UI and Glass

## Overview
One page of glass cards over a dark, lit room. Logic lives in small pure functions with
tests. React renders cards and sets a few CSS variables on the page root; CSS does the
lighting, the eyes and the motion. The engine, the shell and the packs are not changed.

## Files
```
src/ui/tokens.css          every colour, blur, radius, shadow, gap and tier value
src/ui/glass.css           classes: stage layers, grid, card, button, toast, ghost states
src/ui/GlassCard.tsx       the one card (details and summary)
src/ui/Stage.tsx           page root: layers, CSS variables, data-tier
src/ui/ghost/ghost.svg     copy of docs/art/ghost.svg (the shared base)
src/ui/ghost/inlineSvg.ts  toInlineSvg(raw, options)
src/ui/ghost/ghostStates.ts  eyeState(tier), flameId(tier), HEAD_BOX
src/ui/ghost/Ghost.tsx     the ghost and its accessory, full or head crop
src/ui/theme/atmosphere.ts tierAtmosphere(tier)
src/ui/theme/contrast.ts   contrastRatio, compositeOver
src/ui/theme/useTheme.ts   Theme from the snapshot and the loaded packs
src/ui/cards/              RoomCard, CompanionCard, CostumeCard, LibraryCard,
                           GoalsCard, NotificationsCard, DemoCard
src/ui/staleToasts.ts      staleToastIds(toasts, tier)
src/ui/runDemo.ts          demoSteps(), runDemo(steps, scheduler, actions, { onStep, onDone })
src/ui/cssMotion.ts        stripMotionBlock(css)
```
Changed spec 2 files: App.tsx (new layout), ToastHost.tsx (restyle, avatar, message),
DevPanel.tsx (its pieces move into the cards, then it is deleted), buildWebApp.ts (opt-in
demo game), main.web.tsx (turns it on), index.web.html and index.desktop.html (titles),
public/favicon.svg (the ghost).

## Dependencies on spec theme-engine
All three are done (spec theme-engine, tag theme-v1).
- DEP1 (done): the pack loader exposes the raw SVG text of the accessory (a `?raw` glob for
  .svg files in collectPacks, keyed by the asset URL).
- DEP2 (done): AppProps carries { characters, modifiers, rawSvg }.
- DEP3 (done): Toast has an optional message.
- With no character pack loaded, the theme still falls back to the plain ghost and the
  token accent (see Error handling).

## Tokens (src/ui/tokens.css)
```css
:root {
  --bg-base: #0b0d14;      --text: #e8e8f0;       --text-dim: #b4b6c8;
  --card-fill: rgba(255, 255, 255, 0.06);
  --card-border: rgba(255, 255, 255, 0.12);
  --blur: 14px;            --radius: 20px;        --gap: 16px;   --pad: 16px;
  --shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
  --accent: #8a63d2;       /* default; the pack's accent replaces it */
  --glow: 0.25;  --vignette: 0.35;  --pattern: 0.03;  --scrim: 0.30;
  --ghost-scale: 1;
}
```
Tier values come from tierAtmosphere. All numbers can be tuned here without touching code.

## Atmosphere (src/ui/theme/atmosphere.ts)
tierAtmosphere(tier) returns { glow, vignette, pattern, scrim, ghostScale }:
| Tier | glow | vignette | pattern | scrim | ghostScale |
|---|---|---|---|---|---|
| 0 | 0.25 | 0.35 | 0.03 | 0.30 | 1 |
| 1 | 0.40 | 0.55 | 0.05 | 0.40 | 1 |
| 2 | 0.60 | 0.80 | 0.08 | 0.50 | 1.12 |
Stage.tsx writes them, with the accent, as CSS variables on the root, and sets data-tier.
CSS changes opacity with a 400 ms transition (only under no-preference). Nothing animates
a blur. Layers, bottom to top: base colour, three blobs (radial gradients in the accent,
opacity from --glow), pattern image (opacity from --pattern), scrim, vignette, content.

## The ghost (src/ui/ghost)
- toInlineSvg(raw, options): returns text or null. It works on the text with string and
  regex operations only (no DOMParser, so it runs in Vitest without jsdom). Steps:
  1. Return null when the text has no svg root or no viewBox, or contains a script,
     image or foreignObject element, an external href, or an on-event attribute.
  2. Strip the XML prolog (`<?xml ... ?>`) and all comments.
  3. Remove width and height from the root, add aria-hidden and focusable false, and apply
     options.viewBox when given.
  4. Convert only the listed ids to classes: eye-left, eye-right, ghost-body and flame-*
     (the same ghost can appear three times on a page, so ids must not stay). Every other
     id is removed.
  5. The CSS sets the fill of the listed classes with !important, so it overrides the
     inline fill attributes. toInlineSvg does not edit fills.
  Edge cases, each with a test:
  - `onload="..."` is an on-event attribute and gives null. Attribute names that only
    contain "on" (data-on-x, font-size, transform-origin) and text such as "onion" do
    not. The test is `\son[a-z]+\s*=` on attribute names, with a whitespace boundary.
  - `href` and `xlink:href` are both checked. A value starting with # (an internal
    reference) is allowed. http:, https:, //, data: and javascript: values give null.
  - `<image` (also `<IMAGE`, `<image/>`) gives null. `<imagery>` is a different element
    name and does not. The test is `<image` followed by whitespace, `/` or `>`. The
    same boundary applies to `<script` and `<foreignObject`.
- eyeState(tier): { scaleX, scaleY }: tier 0 { 1, 1 }, tier 1 { 1, 0.45 },
  tier 2 { 1.15, 1.35 }. Ghost.tsx writes them as --eye-sx and --eye-sy. CSS scales
  .eye-left and .eye-right with transform-box fill-box and transform-origin center.
- flameId(tier): flame-0, flame-1 or flame-2. CSS hides the other groups of the accessory
  through data-flame. An accessory without flame groups is unaffected.
- HEAD_BOX: a constant exported from ghostStates.ts, the viewBox string of the head and
  hat, measured from ghost.svg by the builder (Task 4). The toast avatar and the Costume
  preview use it through options.viewBox.
- Ghost.tsx props: { tier, accessorySvg?, crop?: 'full' | 'head' }. The base and the
  accessory are two svg elements stacked in one grid cell, with the same viewBox. Only
  SVG text from the repository is inlined (the base file and the bundled packs).
  Anything else would need a real sanitiser, which is out of scope.

## Theme (src/ui/theme/useTheme.ts)
useTheme(snapshot, themes) uses spec 3: resolveActive, effectiveTier, presentationFor.
The type of themes is { characters, modifiers } (the two pack lists of AppProps). It
returns { tier, accent, roomUrl, patternUrl, accessorySvg, characterName, modifierName,
lookFor(tier) }, where tier is the presentation tier. With no character it returns the
token accent, no room, no pattern and no accessory, so the page still works.

## Cards
- GlassCard: details and summary. Props { title, defaultOpen, children }. The open
  attribute is set once from defaultOpen, so React never resets the user's choice.
  Without backdrop-filter support the card falls back to a solid fill of 0.92 opacity.
- Layout, 900 px and wider (grid-template-areas):
  "room room companion companion", "room room costume costume",
  "library library goals notifications", "demo demo demo demo".
  Narrower: one column in the order room, companion, costume, library, goals,
  notifications, demo.
- RoomCard: the room picture as the card background (or a gradient of the accents), with
  the ghost standing at the left. Overlay tints come from the variables.
- CompanionCard: today as the large number, week, continuous or "idle", tier name, badge.
  Idle means the snapshot has no open session.
- CostumeCard: summary shows "<character> · <modifier>". Open: one button-card per
  character (Ghost head crop with its accessory, accent border) and two segments for the
  modifiers. A click dispatches ActivePacksChanged through shell.dispatch with
  nextActiveIds(current, characters, modifiers, change) from src/ui/forms.ts, which
  already exists and is tested. The chosen ones carry aria-pressed.
- LibraryCard, GoalsCard, NotificationsCard: the existing handlers and parsers moved from
  DevPanel, with the new labels and cleared errors.
- DemoCard (collapsed): fast-forward buttons, Run demo, Reset demo, the log, the engine
  tier, the ignored count, the background-tab note.

## Pure functions
- staleToastIds(toasts, tier): the ids of toasts whose tier is above the new presentation
  tier. App.tsx dismisses them in an effect when the tier falls. It never acknowledges.
- demoSteps(): [stopStart, advance 5_400_000, wait 3000, advance 1_800_000, wait 4000].
  runDemo(steps, scheduler, actions, { onStep, onDone }) runs them in order, with
  actions { stopStart(): void; advance(ms: number): void } and onStep(n, total). Waits use
  scheduler.setTimeout. It returns a cancel function. Only the three action steps count:
  total is 3. Cancelling clears the pending timer and skips the rest.
  The App builds actions from the shell and the platform: stopStart calls
  demo.stopGame(id) then demo.startGame(id), and advance calls shell.advance(ms).
- stopGame on a game that is not running is a no-op. Platform.ts declares
  DemoControls.stopGame(gameId): void, and webProcessWatcher.stopGame returns at once when
  the id is not in its running set, emitting nothing. startGame likewise does nothing for
  an unknown or an already running id. So stopStart is safe on the first press.
- "Run demo walks tiers 0, 1, 2" holds only with the default goals (240 / 120 / 10) and the
  intense modifier. With Mild (ceiling 1) the presentation tier stops at 1, and the engine
  tier in Demo controls still reaches 2.
- demoGameId(games): the id of the active game named "demodemo", or null. When it is
  null (removed), Run demo is disabled and says so. It is a pure function in
  src/ui/runDemo.ts, with a test.
- stripMotionBlock(css): removes the `@media (prefers-reduced-motion: no-preference)` block
  by brace matching. A test reads every .css file with ?raw and checks that no animation,
  transition or @keyframes is left outside that block.
- contrastRatio(fg, bg) and compositeOver(fg, alpha, bg): the WCAG formula. The test
  (in src/app, where import.meta.glob is allowed) reads tokens.css and the shipped pack's
  accents. A tier's background is compositeOver(accent, glow, --bg-base) with the tier's
  glow from tierAtmosphere; the card fill is composited over that. The test checks text
  on the result is >= 4.5 at each tier.
- Seeding the demo game: buildWebApp gets seedDemoGame?: boolean (default false, so the
  spec 2 tests that read games[0] still pass). When true and the library is empty after
  load, it dispatches one GameAdded for "demodemo" with the executable "demodemo".
  An archived game keeps the library non-empty, so it is never re-added.

## Motion
All keyframes and transitions sit in one `@media (prefers-reduced-motion: no-preference)`
block: a 6 s float at tier 0, a lantern flicker at tier 1, a 4 px shake for 400 ms on
entering tier 2 (App sets data-moment for 450 ms through the injected scheduler), toast
fade-in, and the 400 ms atmosphere transition. Outside it nothing moves.

## Stretch design (R14, after everything else is checked)
- Swirl: a keyed element around the ghost with 12 particles on a CSS animation of 600 ms,
  started when activePackIds changes after the first render. Under prefers-reduced-motion
  the costume swaps with no animation.
- Greeting and welcome-back: App compares the open sessions and the tier across snapshots.
  A new open session shows an info toast (tier0 line or plain text). A fall in the
  presentation tier shows the welcomeBack line. Info toasts use the same store with a kind
  field, no break button, and a 4 s timer.

## Error handling
| Case | Behaviour |
|---|---|
| No character pack loaded | token accent, plain ghost, no room, no pattern |
| Accessory SVG rejected by toInlineSvg | plain ghost, no accessory |
| Room or pattern file missing | the loader already skipped the pack (spec 3) |
| backdrop-filter unsupported | solid card fill |
| Demo game removed | Run demo disabled with a hint; Reset demo restores it |
| Run demo while running | the button cancels the remaining steps |

## Correctness checks
Pure functions get unit tests with named mutations, as in the earlier specs: eyeState and
flameId (the maps), tierAtmosphere (the table), toInlineSvg (every rejection and each
rewrite), staleToastIds, runDemo (order, waits, cancel, step count),
stripMotionBlock, contrastRatio. There are no property tests here, and no component tests.
Rendering is checked by the manual tasks on the running page, with screenshots of all three
tiers, at 1366 by 768 and at 390 wide, with motion on and reduced.

## Performance
At most seven cards use backdrop-filter, with one radius. The blobs and the vignette are
gradients with opacity, not filters. Check the live page on an ordinary laptop. If it is
slow, lower --blur first, then drop the blob count from three to two.
