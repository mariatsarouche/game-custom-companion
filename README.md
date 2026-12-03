# Costume Companion

**Live demo:** https://game-custom-companion.vercel.app/

The ghost that wears what you choose, and gets scarier the longer you play.

A customizable ghost companion that wears the costume you choose, tracks your game sessions,
and nudges you toward healthy play. As you approach your goal, the ghost escalates its
notifications in character, from a gentle start to a full nightmare.

## Desktop app (Linux)

The desktop app is the same page in an Electron window. It sees the games you really run,
shows reminders as system notifications too, and plays the tier sounds without a click.
Everything for it lives in `desktop/`.

Run it from the repository:

```
npm install
cd desktop && npm install
npm run build:page
npm run dev
```

Build and install the package (`desktop/release/costume-companion-desktop_1.0.0_amd64.deb`):

```
cd desktop
npm run build:page
npm run dist
sudo apt install ./release/costume-companion-desktop_1.0.0_amd64.deb
```

It then starts from the menu (Accessories, Costume Companion) or with `costume-companion`.
Remove it with `sudo apt remove costume-companion-desktop`. Your data stays in
`~/.config/costume-companion-desktop`.

To add a game, enter its process name in the Library. For a Wine, Proton or Steam game
that is usually the `.exe` name. Case and the `.exe` ending do not matter.

To try it without a game, point the app at a text file with one process name per line.
The app reads it every 5 seconds instead of the real process list:

```
: > /tmp/fake.txt
COMPANION_FAKE_PROCESSES=/tmp/fake.txt npm run dev
echo mygame >> /tmp/fake.txt     # in a second terminal: the game starts
: > /tmp/fake.txt                # it stops about 10 seconds later
```

Known limits:

- Linux only (it reads `/proc`). There are no Windows or macOS builds.
- It tracks games only while it runs. It does not start at login.
- There is no tray icon. Closing the window hides it and the app keeps running; quit with Ctrl+Q.
- On Linux Mint, press Show on the notification to bring the window back.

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
