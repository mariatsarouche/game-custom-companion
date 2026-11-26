# Implementation Plan: ghost-ui-and-glass

## Notes

- Spec 3 (theme-engine) is done (tag theme-v1). No task waits on it.
- Task 6f (delete DevPanel) waits for Task 9. It is listed at the end of Task 9.
- Pure functions get unit tests. Rendering is checked by manual tasks.
  No jsdom and no component tests.
- Sub-steps (a, b, c) are builder steps, not checkboxes.
- Core stays untouched. Only src/ui, src/app, public and docs change.
- Every task ends with a _Requirements:_ line. R1 to R14 are in requirements.md.

## Tasks

- [ ] 1. Rename to Costume Companion
  - a. Page heading in src/ui/App.tsx (the h1 at line 30).
  - b. Tab titles in index.web.html and index.desktop.html (line 7).
  - c. Title line of .kiro/steering/product.md.
  - d. Run verify. Test count must not change.
  - _Requirements: R1.2_

- [ ] 2. Tokens and atmosphere
  - a. Create src/ui/tokens.css with the design token values.
  - b. Add tierAtmosphere(tier) (pure) with the design table, plus tests.
  - c. Add contrastRatio and compositeOver, and a test in src/app: for each tier,
       text on the card fill over (accent blob composited over --bg-base) is at
       least 4.5:1.
  - d. Add stripMotionBlock and a test: no animation, transition or
       @keyframes outside the prefers-reduced-motion: no-preference block.
  - e. Add a test in src/app that reads every .css file with ?raw: no hex colour
       outside tokens.css.
  - _Requirements: R2.1, R3.2, R5.2_

- [ ] 3. GlassCard
  - a. Create GlassCard in src/ui (details and summary, collapsible,
       open state not persisted, set once from defaultOpen).
  - b. Create src/ui/glass.css with the card class: one blur radius from
       --blur, no animated blur, border, radius, shadow, and a solid 0.92
       fill when backdrop-filter is unsupported. At most seven cards blur.
  - c. Manual: card opens and closes with the keyboard.
  - _Requirements: R2.2, R2.4_

- [ ] 4. Ghost
  - a. Add eyeState(tier), flameId(tier) and the HEAD_BOX constant (pure, in
       src/ui/ghost/ghostStates.ts) with tests. Measure HEAD_BOX from ghost.svg.
  - b. Add toInlineSvg(raw, options) in src/ui/ghost/inlineSvg.ts. String and
       regex only (no DOMParser). Tests for:
       - null on script, image, foreignObject, external href, on-event, or
         no viewBox;
       - the XML prolog and comments are stripped;
       - ids eye-left, eye-right, ghost-body and flame-* become classes, every
         other id is removed;
       - onload is rejected, but data-on-x, font-size and transform-origin are
         not;
       - href and xlink:href: external values are rejected, #id is allowed;
       - `<image` is rejected, `<imagery>` is not.
  - c. Copy docs/art/ghost.svg to src/ui/ghost/ghost.svg and import it with
       ?raw. Keep the licence row (add a note for the copy).
  - d. Create the Ghost component: inline SVG, eye state from the tier, scale
       from tierAtmosphere, 240 px wide on a wide screen and 160 px on a narrow
       one. Props { tier, accessorySvg?, crop? }.
  - e. Favicon: replace public/favicon.svg with a small version of the ghost
       (index.web.html already links /favicon.svg). Add a licence row.
  - f. Manual: the ghost shows three times on a page without id clashes, and
       the tab shows the ghost.
  - _Requirements: R1.5, R4.1, R4.2, R4.4, R4.5_

- [ ] 5. Layout, stage and room card
  - a. Create src/ui/Stage.tsx: the page root with the layers (base colour,
       three accent blobs, pattern, dark scrim, vignette, content), the CSS
       variables from tierAtmosphere and the accent, and data-tier.
  - b. Add the stage, grid, button and ghost-state classes to
       src/ui/glass.css. Grid areas from the design (wide at 900 px or more,
       one column below, room card first). No sideways scroll.
  - c. Open Room, Companion, Costume, Library, Goals and Notifications by
       default, and collapse Demo controls.
  - d. Room card with the ghost top left: the room picture as background, or a
       gradient of the accents when the pack has none.
  - e. Manual: 1366x768, 390 px and 360 px all look right.
  - _Requirements: R1.1, R1.3, R1.4, R2.3, R3.1, R5.1, R5.2_

- [ ] 6. Cards (replaces DevPanel)
  - a. Companion card: today (largest number), week, continuous or "idle",
       tier name and badge, all minutes through floorMinutes. Add a pure idle
       and tier-label helper with tests.
  - b. Library card: add and remove games (parseGameForm), Start and Stop per
       game.
  - c. Goals card (parseGoalsForm).
  - d. Notifications card: enabled and Muted switches with one-line
       explanations. No frequency setting.
  - e. Demo controls card, collapsed by default: fast-forward steps,
       stop and start, engine tier, ignored count, log, background-tab note.
  - f. Carry over the Task 14 notes from spec 2: errors clear after a
       successful add, removed games leave the readout, the executable
       label is "Executable or process name", toasts clear after a break.
  - _Requirements: R3.3, R6.1, R6.2, R6.3, R7.1, R7.2, R7.3, R7.4, R9.1, R9.2, R9.3, R11.1_

  Sub-step 6f of the earlier plan (delete DevPanel) moved to Task 9c, see why there.

