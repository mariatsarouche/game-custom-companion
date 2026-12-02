# Design Document: desktop-electron

## Overview

An Electron window loads the same page as the web build, from disk, through a small
custom protocol. The main process reads the list of running processes and sends the
names to the page. A page-side adapter turns names into game started and stopped
events. Reminders also appear as operating-system notifications. Everything
Electron-specific lives in desktop/, outside the root TypeScript project, so the web
build and the live demo cannot be affected.

Facts checked against the code at branch start (commit 372d181):
- The port is ProcessWatcher { subscribe(listener) => unsubscribe; setGames(games) }
  with signals { type: 'GameStarted' | 'GameStopped', gameId, at }.
- Platform.capabilities is { realProcessDetection, demoControls }; Platform.demo is
  optional; App reads platform.capabilities.demoControls.
- buildWebApp(deps) creates its own web watcher, demo controls, demo clock and the
  notifier chain (createToastNotifier inside createThemeRuntime). It has no way to
  inject a watcher, capabilities or a notifier wrapper yet.
- main.desktop.tsx is an empty stub. index.desktop.html loads it.
- vite.config.ts: mode web builds only the web entry; any other mode builds both.
- Game has an optional executable field. tierName(tier) is in src/ui/format.ts.

## Layout

desktop/
- package.json: name, main (main.cjs), scripts (build:page, start, dev, dist),
  devDependencies (electron, electron-builder), the electron-builder config.
- package-lock.json: committed.
- main.cjs: the window, the custom protocol, the polling, the IPC.
- preload.cjs: the desktopBridge.
- lib/parseProcesses.cjs: pure functions (names from /proc entries, names from the
  fake file text).
