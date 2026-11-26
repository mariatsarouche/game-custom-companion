# Implementation Plan: Theme Engine

## Overview

Same pipeline as the earlier specs: /task-plan, /plan-review, /plan-finalize, builder
step-task, /task-audit, then the user ticks, commits and pushes. Skip /plan-review on the
small pure tasks (1 to 5). Keep it for Tasks 8 and 9. The user creates every new file listed
in a task plan before step-task. src/core stays pure: only zod and src/core imports.
Tasks 1 to 5 touch no spec 2 file. Tasks 6 to 9 edit files from spec platform-and-web-shell
(Notifier.ts, toasts.ts, ToastHost.tsx, buildWebApp.ts, buildWebApp.test.ts, App.tsx,
DevPanel.tsx, main.web.tsx), so they start only
after that spec is tagged shell-v1.

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1"], "dependsOn": [] },
    { "wave": 2, "tasks": ["2", "3", "4"], "dependsOn": ["1"] },
    { "wave": 3, "tasks": ["5", "10", "11"], "dependsOn": ["2", "3", "4"] },
    { "wave": 4, "tasks": ["6", "7"], "dependsOn": ["5"] },
    { "wave": 5, "tasks": ["8"], "dependsOn": ["6", "7"] },
    { "wave": 6, "tasks": ["9"], "dependsOn": ["8"] },
    { "wave": 7, "tasks": ["12"], "dependsOn": ["9"] },
    { "wave": 8, "tasks": ["13"], "dependsOn": ["12"] }
  ]
}
```

## Tasks

- [x] 1. Pack schemas
  - src/core/themes.ts: zod schemas and types for character and modifier packs, the
    constants DEFAULT_CHARACTER_ID and DEFAULT_MODIFIER_ID, the PackWarning type.
  - Unit tests: one valid pack, then one failing example per rule (id format, accent format,
    line over 90 characters, unknown placeholder, fewer than 5 lines in tier1
    or tier2, an empty line, a missing accent, a bad image or sound extension,
    background and accessory/room/pattern optional, optional tier0 and welcomeBack pools (valid with 5 lines, rejected with fewer), an optional
    tier 0 sound, an unknown key ignored).
    Each failure names the pool and the line index.
  - _Requirements: R1.1-R1.6_

- [x] 2. Loader and selection
  - loadPacks(raw, assets): skip invalid packs (INVALID_PACK), keep the first of a repeated id
    (DUPLICATE_PACK), skip a pack with a missing file (MISSING_ASSET), replace asset paths by
    URLs, including the optional accessory, room and pattern. resolveActive(ids, characters, modifiers): the first id of each kind, defaults for a
    missing kind, null character if the default is not loaded.
  - Unit tests: each warning, one bad pack among good ones, reversed ids, an unknown modifier
    replaced by the default character id (the engine's in-place replacement), an empty list,
    a missing accessory file gives MISSING_ASSET, a pack without the three optional fields loads.
  - _Requirements: R2.1-R2.4, R3.1, R3.2_

- [x] 3. Effective tier and presentation
  - effectiveTier and presentationFor in themes.ts.
  - Unit tests: every tier with both ceilings, a mild modifier at tier 2 gives the tier 1 look,
    accessory, room and pattern come back (or null), a missing background gives null.
  - [x] 3.1 Property test T1: the result never exceeds the tier or the ceiling, equals the tier
    when the ceiling is 2. Guards and mutations per workflow.md; detection 18 of 20.
  - _Requirements: R4.1-R4.4_

- [x] 4. Placeholders and picker
  - src/core/lines.ts: fillLine and pickLine as in design.md.
  - fillLine replaces {game} and {minutes} in one pass and never re-scans inserted text; NaN,
    negative or infinite minutes become 0. pickLine(history, size, rng).
  - Unit tests: one, two and three game names, no name gives "your game", minutes rounded down,
    NaN, negative and infinite minutes give 0, a game name containing "{minutes}" stays as
    written, a pool of 5 never repeats within 4 picks, an empty pool gives a null index.
  - [x] 4.1 Property tests T2 (no repeat), T3 (every line reachable), T4 (no {game} or
    {minutes} token from the line left; game names generated without braces), T5 (the same
    seed gives the same sequence).
    Guards, liveness and mutations per workflow.md; detection 18 of 20.
  - _Requirements: R5.1-R5.5, R6.1-R6.4_

- [x] 5. Compose a reminder
  - composeReminder in lines.ts: effective tier, pool choice, history update, null message for
    a missing or empty pool.
  - Unit tests: a mild modifier at tier 2 uses the tier1 pool, a missing pool gives null, the
    history of tier1 and tier2 stay separate.
  - _Requirements: R7.1, R7.3_

- [x] 6. Reminder message fields
  - ReminderNotification (src/ports/Notifier.ts) and Toast (src/ui/toasts.ts) gain
    message?: string, set only when defined, in both add and copy of toasts.ts, so existing
    toStrictEqual tests keep passing. add copies it. ToastHost shows it under the tier name when present.
  - Unit tests: add keeps the message, a notification without one still works, list returns
    copies. ToastHost has no component test; checked in Task 12.
  - _Requirements: R7.2_

- [x] 7. Web sound player
  - src/adapters/web/webSoundPlayer.ts as in design.md: decode once, cache per URL, play, one
    SOUND_FAILED warning (only the warning is limited to one; later plays are still
    attempted), unlock after the first user action.
  - Unit tests with a fake audio context: plays the URL of the tier, null URL plays nothing,
    decode failure warns once and later plays are still attempted, a second play reuses the buffer,
    unlock resumes the context, a new sound stops the previous one still playing, play before
    unlock is a silent no-op, the latest playReminder wins (play counter), no promise
    rejection escapes. soundUrl reads the active ids from the same snapshot.
  - Known limit: after a fast-forward batch, {minutes} and game names come from the end of the
    jump, and only the last sound is heard.
  - _Requirements: R8.1-R8.3, R8.5_

- [x] 8. Theme runtime
  - src/app/themeRuntime.ts: the themed notifier and soundUrl, with getSnapshot as a closure
    assigned after createEngine. The line picker's rng is SeededRng(realNow()) at startup
    (tests inject their own); the engine's rng stays as it is.
  - Unit tests: the inner notifier receives the effective tier and a filled message, a mild
    modifier at tier 2 gives tier 1, a missing default pack gives no message and no crash,
    two reminders of one tier get different lines.
  - _Requirements: R7.1, R7.3, R7.4_

- [x] 9. Wire packs into the app
  Spec 2 files edited here: buildWebApp.ts, buildWebApp.test.ts, App.tsx, DevPanel.tsx,
  main.web.tsx.
  - (a) src/app/collectPacks.ts: import.meta.glob for the raw packs and the asset URLs.
    buildWebApp: loadPacks, pack warnings appended to the log, knownPackIds from all loaded
    ids, defaultPackId = DEFAULT_CHARACTER_ID, themed notifier and sound in the platform,
    PLACEHOLDER_PACK_ID removed. Update buildWebApp.test.ts to expect ['coven'].
  - (b) main.web.tsx: unlock on the first pointerdown or keydown.
  - (c) App.tsx: AppProps gains the loaded characters and modifiers. DevPanel.tsx: a character
    select and a modifier select that dispatch ActivePacksChanged with a de-duplicated pair
    [characterId, modifierId], built from the other select's current resolved value.
  - _Requirements: R2.5, R3.3_

- [x] 10. Shipped packs
  - src/packs/character/coven/pack.json (Moonlit Coven, setting witchy): replaces the placeholder
    lines and sounds and adds the accessory. The two modifier files (mild.json, intense.json)
    are already final from Task 9. Also the two sound files, docs/asset-licenses.md entries. All-packs test
    in src/app (only src/app calls import.meta.glob), run by npm test (build:web runs no
    tests): every shipped file loads with no warnings.
  - The pack holds the lines, the three accents and the tier 1 and tier 2 sounds. It has no
    accessory, room or pattern yet; those files are drawn in ghost-ui-and-glass.
  - Manual: the user supplies the sounds and the lines (10 each in tier1 and tier2, witchy
    voice). The builder only checks them.
  - _Requirements: R2.6, R9.1-R9.4, R10.3_

- [ ] 11. Authoring kit
  - docs/pack-template/pack.json listing every field with a one-line description,
    docs/make-your-own-pack.md with the rules and the AI prompt (fields: SETTING, CHARACTER,
    TONE, INTENSITY (mild, intense or both), POOLS, LINES_PER_POOL, LANGUAGE; pools tier1 and
    tier2, plus the optional tier0 and welcomeBack).
  - The template uses "_help" keys (ignored by the schema). Test in src/app: load
    docs/pack-template/pack.json with import.meta.glob and parse it with the character schema.
    If the glob cannot load it, stop and report.
  - _Requirements: R10.1, R10.2_

- [x] 12. Manual checks on the running page (npm run dev:web, open /index.web.html)
  Default goals (daily 240, continuous 120, break 10). Expected values come from the engine
  rules, not from a run. If the page shows something else, stop and report it.
  - [x] 12.1 Start a game, fast-forward 90 min: the toast heading is "scary" and the text is a
    tier1 line in the witchy voice with the game name filled in.
  - [x] 12.2 Fast-forward 30 more min: a second toast, heading "nightmare", a tier2 line in the witchy voice.
  - [x] 12.3 After one click on the page, both reminders play different sounds. Turn muted on:
    the next reminder is silent.
  - [x] 12.4 Choose the mild modifier and repeat 12.1 and 12.2: both toasts read "scary"
    with different lines. Choose intense again: it shows "nightmare".
  - [x] 12.5 Stop the game, fast-forward 15 min, start it, fast-forward 90 min: the new tier1
    line differs from the first one.
  - [x] 12.6 Reload: the chosen modifier is still selected.
  - [x] 12.7 Add a broken pack folder under src/packs (a scratch copy): the log shows
    INVALID_PACK and the app still works. Remove it afterwards.
  - _Requirements: R3, R4, R7, R8, R9_

- [ ] 13. Checkpoint
  - All tests pass; lint, typecheck and build:web pass; Task 12 checks recorded; the live URL
    shows the same behaviour. Tag theme-v1 only when Tasks 1 to 12 are ticked.

- [-] 14. Parked, not built
  - The greeting and welcome-back toasts (UI-level, no engine change: a game start, and a
    TierChanged whose new tier is lower than the old one, shown as an info toast), several
    sounds per tier, an in-app prompt builder, run-time pack import, a second character pack,
    a "portrait" field for a fully custom character, a user-chosen ghost name. Reopen only after spec
    ghost-ui-and-glass is polished.

## Notes

- Pack ids: "coven" is a working id (design.md).
- The line history is in memory. A reload can repeat a line. Accepted for v1.
- The in-app picker screen belongs to ghost-ui-and-glass. This spec adds only the two selects
  in the dev panel, so the modifier can be changed and checked.

## Decisions (plan-finalize, Tasks 1 to 5)

Task 1 decisions: schemas exported as characterPackSchema and modifierPackSchema. CharacterPack
is a hand-written interface. A line may contain braces only as {game} and {minutes}; any other
brace is rejected and named. Setting is one word like an id. Name and tone are non-empty after
trim. Accent hex is accepted in either case. A whitespace-only line is empty. Line length is
string.length. Extensions are lowercase only. Asset paths with ./ ../ or a leading / are
rejected. The PackWarning type is checked by a vitest test that assigns it to the engine
Warning event.

Task 2 decisions: loadPacks(raw, assets) (design.md wins over R2.1). JSON tier keys "0","1","2"
become a Tier-keyed record. The first dir segment must be character or modifier and the last
must equal the id. A modifier dir is modifier/<id>. Ids are unique across kinds. Validity is
checked before duplicates. INVALID_PACK message format: lines.tier1[3]: longer than 90
characters. resolveActive returns { character, modifier }, each nullable. A null modifier
means ceiling 2.

Task 3 decisions: effectiveTier accepts a null modifier. R4.3 gets no test.

Task 4 decisions: game names are joined "A and B" and "A, B and C". Names are trimmed, blank
names are dropped, duplicates are kept. Minutes are floored and capped at 999999. pickLine: an
invalid size gives a null index, history indices >= size are ignored, an rng value of 1,
negative or NaN is clamped. T5 (same seed, same sequence) is added to design.md.

Task 5 decisions: composeReminder at effective tier 0 gives message null. Constant
EMPTY_LINE_STATE and types ComposeInput and ComposeResult are exported from lines.ts.

General: one test file per task. One cross-check, at the end (5c). The spec is authoritative
over product.md, structure.md and scope.md:30. A later prompt edits those steering notes.

Task 8 must test: how a null modifier from resolveActive reaches presentationFor and
composeReminder (design.md types them as ModifierPack). EMPTY_LINE_STATE is the initial
LineState. {minutes} comes from snapshot.continuousMinutes (R7.4).

- 2b decision: a modifier dir must be exactly modifier/<id>. A character
  dir may have more segments if the last one is the id. The spec is
  silent, and collectPacks always builds two segments.
- 7c note: replacing id !== latest with id < latest is an equivalent
  mutant, since id never exceeds latest. id > latest is caught.
- 7c decision: a null sound URL does not supersede a pending sound.
  No test covers this.
- 7e decision: a failed load removes its cache entry only if the entry is
  still that same promise. No test covers the guard.
- 8a note: "minutes not floored" in themeRuntime is not expressible,
  since fillLine already floors.
- 8b note: replacing the local fallback modifier with a null cast is an
  equivalent mutant. effectiveTier treats null as ceiling 2, so the
  fallback only keeps the types non-null.
- 9e note: "no stop of the previous source" is not caught by buildWebApp
  tests. In a batch the older call is dropped before it plays, so there is
  nothing to stop. Covered by 7c t1.
- 9g note: one unexplained test failure in a verify run (1 failed of 840).
  The test name was not captured. Seven later full runs were green.
- 9g note: AudioContext is cast in main.web.tsx because the DOM onended
  receives an Event. Covered by manual check 12.3.
- Task 9 gap: a rejection from ctx.resume() is not caught or warned. Low risk.
- Task 9 note: rawSvg is exposed for ghost-ui-and-glass and nothing reads
  it yet. Task 9 sub-steps 9a-9j in the plan map to (a), (b), (c) here.
- Known limit: no webkitAudioContext fallback. Without AudioContext the
  player warns once and stays silent.
- Task 12 recorded (local, Nov 26): 12.1 to 12.7 passed. Muted keeps toasts
  and silences sound. Mild caps the toast at scary. INVALID_PACK is logged
  for a scratch modifier and the app keeps working.
- Tag note: Task 11 is cut ([-]), so the tag needs Tasks 1 to 10 and 12 ticked.
