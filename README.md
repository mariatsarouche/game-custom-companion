# Costume Companion

**Live demo:** https://game-custom-companion.vercel.app/

The ghost that wears what you choose, and gets scarier the longer you play.

A customizable ghost companion that wears the costume you choose, tracks your game sessions,
and nudges you toward healthy play. As you approach your goal, the ghost escalates its
notifications in character, from a gentle start to a full nightmare.


## Themes

Each theme is a character pack. Pick one in the Wardrobe card; the page changes at once.

- **Coven** (the default): a witch's hat, a candlelit backdrop, a gold rim and dry, spooky lines.
- **Prism**: calm and caring, with a cool cyan-white rim, a soft iridescent backdrop and gentle lines. No hat.
- **Xmas**: a Christmas hat, a wreath backdrop, a frosty silver rim and cosy, slightly ghostly lines.

The Mild/Intense control in the Scare level card limits every theme to its first tier (Mild)
or lets it reach the last one (Intense). Each pack also has two short welcome notes: one the
first time you open the page each day, and one when you start playing again after a full break.

A pack is a folder in `src/packs/character/<id>/` with a `pack.json`, its sounds and pictures.
Fields: `id`, `name`, `setting`, `tone`, `tiers` (an accent for tiers 0 to 2, and a sound for
tiers 1 and 2), `lines` (`tier1` and `tier2`, at least 5 lines each, 90 characters at most,
only `{game}` and `{minutes}`). Optional: `accessory` (an svg hat), `rim` (`#rrggbb`),
`backdrop` (a `.webp` picture), `welcome` (`firstOpen` and `afterBreak`, one line each).
No code change is needed to add a pack. Screenshots are still to come.

## Credits

- Ghost: drawn by the author in Inkscape.
- Sounds, art and other assets: see `docs/asset-licenses.md` for the source,
  author and licence of every file.
