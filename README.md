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

## Credits

- Ghost: drawn by the author in Inkscape.
- Sounds, art and other assets: see `docs/asset-licenses.md` for the source,
  author and licence of every file.
