# Design Document: Ghost UI and Glass

## Overview
One page of glass cards over a dark, lit room. Logic lives in small pure functions with
tests. React renders cards and sets a few CSS variables on the page root; CSS does the
lighting, the eyes and the motion. The engine, the shell and the packs are not changed.

## Files
```
src/ui/tokens.css          every colour, blur, radius, shadow, gap and the default atmosphere values
src/ui/glass.css           classes: stage layers, grid, card, button, toast, ghost states
src/ui/GlassCard.tsx       the one card (details and summary)
src/ui/Stage.tsx           page root: layers, CSS variables, data-tier
src/ui/ghost/ghost.svg     copy of docs/art/ghost.svg (the shared base)
src/ui/ghost/inlineSvg.ts  toInlineSvg(raw, options)
src/ui/ghost/ghostStates.ts  eyeState(tier), flameId(tier), HEAD_BOX
src/ui/ghost/Ghost.tsx     the ghost and its accessory, full or head crop
src/ui/theme/atmosphere.ts tierAtmosphere(tier): the per-tier glow and ghostScale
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
  --bg-base: #0b0d14;      --text: #e8e8f0;       --text-dim: #dce0ec;
  --card-fill: rgba(255, 255, 255, 0.05);
  --card-fill-solid: #161a28;   /* opaque toast fill */
  --card-border: rgba(255, 255, 255, 0.12);
  --blur: 14px;            --radius: 20px;        --gap: 16px;   --pad: 16px;
  --shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
  --accent: #8a63d2;       /* default; the pack's tier-0 accent replaces it */
  --glow: 0.25;  --ghost-scale: 1;               /* tier-0 values; the tier changes these two */
  --vignette: 0.55;  --pattern: 0.05;  --scrim: 0.40;   /* fixed, never change with the tier */
  --control-fill: rgba(0, 0, 0, 0.35);  --radius-pill: 999px;   /* buttons, fields, switches, segments */
  --rim: #cfd8ee;  --rim-mix: 22%;  --rim-mix-top: 45%;  --rim-mix-bottom: 8%;       /* card rim, 2px */
  --control-rim-mix: 30%;  --control-rim-mix-top: 55%;  --control-rim-mix-bottom: 10%;  /* control rim, 1px */
  --switch-gap: 0.5rem;    /* box to text, and row to row, for every switch */
  --highlight: rgba(255, 255, 255, 0.45);  --specular: rgba(255, 255, 255, 0.02);
  --sheen: rgba(255, 255, 255, 0.02);  --inner-light: rgba(255, 255, 255, 0.08);
  --inner-dark: rgba(0, 0, 0, 0.30);  --shadow-small: 0 2px 8px rgba(0, 0, 0, 0.35);
}
```
tokens.css holds the default values. Only --glow and --ghost-scale change with the tier,
and their per-tier values live in atmosphere.ts (tierAtmosphere). --vignette, --pattern and
--scrim are fixed. All numbers can be tuned here without touching code.

