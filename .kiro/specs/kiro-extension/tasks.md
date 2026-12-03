# Tasks: Costume Companion extension
## Overview
Extension tasks for Costume Companion, built on the branch `extension`. Tasks run in order, one at a time.
## Notes

Verification protocol: after each task a general-task-execution sub-agent verifies it
read-only and writes `docs/handoff-ext/NN-verdict.md` (NN = task number, never overwritten;
a second verdict for the same task is `NN-verdict-2.md`). Verdict PASS or REDO. Two REDOs on
## Task Dependency Graph
```json
{
  "waves": [
    { "wave": 1, "tasks": ["1"], "dependsOn": [] },
    { "wave": 2, "tasks": ["2"], "dependsOn": ["1"] },
    { "wave": 3, "tasks": ["3"], "dependsOn": ["2"] },
    { "wave": 4, "tasks": ["4"], "dependsOn": ["3"] },
    { "wave": 5, "tasks": ["5"], "dependsOn": ["4"] },
    { "wave": 6, "tasks": ["6"], "dependsOn": ["5"] },
    { "wave": 7, "tasks": ["7"], "dependsOn": ["6"] },
    { "wave": 8, "tasks": ["8"], "dependsOn": ["7"] }
  ]
}
```
## Tasks
the same task: STOP and report. Each task ends with a commit on `extension` and a push.

- [x] 1. Scaffold `extension/`: package.json (manifest, contributes, scripts, dev deps only),
      tsconfig, esbuild.mjs, .vscodeignore, empty-but-activating `extension.ts`. `npm run build`
      produces `dist/extension.js`. Baseline hash of the web dist recorded.
  - _Requirements: R1.1, R1.2, R1.3, R1.4, R1.5, R14.3_
- [x] 2. Activity tracker (`activity.ts`) and host tick loop (`host.ts`), globalState storage
      adapter, local time. Tests with an injected clock: focus, 2 minute window, break, resume.
  - _Requirements: R2.1, R2.2, R2.4, R2.5, R3.1, R3.2, R3.8, R4.1, R4.2, R4.3, R5.5_
- [x] 3. Settings (`settings.ts`, `costumes.ts`) + contributes.configuration + the
      Choose costume command. Tests incl. enum equals pack folders.
  - _Requirements: R9.1, R9.2, R9.3, R9.4, R10.1, R10.2, R10.3_
- [x] 4. Status bar view (`statusView.ts`) + wiring. Tests for text, colour, background, tooltip.
  - _Requirements: R6.1, R6.3, R6.4, R6.5, R6.6, R6.8_
- [x] 5. Reminders: line composition, info/warning messages, Got it acknowledgement. Tests with
      mocked vscode window.
  - _Requirements: R7.1, R7.2, R7.3, R7.4, R7.5, R8.1, R8.2_
- [x] 6. Icon: 128x128 PNG from `src/ui/ghost/ghost.svg` via `npx`, set in the manifest.
  - _Requirements: R13.1_
- [x] 7. README, `vsce package`, final checks: root `npm run verify`, extension tests, web dist
      byte-identical to a build of `main` f7223bb, `git diff main --stat` shows no change in
      `src/` or `desktop/`.
  - _Requirements: R1.3, R13.2, R14.1, R14.2, R14.3, R14.4_
- [x] 8. (added by the user) A: count focused time, pause after `idleMinutes` (default 5, 1 to 60)
      of no activity; activity = edits of any open document, save, selection, scroll, active
      editor, active/opened terminal, window focus gained; no file watcher. B: the ghost as a font
      icon `cc-ghost` (glyph SVG + .woff committed, `contributes.icons`), two adjacent status bar
      items (icon, then minutes in the costume colour), same background, tooltip and command.
      C: version 0.0.2, replacing the 0.0.1 .vsix in one commit.
  - _Requirements: R1.6, R3.3, R3.4, R3.5, R3.6, R3.7, R6.1, R6.2, R6.3, R6.7_