- lib/source.cjs: reads /proc or the fake file and returns names.
- lib/validate.cjs: the bridge message validation (pure).
- lib/*.test.*: tests, run by the root Vitest (its default include covers them;
  node_modules is excluded). The builder checks that Vitest picks them up.
- app/: the built page (git-ignored). release/: build output (git-ignored).

Root additions:
- src/adapters/desktop/presence.ts: the pure presence tracker.
- src/adapters/desktop/desktopProcessWatcher.ts: the port implementation.
- src/adapters/desktop/osNotifier.ts: wraps the themed notifier.
- src/adapters/desktop/bridge.d.ts: declares window.desktopBridge (no electron import).
- src/app/main.desktop.tsx: the desktop entry (replaces the empty stub).
- Edits: the desktop mode of vite.config.ts; eslint.config.js ignores for desktop/app
  and desktop/release; .gitignore lines; optional parameters on buildWebApp
  (processWatcher, capabilities, wrapNotifier, skip demo) or a new buildDesktopApp.ts.
  The builder reads buildWebApp.ts and picks the option that changes fewer lines and
  keeps the web defaults identical. On desktop no demo object is created (Platform.demo
  is optional); createDemoControls needs the web watcher and is not used.

## Main process (desktop/main.cjs)

- Register a privileged scheme app (standard, secure, supportFetchAPI) before the
  app is ready. After ready, protocol.handle('app', ...) maps app://companion/<path>
  to a file inside desktop/app/ with net.fetch(pathToFileURL(...)). Any path that
  resolves outside desktop/app/, and any path that is not a regular file (a directory,
  a missing file), gets a 404 (D13).
- Create one BrowserWindow, 1280 by 800, loading app://companion/index.desktop.html.
  Options: contextIsolation true, nodeIntegration false, sandbox true, the preload
  script, backgroundThrottling false. The dev script adds --no-sandbox; nothing else does.
- Close handling: the window's close event is intercepted. Unless the app is quitting,
  the window is hidden instead of destroyed. The default application menu's Quit
  item and Ctrl+Q set the quitting flag (before-quit). A second launch (single
  instance lock, second-instance event) shows and focuses the hidden window.
- Navigation (R2.3, D13, D16): will-navigate allows the app origin; an http or https target is
  prevented and opened with shell.openExternal; anything else is prevented. will-redirect and
  will-frame-navigate (subframes only; the main frame is covered by will-navigate) prevent
  everything that is not the app origin and open nothing. The window-open
  handler denies every new window and opens http and https links in the default
  browser.
- The permission handler grants only notifications and denies everything else.
- A content security policy is set on the page (meta tag in index.desktop.html), nine
  directives (D13): default-src self; script-src self; style-src self and inline
  (React inline styles); img-src self and data; media-src self, data and blob;
  connect-src self, data and blob; base-uri none; form-action none; object-src none.
- Polling: every 5 seconds call source.read() and send the names to the window on
  the channel processes. Send the latest list once when the page subscribes.

## Process source (desktop/lib)

parseProcesses is pure. Input: an array of { comm, cmdline } strings. Output: a
deduplicated array of names.
- comm trimmed.
- cmdline split on NUL; the base name of the first argument (split on / and \).
- the base name of every argument whose lower-case form ends in .exe.
- empty strings are dropped.

parseFake(text): one name per line, trimmed, blank and # lines dropped.

source.read():
- If COMPANION_FAKE_PROCESSES is set, read that file (a missing file means an empty
  list) and return parseFake of its text.
- Otherwise list the numeric folders of /proc, read comm and cmdline of each with
  errors ignored (a process can vanish), and return parseProcesses of the results.
  Reads are done in parallel with a cap of 64 at a time.

## Preload bridge (desktop/preload.cjs)

Through contextBridge, expose exactly desktopBridge.subscribeProcesses(callback).
- It registers an ipcRenderer listener on processes and sends one subscribe message
  so the main process replies with the latest list.
- Each message is validated (lib/validate.cjs): an array of at most 2000 strings,
  each at most 256 characters. Anything else is dropped.
- It returns a function that removes the listener.

No other function is exposed. The one allowed addition is showWindow() (an empty
message; main shows and focuses the window). It is built only if manual step C shows
that clicking the notification does not bring the hidden window forward (see the
pre-approved table). Manual step C showed exactly that (4e item 4), so it is built (D22):
showWindow() sends an empty window:show message; the main process accepts it only from
a frame of the app origin and only without data, then restores the window if
minimised, shows it and focuses it.

## The page side

presence.ts is a pure tracker. createPresenceTracker(missingLimit = 2) has
update(names, games) returning { started, stopped } id lists.
- Names and executables are normalised: lower case, trailing .exe removed.
- A game with a matching name that is not running becomes started.
- A running game whose name is missing for missingLimit consecutive updates becomes
  stopped. A reappearing name resets the counter.
- A game removed from the Library while running is stopped at the next update.

desktopProcessWatcher.ts implements the existing ProcessWatcher port on top of the
tracker. setGames keeps the current Library; each list from
window.desktopBridge.subscribeProcesses is run through the tracker and the signals
are emitted with the clock's now(). When the bridge is missing it does nothing.

osNotifier.ts wraps the themed notifier. After the inner notifier runs (the in-page
toast), when the window is not focused (document.hasFocus() is false) and the
permission is granted, it creates a Notification with the title "Costume Companion",
the line as the body and the 256 px ghost PNG (src/adapters/desktop/ghost-icon-256.png,
rendered from src/ui/ghost/ghost.svg) as the icon (D21), and sets onclick to window.focus() (and showWindow() if that
function exists). It requests permission once on start. Permission denied or any
error means toast only. Muted and notifications disabled are handled before this
point (sound rules and the engine).

Composition: the desktop entry builds the app with the desktop watcher,
capabilities { demoControls: false, realProcessDetection: true }, no seeded demo
game, no demo object, and the osNotifier around the notifier. Everything else
(engine, storage, clock, themes, sound) is the web code. The first-gesture audio
unlock is the same.

## Build and scripts

- vite.config.ts desktop mode: input index.desktop.html, base './', outDir
  desktop/app, emptyOutDir true. The web mode and the default mode stay exactly as
  they are.
- desktop/package.json scripts: build:page ("cd .. && vite build --mode desktop"),
  start ("electron ."), dev ("electron . --no-sandbox", COMPANION_FAKE_PROCESSES
  allowed), dist ("electron-builder --linux deb"; the builder tries --dir first).
- The root package.json gets no new script.
- The packaged files: main.cjs, preload.cjs, lib/, app/.
- .gitignore: desktop/app, desktop/release, desktop/node_modules.
- The Vercel project sets ELECTRON_SKIP_BINARY_DOWNLOAD=1 as a second guard (the
  user sets it).
- In a cloud session, install with ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install in
  desktop/; the tests are pure and need no Electron binary.

## Testing

No window can be opened in the cloud sessions, so tests cover pure logic:
- parseProcesses: comm only, a long cmdline, Wine paths with backslashes, an .exe
  argument, duplicates, empty input, odd characters.
- parseFake: blank lines, comments, whitespace, mixed case.
- source.read with the fake file: missing file, empty file, changing contents.
- bridge validation: wrong types, too long, too many.
- presence tracker: start on first sight, one missing poll keeps running, two
  missing polls stop, reappearing resets, a removed game stops, case and .exe.
- osNotifier title and body builder, the unfocused-only rule, and the
  permission-denied path.
- Mutation loops on the three pure functions: parseProcesses, the presence tracker
  and the bridge validation.

Grep checks: no electron import under src/, contextIsolation true, nodeIntegration
false, one exposed function (two if showWindow was approved and built).

Not tested automatically: the window, the notification, a real game. These are the
manual stop points.

## Error handling

- A process that disappears while /proc is read is skipped.
- A bad message from the main process is dropped silently.
- The fake file missing means no processes.
- A notification failure never blocks the in-page toast.
- If the bridge is missing, the page runs as a plain app with no detection.

## Pre-approved decisions

The builder and verifier may rely on these without asking.

| Decision | Value |
|---|---|
| Poll interval | 5 seconds |
| Stop rule | missing for 2 polls |
| Names | comm, first argument base name, every .exe argument base name |
| Fake source | COMPANION_FAKE_PROCESSES, part of the product code |
| Custom protocol | app://companion, privileged, served from desktop/app |
| Window | 1280 by 800, single instance, close hides, backgroundThrottling false |
| Notifications | In-page toast always. OS notification only when the window is not focused. Click focuses the window. Closing the OS notification when its toast is resolved is optional. Start at login and tray are out of scope |
| Main process language | plain CommonJS (.cjs), no TypeScript in desktop/ |
| Dependencies | electron and electron-builder as devDependencies in desktop/ only |
| Scripts | all in desktop/package.json; the root package.json is not changed |
| Sandbox | on; --no-sandbox only in the dev script |
| Packaging | --dir first; .deb optional, stop after one hour |
| Notification click | window.focus(). If manual step C shows the hidden window does not come forward, the builder adds showWindow() (empty message, main shows and focuses) without asking, and says so in the report |

## Stops for the user

The full list is in .kiro/steering/electron-branch.md. In short: every manual step,
a decision not in the table above, a change to a security setting, a dependency or a
file outside the allowed list, a spec conflict, a failing verify, a mutation that
passes, and two failed REDOs on one task.
