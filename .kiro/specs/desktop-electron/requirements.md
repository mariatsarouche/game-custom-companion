# Requirements Document: desktop-electron

## Introduction

This spec adds a thin desktop app to Costume Companion. An Electron window loads the
same page as the web build. The page runs the same engine, with three differences:
the main process reports the games that are really running, reminders also appear as
operating-system notifications, and the demo controls are hidden.

It builds on ghost-ui-and-glass (tag ghost-v1 or ui-final). The engine, the ports
and the web build do not change. All work happens on the branch electron. The
live web demo must be unaffected. The user, not the builder or verifier, merges to main.

## Glossary

- Desktop app: the Electron window plus its main process.
- Main process: the Electron process that owns the window and reads the process list.
- Preload bridge: the small script that gives the page a safe object, desktopBridge.
- Process source: where the list of running process names comes from: the real one
  (read from /proc) or the fake one (a text file).
- Watcher: the page-side adapter that turns process names into game started and game
  stopped events.
- desktop/: the separate folder with its own package.json for everything Electron.
- Check: how a requirement is verified. "auto" is a Vitest test, a grep or a build
  listed in a task; "manual" is a STOP step in the tasks.

## Scope

In: R1 to R11. Out: Windows and macOS builds, a tray icon, start at login,
auto-update, code signing, any change to the engine or the web build.

## Requirements

### R1: The web build is not affected

1. THE SYSTEM SHALL keep every Electron dependency and file in desktop/. The root
   package.json, vercel.json and the script build:web do not change.
2. THE SYSTEM SHALL contain no import of electron anywhere under the root src/.
   The page talks to the main process only through window.desktopBridge, typed by a
   local declaration in src/.
3. THE SYSTEM SHALL pass npm run verify and npm run build:web on the branch, with
   the same results as main for the web build.
4. THE SYSTEM SHALL change root files only by adding new files, plus the small edits
   named in the tasks: src/app/main.desktop.tsx, the desktop mode of vite.config.ts,
   optional parameters on buildWebApp (or a new buildDesktopApp), eslint.config.js
   ignores, .gitignore lines, and the steering files named in the tasks.

Check: auto (grep for electron under src/, git diff of the root package.json, the
build, verify).

### R2: The window

1. THE SYSTEM SHALL open one window that loads the desktop build of the page from
   disk. It has no remote content.
2. THE SYSTEM SHALL create the window with contextIsolation on, nodeIntegration off
   and a preload script. The sandbox stays on, except with the dev flag in R8.
3. THE SYSTEM SHALL block navigation away from the app and deny new windows. Links
   open in the default browser.
4. THE SYSTEM SHALL deny every permission request except notifications.
5. THE SYSTEM SHALL set a content security policy in the desktop page.
6. THE SYSTEM SHALL disable background throttling for the window, so the engine
   keeps ticking when the window is minimised or hidden.
7. WHEN the user closes the window, THE SYSTEM SHALL hide it and keep running and
   tracking. Launching the app again SHALL show the window. The application menu
   and Ctrl+Q quit the app.

Check: auto (grep of the window options and handlers); manual.

### R3: The preload bridge

1. THE SYSTEM SHALL expose exactly one object, desktopBridge, with one function:
   subscribeProcesses(callback), which returns an unsubscribe function. A second
   function, showWindow(), is allowed only under the condition in the design's
   pre-approved table (the notification click does not bring the window forward).
2. THE SYSTEM SHALL deliver to the callback only an array of strings (process names).
   The main process sends nothing else to the page, and the page can send nothing to
   the main process except the subscription (and an empty showWindow message, if it
   exists).
3. WHEN a message from the main process is not an array of strings, THE SYSTEM
   SHALL drop it.

Check: auto (a unit test of the validation); grep of the preload file.

### R4: The process source

1. THE SYSTEM SHALL poll the process list every 5 seconds in the main process.
2. THE SYSTEM SHALL read the real list from /proc: for each numeric folder, the comm
   file and the cmdline file. It tolerates processes that vanish while it reads.
3. THE SYSTEM SHALL report, for each process, the base name of the first cmdline
   argument, the comm value, and the base name of every cmdline argument that ends
   in .exe (any case). This catches games run through Wine or Steam, and names
   that comm cuts to 15 characters.
