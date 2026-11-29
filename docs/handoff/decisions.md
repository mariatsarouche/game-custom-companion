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
