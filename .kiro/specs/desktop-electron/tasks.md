# Implementation Plan: desktop-electron

## Overview

A thin Electron app on its own branch, built by a builder session and checked by a
verifier session, one task at a time. After every task the builder commits, pushes
the branch electron and writes a report; the verifier writes a verdict; the builder
continues only after an APPROVE. Tasks marked STOP need the user at the keyboard
(a window, a notification, a real game, the Vercel preview).

## Notes

- Branch: electron only. The user merges to main; no session touches main.
- Allowed files: desktop/**, src/adapters/desktop/**, src/app/main.desktop.tsx,
  src/app/buildWebApp.ts (optional parameters only) or a new src/app/buildDesktopApp.ts,
  index.desktop.html, vite.config.ts (desktop mode only), eslint.config.js (ignores
  only), .gitignore, .kiro/specs/desktop-electron/**, docs/handoff/**,
  .kiro/steering/electron-branch.md, .kiro/steering/workflow.md and
  .kiro/steering/structure.md (the one-line notes already made), .kiro/agents/electron-verifier.md,
  README.md (Task 6c). In this loop the builder creates the new files itself.
- Rules in docs/handoff/BUILDER.md and VERIFIER.md, decisions in
  docs/handoff/decisions.md and the design's pre-approved table.
- Pure logic gets unit tests and mutation loops. Window, notification and real-game
  behaviour are manual STOP steps.
- The root package.json, vercel.json and the script build:web never change.
- Baseline: the test count of the branch at the start (the builder records it in
  the first report).
- Cloud sessions install with ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install in desktop/.
- Every STOP report ends with the exact commands for the user (see the block below).
- The report for every task records the credits used so far, if the session shows it.

User commands for a STOP step (Linux, in the worktree on branch electron):

    git pull origin electron
    npm install
    cd desktop && npm install && npm run build:page
    npm run dev
    (fake source) COMPANION_FAKE_PROCESSES=/tmp/fake.txt npm run dev

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1"], "dependsOn": [] },
    { "wave": 2, "tasks": ["2"], "dependsOn": ["1"] },
    { "wave": 3, "tasks": ["3"], "dependsOn": ["1", "2"] },
    { "wave": 4, "tasks": ["4"], "dependsOn": ["2", "3"] },
    { "wave": 5, "tasks": ["5"], "dependsOn": ["4"] },
    { "wave": 6, "tasks": ["6"], "dependsOn": ["4"] }
  ]
}
```

## Tasks

- [ ] 1. Isolation and build
  - a. desktop/package.json (main, scripts build:page, start, dev, dist;
       devDependencies electron and electron-builder; no other dependencies) and
       its lock file. .gitignore lines for desktop/app, desktop/release,
       desktop/node_modules. eslint.config.js ignores desktop/app and
       desktop/release. Evidence: the root package.json and vercel.json are
       unchanged (git diff), npm run verify still passes.
  - b. vite.config.ts desktop mode: input index.desktop.html, base './', outDir
       desktop/app. Evidence: the build (npm run build:page in desktop/) produces
       desktop/app/index.desktop.html with relative asset paths; build:web still
       passes and its dist output is unchanged (compare file lists and sizes).
  - c. Guard: a grep (and a test that runs it) shows no import of electron under
       the root src/.
  - _Requirements: R1, R8_

- [ ] 2. Pure logic (tests and mutations)
  - a. desktop/lib/parseProcesses.cjs: names from { comm, cmdline } entries and
       from the fake file text (R4.3, R4.4, R4.5). Tests for the cases in the design;
       mutation loop.
  - b. desktop/lib/source.cjs: read the fake file or /proc, with injected file
       reading so tests need no real /proc (R4.1, R4.2, R4.4). Tests: missing file,
       changing contents, vanishing process, the concurrency cap.
  - c. desktop/lib/validate.cjs: bridge validation, array of at most 2000
       strings of at most 256 characters, else dropped (R3.3). Tests and mutation
       loop.
  - d. src/adapters/desktop/presence.ts: the presence tracker (R5.2, R5.3, R5.4).
       Tests (start, one miss, two misses, reset, removal, case and .exe, game
       without executable) and mutation loop.
  - _Requirements: R3, R4, R5_

- [ ] 3. The window
  - a. desktop/main.cjs: the privileged app scheme and handler (paths outside
       desktop/app get 404), the BrowserWindow options (R2.2, R2.6), navigation and
       new-window handlers, permission handler, single instance lock, hide on close
       and the quit flag (R2.7), the 5 second polling and the processes channel
       (R2, R4.1). Evidence by grep for each option and handler.
  - b. desktop/preload.cjs: the one function subscribeProcesses with the
       validation from 2c (R3.1, R3.2). Evidence by grep: one exposed function.
  - c. index.desktop.html: the content security policy meta tag (R2.5).
  - d. STOP (manual A): the user runs the desktop build and the app (the dev script).
       Expected: the window opens, no console or CSP errors, and in the devtools
       typeof window.desktopBridge.subscribeProcesses is "function". The page
       itself stays blank until Task 4c, because main.desktop.tsx is still empty.
       Also check: close the window and relaunch (the window comes back), Ctrl+Q quits.
  - _Requirements: R2, R3, R8_

- [ ] 4. The page side
  - a. src/adapters/desktop/bridge.d.ts and desktopProcessWatcher.ts: the
       ProcessWatcher port on top of the tracker, with a fake bridge in tests (R5.1).
       When the bridge is missing it does nothing.
  - b. src/adapters/desktop/osNotifier.ts: the title and body builder (tierName),
       the window-not-focused rule, permission handling, onclick window.focus,
       optional close when the toast is resolved (R6). Tests.
  - c. The desktop composition and main.desktop.tsx: the desktop watcher,
       capabilities { demoControls: false, realProcessDetection: true }, no seeded
       demo game, no demo object, the osNotifier around the notifier, the same
       audio unlock (R7). Test of the capabilities. Read buildWebApp.ts first and
       choose between optional parameters on buildWebApp and a buildDesktopApp
       (smaller change wins; web defaults stay identical; say which in the report).
  - d. STOP (manual B, the fake source): the user starts the app with
       COMPANION_FAKE_PROCESSES pointing at a file. The page renders, the Demo
       controls card is hidden. Adding a library game's executable name starts its
       session; removing it for two polls stops it.
  - e. STOP (manual C, notifications): Max continuous set to 2 minutes, the window
       not focused, then closed (hidden). An operating-system notification appears;
       clicking it shows the window with the toast waiting (R6, R11.5). If the
       window does not come forward, the builder adds showWindow() as the design
       allows, and the step is repeated.
  - f. STOP (manual D, a real game): the user adds a real game by its process name,
       runs it, and reaches tier 1 with a notification (R11.2). Quit and restart
       keeps the Library and goals (R11.3).
  - _Requirements: R5, R6, R7, R11_

- [ ] 5. Packaging (optional, one hour)
  - a. electron-builder config in desktop/package.json; npm run dist with the dir
       target first. STOP (manual E): the unpacked app starts.
  - b. The .deb. STOP (manual F): installs with apt, starts from the application
       menu, behaves as in Task 4.
  - c. Stop after one hour. Record the outcome in docs/handoff/decisions.md.
  - _Requirements: R9_

- [ ] 6. Final checks and merge preparation
  - a. npm run verify and npm run build:web pass on the branch; the greps for
       electron under src/, contextIsolation, nodeIntegration and the exposed
       functions pass; root package.json and vercel.json are unchanged.
  - b. STOP (manual G): the Vercel preview of the branch loads, Run demo works,
       ELECTRON_SKIP_BINARY_DOWNLOAD is set in the project.
  - c. README: a short desktop section (how to build and run, the fake source, the
       known limits: Linux only, starts when launched, no tray).
  - d. A final report listing every changed file against the allowed list. The user
       reviews and merges to main by hand. The builder never merges.
  - _Requirements: R1, R10, R11_
