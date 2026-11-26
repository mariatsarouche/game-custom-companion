# Requirements Document

## Introduction
The theme engine turns the escalation tier into a costume. It defines the data format of
character packs and modifier packs, validates and loads them, picks the in-character line
for each reminder and plays the pack's sound. Packs are read-only data, so a new costume
needs no code change. It adds no visuals: backgrounds, accents and the ghost are drawn by
the spec ghost-ui-and-glass, which reads the values resolved here.

All requirements use the pattern: WHEN <event> THE SYSTEM SHALL <behavior>.
Each requirement ends with a Check line: auto (a Vitest test) or manual (a step on the page).

## Glossary
- **Character pack**: one JSON manifest plus its asset files. Per tier it holds a colour
  accent (required) and an optional background. Tiers 1 and 2 also hold a sound. It may hold
  an accessory (the costume drawn on the ghost), a room (the picture of the ghost's room) and
  a pattern (a small background pattern). It holds the pools of lines tier1 and tier2.
- **Modifier pack**: a small JSON file with a ceiling, 1 (mild) or 2 (intense).
- **Effective tier**: the lower of the engine's tier and the modifier's ceiling.
- **Pool**: a list of lines. tier1 and tier2 are required. tier0 (a greeting when a session
  starts) and welcomeBack (after a break) are optional and ignored at run time for now.
- **Line**: one complete notification text, with optional placeholders {game} and {minutes}.
- **Default pack**: the pack used when saved data names an unknown one.

## Ownership
| Area | Owned by |
|---|---|
| Engine, tiers, reminders, persistence | spec core-engine (done) |
| Ports, Platform, shell, dev panel, deploy | spec platform-and-web-shell |
| Schemas, loader, effective tier, line picker, sound player, packs, authoring kit | this spec |
| Glass UI, ghost art, per-tier visuals, toast styling, theme picker | ghost-ui-and-glass |
| Electron, native notifications, real process watcher | desktop-electron |

---

## Requirements

### R1: Pack schemas
**User story:** As a pack author, I want a clear format, so that I can write a costume as data.

1. THE SYSTEM SHALL define a zod schema for a character pack with: id, name, setting (one word), tone (free
   text), per tier 0 to 2 an accent colour (#rrggbb, required) and an optional background path,
   per tier 1 and 2 one required sound path and for tier 0 an optional one (.mp3 or .ogg), the
   optional paths accessory (.svg), room (.svg, .webp or .png) and pattern (.svg), and the
   pools of lines. Image paths must end in .svg, .webp or .png.
2. THE SYSTEM SHALL require the pools tier1 and tier2 with at least 5 lines each. The pools
   tier0 and welcomeBack are optional; WHEN present they need at least 5 lines each. WHEN a
   pack holds any other unknown key THE SYSTEM SHALL ignore it and not report an error.
3. WHEN a line is empty or longer than 90 characters THE SYSTEM SHALL reject the
   pack and name the pool and the index of the line.
4. WHEN a line holds a placeholder other than {game} and {minutes} THE SYSTEM SHALL reject
   the pack and name the placeholder.
5. THE SYSTEM SHALL define a schema for a modifier pack with id, name and ceiling (1 or 2).
6. THE SYSTEM SHALL accept an id only if it has lowercase letters, digits and hyphens.

**Check:** auto (valid pack passes; each rule has one failing example that names its field).

### R2: Loading and fallback
**User story:** As a player, I want a bad pack to never break the app.

1. THE SYSTEM SHALL provide a pure function loadPacks(raw) that takes raw objects and returns
   the valid character packs, the valid modifier packs and one Warning per rejected pack.
2. WHEN a pack fails its schema THE SYSTEM SHALL skip it and report code INVALID_PACK with
   the pack id and the failing path.
3. WHEN two packs share an id THE SYSTEM SHALL keep the first and report DUPLICATE_PACK.
4. WHEN a file named in a manifest (a background, a sound, the accessory, the room or the
   pattern) is missing THE SYSTEM SHALL skip the pack and report MISSING_ASSET with the
   path. Each found file is resolved to a URL.
5. THE SYSTEM SHALL collect raw packs in the composition root, not in src/core, so that
   loadPacks stays pure.
6. THE SYSTEM SHALL fail the build if any shipped pack is invalid.

**Check:** auto (examples for each warning; a test that loads every shipped pack).

### R3: Active selection
**User story:** As a player, I want my chosen costume to come back after a reload.

1. THE SYSTEM SHALL read the engine's activePackIds and use the first id that names a
   character pack and the first that names a modifier pack, whatever their positions.
   (The engine replaces an unknown id with the default character id, in place.)
2. WHEN no character pack or no modifier pack is named THE SYSTEM SHALL use the default
   of that kind.
3. THE SYSTEM SHALL give the engine knownPackIds built from all loaded packs, and the
   default character id as defaultPackId. This replaces the placeholder pack id.

**Check:** auto (examples: two valid ids; reversed order; unknown modifier; empty list).

### R4: Effective tier and presentation
**User story:** As a player, I want a mild costume to stay gentle.

1. THE SYSTEM SHALL provide effectiveTier(tier, modifier), the lower of the tier and the
   modifier's ceiling.
2. THE SYSTEM SHALL provide presentationFor(character, modifier, tier), returning the
   effective tier with the accent, background (or null) and sound (or null) of that tier,
   and the accessory, room and pattern of the pack (each or null).
3. THE SYSTEM SHALL leave the engine's own tier unchanged. Only the presentation uses the
   effective tier.
4. WHEN the modifier is mild and the engine reports tier 2 THE SYSTEM SHALL present
   tier 1 (lines, background, accent and sound).

**Check:** auto (examples; property: the result never exceeds the tier or the ceiling).

### R5: Placeholders
**User story:** As a player, I want the line to mention my game and my time.

1. THE SYSTEM SHALL provide fillLine(line, values) that replaces {game} and {minutes} in one
   pass and never re-scans inserted text.
2. THE SYSTEM SHALL write several game names joined by commas with "and" before the last.
3. WHEN no game name is known THE SYSTEM SHALL use "your game".
4. THE SYSTEM SHALL write {minutes} as a whole number, rounded down. A NaN, negative or
   infinite value becomes 0.
5. THE SYSTEM SHALL return text in which no {game} or {minutes} token from the line remains.

**Check:** auto (examples; property: no token from the line remains, for game names without braces and any minutes).

### R6: Line picker
**User story:** As a player, I want the ghost not to repeat itself.

1. THE SYSTEM SHALL provide pickLine(history, size, rng) returning a line index and the
   new history, using only the Rng interface.
2. THE SYSTEM SHALL NOT return a line until at least 4 other lines of the same pool have
   been shown since it was last shown.
3. THE SYSTEM SHALL keep a separate history per pool and return the same sequence for the
   same seed.
4. THE SYSTEM SHALL be able to return every line of a pool over a long run.

**Check:** auto (property tests with guards, liveness and mutations as in core-engine).

### R7: Reminder text
**User story:** As a player, I want each reminder to speak in the costume's voice.

1. WHEN a ReminderIssued reaches the notifier THE SYSTEM SHALL pick a line from the pool of
   the effective tier, fill the placeholders and attach the text to the notification.
2. THE SYSTEM SHALL show that text in the toast under the tier name.
3. WHEN a pool is missing or empty THE SYSTEM SHALL show the plain tier name and not fail.
4. THE SYSTEM SHALL use the continuous play minutes from the snapshot for {minutes}.

**Check:** auto (the picking and filling around a fake notifier); manual (text in the toast).

### R8: Sound
**User story:** As a player, I want each tier to sound different.

1. THE SYSTEM SHALL provide a SoundPlayer that plays the sound of the effective tier
   (required for tiers 1 and 2; the tier 0 sound is optional and absent means silence).
2. WHEN the audio context is missing, blocked or a file fails to decode THE SYSTEM SHALL
   play nothing and report one Warning in total (later plays are still
   attempted), and keep running.
3. THE SYSTEM SHALL start the audio context after the first user action, because browsers
   block it before.
4. THE SYSTEM SHALL NOT be called while sound is muted (the shell already checks this).
5. WHEN a new sound starts THE SYSTEM SHALL stop the previous one if it is still playing.

**Check:** auto (decision logic with a fake audio context); manual (hear tiers 1 and 2).

### R9: Shipped packs
**User story:** As a judge, I want a complete costume on first load.

1. THE SYSTEM SHALL ship one witchy character pack (id "coven", name "Moonlit Coven", tone
   "mischievous and theatrical, with a dry wink") with 10 lines in tier1 and in tier2, the
   accents of the three tiers and one sound each for tiers 1 and 2, all original. It has no
   accessory, room or pattern yet; those files are drawn in the spec ghost-ui-and-glass.
2. THE SYSTEM SHALL ship two modifiers: mild (ceiling 1) and intense (ceiling 2).
3. THE SYSTEM SHALL record every asset in docs/asset-licenses.md, with its origin.
4. THE SYSTEM SHALL keep the menace inside the fiction: no insults, no threats to the
   player, no medical claims.

**Check:** auto (schema and length checks); manual (read all lines, check the licences).

### R10: Authoring kit
**User story:** As a user, I want to write my own costume.

1. THE SYSTEM SHALL ship a template pack that lists every field with a one-line description.
2. THE SYSTEM SHALL ship docs/make-your-own-pack.md with the rules and a copyable AI prompt
   that has the fields SETTING, CHARACTER, TONE, INTENSITY (mild, intense or both), POOLS,
   LINES_PER_POOL and LANGUAGE. The pools are tier1 and tier2, plus the optional tier0 and
   welcomeBack.
3. THE SYSTEM SHALL test every pack in the packs folder against the schema, so a bad pack
   fails npm test with the failing path. The test lives in src/app, the only place that calls
   import.meta.glob. build:web does not run tests.

**Check:** auto (the all-packs test, run by npm test).
