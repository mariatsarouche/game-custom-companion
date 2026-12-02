# Requirements Document: pack-worlds

## Introduction

This spec gives each theme pack its own look. The shared glass card gets a
richer finish. A pack can set its rim colour, a page backdrop and its own tier
words. A new Wardrobe card switches packs with one click. A second pack, Prism,
is calm and made for study. Coven gets a stained-glass look and a hat the author
draws.

It builds on theme-engine (tag theme-v1) and ghost-ui-and-glass (tag ghost-v1).
The engine, the ports and the pack loading rules stay as they are, except for two
new optional pack fields (rim and tierNames).

## Glossary

- Rim: the thin bright edge of a glass card, drawn from the --rim variable.
- Backdrop: the picture behind the page, from the pack's tier-0 background.
- Wardrobe: the card that lists every loaded character pack as tiles.
- Tile: one button in the Wardrobe: pack name, a rim dot, and a ring if chosen.
- Tier names: three short words for tiers 0, 1 and 2 that a pack may set.
- Check: how a requirement is verified. "auto" is a Vitest test (including a
  CSS-text test) or a grep listed in a task; "manual" is the Task checklist.

## Scope

In: R1 to R12 below. Out: Electron, run-time pack import, per-pack card CSS, a
notification frequency setting, the mini game.

## Requirements

### R1: Glass finish for every card and control

1. THE SYSTEM SHALL keep the card interior translucent and blurred, with a faint
   sheen near the top.
2. THE SYSTEM SHALL draw the card edge as a thin rim from var(--rim), with a top
   highlight and an inset shadow. --rim has a default token value.
3. THE SYSTEM SHALL give buttons, inputs, switches and the Mild/Intense segments
   a pill radius from a token and the same rim idea, with no backdrop-filter.
4. THE SYSTEM SHALL define every new colour (rim, highlight, sheen, shine) as a
   token in tokens.css and use no raw colour anywhere else.
5. WHEN the sheen is added, THE SYSTEM SHALL keep text on every card at 4.5:1 or
   better, with the sheen counted at its maximum alpha.

Check: auto (CSS-text tests, the contrast test); manual for the look.

### R2: Per-pack rim colour

1. A character pack MAY set rim as #rrggbb. WHEN it does not, THE SYSTEM SHALL use
   the pack's tier-0 accent.
2. WHEN rim is not a valid #rrggbb colour, THE SYSTEM SHALL report INVALID_PACK
   naming the pack and the field.
3. THE SYSTEM SHALL write --rim on the page root together with --accent, --glow
   and --ghost-scale.
4. THE SYSTEM SHALL keep every pack rim at 3:1 or better against
   --card-fill-solid.

Check: auto.

### R3: Per-pack backdrop

1. THE SYSTEM SHALL show the pack's tier-0 background picture behind the glow
   blobs. WHEN a pack has none, THE SYSTEM SHALL show no backdrop layer.
2. THE SYSTEM SHALL keep the backdrop static: it does not change with the tier
   and does not animate.
3. THE SYSTEM SHALL darken it with the existing scrim; backdrop pictures are dark
   or muted so that text stays readable.
4. THE SYSTEM SHALL ignore the per-tier background fields of tiers 1 and 2.

Check: auto (resolveTheme returns backgroundUrl; the CSS layer order); manual for
readability.

### R4: Per-pack tier names

1. A character pack MAY set tierNames as three strings for tiers 0, 1 and 2, each
   1 to 20 characters after trim, with no braces. Without it THE SYSTEM SHALL use
   spooky, scary and nightmare.
2. THE SYSTEM SHALL use the pack's words for the toast heading, the Playtime mood
   and everywhere else the tier is named. The toast badge stays "Tier n".
3. WHEN tierNames is invalid, THE SYSTEM SHALL report INVALID_PACK naming the pack
   and the field.

Check: auto.

### R5: Wardrobe card

1. THE SYSTEM SHALL show an eighth glass card, Wardrobe, with one tile per loaded
   character pack, in load order.
2. THE SYSTEM SHALL show on each tile the pack name and a dot at the top left in
   the pack's rim colour. A tile has no ghost picture.
3. WHEN the user clicks a tile, THE SYSTEM SHALL apply that pack at once through
   ActivePacksChanged (nextActiveIds), keeping the chosen modifier. The chosen tile
   has aria-pressed and a ring in its rim colour.
