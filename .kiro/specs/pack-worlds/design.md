# Design Document: pack-worlds

## Overview

Packs become small "worlds". The card style stays shared, so adding a pack is still
data only. What a pack can now set is its rim colour, a page backdrop and its tier
words. A new Wardrobe card switches packs, and a second pack, Prism, proves it.

No change to src/core engine files, ports or adapters. The pack loader in
src/core/themes.ts gains two optional fields. Everything else is src/ui, src/app,
src/packs and the CSS.

## Files

- src/core/themes.ts: the pack schema gains rim and tierNames (optional).
- src/core/themes.*.test.ts: new cases for both fields.
- src/ui/format.ts: tierName(tier, names?) takes optional pack words.
- src/ui/theme/useTheme.ts: resolveTheme also returns rim, backgroundUrl and
  tierNames.
- src/ui/Stage.tsx: a backdrop layer, and the --rim variable.
- src/ui/toastView.ts and src/ui/cards/companionView.ts: use the pack's tier words.
- src/ui/cards/costumeView.ts: each character entry also carries rim and tone.
- src/ui/cards/CostumeCard.tsx: current pack, description and Mild/Intense only.
- src/ui/cards/WardrobeCard.tsx (new): the tiles.
- src/ui/App.tsx: card order, the Wardrobe, new props.
- src/ui/tokens.css and src/ui/glass.css: the glass finish, pill radius, tiles.
- src/packs/character/coven/: pack.json (rim, tier-0 background), backdrop.svg,
  accessory.svg (the new hat).
- src/packs/character/prism/ (new): pack.json, backdrop.svg, snd/tier1.mp3,
  snd/tier2.mp3.
- docs/asset-licenses.md: rows for every new asset.
- Tests: src/app/glassCss.test.ts, tierContrast.test.ts, allPacks.test.ts.

## Pack data

Both fields are optional and sit at the top level of pack.json, next to name and
tone. The rest of the file keeps the shape of coven/pack.json.

- rim: a "#rrggbb" string. Missing means the tier-0 accent.
- tierNames: an object keyed by tier, for example
  {"0": "focus", "1": "stretch", "2": "rest"}. Each value is 1 to 20 characters
  after trim, with no braces. The loader turns it into a record keyed by Tier.
  Missing means spooky, scary and nightmare.

The page backdrop is the existing optional per-tier background of tier 0. Tiers 1
and 2 are not read for it (R3.4). The per-tier background fields stay in the
schema.

Loader rules and messages follow the existing format "<id>: <path>: <reason>":
- rim not matching ^#[0-9a-fA-F]{6}$ gives INVALID_PACK "<id>: rim: ...".
- tierNames with a missing tier, an empty value or a brace gives INVALID_PACK
  "<id>: tierNames.<tier>: ...". Only the first issue is reported, as before.

## Theme resolution

resolveTheme(snapshot, themes) adds three results:

- rim: the pack rim, else the tier-0 accent, else the token default.
- backgroundUrl: the resolved URL of the tier-0 background, or null.
- tierNames: the pack's record, or the default spooky, scary, nightmare.

lookFor(tier) is unchanged. It does not cap the tier.

## Tier words

tierName(tier, names?) in format.ts returns names[tier] when given and the default
otherwise. toastView(toast, lookFor, names) and companionView(snapshot, tier, names)
pass the pack's words through. The badge keeps its "Tier n" text. App passes
theme.tierNames to ToastHost and CompanionCard.

## Stage and the page

Stage gains a backdrop layer between the base and the glow blobs, so the layer
order becomes: base, backdrop, blobs, pattern, scrim, vignette, content. The
picture is set inline from a backdropUrl prop. No picture means no layer.

Stage now writes four variables: --accent, --glow, --ghost-scale and --rim. The
glassCss test that pins the layer order and the variable names is updated.

## The glass finish (tokens.css and glass.css)

New tokens, all in tokens.css:
- --rim: the default rim colour. --radius-pill: the pill radius.
- --sheen: a very faint white for the top sheen. --highlight: the brighter rim
  highlight. --shine: the soft light used by the tile sweep.

The card keeps its blur. Its edge is a 1px border mixed from the rim with
color-mix (no raw colour), plus an inset top highlight and a soft inset shadow. The
sheen is a linear-gradient over the top third of the card. Buttons, inputs, the
checkboxes' labels and the segments use --radius-pill, a similar rim and no
backdrop-filter.

