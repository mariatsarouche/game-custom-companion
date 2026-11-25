# Implementation Plan: ghost-ui-and-glass

## Notes

- Tasks 1 to 7 do not need spec 3. They can start now.
- Tasks 8 to 11 need spec 3 Task 9c (AppProps carries packs and rawSvg)
  and Task 6 (Toast.message).
- Pure functions get unit tests. Rendering is checked by manual tasks.
  No jsdom and no component tests.
- Sub-steps (a, b, c) are builder steps, not checkboxes.
- Core stays untouched. Only src/ui, src/app and docs change.

## Tasks

- [ ] 1. Rename to Costume Companion
  - a. Page heading in src/ui/App.tsx (line 26).
  - b. Tab titles in index.web.html and index.desktop.html (line 7).
  - c. Title line of .kiro/steering/product.md.
  - d. Run verify. Test count must not change.

- [ ] 2. Tokens and atmosphere
  - a. Create src/ui/tokens.css with the design token values.
  - b. Add tierAtmosphere(tier) (pure) with the design table, plus tests.
  - c. Add contrastRatio and a test in src/app that checks text against
       card fill and each accent: at least 4.5:1.
  - d. Add stripMotionBlock and a test: no animation, transition or
       @keyframes outside the prefers-reduced-motion: no-preference block.

- [ ] 3. GlassCard
  - a. Create GlassCard in src/ui (details and summary, collapsible,
       open state not persisted).
  - b. Style it with the tokens: blur, border, radius, shadow.
  - c. Manual: card opens and closes with the keyboard.

- [ ] 4. Ghost
  - a. Add eyeState(tier) and flameId(tier) (pure) with tests.
  - b. Add toInlineSvg(raw, options) with tests: id becomes class,
       null on script, image, foreignObject, external href, on-event,
       or no viewBox.
  - c. Import docs/art/ghost.svg as raw text. Copy it to src/ui/assets
       if the import path needs it. Keep the licence row.
  - d. Create the Ghost component: inline SVG, eye state from the tier,
       scale from tierAtmosphere.
  - e. Manual: the ghost shows three times on a page without id clashes.

- [ ] 5. Layout and room card
  - a. Grid areas from the design (wide at 900 px or more, one column
       below).
  - b. Page background: dark base plus blurred colour blobs.
  - c. Room card with the ghost top left.
  - d. Manual: 1366x768 and 390 px both look right.

- [ ] 6. Cards (replaces DevPanel)
  - a. Companion card: status, current tier, per-game readout.
  - b. Library card: add, edit and remove games (parseGameForm).
  - c. Goals card (parseGoalsForm).
  - d. Notifications card.
  - e. Demo controls card, collapsed by default: fast-forward steps,
       stop and start, engine tier.
  - f. Delete DevPanel and its imports. Run verify.
  - g. Carry over the Task 14 notes from spec 2: errors clear after a
       successful add, removed games leave the readout, the executable
       label is clear, toasts clear after a break.

- [ ] 7. Run demo
  - a. buildWebApp option seedDemoGame (default false). Seeds
       "demodemo" with executable demodemo. main.web.tsx passes true.
  - b. runDemo (pure, injected delays): stopStart, advance 5400000 ms,
       wait 3 s, advance 1800000 ms, wait 4 s. Tests cover order,
       cancel and the step counter.
  - c. Run demo button: shows "Step n of 3", cancels while running,
       disabled if demodemo was removed.
  - d. staleToastIds(toasts, tier) (pure) with tests.
  - e. Clear stale toasts when the presentation tier falls.
  - f. Manual: one press walks tier 0, 1, 2 with no console errors.

- [ ] 8. Theme wiring (needs spec 3 Task 9c)
  - a. Read characters, modifiers and rawSvg from AppProps.
  - b. useTheme: active packs, presentation tier, accent and atmosphere
       as CSS variables on the page root.
  - c. The ghost uses the active pack accessory SVG when present.
  - d. Manual: switching tier changes accent and atmosphere.

- [ ] 9. Costume card
  - a. costumeIds(characterId, modifierId) (pure, de-duplicated) with
       tests.
  - b. Costume card: accordion of characters and modifiers, applied at
       once through ActivePacksChanged.
  - c. Manual: choosing mild or intense changes the ceiling at once.

- [ ] 10. Costume on the ghost and toast (needs spec 3 Task 6)
  - a. Lantern flame group follows flameId(tier).
  - b. Toast shows the character name and costume with the line.
  - c. Manual: tiers 0, 1 and 2 each look different.

- [ ] 11. Manual checks and screenshots
  - a. Full run demo at 1366x768, then 390 px. Save screenshots to
       docs/screens/.
  - b. Keyboard only: every card opens and closes, Run demo works.
  - c. Reduced motion on: nothing moves.
  - d. Fix defects found. Note surprises in docs/writeup-notes.md.

- [ ] 12. README
  - a. Add screenshots and a short "how the ghost works" section.
  - b. Update the licence table for any new art.

- [ ] 13. Stretch (cut first if behind)
  - a. Swirl animation on costume change, only inside the motion block.
  - b. Greeting and welcome-back info toasts.

- [ ] 14. Checkpoint
  - a. verify green, working tree clean.
  - b. Tick all tasks and tag ghost-v1.
