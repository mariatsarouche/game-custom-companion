# Implementation Plan: ghost-ui-and-glass

## Overview

This spec builds the Costume Companion page: the glass cards, the ghost, the theme wiring,
Run demo, the costume and the toast, and then the manual checks and the README. It follows the
same pipeline as the earlier specs: plan, review, finalize, step-task and audit, then the user
ticks the task and commits.

## Notes

- Spec 3 (theme-engine) is done (tag theme-v1). No task waits on it.
- Task 6f (delete DevPanel) waits for Task 9. It is listed at the end of Task 9.
- Pure functions get unit tests. Rendering is checked by manual tasks.
  No jsdom and no component tests.
- Sub-steps (a, b, c) are builder steps, not checkboxes.
- Core stays untouched. Only src/ui, src/app, public and docs change.
- Every task ends with a _Requirements:_ line. R1 to R14 are in requirements.md.

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1", "2"], "dependsOn": [] },
    { "wave": 2, "tasks": ["3", "4"], "dependsOn": ["2"] },
    { "wave": 3, "tasks": ["5", "10"], "dependsOn": ["3", "4"] },
    { "wave": 4, "tasks": ["6"], "dependsOn": ["5"] },
    { "wave": 5, "tasks": ["7"], "dependsOn": ["6"] },
    { "wave": 6, "tasks": ["8"], "dependsOn": ["7"] },
    { "wave": 7, "tasks": ["9"], "dependsOn": ["8"] },
    { "wave": 8, "tasks": ["11"], "dependsOn": ["8", "10"] },
    { "wave": 9, "tasks": ["12"], "dependsOn": ["9", "11"] },
    { "wave": 10, "tasks": ["13"], "dependsOn": ["12"] },
    { "wave": 11, "tasks": ["14", "15"], "dependsOn": ["13"] },
    { "wave": 12, "tasks": ["16"], "dependsOn": ["14", "15"] }
  ]
}
```

## Tasks

- [x] 1. Rename to Costume Companion
  - a. Page heading in src/ui/App.tsx (the h1 at line 30).
  - b. Tab titles in index.web.html and index.desktop.html (line 7).
  - c. Title line of .kiro/steering/product.md.
  - d. Run grep -rn "gameCustomCompanion" index.web.html index.desktop.html
       src/ui/App.tsx .kiro/steering/product.md: it must print 0 hits. Then run
       verify. Test count must not change.
  - _Requirements: R1.2_

- [x] 2. Tokens and atmosphere
  - a. Create src/ui/tokens.css with the design token values: --bg-base,
       --text, --text-dim (#cdd0e0), --card-fill, --card-fill-solid (#161a28), --card-border,
       --blur, --radius, --gap, --pad, --shadow, --accent, --glow,
       --ghost-scale, --vignette, --pattern and --scrim. --vignette 0.55,
       --pattern 0.05 and --scrim 0.40 are fixed; --glow and --ghost-scale hold
       the tier-0 defaults (the per-tier values live in atmosphere.ts).
  - b. Add tierAtmosphere(tier) (pure) returning { glow, ghostScale }, two keys
       per tier, with the design table, plus tests: each tier returns exactly
       those two keys and the table values.
  - c. Data step first: in src/packs/character/coven/pack.json change the tier
       accents to tier 0 #8a63d2, tier 1 #e0902e, tier 2 #ff5c7a. The current
       #6b5b95 and #9b1d3f fail the 3:1 border check against #161a28
       (2.93 and 2.18); #b565a7 (4.44) passes. The test decides the final values; if one is
       short, raise its lightness until it passes.
       Then add contrastRatio and compositeOver, and two tests in src/app:
       (1) page: for every pack's tier-0 accent and for the fallback accent
       #8a63d2 (no pack), at glow 0.25, 0.40 and 0.60, --text and --text-dim on
       the card fill over (accent blob composited over --bg-base) are each at
       least 4.5:1;
       (2) toast: --text against --card-fill-solid is at least 4.5:1, and each
       pack accent at every tier against --card-fill-solid is at least 3:1
       (border).
  - d. Add stripMotionBlock and a test: no animation, transition or
       @keyframes outside the prefers-reduced-motion: no-preference block.
  - e. Add a test in src/app that reads every .css file with ?raw and fails on
       hex colours (3, 4, 6 and 8 digits), rgb(), rgba() and hsl() in any file
       except tokens.css. Named colours and .tsx inline styles are not scanned.
       Id selectors such as #add are accepted false positives.
  - _Requirements: R2.1, R3.2, R5.2, R5.3_

- [x] 3. GlassCard
  - a. Create GlassCard in src/ui (details and summary, collapsible,
       open state not persisted, set once from defaultOpen).
  - b. Create src/ui/glass.css with the card class: one blur radius from
       --blur, no animated blur, border, radius, shadow, and, when
       backdrop-filter is unsupported, var(--card-fill-solid) with no blur
       (no raw colour in glass.css; the widened Task 2e test checks it). At most
       seven cards blur.
  - c. Manual: card opens and closes with the keyboard.
  - _Requirements: R2.2, R2.4_

- [x] 4. Ghost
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

- [x] 5. Layout, stage and room card
  - a. Create src/ui/Stage.tsx: the page root with the layers (base colour,
       three accent blobs, pattern, dark scrim, vignette, content), the three
       CSS variables --accent, --glow and --ghost-scale, and data-tier. Only
       the blob opacity is var(--glow); pattern, scrim and vignette use the
       fixed tokens.
  - b. Add the stage, grid, button and ghost-state classes to
       src/ui/glass.css. Grid areas from the design (wide at 900 px or more,
       one column below, room card first). No sideways scroll.
  - c. Open Room, Companion, Costume, Library, Goals and Notifications by
       default, and collapse Demo controls.
  - d. Room card with the ghost top left: the room picture as background, or a
       gradient of the accents when the pack has none.
  - e. Manual: 1366x768, 390 px and 360 px all look right.
  - _Requirements: R1.1, R1.3, R1.4, R2.3, R3.1, R5.1, R5.2, R5.3_

- [x] 6. Cards (replaces DevPanel)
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
       label is "Process name", toasts clear after a break.
  - _Requirements: R3.3, R6.1, R6.2, R6.3, R7.1, R7.2, R7.3, R7.4, R9.1, R9.2, R9.3, R11.1_

  Sub-step 6f of the earlier plan (delete DevPanel) moved to Task 9c, see why there.

- [x] 7. Run demo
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
  - f. No code in Task 7. The effect that clears stale toasts when the presentation tier
       falls is wired in Task 8 (8d), as decision Q2 says.
  - g. Manual: with default goals (240/120/10) and the intense modifier, one
       press walks tier 0, 1, 2 with no console errors. With Mild it stops at 1.
  - _Requirements: R10.3, R11.2, R11.3, R11.4_

- [x] 8. Theme wiring
  - a. Read characters, modifiers and rawSvg from AppProps.
  - b. useTheme(snapshot, { characters, modifiers }): active packs,
       presentation tier, accent (the pack's tier-0 accent, or #8a63d2 with no
       pack), room, pattern and accessory. The per-tier pack "background" is
       not used.
  - c. Stage writes only three CSS variables on the page root: --accent,
       --glow and --ghost-scale. The pattern overlay uses the pack pattern at
       the fixed --pattern (0.05).
  - d. The ghost uses the active pack accessory SVG when present, and the plain
       ghost when there is none or toInlineSvg returns null.
  - e. Manual: switching tier changes the glow and the ghost scale; the page
       accent stays the same and the toast accent follows the tier.
  - _Requirements: R4.3, R5.1, R5.2, R5.3_

- [x] 9. Costume card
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

- [x] 10. Accessory art
  - a. The builder drafts one simple hat SVG in /tmp/coven-accessory.svg, in the
       ghost's viewBox, with no ids, script, image, foreignObject, href or event
       attribute.
  - b. The author looks at it.
  - c. The author copies it in, adds the accessory entry and a licence row.
  - d. Tests: the accessory is accepted, and HEAD_BOX holds the head and hat.
  - _Requirements: R4.3, R13.2_

- [x] 11. Costume on the ghost and toast
  - a. Room card: a transparent glass card with the ghost on it, with no
       gradient and no room picture.
  - b. Toast: a solid card (opaque --card-fill-solid, rounded corners, border,
       shadow) for the presentation tier, the pack's accent for that tier on
       the border, glow and badge outline only, the ghost's head and hat for
       that tier as avatar (HEAD_BOX), tier name, badge, the pack line when
       there is one (tier name, badge text and line in --text). ToastHost sets
       --toast-accent on the toast element from the pack accent for that tier;
       the CSS uses var(--toast-accent) for the border and badge outline, and a
       soft box-shadow of color-mix(in srgb, var(--toast-accent) 40%,
       transparent) for the glow. No raw colours in any css file.
       and the buttons "I'm taking a break" and Dismiss. No character name.
       Toasts stack in issue order with role status and aria-live polite on the toast host.
  - c. Manual: toasts at tiers 1 and 2 look different.
  - _Requirements: R4.3, R5.1, R10.1, R10.2_

- [x] 12. Motion and focus
  - a. The motion block in glass.css: one
       `@media (prefers-reduced-motion: no-preference)` with the 6 s float at
       tier 0 and the 400 ms
       transitions on opacity (the blob layer) and on transform (the ghost),
       the only tier-driven transitions (no vignette or pattern transition).
       --glow and --ghost-scale are not animated and not registered with
       @property. Instant under reduced motion. Under reduced motion nothing
       moves and the toast is not animated. The Task 2d test passes.
  - b. The tier 2 moment: App sets data-moment for 450 ms through the injected
       scheduler. One-shot 4 px ghost shake for 400 ms when the tier rises to 2
       while the page is open (previous tier known and lower), never on load
       or reload, inside the no-preference block, with no page effect. The shake
       applies to an outer wrapper around the ghost; the scale stays on the
       inner element, so the two transforms do not clash.
  - c. Focus ring on every control: a 2 px outline in --text with an offset,
       not the accent (R12.3).
  - d. Tier is never colour alone: tier name, badge text and the ghost eye
       state show at every tier (R12.4).
  - e. Manual: OS reduced-motion on and off; tab through the page.
  - _Requirements: R3.3, R5.4, R5.5, R10.4, R12.1, R12.2, R12.3, R12.4_

- [x] 13. Manual checks and screenshots
  - a. Full run demo at 1366x768, then 390 px, then 360 px (no sideways
       scroll). Save screenshots (each under 500 KB) to docs/screenshots/.
  - b. Keyboard only: every card opens and closes, Run demo works.
  - c. Reduced motion on: nothing moves.
  - d. Fix defects found. Note surprises in docs/writeup-notes.md.
  - Checklist (the author ticks each item by hand while checking; nothing here is ticked by the builder):
  - A. 1366x768, Intense, default goals 240/120/10:
    - A1 One page, open states right (Companion, Playtime, Wardrobe, Scare level, Library,
         Goals, Notifications and Demo controls open), tab title "Costume Companion (web)",
         favicon is the ghost.
    - A2 The Companion card is a transparent glass card with the ghost on it, no
         gradient, no picture; the hat is visible; ghost about 240px wide. There is
         no Costume preview ghost any more; the head and hat crop is checked on the
         toast avatar.
    - A3 One press of Run demo walks tiers 0, 1, 2 with no console errors; "Step n
         of 3"; a second press cancels; after a run the hint "Press Reset demo
         before running again." shows; with the Demo game removed the button is
         disabled with a hint; after Reset demo, Run demo still works.
    - A4 Each tier: glow and ghost scale change, page accent stays, eyes go
         relaxed, narrowed, wide; tier name and badge show at every tier.
    - A5 The toast accent follows the tier; tiers 1 and 2 toasts look different;
         avatar, tier name, badge, line, both buttons present; several toasts
         stack in issue order; a pack switch removes all open toasts (pack-worlds R17; was: recolours them).
    - A6 Float at tier 0; one shake on the rise to 2; NO shake on reload at tier 2
         (a shake there is a blocking defect); glow and scale ease over 400 ms.
    - A7 Take a break after tier 2: toasts above the tier clear.
    - A8 Squint test at thumbnail size at all three tiers: text readable.
    - A9 Performance is acceptable with the seven blurred cards.
    - A10 Mild: presentation tier stops at 1, the engine tier in Demo controls
          reaches 2.
    - A11 "Demo game" (process name demodemo) seeded once on an empty library; removed, it is not re-added.
    - A12 Playtime shows "idle" with no open session.
  - B. 390 px and 360 px: one column, room first, no sideways scroll even with a
       toast open at 360 px; ghost about 160px wide.
  - C. Keyboard only: Tab reaches every control; every card opens and closes with
       Enter or Space; the focus ring is 2px in --text with an offset and visible
       on summary, buttons, inputs, checkboxes and the costume segments; Run demo
       and the toast buttons work from the keyboard.
  - D. Reduced motion on, then off: on = no float, no shake, no transitions, no
       toast animation; glow and scale change instantly; tier still readable
       muted; off = motion returns.
  - E. Cards and persistence: Library bad form shows errors and adds nothing; good
       add clears fields and errors; label "Process name"; pressing a game name fills the
       form and shows "Edit game" (pressing another name switches the edit), Cancel and
       Save work, focus moves to Name and back to that game's name button, the game
       keeps its minutes, and a new process name is picked up by the
       watcher (start the game in the demo after an edit); remove
       leaves every readout; minutes labelled "today". Goals bad value keeps old
       goals, good value clears errors; "Saved ✓" shows next to Save goals and next to
       the Library form after an edit Save, and "Added ✓" after a good Add (the new row
       scrolls into view in the list; a bad Add shows no note), and "Removed <name>"
       after Remove (focus moves to the next row's name, else the previous row's, else the
       Name field; also when the removed game was being edited), each for about 2 s, fades out (instant with
       reduced motion), and a quick second save shows it again. "Removed <name>" stays about
       5 s and has an Undo button: Tab reaches it, Undo brings the game back with its minutes
       and focus lands on its name button, and the button is gone after the note fades. Add with
       the process name of a removed game (any letter case) adds nothing, shows no note and
       shows "You removed <name> before." with Restore and Cancel: Tab reaches both, Restore
       brings the old game back under the name typed in the form and clears the form, Cancel
       keeps the typed values and focuses Name, typing closes the prompt; the Demo game
       removed is not re-seeded on reload and adding "demodemo" again offers Restore. Notifications: enabled and muted are
       independent. Wardrobe and Scare level: each character and modifier; ceiling changes at once;
       choice survives a reload; chosen state is a ring, not an outline. The ghost
       appears in the Companion card and in each toast avatar, with no id clash.
       Works offline and with no accounts; data survives a reload.
  - Screenshots in docs/screenshots, each under 500 KB: tier0-1366x768, tier1
    (toast), tier2 (toast), mild-cap (Demo controls open), demo-controls,
    narrow-390-tier2, narrow-360-tier2, toast-tier1, toast-tier2, costume-card,
    ghost-tiers-strip, focus-ring.
  - Defect rule: log each defect as D-n (checklist id, expected, actual,
    requirement) in docs/writeup-notes.md. A blocking defect gets its own fixed
    sub-step (one source file plus its test, verify green). A cosmetic defect is
    logged and the author decides. A spec change stops and goes to the author.
  - _Requirements: R1.4, R3.3, R12.2, R12.3, R13.3_

- [x] 14. README
  - a. Add screenshots and a short "how the ghost works" section.
  - b. Update the licence table for any new art.
  - _Requirements: R1.2, R13.1, R13.2, R13.3_

- [x] 15. Stretch (cut first if behind)
  - a. Swirl animation on costume change, only inside the motion block.
       Under prefers-reduced-motion the costume swaps with no animation.
  - b. Greeting and welcome-back info toasts.
  - _Requirements: R14.1, R14.2, R14.3_

- [x] 16. Checkpoint
  - a. verify green, working tree clean.
  - b. Tick all tasks and tag ghost-v1.
  - _Requirements: R1 to R14 (final check)_

## Decisions (plan-finalize, tasks 1 to 5)
Task 1 decisions: the check is the grep in 1d (0 hits for gameCustomCompanion) plus verify with the test count unchanged. The tab titles keep the suffixes "Costume Companion (web)" and "Costume Companion (desktop)".
Task 2 decisions: colours are #rrggbb text. compositeOver blends in floats, rounds once at the end, returns #rrggbb, and clamps alpha to 0..1. The scrim is left out of the ratio. tokens.css and glass.css are imported in App.tsx. The scan glob covers ../ui/**/*.css and ../index.css. stripMotionBlock handles several blocks, whitespace and case in the media header, and braces inside comments. Combined queries are not supported. An unterminated block is NOT stripped, so the scan fails loudly. animation: none outside the block is flagged. The colour scan flags hex (3, 4, 6, 8 digits), rgb(), rgba() and hsl() in every css file except tokens.css. Named colours and .tsx inline styles are not scanned. Id selectors such as #add are accepted false positives.
Task 3 decisions: GlassCard is checked by grep plus manual evidence. No SSR or component tests. The keyboard check is done in Task 13b.
Task 4 decisions: toInlineSvg also rejects "/" and a quote before on...= . It strips comments first, then rejects. Dangling url(#...) references are left and documented. href values must start with "#" or the result is null. Matching is case-insensitive. An existing class is appended to. viewBox must be on the root. data-href and data-id do not count. options is { viewBox?: string }. The root aria-hidden is overwritten with true. The safe false positive on text such as " one = 2" is kept. HEAD_BOX covers the head only. The builder estimates it from the SVG coordinates, the user checks it by eye in Task 13, and it is adjusted after the hat exists. ghost.svg is copied (4f) before HEAD_BOX is tested. The builder drafts a favicon under 2 KB in /tmp/favicon.svg. The user copies it to public/favicon.svg and adds the licence rows.
Task 5 decisions: Task 5 renders Stage, the h1, the grid, RoomCard and the existing DevPanel pieces inside one card. The other cards arrive in Tasks 6 to 9. DevPanel must stay usable. The wide breakpoint is 900 px.
Tasks 3, 4 and 5: manual parts are checked in Task 13. Tick them when their automated evidence is green, with the note "manual parts verified in Task 13".
Global: types do not count against the one-export limit.
vite.config.ts: test.css.include enables CSS in Vitest, because Vitest blanks .css files even with ?raw.
2d: a test-side mutation forcing glow to 0.25 passes because every glow clears 4.5:1 (minimum 4.68); the glow values are pinned in atmosphere.test.ts and the Task 5 Stage check.
4e: toInlineSvg cases with no test: several xml prologs in one file (the prolog regex has the g flag, untested), a tag before the svg root (the first svg tag is the root, untested), and an upper-case ID attribute (spec silent, ID is not treated as an id).

Tasks 6-9 decisions: Q1 "null-tier path" means no modifier (ceiling 2) and no character (token accent #8a63d2). Q2 the stale-toast effect is wired in Task 8 (8d); Task 7 builds only the pure staleToastIds. Q3 resolveTheme and useTheme return accessoryUrl; App looks up rawSvg.get(theme.accessoryUrl). Q4 lookFor(tier) never caps again (raw tier lookup) and falls back to #8a63d2 with no character. Q5 runDemo runs its first actions synchronously, calls onStep(n, total) before the action, does not call onDone on cancel, and does not catch action errors. Q6 the Run demo hint reads "Press Reset demo before running again." Q7 DevPanel stays whole until 9d; Tasks 6-8 do not edit it. Q8 the chosen costume state is a border/box-shadow ring, never an outline. Q9 the preview ghost shows tier 0 and each character button's border is that pack's tier-0 accent. Q10 stale toasts are removed on any fall of the presentation tier, including a switch to Mild. Q11 the manual parts of Tasks 6-9 are deferred to Task 13, which gains: Run demo button states, Mild stops at tier 1, the add/error/remove card flows, the goals flow, each notification switch, the costume change and reload. The toast-accent check waits for Task 11. Q12 Library per-game minutes are labelled "today". Q13 demoGameId matches the exact name "demodemo", case-sensitive, active games only. Q14 the 6a class list comes from glass.css after Task 5, pasted before the test is written.
Task 11 must test: ToastHost takes toast.tier as already capped, applies no second cap, and takes its accent from theme.lookFor(toast.tier).
- Tasks 6-9 ticked after the audit; manual parts are verified in Task 13.
  Known: demodemo is not re-seeded after removal; one dead --pattern-url line.

Tasks 10-13 decisions: Q1 the toast avatar shows the head, hat and lantern; R10.1 reads "head, hat and lantern"; HEAD_BOX is '20 18 156 164' (this replaces "HEAD_BOX covers the head only" from Task 4). Q2 there is no toast fade-in and no toast-in keyframes; the toast never animates. Q3 role="status" and aria-live="polite" sit on the toast host only, never on each toast. Q4 the toast tiers compared by eye are 1 and 2 (no reminder exists at tier 0). Q5 App writes data-moment="shake" on the .stage root. Q6 float 6px over 6s at tier 0; flicker 1.4s on opacity 0.7 to 1 at tier 1; shake 400ms with a 4px peak; every animation and transition on the ghost applies to the room ghost only (data-crop='full'). Q7 the toast avatar and Costume preview ghosts (data-crop='head') use transform: none. Q8 accessory colours are fixed hex inside the svg. Q9 the accessory lives at src/packs/character/coven/accessory.svg with no docs/art copy. Q10 .costume-segment:focus-visible uses outline-offset: -2px because .costume-segments clips with overflow: hidden. Q11 a toast takes the accent of the pack active now, so open toasts change accent on a pack switch. Q12 the ACCESSORY bounds in the HEAD_BOX test are copied by hand from inkscape --query-all, like EYES. Q13 the builder may edit the Task 13 text in tasks.md but never ticks. Q14 no shake on reload at tier 2 is a manual check (A6); a shake there is a blocking defect. The user views /tmp/coven-accessory.svg before copying it in (10b).

Tasks 10-13 revision (replaces Q1, the flicker part of Q6 and the lantern in Q12): R1 the costume is one simple hat, a first draft with no ids, no lantern, no arm and no flame groups; R4.4 is removed; the hat is about 75 percent of the first brief's size, on the top left of the head, tilted about 8 degrees back, with the brief's colours, and stays clear of the eyes (y at most 108, x at most 134). R2 HEAD_BOX covers the head and hat; provisional '20 30 170 170' (area 28900, under 31200). R3 the Room card is a transparent glass card with the ghost on it, with no gradient and no per-pack room picture; the page backdrop and the rim are outside spec 4. R4 Task 10 is kept to the minimum: draft, look, copy in, one acceptance test and the HEAD_BOX tests; the hat redesign belongs to the themes spec. Task 5d's gradient and room picture are superseded by R3. Flicker is dropped; float 6px over 6s and shake 400ms 4px stay, on the room ghost only. P1 the existing flame code (flameId, data-flame, LISTED_ID and their tests) stays untouched in spec 4 and goes to the themes spec. P2 .room::before is removed with the gradient. P3 useTheme.roomUrl is kept; only RoomCard and App stop using it.
Vite inlines assets under 4 KB as data: URIs, so rawSvg keys can be data URIs; the test checks key membership in the assets values.