The contrast test adds the sheen as an extra white layer at its token alpha on top
of the card fill, so the 4.5:1 check covers the worst case. A rim check of 3:1
against --card-fill-solid runs for every loaded pack.

## The Wardrobe and the Costume card

costumeView(activePackIds, characters, modifiers) keeps its shape and each
character entry gains rim and tone. The Wardrobe uses the same list, so there is no
new pure function.

WardrobeCard renders one button per entry: the pack name, a dot at the top left
filled with the entry's rim, aria-pressed and a ring in that rim colour when
chosen. A click calls shell.dispatch with ActivePacksChanged built by
nextActiveIds, as the chips did. A tile has no blur. It has a lighter fill, an
inner highlight and an inset edge.

The tile sweep is a pseudo-element with a soft linear-gradient (from --shine) that
moves left to right with a transform. It sits inside the no-preference block. It
runs on the chosen tile always and on other tiles on hover and focus. The loop is
about 6 seconds with a long pause.

CostumeCard shows the pack name, the one-line tone and the Mild/Intense control.
Its pack chips are removed. The title keeps "<pack> · <modifier>".

R2.4 of ghost-ui-and-glass becomes "at most eight blurred cards". The page layout belongs to
ghost-ui-and-glass (D-32, D-32b). Web (Demo card shown): column 1 Companion, Playtime; column 2
Library, Goals, Wardrobe; column 3 Notifications, Scare level, Demo controls. Desktop (no Demo
card): column 1 Companion, Playtime; column 2 Library, Goals; column 3 Notifications, Wardrobe,
Scare level. Below 900 px it is one column in the same order.

## The packs

Prism: a calm study pack. Cool cyan-white rim, accents from blue-violet toward
white-blue, tier words focus, stretch and rest, a shimmering dark iridescent
backdrop as backdrop.svg, no accessory, ten gentle lines per tier (never scary),
and two CC0 chimes. It uses the same tier ceilings as every pack: with Mild it
stops at tier 1.

Coven: a gold rim (the lantern gold), a dark stained-glass backdrop.svg set as the
tier-0 background, and the hat replaced by the author's drawing at the same path.
HEAD_BOX and the hat constant in the tests change only if its bounds change.

Backdrop svgs follow the toInlineSvg-style rules for safety (no script, image or
foreignObject, no external href) and stay under about 30 KB. They are used as
images, so colours inside them are fixed hex and the colour scan does not apply.

## Animated card rim (stretch)

A thin highlight, from --highlight, travels along the top edge of each card with a
transform, 10 to 14 seconds a loop, inside the no-preference block. It is a
pseudo-element clipped to the rim and never covers the text. Toasts and tiles are
excluded. R9 says "around the rim"; this design moves it along the top edge, and
the requirement text is changed to match when this task is built.

## Cleanup

- Remove flameId, the data-flame attribute in Ghost.tsx, the flame entries in
  LISTED_ID in inlineSvg.ts and their tests.
- Remove the .area-* wrapper divs in App.tsx and the unused --pattern-url line.
- Change R1.4 of ghost-ui-and-glass to 700 px.

## Error handling

- A bad rim or tierNames gives INVALID_PACK and the pack is skipped, as for every
  other field. The app keeps working with the packs that load.
- A missing backdrop file gives MISSING_ASSET, as for any asset.
- With no pack loaded, the page uses the token defaults, as today.

## Testing

Pure or text tests (no jsdom):
- themes: rim valid, invalid and missing; tierNames valid, missing tier, empty,
  over 20 characters, braces; the loader result keys.
- format and views: tierName with and without names; toastView and companionView
  pass names through; costumeView entries carry rim and tone.
- resolveTheme: rim fallback to accent, backgroundUrl from tier 0 only, tierNames
  default.
- CSS text: the layer order with the backdrop, four Stage variables, pill radius on
  controls and no backdrop-filter on them, tile rules, the sweep inside the motion
  block, the rim animation inside the block, the token values.
- Contrast: the sheen layer and the rim at 3:1.
- allPacks: every pack including prism (counts, lengths, placeholders, assets).

Not tested automatically: how the page looks, the Wardrobe click, the tile sweep and
the backdrop readability. These are the manual checks in R12.

## Correctness checks

- Adding a pack still needs no code: the Wardrobe lists it and the page picks up
  its rim, backdrop and words from data.
- No raw colour appears outside tokens.css and the svg assets.
- No motion appears outside the no-preference block.
- A pack without rim, tierNames or a background renders exactly as Coven did
  before this spec.
