# Report 05: Task 5 (packaging: unpacked app, then .deb)

Branch: electron. Work commit: 6f754eb (feat(desktop): task 5 electron-builder config (dir and deb), config tests).
Previous: 04f-verdict.md, APPROVE, Task 4 complete (f82b182). Baseline: merge fa261fd, main tip f7223bb (D19).
Time box (5c): started 22:15 UTC, both packages built by 22:27 UTC, well inside the hour. Recorded as D25.

## What changed

| File | Change |
|---|---|
| desktop/package.json | `build` field (electron-builder config, below); top-level `license: "MIT"`, `homepage`, `desktopName: "costume-companion.desktop"`. Scripts and devDependencies unchanged; no dependency added. desktop/package-lock.json unchanged. |
| desktop/lib/package.config.test.mjs | new: 5 tests pin the config (names, deb target, output, files without tests, default asar, no runtime dependency, the 512 x 512 icon) |
| docs/handoff/mut/specs/package-build.json, run-all.sh, README.md | 13 mutants on the config, all killed; one `run` line, as for the other specs |
| docs/handoff/decisions.md | D25 |

The config:

```
"build": {
  "appId": "dev.costumecompanion.desktop",
  "productName": "Costume Companion",
  "executableName": "costume-companion",
  "directories": { "output": "release", "buildResources": "build" },
  "files": ["main.cjs", "preload.cjs", "lib/**/*.cjs", "app/**/*", "package.json"],
  "linux": { "target": ["deb"], "icon": "build/icon.png", "category": "Utility", "maintainer": "Maria Tsarouchi",
             "synopsis": "...", "description": "...", "syncDesktopName": true }
}
```

Choices (all inside Task 5; say if you want any changed):
- `files` lists only what the app needs; `lib/**/*.cjs` keeps the `.test.mjs` files out. The asar listing confirms it (below).
- Default asar packaging (`app.asar`). The app protocol handler reads the page with `fs.stat` and `net.fetch` from inside `app.asar`; Electron supports both for asar paths, but it could not
  be run here (no GTK), so manual step E is the check. If the unpacked app opens a blank window, the fallback is `"asar": false` (one line).
- `desktopName` and `linux.syncDesktopName`: electron-builder warned that without them the panel may not link the running window to the menu entry (wrong or no icon in the panel). With them the
  desktop file sets `StartupWMClass=costume-companion`.
- `maintainer` "Maria Tsarouchi" (a .deb needs one; I did not add an email). `license` MIT, from the repository's LICENSE.
- The `dist` script stays `electron-builder --linux deb` (Task 1); `--dir` is run with `npx electron-builder --linux --dir`, so no new script.

## What was built (in the sandbox)

`cd desktop && npm run build:page` (exit 0), then `npx electron-builder --linux --dir` (exit 0, 4.6 s):

```
  • electron-builder  version=26.18.0 os=6.1.190-237.442.amzn2023.x86_64
  • loaded configuration  file=package.json ("build" field)
  • executing @electron/rebuild  electronVersion=45.5.0 arch=x64 buildFromSource=false workspaceRoot=/projects/sandbox/game-custom-companion/desktop projectDir=./ appDir=./
  • installing native dependencies  arch=x64
  • completed installing native dependencies
  • packaging       platform=linux arch=x64 electron=45.5.0 appOutDir=release/linux-unpacked
  • downloaded      label=electron progress=100%
  • downloaded electron zip extracted successfully  output=/projects/sandbox/game-custom-companion/desktop/release/linux-unpacked
  • searching for node modules  pm=npm searchDir=/projects/sandbox/game-custom-companion/desktop
  • no node modules found in collection, trying next search directory  pm=npm searchDir=/projects/sandbox/game-custom-companion/desktop
  • searching for node modules  pm=traversal searchDir=/projects/sandbox/game-custom-companion/desktop
  • using manual traversal of node_modules to build dependency tree
  • no node modules found in collection, trying next search directory  pm=traversal searchDir=/projects/sandbox/game-custom-companion/desktop
  • no node modules returned while searching directories  searchDirectories=[""]

real	0m4.646s
user	0m5.221s
sys	0m1.365s
```

