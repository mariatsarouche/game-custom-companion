# Design: Costume Companion extension

## Layout
```
extension/
  package.json  tsconfig.json  esbuild.mjs  .vscodeignore  README.md  icon.png
  src/
    extension.ts        activate/deactivate: the only file that wires vscode to the pieces below
    activity.ts         pure activity tracker (injected Clock), no vscode import
    host.ts             builds the engine, runs the tick loop, maps settings and events
    globalStateStorage.ts   core Storage port over a Memento-like { get, update }
    statusView.ts       pure: Snapshot + costume + colour -> { text, color, background, tooltip }
    settings.ts         pure: raw config -> validated Goals / costume / scare level / colour
    costumes.ts         costume table: pack id, name, status bar colour
    vscodeApi.ts        small interface of the vscode calls we use, so tests pass a mock
```
Rule: only `extension.ts` imports `vscode` at runtime. Everything else takes the small
interfaces in `vscodeApi.ts`. The bundle imports `../../src/core` and the pack JSON directly.
Nothing under `src/` is edited.

## Engine use
- One synthetic game "coding" (executable `coding`, source `manual`), added on first start.
- The tracker is polled by a tick every 15 s. Active means window focused AND
  `now - lastEditAt < 2 min`. Active and no open session: dispatch `GameStarted`. Inactive and
  a session open: dispatch `GameStopped`. Then `engine.tick()`.
- Break detection is the engine's: a gap of at least `breakMinutes` between sessions starts a
  new run, so "no activity for Break length counts as a break" needs no extra code. Known
  small effect: a session ends when the 2 minute window lapses, so it includes up to 2
  minutes after the last edit.
- Settings -> `GoalsChanged` (all three at once; invalid values keep the previous goals and
  we show nothing) and `ActivePacksChanged([costume, scareLevel])`. `scareLevel` maps to the
  modifier packs `mild` and `intense`. Default `intense` (the app default).
- `ReminderIssued` -> `composeReminder` (core) with `gameNames: ['coding']` and
  continuous minutes -> `showInformationMessage` (tier 1) or `showWarningMessage` (tier 2).
  The message is `Costume Companion: <line>` because these APIs have no title field. A
  "Got it" button dispatches `ReminderAcknowledged`; an unanswered message is ignored by the
  engine's rules, same as in the app.
- Packs: `loadPacks` from core on the bundled JSON (`coven`, `mild`, `intense`). Asset files
  (sound, svg) are not bundled; the extension has no sound and no art, so the resulting
  MISSING_ASSET warnings are ignored.
- Storage: the engine document is saved as one string under one globalState key.
  `backup` writes a second key. No other persistence.
- LocalTime: day and week boundaries come from a small local-time implementation
  (Monday week start), same rules as `webLocalTime`.

## Status bar
- Text: `$(ghost) N min` when the `ghost` codicon exists, else `👻 N min`. N is today's
  minutes (floor). Codicon check: a `hasCodicon('ghost')` flag decided once in `statusView`
  from a known-codicon list injected by `extension.ts`. If unsure, the emoji is used.
- Colour: the override (valid `#rgb` or `#rrggbb`) wins, else the costume colour:
  coven `#8a63d2`, prism `#00e5ff`, christmas `#c8102e`. Only coven exists as a pack today;
  the other two live in the table so adding the pack needs no change here.
- Background: tier 0 none, tier 1 `ThemeColor('statusBarItem.warningBackground')`,
  tier 2 `ThemeColor('statusBarItem.errorBackground')`.
- Tooltip: `Today: X min, Continuous: Y min, Mood: spooky|scary|nightmare`.
- Refresh on every tick and on settings change.

## Settings
`costume` enum is a static list in `package.json`. A test fails if it differs from the
character folders under `src/packs/character`. Defaults: 240, 120, 10 minutes, scare level `intense`.
`colour` default empty. Reading config happens in `extension.ts`; `settings.ts` validates.

## Command
`costumeCompanion.chooseCostume` shows a quick pick of known costumes. The choice is
written with `workspace.getConfiguration().update(..., Global)`. Scope note: this edits the
`costume` setting only because the command's purpose is to set it; no other setting is written.

## Packaging
`esbuild.mjs` bundles `src/extension.ts` to `dist/extension.js` (CJS, node18, external vscode,
minify off for readable review). `vsce package --no-dependencies` outputs
`extension/costume-companion-<version>.vsix`. The icon is rendered once with an `npx` tool
and the PNG is committed; the tool is not a dependency.

## Risks
- Importing `src/core` from `extension/` crosses the folder boundary. esbuild resolves it;
  `tsc` for the extension needs `include` of `../src/core`. Core stays unchanged and pure.
- Root eslint and vitest will also see `extension/`. Extension code must pass the root
  lint rules and tests must not need real `vscode`.
- Kiro IDE: `ghost` codicon does not exist in the VS Code codicon set as far as known; the
  emoji fallback is expected to be the common case.
