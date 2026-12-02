# Decisions

The design's pre-approved table applies. Add the user's answers below, newest last,
with the date.

## Planner defaults (2026-11-29). The user may override before Task 1.

- D1. The builder commits and pushes only branch electron, at each report. The
  verifier commits and pushes only its verdict file. Reason: the two sessions run in
  separate cloud sandboxes and share files only through the branch. Main is never
  touched; the user merges by hand.
- D2. The verdict is a file written by the verifier agent (.kiro/agents/electron-verifier.md).
- D3. showWindow() is pre-approved as a fallback (see the design table).
- D4. All scripts live in desktop/package.json; the root package.json is not changed.
- D5. Two REDOs on one task stop. (The credit stop at 400 credits was withdrawn on 2026-11-29: credits are
  not tracked any more.)
- D6. Folder names: desktop/ and src/adapters/desktop/ (structure.md said electron/;
  a note was added there).
- D7. Scope exception: an unpacked app first, then an optional .deb (scope.md said
  installable .deb is out of scope; the .deb stays optional, one hour).
- D8. Schedule: the code freeze is Thursday Dec 3, 2026, 12:00 EET; later fixes are bug fixes
  only. (Corrected on 2026-12-01, see D30. The first text said the Electron work freezes Tuesday
  night, Dec 1, following scope.md's freeze of Dec 2 and .deb gate of Dec 1.)

## User answers

Recorded 2026-11-29, newest last.

- D9 (2026-11-29). The validation in the preload is inlined in desktop/preload.cjs, because a
  sandboxed preload can only require 'electron' and cannot load local files. The sandbox stays
  on. desktop/lib/validate.cjs stays the tested source, and a parity test compares the function
  text in preload.cjs with it, so the two copies cannot drift.
- D10 (2026-11-29). A mutant caught by the verifier is a REDO, not a stop. A surviving mutant in
  the builder's own report is still a stop (an equivalent mutant with correct reasoning is not a
  survivor).
- D11 (2026-11-29). The custom agent electron-verifier is not in the Kiro Web registry. The
  verifier sub-agent is general-task-execution, run with the rules of
  .kiro/agents/electron-verifier.md.
- D12 (2026-11-29). Never overwrite an existing verdict file. If NN-verdict.md already exists,
  stop and tell the user.
- D13 (2026-11-29). Approved by the user after verdict 03b: keep desktop/lib/appPath.cjs as its own
  helper; D10 keeps its wording. Hardening, a security change approved by the user: the CSP gets
  base-uri 'none', form-action 'none' and object-src 'none' (nine directives; the design listed six);
  will-redirect and will-frame-navigate are blocked the same way as will-navigate; the app://
  handler answers 404 for directories.
- D14 (2026-11-29). Pre-approved by the user: if step 3d check 5 fails (Ctrl+Q does not quit), the
  builder adds a minimal application menu with a quit item, accelerator CommandOrControl+Q, without
  asking.
- D15 (2026-11-29). Answers after verdict 03c: the "audit items" are the independent audit in
  docs/handoff/audit-01.md (written at aa3373a, committed unchanged). The original verdict 01
  (8afe5bf) is kept as docs/handoff/01-verdict-original.md next to the current file. design.md
  is updated to the nine CSP directives (D13), with the navigation and directory-404 changes of
  D13. Credit tracking is withdrawn: no credits line in reports or verdicts, the credit stop
  is deleted from electron-branch.md, design.md, VERIFIER.md (rule 10 now covers raw verify
  output) and BUILDER.md, and the credits log is deleted (D5 keeps the two-REDO stop). The
  verifier prompt requires the rules 10 to 16 of docs/handoff/VERIFIER.md. preload.cjs does not
  expose showWindow (confirmed by grep); it may exist only after manual step C fails.
- D16 (2026-11-30). Manual step 3d passed: the window opens blank, no console or CSP errors, typeof
  window.desktopBridge.subscribeProcesses is "function", close hides and a second launch shows the
  window and exits at once, Ctrl+Q quits (so the D14 menu is not built). The default menu shows File,
  Edit, View and Window. R2.3 refinement by the user: in will-navigate an http or https target is
  prevented and opened with shell.openExternal, the app origin is allowed, anything else is blocked.
  The mutation scripts (not outputs) are committed under docs/handoff/mut/ so audits can re-run
  them; verifier drafts go in the OS temp folder only.
