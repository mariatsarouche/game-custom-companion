# Costume Companion

A small ghost in the status bar. It counts your coding time and reminds you to take a break when
you have been at it too long. It is the editor version of the Costume Companion game companion.

## Install

1. Get `costume-companion-0.0.1.vsix` (in the `extension/` folder of the repository).
2. In Kiro or VS Code open the Command Palette and run **Extensions: Install from VSIX...**.
3. Pick the `.vsix` file. The ghost appears at the right of the status bar.

Needs Kiro or VS Code 1.90 or newer.

## What it does

- **Counts coding time.** Time counts while the window is focused AND you edited text in the
  last 2 minutes. No activity for the break length counts as a break and starts a new stretch.
- **Status bar.** `👻 42 min` shows today's coding minutes. The text colour follows the costume
  (coven is purple). The background turns warning-coloured at the first reminder level and
  error-coloured at the second. The tooltip shows today, the current stretch and the mood word
  (spooky, scary, nightmare).
- **Reminders.** At 75% of your longest stretch (or daily limit) you get an information message,
  at 100% a warning message, each with a line from the costume. Text looks like
  `Costume Companion: <line>`. Each level reminds once per stretch. Press **Got it** to
  acknowledge; two ignored reminders push the level up by one, as in the app.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `costumeCompanion.costume` | `coven` | The costume. Only coven exists today. |
| `costumeCompanion.dailyLimit` | `240` | Daily coding limit, minutes. |
| `costumeCompanion.maxContinuous` | `120` | Longest stretch without a break, minutes. |
| `costumeCompanion.breakLength` | `10` | Minutes without activity that count as a break. |
| `costumeCompanion.scareLevel` | `intense` | `mild` stops at the first reminder level, `intense` goes up to the second. |
| `costumeCompanion.colour` | empty | Optional hex colour (`#8a63d2`) for the status bar text. |

The command **Costume Companion: Choose costume** opens a quick pick and sets the costume setting.
Invalid values fall back to the default for that one setting.

## Privacy

No network access, no telemetry. The only thing saved is your daily and weekly totals and the
current stretch, in the extension's own storage (`globalState`). No files are written.

## Limits

- **Up to 2 minutes of overcount.** A session ends when the 2 minute edit window runs out, so
  each stretch includes up to 2 minutes after your last edit (plus up to 15 seconds for the check
  interval).
- No sound.
- No ghost art in the editor yet. The status bar uses the 👻 emoji because VS Code has no ghost icon.
- Only the coven costume exists.
- Activity means text edits in the editor. Reading code, running programs or using the terminal
  does not count as activity.

## Build from source

```
cd extension
npm install
npm run package   # writes costume-companion-<version>.vsix
```