- [ ] 7. Run demo
  - a. buildWebApp option seedDemoGame (default false). Seeds
       "demodemo" with executable demodemo. main.web.tsx passes true.
  - b. runDemo(steps, scheduler, actions, { onStep, onDone }) (pure, injected
       delays), with actions { stopStart(): void; advance(ms: number): void }:
       stopStart, advance 5400000 ms, wait 3 s, advance 1800000 ms, wait 4 s.
       Tests cover order, waits, cancel and the step counter.
  - c. demoGameId(games) (pure) with tests: the active "demodemo" game or null.
  - d. Run demo button: shows "Step n of 3", cancels while running, disabled
       with a hint if demodemo was removed. stopStart uses demo.stopGame then
       demo.startGame (stopGame on a game that is not running is a no-op);
       advance uses shell.advance.
  - e. staleToastIds(toasts, tier) (pure) with tests.
  - f. Clear stale toasts when the presentation tier falls.
  - g. Manual: with default goals (240/120/10) and the intense modifier, one
       press walks tier 0, 1, 2 with no console errors. With Mild it stops at 1.
  - _Requirements: R10.3, R11.2, R11.3, R11.4_

- [ ] 8. Theme wiring
  - a. Read characters, modifiers and rawSvg from AppProps.
  - b. useTheme(snapshot, { characters, modifiers }): active packs,
       presentation tier, accent, room, pattern and accessory.
  - c. Stage writes the accent and atmosphere as CSS variables on the page
       root. The pattern overlay uses the pack pattern at 3, 5 and 8 percent.
  - d. The ghost uses the active pack accessory SVG when present, and the plain
       ghost when there is none or toInlineSvg returns null.
  - e. Manual: switching tier changes accent and atmosphere.
  - _Requirements: R4.3, R5.1, R5.2, R5.3_

- [ ] 9. Costume card
  - a. Costume card: one card per character (head crop with its accessory) and
       a two-segment control for the modifiers. A click dispatches
       ActivePacksChanged through shell.dispatch with nextActiveIds from
       src/ui/forms.ts (already exists and is tested). Chosen ones carry
       aria-pressed and an outline.
  - b. Manual: choosing mild or intense changes the ceiling at once, and the
       choice survives a reload.
  - c. (was 6f) Delete DevPanel and its imports. Run verify. This comes after
       Task 9 because the two pack selects of the dev panel are the only way to
       change packs until the Costume card replaces them, and App uses
       DevPanel until every card exists.
  - _Requirements: R8.1, R8.2, R8.3, R8.4, R8.5_

- [ ] 10. Accessory art
  - a. The builder drafts a hat and a lantern as one SVG in /tmp (for example
       /tmp/coven-accessory.svg), in the same viewBox as ghost.svg. The groups
       are flame-0 (full), flame-1 (small) and flame-2 (out). Ids only on
       those groups; no script, image, foreignObject, external href or event
       attribute. The builder creates nothing in the repository.
  - b. The author commits it as the pack file, adds the accessory entry to
       src/packs/character/coven/pack.json, and adds a licence row to
       docs/asset-licenses.md.
  - c. Run verify (the pack must still load).
  - _Requirements: R4.3, R4.4, R13.2_

- [ ] 11. Costume on the ghost and toast
  - a. The lantern flame group follows flameId(tier).
  - b. Toast: glass, tier accent on the border, the ghost's head and hat as
       avatar (HEAD_BOX), tier name, badge, the pack line when there is one,
       and the buttons "I'm taking a break" and Dismiss. No character name.
       Toasts stack in issue order with role status and aria-live polite.
  - c. Manual: tiers 0, 1 and 2 each look different.
  - _Requirements: R4.3, R4.4, R10.1, R10.2_

- [ ] 12. Motion and focus
  - a. The motion block in glass.css: one
       `@media (prefers-reduced-motion: no-preference)` with the 6 s float at
       tier 0, the lantern flicker at tier 1, the toast fade-in and the 400 ms
       atmosphere transition. Under reduced motion nothing moves and the
       toast is not animated. The Task 2d test passes.
  - b. The tier 2 moment: App sets data-moment for 450 ms through the injected
       scheduler. A 4 px shake for 400 ms, the room darkens, the vignette
       closes, the ghost grows 12 percent and the lantern goes out.
  - c. Focus ring in the accent colour on every control (R12.3).
  - d. Tier is never colour alone: name, badge, eyes and vignette show at
       every tier (R12.4).
  - e. Manual: OS reduced-motion on and off; tab through the page.
  - _Requirements: R3.3, R5.4, R5.5, R10.4, R12.1, R12.2, R12.3, R12.4_

- [ ] 13. Manual checks and screenshots
  - a. Full run demo at 1366x768, then 390 px. Save screenshots (each under
       500 KB) to docs/screenshots/.
  - b. Keyboard only: every card opens and closes, Run demo works.
  - c. Reduced motion on: nothing moves.
  - d. Fix defects found. Note surprises in docs/writeup-notes.md.
  - _Requirements: R1.4, R3.3, R12.2, R12.3, R13.3_

- [ ] 14. README
  - a. Add screenshots and a short "how the ghost works" section.
  - b. Update the licence table for any new art.
  - _Requirements: R1.2, R13.1, R13.2, R13.3_

- [ ] 15. Stretch (cut first if behind)
  - a. Swirl animation on costume change, only inside the motion block.
       Under prefers-reduced-motion the costume swaps with no animation.
  - b. Greeting and welcome-back info toasts.
  - _Requirements: R14.1, R14.2, R14.3_

- [ ] 16. Checkpoint
  - a. verify green, working tree clean.
  - b. Tick all tasks and tag ghost-v1.
  - _Requirements: R1 to R14 (final check)_