- D17 (2026-11-30). "main merged": the merge commit is 635cc6f (main merged into electron). The new
  baseline is the merge commit: `npm ci`, `npm run verify` (1139 tests in 80 files) and
  `npm run build:web` on 635cc6f. The web dist on electron must be byte-identical to a build of
  main's tip before the merge, 99d538c (checked with `git archive 99d538c` outside the repo, `diff -r`
  and `cmp`). That replaces the 372d181 comparison. It means a change to any file the web entry
  imports (src/ui, src/ports, src/core, src/app/buildWebApp.ts) is not allowed without the user's word,
  because it would change the web bundle.
- D18 (2026-11-30). Audit-03 follow-ups (the audit text itself did not arrive and is not committed
  yet). (1) Mutation scripts never edit the real working tree: run-all.sh and in-copy.sh run in a
  throw-away copy, and mutate.cjs refuses to run where a .git entry exists. (2) A behaviour test
  covers `http:example.com` (no slashes): blocked, not opened. (3) The baseline is "the main tip the
  user names at each merge", not a tag (BUILDER.md, VERIFIER.md, electron-branch.md); the current
  one is D17. (4) The duplicate mutant name in csp.json is fixed.
- D19 (2026-11-30). Second "main merged": merge commit fa261fd, main tip f7223bb. New baseline: 1225
  tests in 83 files (the user's count agrees); the web dist is byte-identical to a build of f7223bb;
  raw evidence in docs/handoff/baseline-fa261fd.md. The verifier compares against f7223bb from now on
  (VERIFIER.md rule 13). inpageToasts is on for every target (the user's App.tsx change), so Task 4c
  has the toast space without a desktop change.
- D20 (2026-11-30). Mutation scripts, option B of verdict 04y: only the README and comment wording was
  corrected (signal handlers do not run in the middle of a run; an interrupted vitest child can count as a
  false kill with a "?" in the Tests column). No more code changes to the mutation scripts; they run
  only in a throw-away copy. Option A on N9 (two tests) was accepted by the user. audit-02 and
  audit-03 will not be sent and are skipped.
- D21 (2026-12-01). Item 6 of 4d (no tier sound): cause found by the user's check C (no click, silent;
  one click, sound). Fix from the desktop side only: buildDesktopApp unlocks the sound at start (the
  same unlock as before; the first-gesture listeners in main.desktop.tsx stay as the fallback);
  desktop/main.cjs pins webPreferences.autoplayPolicy 'no-user-gesture-required'; in-app warnings go
  to console.warn through a desktop-side helper (src/adapters/desktop/consoleWarnings.ts). No change to
  src/adapters/web or src/ui; webSoundPlayer.ts unchanged; the web dist stays byte-identical. Item 8:
  the OS notification title is "Costume Companion" (Mint does not show the app name), body unchanged;
  R6.2 and the design are updated to match. Item 8b: the notification icon is the plain ghost, rendered
  from src/ui/ghost/ghost.svg (viewBox cropped to the drawing and made square: "2.8 60.7 203.5 203.5") with
  npx @resvg/resvg-js-cli at 256 px (src/adapters/desktop/ghost-icon-256.png) and 512 px
  (desktop/build/icon.png, electron-builder's default Linux icon path, for Task 5). Only the PNGs are
  committed. The run-all.sh line for the zod spec stays (the user's word); one more line for the
  consoleWarnings spec follows the same pattern.
- D22 (2026-12-01). 4e item 4 failed: clicking the OS notification did not bring the hidden window
  back. The design's pre-approved fallback is applied: the preload exposes a second function,
  desktopBridge.showWindow(), which sends an empty window:show message (anything the page passes is
  ignored). desktop/main.cjs accepts it only from a frame of the app origin and only without data
  (the same sender check as the subscription), then restores the window if minimised, shows it and
  focuses it (the existing showWindow used for a second launch). The notification click calls
  window.focus() first, as before, then the bridge's showWindow; each in its own try. The icon test
  now compares with the URL Vite gives for the file, so a hard-coded path fails (verifier 04z2 O6).
  tasks.md 4b text updated to match D21. 4e results so far: check C retest pass, item 1 pass (title,
  sound, ghost icon), item 3 pass, item 4 fail (this fix), items 2 and 5 not tested yet.
- D23 (2026-12-01). 4e item 4 retest: PASS through the notification's "Show" button (the window
  comes back in front and focused). Clicking the notification body only closes the popup; that is
  Cinnamon's behaviour and needs no fix. At the user's request README.md gets one line: "On Linux
  Mint, press Show on the notification to bring the window back." (README.md was on the allowed list
  for Task 6c only; this line is the user's explicit instruction.) 4e items 2 (focused, toast only)
  and 5 (Issues panel, no eval report) are still not tested.
- D24 (2026-12-01). Manual steps, all PASS (the user's run): 4d check 2 (fake source: session in about
  5 s, idle about 10 s after emptying the file); 4e item 2 (focused: toast and sound, no OS
  notification; the first try had the terminal focused, redone with a delayed echo and a click in the
  page); 4e item 5 (Issues panel: "No issues detected"); 4f with the real game "kiss" (session start,
  tier 1 and tier 2 with toast, sound and OS notification, idle after quitting the game; Ctrl+Q leaves
  no process; a restart keeps the Library, Goals, Notifications and Costume). Extra: midnight rollover,
  today reset to 0 and the week kept yesterday's minutes. No console errors, no [Costume Companion]
  warning lines. With 4e item 4 (D23) and 4d (D19 to D21), every manual step of Task 4 has passed.
- D25 (2026-12-01). Task 5 (packaging, 1-hour cap; started 22:15 UTC, built by 22:27). The electron-builder
  config is in desktop/package.json ("build" field): productName "Costume Companion", executableName
  costume-companion, output release/ (git-ignored), resources build/ (icon.png, the 512 px ghost),
  files main.cjs, preload.cjs, lib/**/*.cjs (no tests), app/**/*, package.json; default asar; Linux
  target deb, category Utility, maintainer Maria Tsarouchi; top-level license MIT, homepage, and
  desktopName costume-companion.desktop with linux.syncDesktopName (electron-builder warned that
  without it the panel may not link the window to the menu entry). No dependency added or changed.
  `npx electron-builder --linux --dir` ran first (release/linux-unpacked), then `npm run dist` (the .deb).
  In the cloud sandbox the bundled fpm needs libcrypt.so.1, which Amazon Linux 2023 does not have, so the
  .deb was built here with USE_SYSTEM_FPM=true and fpm 1.18.0 installed as a gem outside the repo (sandbox
  only; on Linux Mint the bundled fpm works and no env var is needed). Not run here: the app itself (no GTK),
  so the manual steps E and F decide.
- D26 (2026-12-01). Added to the 4e results: item 4 with the window minimised (not closed) also
  PASS, through the notification's Show button. The user's message repeated the results of D24;
  verdict 04f (Task 4) and verdict 05 (Task 5 config and builds) already existed, so no new verdict
  or build was made. Steps E and F of Task 5 are still the user's.
- D27 (2026-12-01). Task 5 manual steps, the user's run: E PASS (the unpacked app renders with the
  user's Library, no console errors). F PASS: the .deb installs with sudo apt install; the Mint menu
  shows Costume Companion under Accessories with the ghost icon; a real run with "kiss" gives the toast,
  the sound without a click and the OS notification, and Show brings the window back; X hides, Ctrl+Q
  quits; the panel shows the ghost icon; `costume-companion` from a terminal starts it. Task 5 is done.
  Next: the user merges main into electron and sends the new main tip, which becomes the baseline for
  the byte-identical web dist check. Task 6 adds the desktop package version 1.0.0 (desktop/package.json,
  so the .deb is costume-companion-desktop_1.0.0_amd64.deb), with a test.
- D28 (2026-12-01). Third merge of main into electron: merge commit ed8415d, main tip 25a61b7 (D-29 to
  D-35 and the Prism and Xmas sound files). New baseline: 1297 tests in 87 files; the web dist is
  byte-identical to a build of 25a61b7; raw evidence in docs/handoff/baseline-ed8415d.md. VERIFIER.md
  rule 13 now names 25a61b7.
- D29 (2026-12-01). Task 6: the desktop package version is 1.0.0 (desktop/package.json; desktop/package-lock.json
  follows with its own name, version and licence fields, no dependency change), so the .deb is
  costume-companion-desktop_1.0.0_amd64.deb (built and inspected in the sandbox). README gets the desktop
  section of 6c (build and run, the .deb, process names, the fake source, the known limits) and the D23
  line moves into its known limits. 6d lists every file the branch changes against main 25a61b7; two
  files are outside the written list and were accepted earlier: src/app/buildDesktopApp.test.ts (the test of
  the new composition) and docs/asset-licenses.md (the icon rows the user asked for).
- D30 (2026-12-01). Task 6b: Vercel previews of the builder's commits are blocked (the commit author is
  not on the Vercel team). The user accepts as 6b evidence that the web dist on electron is
  byte-identical to main 25a61b7, which is live. ELECTRON_SKIP_BINARY_DOWNLOAD=1 is set for Preview and
  Production in the Vercel project (the user's word; whether it was already set or added now was not
  stated). Task 6e: electron-branch.md inclusion is set to manual (the branch rules no longer load in
  every session once electron is merged), and D8 is corrected to the code freeze of Thu Dec 3, 12:00
  EET. .kiro/steering/scope.md still says Dec 2; it is outside the allowed list and was not changed.
