# Design Document: pack-worlds (slim scope)
## Overview
This design gives each character pack its own look without code changes: a rim colour, a static
backdrop and optional welcome notes, all read from `pack.json`. The loader validates them, the
theme resolver turns them into page values, and the Stage and the Wardrobe draw them. Prism and
Xmas are new data packs, and Coven gains a backdrop and a gold rim. Requirements are in
requirements.md.

## Pack data
Optional top-level fields in pack.json: `rim` ("#rrggbb"), `backdrop` (asset path ending
.webp), `welcome` ({ firstOpen, afterBreak }, each a non-blank line of at most 90
characters with no braces). The loader (src/core/themes.ts) validates them; INVALID_PACK
messages follow "<id>: <path>: <reason>". The backdrop path resolves to a URL like other
assets (MISSING_ASSET if absent). collectPacks already globs .webp.

## Theme resolution
resolveTheme returns `rim` (pack rim, else tier-0 accent, else FALLBACK_RIM) and
`backdropUrl` (or null). Tier does not change either.

## Stage
New prop backdropUrl and rim. Layers, bottom to top: base, backdrop, blobs, pattern, scrim,
vignette, content. The backdrop layer is `.stage-backdrop`, fixed, cover, inline
background-image, only when present. Stage writes --rim next to --accent, --glow and
--ghost-scale. With a backdrop, `data-backdrop` on the root raises --scrim through CSS
(a token --scrim-backdrop). The contrast test computes the worst case: white under the
scrim at that opacity, then the card fill and sheen.

## Wardrobe
costumeView entries gain `rim`. WardrobeCard tiles show a dot (background var set inline
as --tile-rim) and, when chosen, a ring in that colour (replacing the accent ring).

## Packs
Coven: add backdrop, rim gold. Prism and Xmas: new pack.json. Lines copied from
docs/drafts/lines.md. allPacks tests cover them.

## Welcome (R14)
A pure function welcomeFor(lastOpenDay, today, lastEnd, now, breakMs) picks firstOpen,
afterBreak or none. A small WelcomeNote component renders role=status with Dismiss.
State kept in the existing key-value store.

## Testing
Loader cases for rim, backdrop and welcome; resolveTheme; Stage layer order and variables;
CSS-text tests; contrast for rims and the backdrop worst case; allPacks per pack.
