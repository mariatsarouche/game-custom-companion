# Requirements Document: kiro-extension
## Introduction
Costume Companion for Kiro and VS Code: a small ghost in the status bar. It counts the time the
user is actively working in the editor and reminds them to take a break when the stretch gets
long. This document describes what was built (extension version 0.0.6, branch `extension`). It
reuses the engine (`src/core`) and the costume packs (`src/packs`) and adds no engine behaviour.
All requirements use the pattern: WHEN <event> THE SYSTEM SHALL <behavior>.
## Glossary
- **Counted time**: minutes during which the window is focused and the last activity is less
  than `idleMinutes` old. Idle time is never counted.
- **Activity**: a sign of life from the editor (see R3.3).
- **Run**: a chain of counted stretches whose gaps are shorter than the break length. Its length
  is the counted time only, never the gaps. The status bar and the reminders call this the
  continuous time.
- **Costume**: the character pack the user picked (coven, prism or xmas). It gives the colour
  and the reminder lines.
- **Scare level**: the modifier pack, `mild` or `intense`. `mild` stops at tier 1, `intense`
  allows tier 2.
- **Tier**: 0 spooky, 1 scary, 2 nightmare.
- **Reminder**: an information or warning message with a line from the costume.
- **Got it**: the button on a reminder that acknowledges it.
- **globalState**: the extension's own storage in the editor (`context.globalState`).
## Scope
In scope:
- Counting active coding time with an idle cut-off (`idleMinutes`).
- One status bar item: ghost glyph, today's minutes, costume colour, tier backgrounds, tooltip.
- Reminders at tier 1 and tier 2 with a Got it button.
- Settings and the command "Costume Companion: Choose costume" (coven, prism, xmas).
- The run and its reminder state kept across a window reload.
- The Output log, the icon, the README and the `.vsix`.
Out of scope:
- Webview, sound, ghost art or costume hats in the editor, colour themes.
- Editing any setting other than `costume`.
- Network access, telemetry, accounts, files written outside globalState.
- Changes under `src/`, `desktop/`, or the branches `main` and `electron`.
- Publishing to a marketplace (the `.vsix` is installed from file).
## Requirements
### R1: Package
**User story:** As a user, I want to install the extension from one file, so that I need no marketplace.
1. THE SYSTEM SHALL keep the extension in `extension/` with its own `package.json`, `tsconfig.json` and an esbuild bundle (CJS, `external: ["vscode"]`).
2. THE SYSTEM SHALL declare `engines.vscode` as `^1.90.0`.
3. WHEN `npm run package` runs, THE SYSTEM SHALL write `costume-companion-<version>.vsix` with `@vscode/vsce`.
4. THE SYSTEM SHALL list all extension tooling in `devDependencies` and have no runtime dependencies.
5. WHEN the editor finishes starting, THE SYSTEM SHALL activate the extension (`onStartupFinished`).
6. WHEN a new version is packaged, THE SYSTEM SHALL replace the previous `.vsix` in the same commit.
### R2: Reuse of the engine and the packs
**User story:** As the maintainer, I want one engine for the app and the extension, so that both behave the same.
1. THE SYSTEM SHALL import the engine from `src/core` and the packs from `src/packs`, and SHALL NOT change any file under `src/` or `desktop/`.
2. WHEN the extension starts for the first time, THE SYSTEM SHALL add one manual game named "coding" (executable `coding`); WHEN it starts later, THE SYSTEM SHALL find that game again.
3. THE SYSTEM SHALL bundle the character packs coven, prism and xmas and the modifier packs mild and intense, and SHALL ignore the missing sound and art files.
4. THE SYSTEM SHALL compute the tier, the continuous time and the reminders from counted time with the core's pure functions (`computeTier`, `observeRun`, `expireReminders`, `issueReminder`) and SHALL NOT use the engine's own tier and reminder events.
5. THE SYSTEM SHALL take the clock, the random source and the id source as injected inputs, so that tests control time.
### R3: Counting active time
**User story:** As a user, I want only the time I am really working to count, so that the ghost does not nag while I am away.
1. WHEN the window is focused AND there was activity in the last `idleMinutes`, THE SYSTEM SHALL count the time as coding time.
2. WHEN `idleMinutes` pass without activity, or the window loses focus, THE SYSTEM SHALL stop counting, and the stretch SHALL end when the idle time ran out or focus was lost, not at the next check.
3. THE SYSTEM SHALL treat these as activity: an edit of any open document (also an edit made by an agent), a save, a cursor or selection move, a scroll, a change of the active editor, a change or opening of a terminal, and the window gaining focus.
4. WHEN a document uses the `output` or `log` scheme, THE SYSTEM SHALL NOT count its changes as activity.
5. THE SYSTEM SHALL read `idleMinutes` as an integer from 1 to 60 with the default 5, and SHALL use the default for any other value.
6. THE SYSTEM SHALL NOT watch files.
7. THE SYSTEM SHALL check activity every 15 seconds, so counting can start up to 15 seconds late and a stretch can include up to `idleMinutes` after the last activity.
8. WHEN there is no activity for the break length, THE SYSTEM SHALL count that as a break and start a new run.
### R4: Continuous time
**User story:** As a user, I want the stretch to count real work only, so that a long pause does not make me look worse.
1. THE SYSTEM SHALL define the continuous time as the counted minutes of the current run, without the gaps.
2. WHEN a pause is shorter than the break length, THE SYSTEM SHALL keep the run going and SHALL NOT add the pause to it.
3. WHEN a gap is at least the break length, THE SYSTEM SHALL start a new run and clear the reminder flags of the old run.
4. WHEN the time between two checks is longer than `maxTickGapSeconds` (the computer slept), THE SYSTEM SHALL end the open stretch at its last heartbeat and SHALL NOT count the sleep.
5. THE SYSTEM SHALL derive the tier from the run's counted minutes, today's minutes, the goals and the ignored reminders.
### R5: Run state across a reload
**User story:** As a user, I want a window reload to keep my stretch and the reminders I already got.
1. THE SYSTEM SHALL save the run and its reminder state in globalState under one key with `version` 1, at every check and at every settings change.
2. WHEN the window reloads, THE SYSTEM SHALL end an open stretch at its last heartbeat and restore the run and the reminders it already had, so that each level reminds once per run also across a reload.
3. WHEN the saved run is missing (for example after an update from 0.0.3 or older), THE SYSTEM SHALL start with an empty run and keep today's total.
4. WHEN the saved run is invalid, THE SYSTEM SHALL start with an empty run and report the warning `RUN_STATE_INVALID`.
5. THE SYSTEM SHALL keep the sessions and the today and week totals in the engine's saved document in globalState.
### R6: Status bar item
**User story:** As a user, I want to see the ghost and my time at a glance, so that I notice the mood without opening anything.
1. THE SYSTEM SHALL show one right-aligned status bar item with the ghost glyph and today's minutes as `N min` (N rounded down).
2. THE SYSTEM SHALL draw the ghost glyph with the font icon `cc-ghost` (glyph SVG and `.woff` committed, `contributes.icons`), because the built-in codicons have no ghost.
3. THE SYSTEM SHALL colour the glyph and the minutes with the costume colour: coven `#8a63d2`, prism `#00e5ff`, xmas `#c8102e`.
4. WHEN the `colour` setting is a valid `#rgb` or `#rrggbb`, THE SYSTEM SHALL use it instead of the costume colour.
5. THE SYSTEM SHALL set the background by tier: none at tier 0, `statusBarItem.warningBackground` at tier 1, `statusBarItem.errorBackground` at tier 2, with the tier capped by the scare level so `mild` never shows the tier 2 background.
6. THE SYSTEM SHALL show a tooltip with today's minutes, the continuous minutes and the mood word (spooky, scary or nightmare).
7. WHEN the user clicks the item, THE SYSTEM SHALL run "Costume Companion: Choose costume".
8. WHEN a check runs or a setting changes, THE SYSTEM SHALL refresh the item.
### R7: Reminders and Got it
**User story:** As a user, I want an in-character nudge at the right moments, so that I stop in time.
1. WHEN a reminder is issued at tier 1, THE SYSTEM SHALL show it with `showInformationMessage`; WHEN at tier 2, THE SYSTEM SHALL show it with `showWarningMessage`.
2. THE SYSTEM SHALL write the message as `Costume Companion: <line>`, where the line is composed from the costume, the scare level and the tier, avoiding recent lines.
3. THE SYSTEM SHALL issue at most one reminder per tier per run, and only while time is being counted.
4. WHEN the user presses Got it, THE SYSTEM SHALL acknowledge the reminder.
5. WHEN a reminder is ignored, THE SYSTEM SHALL leave it to the engine's rule, under which two ignored reminders raise the level by one.
6. WHEN notifications are disabled in the saved engine settings, or there is no line for the tier, THE SYSTEM SHALL NOT show a message and SHALL log why.
7. THE SYSTEM SHALL NOT wait for the user to answer a message before the next check.
### R8: The "your code" wording
**User story:** As a user, I want the lines to talk about my code, so that they fit an editor and not a game.
1. WHEN a line has a game name placeholder, THE SYSTEM SHALL fill it with "your code".
2. WHEN the placeholder starts the text or follows `.`, `!` or `?` and a space, THE SYSTEM SHALL write "Your code" with a capital.
### R9: Settings
**User story:** As a user, I want a few simple settings, so that I can match the ghost to my day.
1. THE SYSTEM SHALL contribute these settings under `costumeCompanion`: `costume` (coven, prism, xmas; default coven), `dailyLimit` (240), `maxContinuous` (120), `breakLength` (10), `idleMinutes` (5), `scareLevel` (`mild` or `intense`; default `intense`) and `colour` (empty).
2. WHEN a setting has an invalid value, THE SYSTEM SHALL use the default for that one setting and keep the others.
3. WHEN a setting changes, THE SYSTEM SHALL apply the goals, the packs and the idle cut-off at once and update the tier.
4. THE SYSTEM SHALL keep the `costume` enum equal to the character pack folders (a test checks it).
### R10: Choose costume
**User story:** As a user, I want to change the costume from the editor, so that I do not edit JSON.
1. WHEN the user runs "Costume Companion: Choose costume", THE SYSTEM SHALL show a quick pick of coven, prism and xmas with the current costume marked.
2. WHEN the user picks a costume, THE SYSTEM SHALL write the `costume` setting at global scope and SHALL NOT write any other setting.
3. WHEN the user cancels the quick pick, THE SYSTEM SHALL change nothing.
### R11: Output log
**User story:** As a user, I want to see why a reminder did or did not appear.
1. THE SYSTEM SHALL write a timestamped log to the Output channel "Costume Companion".
2. THE SYSTEM SHALL log the settings in use, every tier change, every reminder (issued, shown, Got it, dismissed, or why it was not shown) and every engine warning.
3. WHEN a check fails, THE SYSTEM SHALL log the error and keep running.
4. THE SYSTEM SHALL NOT write the log to disk.
### R12: Privacy
**User story:** As a user, I want nothing to leave my machine.
1. THE SYSTEM SHALL NOT use the network and SHALL NOT send telemetry.
2. THE SYSTEM SHALL save only the totals, the sessions, the current run and its reminder state, in globalState.
3. THE SYSTEM SHALL NOT write any file.
### R13: Icon and README
**User story:** As a user, I want a clear icon and install steps.
1. THE SYSTEM SHALL ship a 128x128 `icon.png` made from `src/ui/ghost/ghost.svg`, centred on a square, and set it in the manifest.
2. THE SYSTEM SHALL ship `extension/README.md` that covers the install via "Extensions: Install from VSIX...", what is counted, the status bar, the reminders, the Output log, the settings, privacy and the limits.
### R14: Tests and isolation
**User story:** As the maintainer, I want the extension tested and the web app untouched.
1. THE SYSTEM SHALL have Vitest tests for the activity tracker, the run, the host, the settings, the status view and items, the reminders and the activation, with `vscode` mocked.
2. THE SYSTEM SHALL keep the root `npm run verify` green.
3. THE SYSTEM SHALL keep the web build output byte-identical to a build of `main` f7223bb.
4. THE SYSTEM SHALL show no change in `src/` or `desktop/` in `git diff main --stat`.