## Atmosphere (src/ui/theme/atmosphere.ts)
tierAtmosphere(tier) returns { glow, ghostScale }:
| Tier | glow | ghostScale |
|---|---|---|
| 0 | 0.25 | 1 |
| 1 | 0.40 | 1 |
| 2 | 0.60 | 1.12 |
One static palette per pack. The page root gets only three CSS variables: --accent (the
pack's tier-0 accent), --glow and --ghost-scale. Stage.tsx writes them and sets data-tier.
CSS eases the change over 400 ms as a transition on opacity (the blob layer) and on
transform (the ghost), only under no-preference and instant otherwise. These are the only
tier-driven transitions. The custom properties --glow and --ghost-scale are not animated and
are not registered with @property. Nothing animates a blur. Layers, bottom to top: base
colour, three blobs (radial gradients in the accent, opacity var(--glow)),
pattern image (fixed --pattern), scrim (fixed --scrim), vignette (fixed --vignette), content.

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
lookFor(tier) }, where tier is the presentation tier and accent is the pack's tier-0
accent. With no character it returns the token accent (#8a63d2), no room, no pattern and
no accessory, so the page still works. The page does not use lookFor(tier) for its palette;
the toast does, for its per-tier accent. The optional per-tier pack "background" is not
used in this spec.

## Cards
- GlassCard: details and summary. Props { title, defaultOpen, children }. The open
  attribute is set once from defaultOpen, so React never resets the user's choice.
  Without backdrop-filter support the card falls back to var(--card-fill-solid) with no blur.
- Layout: `.page-grid` is a flex row (gap var(--gap), align-items flex-start) of three
  `.page-col` columns (flex 1 1 0, a flex column with the same gap), in a container of width
  100%, at most 1480 px, centred. Column 1: Companion (the ghost card), Playtime. Web (the Demo
  card is shown, from the existing `demo` prop in App): column 2 library, goals, wardrobe;
  column 3 notifications, scare level, demo. Desktop (no Demo card): column 2 library, goals;
  column 3 notifications, wardrobe, scare level. App renders one `wardrobe` element in one of the
  two places (`demo !== undefined` or `demo === undefined`); no flag, no CSS switch. The cards keep their DOM order. Below 900 px
  `.page-grid` is a block and `.page-col` is `display: contents`, so it is one column in the
  same order (the cards keep a bottom margin there). The Companion card is at least 400 px tall,
  with the ghost centred in it, 180 px wide from 700 px, 240 px from 1100 px and 160 px below. The gap token is
  24 px. A costume choice is a fixed 120 px wide button with the pack name.
- Toasts: below 900 px the host is fixed at the bottom right. From 900 px it is fixed at the
  top right (top and right var(--gap), 340 px wide, column-reverse, justify flex-end), so the
  newest toast is on top; ToastHost still renders in store order. D-38: ToastHost also renders
  `<aside class="toast-column">` (outside the live host) with the h2 "Whispers" and, only when the store is
  empty, the empty line. CSS: display none below 1100 px; from 1100 px (the width that reserves --toast-space) position fixed, top var(--toast-top)
  (6.375rem, the top of the first card row: page padding plus the h1 block, measured in Chrome), right var(--gap), 340 px,
  pointer-events none. The heading is --toast-heading-height tall (calc(2 * var(--pad) + 1.5rem)) and the
  host top is calc(var(--toast-top) + var(--toast-heading-height)) from 1100 px; at 900 to 1099 px the host keeps top var(--gap). From 1100 px
  `.stage[data-inpage-toasts] .page-footer` has negative margins (the page margin and the page padding
  on the left, --toast-space and the padding on the right) so it is centred on the whole page. Stage takes `inpageToasts`
  and writes data-inpage-toasts on the root; App always sets it (every target shows in-page
  toasts, so it does not depend on demoControls). From
  1100 px and only then, `.stage-content` is left aligned (margin-left var(--gap),
  margin-right var(--toast-space), max-width none, width auto). --toast-space is 360 px in
  tokens.css.
- Page footer: App renders `<footer className="page-footer">` after `<main>` only when
  platform.capabilities.demoControls is true. One centred line in --text-dim (no fixed or sticky
  position, no glass), in normal flow, with margin-top var(--footer-gap) (3 x --gap, a token). D-37:
  `.stage-content` is a flex column with min-height 100vh, raised to 100dvh in its own `@supports (min-height: 100dvh)` block (the minifier keeps only the last of two min-height lines in one rule), and `.stage-content > main` has
  flex: 1, so a short page puts the footer at the bottom of the window and a long page puts it after
  the cards. The desktop has no footer and fills the window as before; the link is underlined in the same colour and takes the global focus ring.
- RoomCard: a transparent glass card, at least 400 px tall, with the ghost centred. No gradient and
  no room picture.
- CompanionCard (titled Playtime): today as the large number, week, continuous or "idle", and "Mood:" with the tier name in a `.tier-badge` pill (no "Tier N"). RoomCard is titled Companion. Component, file and class names are unchanged (D-31).
  Idle means the snapshot has no open session.
- CostumeCard (the Wardrobe): the summary reads "Wardrobe". Open: one button per character as
  a vertical list (the pack name, accent border, no ghost image).
- ScareLevelCard (exported from CostumeCard.tsx, so the two share applyChange): the summary
  reads "Scare level". Open: two segments for the modifiers (Mild, then Intense: sorted by
  ceiling). In column 3 under Notifications. A click on either card dispatches ActivePacksChanged through shell.dispatch with
  nextActiveIds(current, characters, modifiers, change) from src/ui/forms.ts, which
  already exists and is tested. The chosen ones carry aria-pressed.
- LibraryCard, GoalsCard, NotificationsCard: the existing handlers and parsers moved from
  DevPanel, with the new labels and cleared errors.
- Saved note (D-29): `SavedNote({ scheduler, saves })` in GlassCard.tsx renders
  `<span role="status" class="saved-note" data-visible>`. When `saves` goes up it runs
  `createSavedFlag` from forms.ts (a pure timer over the injected scheduler): state `visible`,
  after SAVED_NOTE_MS (2000) `fading` (data-visible false, the text kept), after SAVED_FADE_MS
  (300, the same as the opacity transition in the no-preference block) `idle` (text cleared).
  The fade time is read when the fade starts and is 0 when motion is not allowed
  (`savedFadeMs(motionAllowed())`), so under reduced motion the text clears at once. A new save
  cancels the pending step. GoalsCard and LibraryCard count a save (`setSaves`) after a valid
  Goals submit, after a valid edit Save ("Saved ✓") and after a valid Add game ("Added ✓").
  SavedNote takes an optional `text` prop (default "Saved ✓"); LibraryCard keeps the text in state
  and sets it before it counts the save. After an Add the last row is scrolled into view with
  `scrollIntoView({ block: 'nearest' })` (instant, so no motion under reduced motion).
  Remove (D-35): `removeGame(game)` picks the neighbour (`games[index + 1] ?? games[index - 1]`), ends
  an edit of that game (`setEditingId(null)`, `clearForm()`), dispatches `GameRemoved`, sets the text
  to `Removed ${game.name}`, counts a save, then focuses the neighbour's name button or, with no
  neighbour, the Name input.
- LibraryCard edit mode (D-29): state `editingId`. The game name in each row is a
  `<button class="game-name-button" aria-label="Edit <name>" title="<name>">` (the ": N min
  today" text is plain text after it, in `.game-minutes`); pressing it fills name and
  executable from the game and focuses the Name input (a ref), whether or not another game is
  being edited; the form grid shows `<h3 class="form-heading">Edit
  game</h3>` and a `.form-buttons` group holding Cancel then Save instead of Add game. Save
  runs parseGameForm (the same check as Add) and dispatches `GameUpdated { gameId, name,
  executable }`; Cancel and a successful Save call endEdit: clear the form and errors, leave
  edit mode, focus that game's name button (a ref map keyed by game id). A game that is no
  longer active ends the edit. shell.ts syncGames now compares the id and the executable of
  each active game, so a new executable calls processWatcher.setGames again; a rename does not.
- Toast (ToastHost): a solid card (opaque --card-fill-solid, rounded corners, border, shadow)
  for the presentation tier (already capped by the modifier through effectiveTier). The
  tier name, the badge text and the line use --text. The pack's accent for that tier is only
  for the border, the glow and the badge outline. ToastHost sets --toast-accent on the toast
  element from that accent. The CSS uses var(--toast-accent) for the border and the badge
  outline, and the glow is a soft box-shadow built with
  color-mix(in srgb, var(--toast-accent) 40%, transparent). No raw colours in any css file.
  The ghost head avatar shows that tier (eye state). This is where the
  tiers look different.
- DemoCard (open by default, D-36; two `.field-row` rows a --gap apart via `.field-row ~ .field-row`): fast-forward buttons, Run demo, Reset demo, the log, the engine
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
- demoGameId(games): the id of the active game named "Demo game", or null. When it is
  null (removed), Run demo is disabled and says so. It is a pure function in
  src/ui/runDemo.ts, with a test.
- stripMotionBlock(css): removes the `@media (prefers-reduced-motion: no-preference)` block
  by brace matching. A test reads every .css file with ?raw and checks that no animation,
  transition or @keyframes is left outside that block.
- contrastRatio(fg, bg) and compositeOver(fg, alpha, bg): the WCAG formula. The test
  (in src/app, where import.meta.glob is allowed) reads tokens.css and every pack's
  accents. Two checks:
  - Page: for every pack's tier-0 accent, and for the fallback accent #8a63d2 (no pack), at
    each of the three glow values from tierAtmosphere, the background is
    compositeOver(accent, glow, --bg-base) and the card fill is composited over that;
    --text and --text-dim must each be >= 4.5 on the result.
  - Toast: the toast fill is --card-fill-solid. --text against it must be >= 4.5, and each
    pack accent, at every tier, against it must be >= 3 (the accent is the border).
- Seeding the demo game: buildWebApp gets seedDemoGame?: boolean (default false, so the
  spec 2 tests that read games[0] still pass). When true and the library is empty after
  load, it dispatches one GameAdded named "Demo game" with the executable "demodemo".
  An archived game keeps the library non-empty, so it is never re-added.

## Motion
All keyframes and transitions sit in one `@media (prefers-reduced-motion: no-preference)`
block: a 6 s float at tier 0, a 4 px ghost shake for 400 ms
on entering tier 2, with no page effect (App sets data-moment for 450 ms through the
injected scheduler, only when the tier rises to 2 while the page is open: App keeps the
previous tier, and there is no shake on load or reload), toast fade-in, and the 400 ms
transitions on opacity (the blob layer) and on transform (the ghost). These are the only
tier-driven transitions; there is no vignette or pattern transition. The shake applies to an
outer wrapper around the ghost, and the scale stays on the inner element, so the two
transforms do not clash. --glow and --ghost-scale are not animated and are not registered
with @property. Outside the block nothing moves, and the glow and the scale change instantly.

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
| backdrop-filter unsupported | var(--card-fill-solid), no blur |
| Demo game removed | Run demo disabled with a hint; Reset demo restores it |
| Run demo while running | the button cancels the remaining steps |

## Correctness checks
Pure functions get unit tests with named mutations, as in the earlier specs: eyeState and
flameId (the maps), tierAtmosphere (the two-key table), toInlineSvg (every rejection and each
rewrite), staleToastIds, runDemo (order, waits, cancel, step count),
stripMotionBlock, contrastRatio. There are no property tests here, and no component tests.
Rendering is checked by the manual tasks on the running page, with screenshots of all three
tiers, at 1366 by 768, at 390 and at 360 wide, with motion on and reduced.

## Performance
At most eight cards use backdrop-filter, with one radius. The blobs and the vignette are
gradients with opacity, not filters. Check the live page on an ordinary laptop. If it is
slow, lower --blur first, then drop the blob count from three to two.
