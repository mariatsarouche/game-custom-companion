# Requirements: Costume Companion extension (Kiro IDE / VS Code)

Branch: `extension`. Not touched: `src/core`, `src/ui`, `src/app`, `desktop/`, branches `main` and `electron`.

## Goal
A minimal extension. The companion counts coding time and reminds the user when they have
been at it too long. It reuses the engine (`src/core`) and the character pack lines
(`src/packs/character`).

## Requirements

R1 Package. `extension/` has its own `package.json`, `tsconfig.json` and an esbuild bundle
(CJS, `external: ["vscode"]`). `engines.vscode` is `^1.90.0`. `@vscode/vsce` packs it into a
`.vsix`. All extension tooling is in `devDependencies`; there are no runtime dependencies.

R2 Activity. Coding time counts while the window is focused AND a text edit happened in the
last 2 minutes. No activity for the Break length counts as a break. Activity feeds the
engine through a small adapter. The clock is injected so tests control time.

R3 Status bar. Text is `👻 42 min` (the `ghost` codicon does not exist in @vscode/codicons, checked).
Text colour per costume: coven `#8a63d2`, prism cyan, xmas holly red (pack id xmas). Background: none at
tier 0, `statusBarItem.warningBackground` at tier 1, `statusBarItem.errorBackground` at tier 2.
Tooltip: today, continuous, mood word.

R4 Reminders. Tier 1 uses `vscode.window.showInformationMessage`, tier 2 uses
`showWarningMessage`. The text is a line from the costume pack, prefixed with the title
"Costume Companion". One reminder per tier per run (the engine's rule, as in the app).

R5 Settings (`contributes.configuration`): `costume` (enum of the packs that exist, `coven`
only today), `dailyLimit`, `maxContinuous`, `breakLength` (app defaults 240 / 120 / 10
minutes), `scareLevel` (`mild` | `intense`), `colour` (optional hex override). Command
"Costume Companion: Choose costume" opens a quick pick.

R6 State. Saved only in `context.globalState` (today and week totals live in the saved
engine document). No network, no telemetry, no file writes outside globalState.

R7 Icon. 128x128 PNG of `src/ui/ghost/ghost.svg`, centred on a square, rendered with a
dev-time tool run through `npx`.

R8 README. `extension/README.md` covers install via "Extensions: Install from VSIX", the up-to-2-minutes overcount after the last edit, the
settings, and the limits (no sound, no ghost art in the editor yet).

R9 Tests. vitest tests for the activity adapter, the status bar logic and the settings, with
`vscode` mocked. Root `npm run verify` stays green.

R10 Web dist. The web build output stays byte-identical to a build of `main` f7223bb.

## Out of scope
Webview, sound, colour themes, editing the user's settings, anything beyond R1 to R10.

## Change 1 (Task 8, approved by the user)
R2 now reads: coding time = window focused AND any activity in the last `idleMinutes` (setting,
default 5, 1 to 60). R3 now reads: two status bar items, a `$(cc-ghost)` font icon and the minutes
text in the costume colour; the emoji is gone.