`release/linux-unpacked/` (275 MB): the executable `costume-companion`, `chrome-sandbox`, `resources/app.asar` (555 KB). The asar holds exactly:

```
/app (index.desktop.html, favicon.svg, icons.svg, assets/: desktop-*.js, desktop-*.css, ghost-icon-256-*.png, tier1-*.mp3, tier2-*.mp3, accessory-*.svg)
/lib/appPath.cjs  /lib/parseProcesses.cjs  /lib/source.cjs  /lib/validate.cjs
/main.cjs  /package.json  /preload.cjs
```

(no test file, no node_modules). The packaged package.json has `"name": "costume-companion-desktop"` and no `productName`, so the installed app uses the same data folder as `npm run dev`
(`~/.config/costume-companion-desktop`): your Library, Goals and settings carry over.

Then `npm run dist` (exit 0, 56 s): `release/costume-companion-desktop_0.0.0_amd64.deb`, 100,828,076 bytes, sha256 `f28e31277146c78aed18d75725cde957bb3449cbcffd21e3d6c458e651113ca2`.

**Sandbox note:** electron-builder's bundled fpm (the tool that writes the .deb) needs `libcrypt.so.1`, which this sandbox (Amazon Linux 2023) does not have; the first `npm run dist`
failed with `ruby: error while loading shared libraries: libcrypt.so.1`. I built the .deb here with `USE_SYSTEM_FPM=true` and fpm 1.18.0 installed as a Ruby gem outside the repository.
On Linux Mint `libcrypt.so.1` is part of the base system, so `npm run dist` works as it is; you do not need that variable.

The .deb, unpacked with `ar` and `tar` (dpkg is not available here):

```
Package: costume-companion-desktop
Version: 0.0.0
License: MIT
Maintainer: Maria Tsarouchi
Installed-Size: 280687
Depends: libgtk-3-0, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0, libuuid1, libsecret-1-0
```

Files: `/opt/Costume Companion/` (the app), `/usr/share/applications/costume-companion.desktop`, `/usr/share/icons/hicolor/512x512/apps/costume-companion.png` (the ghost).
The menu entry:

```
[Desktop Entry]
Name=Costume Companion
Exec="/opt/Costume Companion/costume-companion" %U
Terminal=false
Type=Application
Icon=costume-companion
StartupWMClass=costume-companion
Categories=Utility;
```

The post-install script links `/usr/bin/costume-companion`, sets `chrome-sandbox` to setuid only if user namespaces do not work, updates the desktop database and, on Ubuntu 24 based systems,
installs an AppArmor profile for the app. The post-remove script undoes the link and the profile.

## Raw evidence

`npm run verify` (colour codes removed; the progress-dots line is collapsed, as marked). It ran before the commit, so the status section lists the uncommitted work. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M desktop/package.json
 M docs/handoff/decisions.md
 M docs/handoff/mut/README.md
 M docs/handoff/mut/run-all.sh
?? desktop/lib/package.config.test.mjs
?? docs/handoff/mut/specs/package-build.json
== git diff --stat ==
 desktop/package.json        | 30 ++++++++++++++++++++++++++++++
 docs/handoff/decisions.md   | 12 ++++++++++++
 docs/handoff/mut/README.md  |  1 +
 docs/handoff/mut/run-all.sh |  1 +
 4 files changed, 44 insertions(+)
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==

 Test Files  87 passed (87)
      Tests  1260 passed (1260)
   Start at  22:27:27
   Duration  34.79s (tests 84%, import 12%, transform 3%, worker 1%)

    Isolate  87 workers spawned · ~196ms startup each (spawn + environment, per file)
             at least ~2.24s faster with isolate: false — reuses workers across files instead of one per file
