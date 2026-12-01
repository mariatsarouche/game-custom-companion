# Costume Companion

A small ghost in the status bar. It counts your coding time and reminds you to take a break when
you have been at it too long. It is the editor version of the Costume Companion game companion.

## Install

1. Get `costume-companion-0.0.3.vsix` (in the `extension/` folder of the repository).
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
- **Status bar.** Two items side by side: a one-colour ghost icon (drawn from the app's ghost) and
  `42 min`, today's coding minutes. The minutes colour follows the costume (coven is purple). Both items turn warning-coloured at the first reminder level and
  error-coloured at the second. The tooltip shows today, the current stretch and the mood word
  (spooky, scary, nightmare).
- **Reminders.** At 75% of your longest stretch (or daily limit) you get an information message,
  at 100% a warning message, each with a line from the costume. Text looks like
  `Costume Companion: <line>`. Each level reminds once per stretch. Press **Got it** to
  acknowledge; two ignored reminders push the level up by one, as in the app.

## Output log

Open **View > Output** and pick **Costume Companion** in the list. Each line has a timestamp:
the settings in use, every tier change, every reminder (issued, shown as an information or
warning message, Got it or dismissed, or why it was not shown) and every engine warning. Nothing
is written to disk; the log lives only in the Output panel.

If the log says a message was shown but you saw nothing, check the bell in the status bar
(Do Not Disturb hides information and warning messages) and whether notifications from this
extension were turned off with the gear on an earlier message.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `costumeCompanion.costume` | `coven` | The costume. Only coven exists today. |
| `costumeCompanion.dailyLimit` | `240` | Daily coding limit, minutes. |
| `costumeCompanion.maxContinuous` | `120` | Longest stretch without a break, minutes. |
| `costumeCompanion.breakLength` | `10` | Minutes without activity that count as a break. |
| `costumeCompanion.idleMinutes` | `5` | Idle minutes (1 to 60) after which counting pauses. |
| `costumeCompanion.scareLevel` | `intense` | `mild` stops at the first reminder level, `intense` goes up to the second. |
| `costumeCompanion.colour` | empty | Optional hex colour (`#8a63d2`) for the status bar text. |

The command **Costume Companion: Choose costume** opens a quick pick and sets the costume setting.
Invalid values fall back to the default for that one setting.

## Privacy

No network access, no telemetry. The only thing saved is your daily and weekly totals and the
current stretch, in the extension's own storage (`globalState`). No files are written.

## Limits

- **Up to `idleMinutes` of overcount.** A session ends when the idle time runs out, so each
  stretch includes up to `idleMinutes` (5 by default) after your last activity, plus up to 15
  seconds for the check interval. Lower `idleMinutes` for a tighter count.
- No sound.
- No ghost art in the editor yet: only the one-colour ghost glyph in the status bar, without a
  costume hat.
- Only the coven costume exists.
- Activity is what the editor reports. Reading without scrolling or moving the cursor, or
  working in another window, does not count.

## Build from source

```
cd extension
npm install
npm run package   # writes costume-companion-<version>.vsix
```
