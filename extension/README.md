# Costume Companion

Version 0.0.6. A small ghost in the status bar. It counts your coding time and reminds you to take a break when
you have been at it too long. It is the editor version of the Costume Companion game companion.

## Install

1. Get `costume-companion-0.0.6.vsix`: from the latest GitHub release, or from the `extension/` folder of the repository.
2. In Kiro or VS Code open the Command Palette and run **Extensions: Install from VSIX...**.
3. Pick the `.vsix` file. The ghost appears at the right of the status bar.

Needs Kiro or VS Code 1.90 or newer.

## What it does

- **Counts focused time.** Time counts while the window is focused AND there was any activity in
  the last `idleMinutes` (default 5). Activity is: editing any open document (also edits made by an
  agent), saving, moving the cursor or selection, scrolling, switching editor tabs, switching or
  opening a terminal, and the window gaining focus. After 5 idle minutes counting pauses. No
  activity for the break length counts as a break and starts a new stretch. Log and output panels
  do not count, and no files are watched.
- **Continuous time is counted time only.** The current stretch adds up the minutes that were
  counted. A pause shorter than the break length keeps the stretch going but is not added to it,
  so the stretch is never longer than today's total (unless it started before midnight). A sleep
  of the computer is not counted.
- **Status bar.** One item, `<ghost> 42 min`: a one-colour ghost icon (drawn from the app's ghost)
  and today's coding minutes, both in the costume colour: coven purple (`#8a63d2`), prism cyan (`#00e5ff`), xmas holly red (`#c8102e`). The `colour` setting overrides it. It turns
  warning-coloured at the first reminder level and error-coloured at the second. The tooltip shows
  today, the current stretch and the mood word (spooky, scary, nightmare). Click it to choose a
  costume.
- **Reminders.** At 75% of your longest stretch (or daily limit) you get an information message,
  at 100% a warning message, each with a line from the costume. Text looks like
  `Costume Companion: <line>`, where the line calls your work "your code". Each level reminds once per stretch, also across a window reload;
  a message only comes while time is being counted. Press **Got it** to acknowledge; two ignored
  reminders push the level up by one, as in the app.

## Output log

Open **View > Output** and pick **Costume Companion** in the list. Each line has a timestamp:
the settings in use, every tier change, every reminder (issued, shown as an information or
warning message, Got it or dismissed, or why it was not shown) and every engine warning. Nothing
is written to disk; the log lives only in the Output panel.

The log starts again after each window reload. If it says a message was shown but you saw
nothing, check the notifications (the bell in the status bar) and whether notifications from
this extension were turned off with the gear on an earlier message.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `costumeCompanion.costume` | `coven` | The costume: `coven`, `prism` or `xmas`. It sets the reminder lines and the status bar colour. |
| `costumeCompanion.dailyLimit` | `240` | Daily coding limit, minutes. |
| `costumeCompanion.maxContinuous` | `120` | Longest stretch without a break, minutes. |
| `costumeCompanion.breakLength` | `10` | Minutes without activity that count as a break. |
| `costumeCompanion.idleMinutes` | `5` | Idle minutes (1 to 60) after which counting pauses. |
| `costumeCompanion.scareLevel` | `intense` | `mild` stops the ghost at scary (tier 1), `intense` lets it reach nightmare (tier 2). |
| `costumeCompanion.colour` | empty | Optional hex colour (`#8a63d2`) for the status bar text. Empty uses the costume colour. |

The command **Costume Companion: Choose costume** opens a quick pick and sets the costume setting.
Invalid values fall back to the default for that one setting.

## Privacy

No network access, no telemetry. The only things saved are your daily and weekly totals, the
current stretch and which reminders it already had, in the extension's own storage
(`globalState`). No files are written.

## Limits

- **Up to `idleMinutes` of overcount.** A session ends when the idle time runs out, so each
  stretch includes up to `idleMinutes` (5 by default) after your last activity. Counting starts at
  the first check after activity, up to 15 seconds late. Lower `idleMinutes` for a tighter count.
- After an update from 0.0.3 or older the current stretch starts again from 0 (today's total is
  kept).
- No sound.
- No ghost art in the editor yet: only the one-colour ghost glyph in the status bar, without a
  costume hat.
- Activity is what the editor reports. Reading without scrolling or moving the cursor, or
  working in another window, does not count.

## Build from source

```
cd extension
npm install
npm run package   # writes costume-companion-<version>.vsix
```