4. WHEN the environment variable COMPANION_FAKE_PROCESSES names a file, THE SYSTEM
   SHALL read the names from that file (one per line) on every poll, instead of /proc.
5. THE SYSTEM SHALL implement the parsing as a pure function from file contents to
   names, with tests.

Check: auto (parser tests, the fake source test); manual with a real game.

### R5: The desktop watcher

1. THE SYSTEM SHALL provide a ProcessWatcher adapter for the page that implements
   the existing port (subscribe, setGames) and is used with capabilities
   realProcessDetection true.
2. THE SYSTEM SHALL match a Library game when its executable equals a reported name,
   ignoring case and a trailing .exe. Games without an executable never match.
3. WHEN a matching name appears, THE SYSTEM SHALL start the game's session. WHEN it
   is missing for two polls in a row, THE SYSTEM SHALL stop it.
4. THE SYSTEM SHALL handle changes to the Library while running.

Check: auto (tests of the matcher and the two-poll rule); manual.

### R6: Notifications

1. WHEN a reminder is issued, THE SYSTEM SHALL always show the in-page toast.
2. WHEN a reminder is issued and the window is not focused (hidden, minimised or in
   the background), THE SYSTEM SHALL also show an operating-system notification whose
   title is the app name, "Costume Companion" (D21; the toast keeps the tier name),
   whose icon is the plain ghost, and whose body is the reminder line. WHEN the window
   is focused, only the toast shows.
3. WHEN the user clicks the notification, THE SYSTEM SHALL show and focus the window.
4. WHEN Muted or Notifications enabled is off, THE SYSTEM SHALL follow the same rules
   as the web build. The engine issues no reminders when notifications are disabled.
5. WHEN the notification permission is denied or a notification fails, THE SYSTEM
   SHALL show only the in-page toast.
6. Closing the operating-system notification does not remove the toast. Closing the
   operating-system notification when its toast is resolved is optional.

Check: auto (a test of the title and body builder and the focus rule); manual.

### R7: What differs from the web app

1. THE SYSTEM SHALL hide the Demo controls card and the seeded demodemo game on the
   desktop (capabilities.demoControls is false; no demo object is created).
2. THE SYSTEM SHALL use the same storage, clock and engine as the web build.

Check: auto (a test of the capabilities); manual.

### R8: Running and building

1. THE SYSTEM SHALL provide scripts, all in desktop/package.json, to build the
   desktop page (build:page), to run the app (start) and to run it in development
   (dev). Only the development script passes --no-sandbox.
2. THE SYSTEM SHALL build the desktop page with relative paths, so it loads from disk.

Check: auto (the build and a grep of the scripts); manual.

### R9: Packaging (optional)

1. THE SYSTEM SHALL first produce an unpacked app with electron-builder (--dir),
   then optionally a .deb, configured in desktop/package.json, with the build output
   ignored by git. This is an exception to the scope file's "dev build only" line,
   recorded in docs/handoff/decisions.md.
2. WHEN installed, THE SYSTEM SHALL start from the application menu and behave as
   in R2 to R7.

Check: manual. Skipped if it takes more than one hour; the app then runs with the
start script.

### R10: Safety of the work

1. THE SYSTEM SHALL do all work on the branch electron. No push, tag or merge touches
   main. Only the user merges to main.
2. THE SYSTEM SHALL touch only the allowed files in the steering rule. Any other file
   needs approval.
3. THE SYSTEM SHALL stop and wait for the user on the conditions listed in the
   steering rule electron-branch.md.

Check: process (the handoff reports and verdicts).

### R11: Manual checks

1. On the author's Linux desktop: the window opens and shows the page; the Demo
   controls card is hidden; with the fake source, adding a name to the file starts
   the session and removing it for two polls stops it.
2. With a real game and Max continuous set to 2 minutes, a real session reaches tier
   1 and an operating-system notification appears; clicking it shows the window.
3. Quitting and restarting keeps the Library and the goals. There are no console
   errors.
4. The web build is unchanged: build:web passes and the Vercel preview of the branch
   loads and runs Run demo.
5. With the window closed (hidden), a game started through the fake source with Max
   continuous set to 2 minutes still produces an operating-system notification;
   clicking it shows the window with the toast waiting.

Check: manual.
