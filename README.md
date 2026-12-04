# Costume Companion

The ghost that wears what you choose, and gets scarier the longer you play.

**Live demo:** https://game-custom-companion.vercel.app/

**Write-up:** [how it was built with Kiro](docs/writeup.md)

**Video:** (link added on submission)

![Coven on Intense, from spooky to nightmare](docs/screenshots/coven-tier2.gif)

## Contents

- [What it is](#what-it-is)
- [How it works](#how-it-works)
- [Try it](#try-it)
- [Themes](#themes)
- [Library](#library)
- [Ghost jump](#ghost-jump)
- [Desktop app (Linux)](#desktop-app-linux)
- [Kiro and VS Code extension](#kiro-and-vs-code-extension)
- [How it was built with Kiro](#how-it-was-built-with-kiro)
- [Accessibility and privacy](#accessibility-and-privacy)
- [Future work](#future-work)
- [Credits](#credits)
- [Licence](#licence)

## What it is

A customizable ghost companion that wears the costume you choose, tracks your game sessions,
and nudges you toward healthy play. When you play for a long time, the ghost reminds you to take
a break. As you approach your goal, it escalates its reminders in character, from a gentle start
to a full nightmare. It works with nothing connected: no account, no game launcher, no network.

## How it works

You set three goals: a daily limit, the longest stretch without a break (max continuous), and the
break length. The page tracks the current session, today and this week against them.

There are three tiers: 0 spooky, 1 scary, 2 nightmare. The tier climbs as your play time gets
close to a goal. A full break (at least the break length) resets the tiers.

The page shows the tier even with sound off and motion reduced:

- the ghost's eyes go from relaxed to narrowed to wide, and the ghost grows at tier 2
- the glow gets stronger, the card rims take on the tier colour, and the vignette darkens
- the ghost shakes once when the tier rises to 2
- a tier name and a badge show the current tier

At tiers 1 and 2 a toast appears with the ghost's line for that tier and a sound. The line comes
from the active theme, and a line does not repeat until four others have been shown. The
Mild/Intense control in the Scare level card sets the highest tier the ghost may reach: Mild stops
the ghost at scary (tier 1), Intense lets it reach nightmare (tier 2).

![The page at tier 0 (spooky), 1366 by 768](docs/screenshots/tier0-1366x768.webp)
![The ghost at the three tiers side by side](docs/screenshots/ghost-tiers-strip.png)

## Try it

**Live demo.** Open https://game-custom-companion.vercel.app/. The Demo controls card has:

- **Run demo**: plays a short scripted evening and walks through the tiers.
- **15 min, 1 h, 3 h**: moves the demo clock forward by that much.
- **Reset demo**: starts again.
- **Play a game**: opens [Ghost jump](#ghost-jump).

The demo uses a simulated clock, so you do not have to wait for real hours to pass.

**Run it locally.** You need Node.js 22 LTS and git.

```
git clone https://github.com/mariatsarouche/game-custom-companion.git
cd game-custom-companion
npm ci
npm run dev
```

Then open http://localhost:5173/index.web.html.

To build the static site and look at it:

```
npm run build:web
npm run preview
```

The output is in `dist/`. `npm run verify` runs the typecheck, the lint and the tests.

## Themes

Each theme is a character pack. Pick one in the Wardrobe card; the page changes at once.

- **Coven** (the default): a witch's hat, a candlelit backdrop, a gold rim and dry, spooky lines.
- **Prism**: calm and caring, with a cool cyan-white rim, a soft iridescent backdrop and gentle lines. No hat.
- **Xmas**: a Christmas hat, a wreath backdrop, a frosty silver rim and cosy, slightly ghostly lines.

![The ghost flies off and comes back in a new costume](docs/screenshots/costume-swap.gif)
![Prism at tier 0](docs/screenshots/prism-tier0-1366x768.webp)
![Xmas at tier 0](docs/screenshots/xmas-tier0-1366x768.webp)
![The Wardrobe card with the three costumes](docs/screenshots/costume-card.png)

The Scare level card sets how far the ghost goes: Mild stops it at scary (tier 1), Intense lets it
reach nightmare (tier 2). Each pack also has two short welcome notes: one the
first time you open the page each day, and one when you start playing again after a full break.

A pack is a folder in `src/packs/character/<id>/` with a `pack.json`, its sounds and pictures.
Fields: `id`, `name`, `setting`, `tone`, `tiers` (an accent for tiers 0 to 2, and a sound for
tiers 1 and 2), `lines` (`tier1` and `tier2`, at least 5 lines each, 90 characters at most,
only `{game}` and `{minutes}`). Optional: `accessory` (an svg hat), `rim` (`#rrggbb`),
`backdrop` (a `.webp` picture), `welcome` (`firstOpen` and `afterBreak`, one line each).
No code change is needed to add a pack.

## Library

The Library card lists your games with today's minutes.

- **Add** a game with a name and a process name (the program's name, for example `game.exe`).
- **Edit** a game by pressing its name. The form fills in, and Save or Cancel ends the edit.
- **Remove** a game with Remove. A "Removed" note offers **Undo** while it shows.
- **Re-add** a removed game by typing its name again: the form offers **Restore**. The game's
  history is kept.

![The Library card after removing a game, with Undo](docs/screenshots/library-undo.png)

## Ghost jump

Ghost jump is a small game in the web demo. Press **Play a game** in the Demo controls. The ghost
jumps over pumpkins. Press Space, tap or click to start and to jump. Esc or
the Close button closes it.

While the game is open, a real Demo game session runs, so the companion counts your play time and
its toasts show over the game. Close the game and the session stops.

![Ghost jump, the mini-game](docs/screenshots/ghost-jump.gif)

## Desktop app (Linux)

Download the `.deb` from [the latest GitHub release](https://github.com/mariatsarouche/game-custom-companion/releases/latest) and double-click it, or run
`sudo apt install ./costume-companion-desktop_1.0.0_amd64.deb`.

The desktop app is the same page in an Electron window. It sees the games you really run,
shows reminders as system notifications too, and plays the tier sounds without a click.
Everything for it lives in `desktop/`.

Run it from the repository:
```
npm ci
cd desktop && npm ci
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

## Kiro and VS Code extension

A small ghost in the editor's status bar. It counts your coding time and reminds you to take a
break. Details are in [extension/README.md](extension/README.md).

- **What it counts.** Focused time with any activity in the last `idleMinutes` (default 5):
  typing, saving, moving the cursor, scrolling, switching tabs or terminals. After that, counting
  pauses. No activity for the break length counts as a break.
- **Status bar.** A ghost and today's minutes. The colour follows the costume, and turns to the
  warning colour at the first reminder level and the error colour at the second.
- **Reminders.** An information message at 75% of your longest stretch (or daily limit) and a
  warning at 100%, each with a line from the costume. Press **Got it** to acknowledge.
- **Settings.** `costume`, `dailyLimit`, `maxContinuous`, `breakLength`, `idleMinutes`,
  `scareLevel` and `colour`, all under `costumeCompanion.` in the editor settings.
- **Choose costume.** Run **Costume Companion: Choose costume** to pick Coven, Prism or Xmas.

Install: take the `.vsix` from [the latest GitHub release](https://github.com/mariatsarouche/game-custom-companion/releases/latest) (or
[extension/costume-companion-0.0.6.vsix](extension/costume-companion-0.0.6.vsix) in this
repository), then run **Extensions: Install from VSIX...** from the Command Palette and pick the
file.

Build it yourself:

```
cd extension && npm ci && npm run package
```

Tested in Kiro. It should work in VS Code 1.90 or newer.

## How it was built with Kiro

The project was built spec-first. Each part has a spec with requirements, a design and a task
list in [.kiro/specs/](.kiro/specs/): [core-engine](.kiro/specs/core-engine/),
[platform-and-web-shell](.kiro/specs/platform-and-web-shell/),
[theme-engine](.kiro/specs/theme-engine/),
[ghost-ui-and-glass](.kiro/specs/ghost-ui-and-glass/),
[pack-worlds](.kiro/specs/pack-worlds/),
[desktop-electron](.kiro/specs/desktop-electron/),
[kiro-extension](.kiro/specs/kiro-extension/) and
[stretch-game](.kiro/specs/stretch-game/).

The steering files in [.kiro/steering/](.kiro/steering/) fix the product, the scope, the tech
rules (a pure `src/core`, injected time and randomness, no `any`), the project structure and the
working agreement: one step at a time, tests with the code, a stop for review after each step.

Larger parts ran as parallel builder sessions on their own branches. A separate verifier agent
checked each step, and an audit followed each task. The reports and verdicts are in
[docs/handoff](docs/handoff/), [docs/handoff-soft](docs/handoff-soft/),
[docs/handoff-worlds](docs/handoff-worlds/), [docs/handoff-ext](docs/handoff-ext/) and
[docs/handoff-game](docs/handoff-game/).

There are about 1,780 tests: unit tests, property tests, and deliberate mutation checks, where a
step is broken on purpose to prove that a test catches it. `npm run verify` runs the typecheck,
the lint and the tests.

## Accessibility and privacy

The whole page works from the keyboard, and every control shows a focus ring. With
`prefers-reduced-motion` set, nothing animates, and the tiers still read through the tier name,
the badge, the colours and the wording. Sound has its own mute switch. Text contrast is checked by
tests for each theme and tier.

All data stays in your browser or on your machine. There is no account and the app makes no
network calls.

## Future work

The full list is in [docs/future-work.md](docs/future-work.md). The main items:

- A productivity mode for work and study, with gentle nudges (drink water, stand up) and no scares.
- Repeating reminders while you keep playing past your limit.
- Windows and macOS builds, a tray icon, and starting at login.
- A Steam connection for owned games.
- Ghost jump: sound effects and a smaller toast layout on phones.

## Credits

- The ghost and the hats (witch and Christmas) are drawn by Maria Tsarouchi in Inkscape.
- Sounds (all CC0): Ogrebane, Nocturnal_Vanguard, pmiller, Streetpoptunez and Cloud-10.
- Backdrops (Unsplash License): Akira Eshi, Carlos Vega and Eli Cordero.
- The pumpkin in Ghost jump: Code Inferno Games, CC0.

The source, author and licence of every file are in [docs/asset-licenses.md](docs/asset-licenses.md).

## Licence

MIT. See [LICENSE](LICENSE).
