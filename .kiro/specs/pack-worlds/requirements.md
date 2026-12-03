# Requirements Document: pack-worlds (slim scope, 2026-12-02)

## Introduction

Each theme pack gets its own look: a rim colour, a static backdrop, and (new packs) Prism and
Xmas. Coven gets a backdrop and a gold rim. A pack may also carry two welcome notes.
Builds on theme-engine (theme-v1) and ghost-ui-and-glass (ghost-v1). Part of this spec was
already built inside ghost-ui-and-glass and is marked done below.

## Scope

Done earlier: R1, R5.1-R5.3, R5.7, R6, R8.2, R8.3.
Dropped: R4 (tier words), R7.5 (Prism tier words).
Later (not in this build): R9 (animated rim, now dropped: no animated card borders), R10 (cleanup). R5.5 is done (R20).
In this build: R2, R3, R7, R8.1, R13, R14, plus licence rows and a README section.
Out: Electron, the extension, the mini game, run-time pack import.

## Requirements

### R1: Glass finish for every card and control. DONE (ghost-ui-and-glass)

### R2: Per-pack rim colour
1. A character pack MAY set "rim" as #rrggbb. Without it THE SYSTEM SHALL use the pack's
   tier-0 accent.
2. WHEN rim is not a valid #rrggbb, THE SYSTEM SHALL report INVALID_PACK naming the pack
   and the field ("<id>: rim: ...").
3. THE SYSTEM SHALL write --rim on the page root with --accent, --glow and --ghost-scale.
4. In the Wardrobe each pack SHALL show a dot in its rim colour, and the chosen pack a
   ring in its rim colour.
5. THE SYSTEM SHALL keep every pack rim at 3:1 or better against --card-fill-solid.
Check: auto.

### R3: Per-pack backdrop
1. A character pack MAY set "backdrop", a .webp file in the pack folder. A missing file
   gives MISSING_ASSET.
2. THE SYSTEM SHALL show it as a static layer under the scrim (above the base, below the
   blobs). It looks the same at every tier and does not animate. Without it, no layer.
3. Text contrast tests SHALL still pass: with a backdrop the scrim is raised until 4.5:1
   holds, assuming the brightest backdrop pixel is white under the scrim.
Check: auto (loader, layer order, contrast); manual for readability.

### R4: Tier names. DROPPED.

### R5: Wardrobe
R5.1-R5.3 and R5.7: DONE (ghost-ui-and-glass). R5.4 (tile finish): as built.
R5.5 (tile light): DONE as a slow glint on the chosen tile only (R20); the card-rim animation R9 stays out. R5.6: as built.

### R6: Costume card after the change. DONE (ghost-ui-and-glass)

### R7: The Prism pack
1. id prism, name "Prism", setting "calm", tone "calm and caring, with soft humour". No
   accessory. Coven still loads first.
2. 10 lines in tier1 and 10 in tier2, copied exactly from docs/drafts/lines.md; only
   {game} and {minutes}; each at most 90 characters.
3. Sounds snd/tier1.mp3 and snd/tier2.mp3 (CC0, licence rows exist).
4. Accents cyan, lilac and soft rose for tiers 0, 1, 2, each 3:1 on --card-fill-solid.
   Rim cyan-white. Backdrop backdrop.webp.
5. (tier words: DROPPED.)
6. WHEN Mild is chosen, Prism stays at tier 1 or lower, as for every pack.
Check: auto (allPacks, contrast); manual.

### R8: Coven
1. Coven SHALL have its backdrop (backdrop.webp) and a gold rim passing 3:1.
2. R8.2 (own hat) and R8.3 (hat licence row): DONE.

### R13: The Xmas pack
1. id xmas, name "Xmas", accessory accessory.svg (own drawing, exists), tier accents
   frosty blue, gold, holly red (each 3:1), a cranberry or frosty-silver rim, backdrop
   backdrop.webp, sounds snd/tier1.mp3 and snd/tier2.mp3, 10 + 10 lines copied exactly
   from docs/drafts/lines.md.
2. THE SYSTEM SHALL keep the head-crop tests valid with the Xmas hat (HEAD_BOX, or add the
   hat bounds as for Coven).
Check: auto; manual.

### R14: Welcome notes (skip if short on time)
1. A pack MAY set welcome { firstOpen, afterBreak }, one line each, no placeholders,
   at most 90 characters.
2. WHEN the app opens for the first time that day, THE SYSTEM SHALL show the active
   pack's firstOpen note once. WHEN the first session after a full break starts, it SHALL
   show afterBreak.
3. The note is in the page (role status), has a Dismiss button, and plays no sound and
   sends no OS notification.
Check: auto (pure decision function, loader); manual.

### R15: Docs
1. docs/asset-licenses.md has a row per backdrop (title, author, URL, Unsplash License,
   "cropped to 1920x1080, WebP"); rows for assets now in use lose "not used yet".
2. README has a short themes section (no screenshots yet).

### R16: Process
verify green after each task; one read-only verdict per task in docs/handoff-worlds/;
no change in desktop/ or extension/.

### R17: Open toasts on a pack change (2026-12-02)
1. WHEN the active character pack changes, THE SYSTEM SHALL remove every open reminder
   toast from the page. This replaces the old note "a pack switch recolours open toasts".
2. THE SYSTEM SHALL do this in the UI only, like the stale-toast clearing: no engine event,
   so the toasts count as neither ignored nor acknowledged.
3. WHEN only the modifier (Mild/Intense) changes, the existing rule applies: toasts above the
   new ceiling are removed, the others stay.
Check: auto (pure toastIdsToClear, App source check); manual.

### R18: Card rim strength (2026-12-02)
Card rims were too faint on backdrops. --rim-mix, --rim-mix-top and --rim-mix-bottom are
raised by about half (22/45/8 % to 33/68/12 %). Controls keep their rim. Rim colours stay
at 3:1 against --card-fill-solid.

### R19: Costume change on the room ghost (2026-12-02) DONE
1. WHEN the active character changes (never on a load or reload), the room ghost rises about 6 px and
   leans (skewX about -8 deg; 120 ms), flies out to the right (translateX +120% of the ghost width,
   opacity to 0, ease-in; 200 ms), stays hidden 80 ms, then flies in from the left (starts at
   translateX -120% with scaleX 1.1, ease-out to rest; 200 ms). About 600 ms in all. Two thin wind
   streaks (--text at low alpha, transform and opacity only) trail behind the ghost while it flies out
   and in. No rotate, no filter, no blur.
2. The old accessory stays until the ghost is invisible. It swaps at the hidden midpoint (320 ms),
   timed with the injected Scheduler (costumeSwap.ts).
3. Room ghost only (crop full), on a wrapper inside the shell; the scale stays on the inner element.
   Toast avatars change at once.
4. A second change during the animation restarts it; the ghost ends visible with the latest accessory.
5. Only transform and opacity animate, only inside prefers-reduced-motion: no-preference. Under
   reduced motion nothing moves and the accessory swaps at once.
Check: auto (costumeSwap tests with a manual scheduler, CSS-text and motion-scan tests); manual.

### R20: Wardrobe tiles (2026-12-02) DONE
1. Tiles sit in a row that wraps (flex, wrap, gap); keyboard order and aria-pressed are unchanged.
2. The chosen tile has a slow soft glint (10 s loop, --shine at 0.10 alpha, transform only), inside the
   no-preference block, on that tile only. No card border animates anywhere.
3. The card rim is 3px (was 2px); toasts stay 2px; controls keep 1px.
