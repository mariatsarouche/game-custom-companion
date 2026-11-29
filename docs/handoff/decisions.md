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
- D5. Credit stop at 400 credits used on this branch. Two REDOs on one task also stop.
- D6. Folder names: desktop/ and src/adapters/desktop/ (structure.md said electron/;
  a note was added there).
- D7. Scope exception: an unpacked app first, then an optional .deb (scope.md said
  installable .deb is out of scope; the .deb stays optional, one hour).
- D8. Schedule: scope.md says freeze Dec 2 and the .deb gate Dec 1. The Electron
  work freezes Tuesday night, Dec 1; later fixes are bug fixes only.

## Credits log

| Point | Credits used (total) |
|---|---|
| Before Task 1 | |
| After Task 1 | |
| After Task 2 | |
| After Task 3 | |
| After Task 4 | |

## User answers

(none yet)