exit=0
== task ticks (core-engine) ==
29:- [x] 1. Project scaffolding
36:- [x] 2. Core types and ports
52:- [x] 4. Sessions
58:  - [x] 4.1 Property test P7: idempotence of duplicate events.
61:- [x] 5. Play totals
68:  - [x] 5.1 Property tests P4 (non-negative), P5 (union lower bound: overall >= largest per-game), P6 (midnight conservation).
71:- [x] 6. Goals
76:- [x] 7. Continuous play and breaks
79:  - [x] 7.1 Property test P3: break reset.
82:- [x] 8. Escalation
85:  - [x] 8.1 Property tests P1 (range 0..2) and P2 (monotonic within a run, no break).
88:- [x] 9. Reminders
91:  - [x] 9.1 Property test P10: at most one reminder per tier per continuous run.
94:- [x] 10. Suspend and crash recovery
97:  - [x] 10.1 Property test P9: suspend gaps never counted.
100:- [x] 11. Persistence
105:  - [x] 11.1 Property test P8: save/load round-trip.
108:- [x] 12. Engine
112:  - [x] 12.2 Engine part 2: tick, suspend, tier, reminders, outgoing events, advance (fast-forward). _Requirements: R2.2, R5.1-R5.4, R7, R8.5, R9.1-R9.5, R11.1, R11.3, R11.4_
113:  - [x] 12.3 Engine part 3: load and startup recovery, saves, subscribe, evening integration tests, final cross-check. _Requirements: R5.3, R5.4, R10.1-R10.4, R10.6, R11.1-R11.4_
114:  - [x] 12.1 Property test P11: determinism over random event sequences (same clock + seed).
119:- [x] 14. Checkpoint
== last commits ==
f82b182 verdict 04f
17c4a1c docs(handoff): report 04f, Task 4 final
5940207 docs(handoff): D24, manual results of 4d to 4f
99f41a0 docs: README line for the Show button on Linux Mint notifications; D23
464c68a verdict 04e2
```

Test count: 1255 after Task 4, 1260 now (+5 config tests).
`npm run build:web`: `WEB_EXIT=0`; `diff -r /projects/sandbox/.baseline-f7223bb/dist dist` printed nothing; `cmp` on every file printed nothing.
`git diff --stat f7223bb -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0;
`git diff -- desktop/package-lock.json | wc -l` printed 0. `release/` is git-ignored (`.gitignore:157:desktop/release`).
`bash docs/handoff/mut/run-all.sh package-build`: 13 mutants, 13 killed, `skipped 0`, real tree unchanged; `run-all.sh package-scripts`: 6 of 6 killed.

## Manual steps for you (Linux Mint, on branch electron)

Quit any running copy first (Ctrl+Q in the app): the single-instance lock is shared between the dev app and the installed one.

### Build (both steps need this)

```
git pull origin electron
npm install
cd desktop && npm install
npm run build:page
```

### Step E (5a): the unpacked app starts

```
npx electron-builder --linux --dir
./release/linux-unpacked/costume-companion
```

Expected: the window opens and shows the page with your Library (same data folder as `npm run dev`), no Demo card, no console errors (Ctrl+Shift+I). A blank window means the asar question above;
tell me and I switch to `"asar": false`. If it refuses to start with a sandbox message, send the exact text.

Quit with Ctrl+Q.

### Step F (5b): the .deb installs and starts from the menu

```
npm run dist
sudo apt install ./release/costume-companion-desktop_0.0.0_amd64.deb
```

Then:

1. Open the Mint menu and search for **Costume Companion**: it is under Accessories (category Utility), with the ghost icon. Start it from there.
2. It behaves as in Task 4: page renders, a real game starts a session, tier reminders with toast, sound (no click needed) and OS notification "Costume Companion" with the ghost icon; the
   notification's Show button brings the window back; close (X) hides; Ctrl+Q quits. A short run with Max continuous 2 minutes is enough.
3. The panel shows the ghost icon for the running window (that is the `desktopName` setting).
4. From a terminal `costume-companion` also starts it.

### Uninstall

```
sudo apt remove costume-companion-desktop
```

This removes `/opt/Costume Companion`, the menu entry, the icon, `/usr/bin/costume-companion` and the AppArmor profile. Your data stays in `~/.config/costume-companion-desktop` (shared with `npm run dev`).
To remove the data too: `rm -rf ~/.config/costume-companion-desktop`. To remove the build output: `rm -rf desktop/release` (it is git-ignored).

Tell me the result of E and F. Task 6 starts only after you say so.

## Next

The verifier is called for 05. After an APPROVE I stop.