4. THE SYSTEM SHALL give tiles a lighter frosted fill, an inner highlight and an
   inset edge, with no backdrop-filter.
5. THE SYSTEM SHALL sweep a soft light across a tile from left to right, slowly,
   with no hard edge, only inside the no-preference block. It plays on the chosen
   tile always and on other tiles on hover and focus.
6. THE SYSTEM SHALL allow at most eight blurred cards (this replaces R2.4 of
   ghost-ui-and-glass). Tiles are not counted.
7. THE SYSTEM SHALL order the cards as ghost-ui-and-glass R1.3 says. Web (Demo card shown):
   Companion, Playtime | Library, Goals, Wardrobe | Notifications, Scare level, Demo controls.
   Desktop (no Demo card): Companion, Playtime | Library, Goals | Notifications, Wardrobe,
   Scare level. Below 900 px: one column in that reading order.

Check: auto (CSS-text tests, a pure tile-view function); manual.

### R6: Costume card after the change

1. THE SYSTEM SHALL show in the Costume card the current pack name, a one-line
   description (the pack's tone) and the Mild/Intense control.
2. THE SYSTEM SHALL no longer show pack chips there; choosing a pack happens in
   the Wardrobe.

Check: auto (a pure view function); manual.

### R7: The Prism pack

1. THE SYSTEM SHALL ship a pack with id prism, name "Prism", setting "calm" and
   tone "calm and caring, with soft humour". It is selectable. Coven still loads
   first.
2. THE SYSTEM SHALL give it 10 lines in tier1 and 10 in tier2: gentle, never
   scary, only {game} and {minutes}, each at most 90 characters.
3. THE SYSTEM SHALL give it two CC0 chime sounds, each with a licence row.
4. THE SYSTEM SHALL give it accents for tiers 0, 1 and 2 at 3:1 or better on
   --card-fill-solid, and a cool cyan-white rim.
5. THE SYSTEM SHALL give it tierNames focus, stretch and rest.
6. THE SYSTEM SHALL give it a shimmering iridescent backdrop and no accessory.
7. WHEN the Mild modifier is chosen, THE SYSTEM SHALL keep Prism at tier 1 or
   lower, as for every pack.

Check: auto (allPacks, contrast, length and placeholder tests); manual.

### R8: Coven's look

1. THE SYSTEM SHALL give Coven a dark stained-glass backdrop and a gold rim.
2. THE SYSTEM SHALL replace the placeholder hat with the author's own drawing at
   the same path (accessory.svg): in the ghost's viewBox, with no ids. WHEN its
   bounds change, HEAD_BOX and the hat constant in the tests are updated.
3. THE SYSTEM SHALL record the new hat in docs/asset-licenses.md.

Check: auto (the accessory test, the HEAD_BOX tests); manual.

### R9: Animated card rim (stretch)

1. THE SYSTEM SHALL move a slow light sweep around each card rim, outside the text
   area, 10 to 14 seconds a loop, only inside the no-preference block. Toasts and
   tiles are excluded.
2. WHEN reduced motion is on, THE SYSTEM SHALL show a static rim.

Check: auto (CSS-text tests, the motion scan); manual.

### R10: Cleanup

1. THE SYSTEM SHALL remove flameId, data-flame, the flame entries of LISTED_ID
   and their tests, because no requirement keeps them.
2. THE SYSTEM SHALL remove the .area-* wrapper divs and the unused --pattern-url
   line.
3. R1.4 of ghost-ui-and-glass reads 700 px.

Check: auto (grep, tests).

### R11: Defaults and persistence

1. THE SYSTEM SHALL keep Coven as the pack that loads first (DEFAULT_CHARACTER_ID
   unchanged). Saved choices survive a reload, and an unknown saved id falls back
   as before.

Check: auto (existing tests), manual.

### R12: Checks and evidence

1. THE SYSTEM SHALL pass a manual checklist on both packs in Firefox, Brave and
   Chrome: layout, switching packs, reduced motion, keyboard, sound, and widths
   of 1366, 390 and 360 px.
2. THE SYSTEM SHALL have screenshots of both packs in docs/screenshots, with every
   defect logged in docs/writeup-notes.md.
3. THE SYSTEM SHALL show no console errors during the checks.

Check: manual.
