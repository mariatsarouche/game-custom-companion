# Implementation Plan: pack-worlds

## Overview

This spec gives each pack its own look: the glass finish, a rim colour, a backdrop,
tier words, a Wardrobe card, a second pack (Prism) and Coven's own hat. It follows
the same pipeline as the earlier specs: /task-plan, /plan-finalize, builder
step-task, /task-audit, then the user ticks, commits and pushes.

## Notes

- Start only after ghost-ui-and-glass is tagged ghost-v1. Baseline: 951 tests in
  71 files.
- Lighter process, as in the last spec: full mutation loops for pure functions,
  one deliberate failure per CSS or asset test, one report per task.
- The user creates every new file listed in a task plan before step-task. The
  builder never commits and never ticks.
- The user supplies the art and the writing: the Prism lines (checked with the
  length and placeholder script), the two Prism sounds, and the hat drawing. The
  builder drafts the two backdrop svgs and the pack.json files.
- Pure functions get unit tests. Rendering is checked by the manual task.
- Known leftovers from ghost-ui-and-glass to fix here: the purple under narrowed
  eyes (the ghost drawing), the clipped left edge of the Intense segment.

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1", "6"], "dependsOn": [] },
    { "wave": 2, "tasks": ["2"], "dependsOn": ["1"] },
    { "wave": 3, "tasks": ["3", "4", "5"], "dependsOn": ["2"] },
    { "wave": 4, "tasks": ["7"], "dependsOn": ["1", "3"] },
    { "wave": 5, "tasks": ["8"], "dependsOn": ["3", "4", "5", "6", "7"] },
    { "wave": 6, "tasks": ["9"], "dependsOn": ["8"] },
    { "wave": 7, "tasks": ["10"], "dependsOn": ["9"] }
  ]
}
```

## Tasks

- [ ] 1. Glass finish
  - a. tokens.css: add --rim, --radius-pill, --sheen, --highlight, --shine. Update
       the token-values test.
  - b. glass.css: the card edge (rim with color-mix, top highlight, inset shadow)
       and the sheen, with CSS-text tests. The card keeps its blur.
  - c. glass.css: pill radius and the same rim idea on buttons, inputs, switches
       and the Mild/Intense segments, with no backdrop-filter. Tests. Fix the
       clipped left edge of the Intense segment.
  - d. Contrast: add the sheen as an extra layer at its token alpha to the card
       text check (4.5:1).
  - Manual: the look, in the Task 8 checklist.
  - _Requirements: R1_

- [ ] 2. Pack mechanics
  - a. themes.ts: optional rim (#rrggbb), INVALID_PACK naming the pack and field.
       Tests.
  - b. themes.ts: optional tierNames, the loader returns a record keyed by Tier;
       invalid gives INVALID_PACK. Tests.
  - c. useTheme.ts: resolveTheme returns rim (fallback tier-0 accent, then the
       token), backgroundUrl (tier 0 only) and tierNames (default words). Tests.
  - d. format.ts, toastView.ts, companionView.ts: tierName(tier, names?) and the
       views pass the pack's words. App passes theme.tierNames. Tests.
  - e. Stage.tsx and glass.css: the backdrop layer between base and blobs, and the
       --rim variable (four variables in all). Update the layer-order test.
  - f. Contrast: every loaded pack rim at 3:1 against --card-fill-solid.
  - _Requirements: R2, R3, R4, R11_

- [ ] 3. Wardrobe and Costume card
  - a. costumeView.ts: each character entry also carries rim and tone. Tests.
  - b. WardrobeCard.tsx (new) and App.tsx: one button per entry; click dispatches
       ActivePacksChanged through nextActiveIds; aria-pressed. Card order per R5.7.
       Update R2.4 of ghost-ui-and-glass to eight cards (spec text).
  - c. glass.css: tile fill, inner highlight, inset edge, no backdrop-filter, the
       dot at the top left, the ring in the rim colour. CSS-text tests.
  - d. glass.css: the tile sweep inside the no-preference block (chosen tile
       always, others on hover and focus). CSS-text tests and the motion scan.
  - e. CostumeCard.tsx: current pack name, tone and the Mild/Intense control; the
       pack chips go. Update the tests that pin the old card.
  - Manual: Wardrobe click and sweep, in the Task 8 checklist.
  - _Requirements: R5, R6_

- [ ] 4. The Prism pack
  - a. The user writes ten lines for tier1 and ten for tier2 (gentle, never scary,
       only {game} and {minutes}, at most 90 characters) and checks them with the
       length and placeholder script. The user finds two CC0 chimes and converts
       them to mp3 with ffmpeg.
  - b. The builder drafts src/packs/character/prism/pack.json (rim, tierNames,
       accents, tier-0 background, lines, sounds) and a backdrop.svg (a dark
       shimmering iridescent picture, under 30 KB, no scripts or external links).
  - c. Tests: allPacks covers prism (counts, lengths, placeholders, assets); the
       contrast tests cover its accents (3:1) and rim.
  - d. docs/asset-licenses.md: rows for the sounds and the backdrop.
  - _Requirements: R7_

- [ ] 5. Coven's look
  - a. The builder drafts a dark stained-glass backdrop.svg for Coven and the
       pack.json changes (a gold rim, the tier-0 background). The user looks at it
       before it is copied in.
  - b. The user draws the hat in Inkscape on a layer over the ghost, exports only
       the hat as plain svg in the ghost's viewBox, and replaces accessory.svg. If
       its bounds change, HEAD_BOX and the hat constant in the test change.
  - c. docs/asset-licenses.md: update the hat row and add the backdrop row.
  - _Requirements: R8_

- [ ] 6. Cleanup
  - a. Remove flameId, data-flame in Ghost.tsx, the flame entries of LISTED_ID and
       their tests.
  - b. Remove the .area-* wrapper divs in App.tsx and the unused --pattern-url
       line in glass.css.
  - c. Spec text: R1.4 of ghost-ui-and-glass reads 700 px.
  - _Requirements: R10_

- [ ] 7. Animated card rim (stretch)
  - a. glass.css: a thin highlight travelling along the top edge of each card, 10
       to 14 seconds a loop, inside the no-preference block only, not on toasts or
       tiles. CSS-text tests and the motion scan. Reword R9 to "along the top
       edge".
  - _Requirements: R9_

- [ ] 8. Manual checks on both packs
  - a. Both packs, in Firefox, Brave and Chrome: switch with the Wardrobe; the page
       changes (rim, backdrop, tier words, sounds, lines, hat); the room looks
       right; Mild stops each pack at tier 1; Run demo walks the tiers.
  - b. Readability: text over each backdrop at the three tiers; the squint test.
  - c. Layout at 1366, 390 and 360 px with eight cards; collapsed cards leave no
       gaps; no sideways scroll.
  - d. Keyboard only: the tiles, the focus ring; reduced motion on and off (the
       sweep and the rim stop); sound for each pack after the first click.
  - e. Screenshots of both packs in docs/screenshots, each under 500 KB: the page
       at each tier, the Wardrobe, the toast, the narrow views.
  - f. Defects: log each as D-n in docs/writeup-notes.md; fix blocking ones as
       their own sub-step; ask before any spec change.
  - g. No console errors.
  - _Requirements: R12_

- [ ] 9. README and write-up
  - a. README: the themes section with screenshots of both packs, how to add a
       pack (the pack.json fields), and the credits table.
  - b. Update docs/writeup.md and the blog draft with this spec's process.
  - _Requirements: R12_

- [ ] 10. Checkpoint
  - All tests pass; lint, typecheck and build:web pass; Task 8 recorded; the live
    URL shows the same behaviour. Tag worlds-v1 only when Tasks 1 to 8 are ticked
    (Task 7 is a stretch and may be marked [-] if cut).
