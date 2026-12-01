# Tasks: Costume Companion extension

Verification protocol: after each task a general-task-execution sub-agent verifies it
read-only and writes `docs/handoff-ext/NN-verdict.md` (NN = task number, never overwritten;
a second verdict for the same task is `NN-verdict-2.md`). Verdict PASS or REDO. Two REDOs on
the same task: STOP and report. Each task ends with a commit on `extension` and a push.

- [ ] 1. Scaffold `extension/`: package.json (manifest, contributes, scripts, dev deps only),
      tsconfig, esbuild.mjs, .vscodeignore, empty-but-activating `extension.ts`. `npm run build`
      produces `dist/extension.js`. Baseline hash of the web dist recorded.
- [ ] 2. Activity tracker (`activity.ts`) and host tick loop (`host.ts`), globalState storage
      adapter, local time. Tests with an injected clock: focus, 2 minute window, break, resume.
- [ ] 3. Settings (`settings.ts`, `costumes.ts`) + contributes.configuration + the
      Choose costume command. Tests incl. enum equals pack folders.
- [ ] 4. Status bar view (`statusView.ts`) + wiring. Tests for text, colour, background, tooltip.
- [ ] 5. Reminders: line composition, info/warning messages, Got it acknowledgement. Tests with
      mocked vscode window.
- [ ] 6. Icon: 128x128 PNG from `src/ui/ghost/ghost.svg` via `npx`, set in the manifest.
- [ ] 7. README, `vsce package`, final checks: root `npm run verify`, extension tests, web dist
      byte-identical to a build of `main` f7223bb, `git diff main --stat` shows no change in
      `src/` or `desktop/`.
