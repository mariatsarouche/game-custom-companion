# Design Document: Theme Engine

## Overview
Packs are data. A pure core validates and resolves them. The composition root collects the
raw files and asset URLs. Two thin wrappers (notifier and sound player) apply the costume to
ports that already exist. The engine and the shell are not changed.

## Layers and files
```
src/core/themes.ts     schemas, types, loadPacks, resolveActive, effectiveTier, presentationFor
src/core/lines.ts      fillLine, pickLine, composeReminder (pure, Rng injected)
src/packs/character/<id>/pack.json + assets (images, sounds)
src/packs/modifier/<id>.json
src/adapters/web/webSoundPlayer.ts   WebAudio SoundPlayer, audio context injected
src/app/themeRuntime.ts  active theme resolver, themed notifier, themed sound source
src/app/buildWebApp.ts   (edited) collects packs, wires the wrappers, replaces the placeholder
docs/make-your-own-pack.md, docs/pack-template/pack.json, docs/asset-licenses.md
```
- src/core imports only src/core and zod. It defines its own types, because the lint rule
  blocks every path containing ports, even for types.
- Only src/app calls import.meta.glob and reads asset URLs.

## Pack format (character)
```json
{
  "id": "coven",
  "name": "Moonlit Coven",
  "setting": "witchy",
  "tone": "mischievous and theatrical, with a dry wink",
  "accessory": "img/accessory.svg",
  "room": "img/room.webp",
  "pattern": "img/pattern.svg",
  "tiers": {
    "0": { "accent": "#7a8fd6" },
    "1": { "accent": "#d68a3c", "sound": "snd/tier1.mp3" },
    "2": { "accent": "#c8283c", "sound": "snd/tier2.mp3" }
  },
  "lines": {
    "tier1": ["... {game} ...", "... {minutes} ...", "...", "...", "..."],
    "tier2": ["...", "...", "...", "...", "..."]
  }
}
```
- Paths are relative to the pack folder. Allowed placeholders: {game} and {minutes}.
- Each line is 1 to 90 characters. tier1 and tier2 are required with 5 lines or more (the
  shipped pack has 10 each). tier0 (greeting at session start) and welcomeBack (after a
  break) are optional; if present they need 5 lines or more. The shipped pack omits them and
  the runtime ignores them until a later task.
- The accent (#rrggbb) is required for tiers 0, 1 and 2. "background" is optional per tier.
  The page gradients come from the accents.
- accessory (.svg), room (.svg, .webp or .png) and pattern (.svg) are optional. A pack may
  omit all three. The shipped pack omits them for now (drawn in ghost-ui-and-glass).
- Image files end in .svg, .webp or .png. Sounds: .mp3 or .ogg, one file per tier. Tiers 1 and 2
  are required. The tier 0 sound is optional (null when absent). mp3 plays in every
  current browser.
- Unknown keys are ignored, not an error.

## Pack format (modifier)
```json
{ "id": "mild", "name": "Mild", "ceiling": 1 }
```
Shipped: "mild" (ceiling 1) and "intense" (ceiling 2). The default modifier is "intense", so
the demo can reach nightmare. The default character is "coven". Both ids are constants in
themes.ts (DEFAULT_CHARACTER_ID = 'coven', DEFAULT_MODIFIER_ID = 'intense').

## Types (src/core/themes.ts)
```ts
export type PoolName = 'tier1' | 'tier2' | 'tier0' | 'welcomeBack';  // only tier1 and tier2 required
export interface TierLook { background: string | null; accent: string; sound: string | null }
export interface CharacterPack {
  id: string; name: string; setting: string; tone: string;
  accessory: string | null; room: string | null; pattern: string | null;
  tiers: Record<Tier, TierLook>;                 // asset fields are resolved URLs
  lines: Partial<Record<PoolName, readonly string[]>>;
}
export interface ModifierPack { id: string; name: string; ceiling: 1 | 2 }
export interface Presentation {
  tier: Tier; background: string | null; accent: string; sound: string | null;
  accessory: string | null; room: string | null; pattern: string | null;
}
export interface PackWarning { type: 'Warning'; code: PackWarningCode; message: string }
export type PackWarningCode = 'INVALID_PACK' | 'DUPLICATE_PACK' | 'MISSING_ASSET';
```
Tier comes from src/core/types.ts. PackWarning is assignable to the engine's Warning
event, so the root can append it to the log unchanged.

## Loading (themes.ts)
```ts
export interface RawPack { dir: string; data: unknown }       // dir like 'character/coven'
export function loadPacks(
  raw: readonly RawPack[],
  assets: ReadonlyMap<string, string>,    // key 'character/coven/snd/tier1.mp3' -> URL
): { characters: CharacterPack[]; modifiers: ModifierPack[]; warnings: PackWarning[] }
```
- The kind (character or modifier) comes from the first segment of dir.
- Each pack is parsed with zod. A failure gives INVALID_PACK with the pack id (or dir) and the
  failing path, for example "tier1[3]: longer than 90 characters".
- Each asset path (backgrounds, sounds, accessory, room, pattern) is looked up in assets
  under dir + '/' + path. A missing one skips the pack with MISSING_ASSET. Found paths are
  replaced by their URLs. An absent optional field becomes null. A wrong extension fails the
  schema (INVALID_PACK).
- A repeated id keeps the first pack and gives DUPLICATE_PACK. One bad pack never stops
  the others.
- The root builds raw and assets with import.meta.glob (eager, JSON default export, and the
  asset glob with the url query), so core never sees Vite.

## Selection and presentation (themes.ts)
- resolveActive(ids, characters, modifiers): takes the first id that names a character pack
  and the first that names a modifier pack. A missing kind falls back to the default of that
  kind. It returns null for the character only if the default is not loaded. Consumers then
  show the plain tier name and play no sound (fail soft).
- effectiveTier(tier, modifier) = Math.min(tier, modifier.ceiling) as Tier.
- presentationFor(character, modifier, tier) = the look (accent, background, sound) of the
  effective tier, plus the pack's accessory, room and pattern (each string or null).
- The engine's tier is never changed. A mild modifier only changes what is shown and heard.

## Lines (lines.ts)
- fillLine(line, { gameNames, minutes }): {game} becomes the names joined with commas and
  "and" before the last, or "your game" when empty. {minutes} becomes Math.floor(minutes);
  NaN, negative or infinite minutes become 0. Both tokens are replaced in one pass over the
  line (one regex with a replacer), so inserted text is never re-scanned.
- pickLine(history, size, rng): { index: number | null; history: readonly number[] }.
  If size is 0 the index is null. Otherwise the candidates are the indices not in history.
  If size is below 5 the window is size - 1, so a candidate always exists. The pick is
  candidates[Math.floor(rng.next() * candidates.length)]. The new history is the old one plus
  the index, keeping the last 4 entries.
- LineState = Record<PoolName, readonly number[]>. It lives in memory only. A reload clears
  it, which is accepted for v1.
- composeReminder({ character, modifier, tier, state, rng, gameNames, minutes }) returns
  { tier: effective tier, message: string | null, state }. The pool is tier1 or tier2 of the
  effective tier. A missing or empty pool gives message null.
- composeReminder only reads tier1 and tier2. tier0 and welcomeBack are parsed and ignored (see the parked items).

## Reminder text (src/app/themeRuntime.ts)
- createThemeRuntime({ characters, modifiers, rng, getSnapshot, inner notifier }) returns:
  - notifier: on notify(n), reads the snapshot, resolves the active theme, calls
    composeReminder with n.gameNames and snapshot.continuousMinutes, then calls the inner
    notifier with { ...n, tier: effective tier, message }.
  - soundUrl(tier): the effective tier's sound URL or null.
- The line picker's rng is SeededRng(realNow()) created at startup in buildWebApp (tests
  inject their own). The engine's rng stays as it is.
- getSnapshot is a closure over a variable that buildWebApp assigns right after
  createEngine, because the notifier is needed to build the platform and the engine comes
  after it.
- ReminderNotification (src/ports/Notifier.ts) gains message?: string, and Toast
  (src/ui/toasts.ts) gains message?: string. Both are optional, so every existing test and
  caller keeps working. In both add and copy of toasts.ts the field is set only when defined
  (no message: undefined key), so existing toStrictEqual tests keep passing. ToastHost shows the message under the tier name when present.
- The shell is untouched. It still passes the engine's true tier to the sound player, and
  the themed source applies the ceiling.

## Sound (src/adapters/web/webSoundPlayer.ts)
- createWebSoundPlayer({ audio, soundUrl, onWarning }): SoundPlayer.
- audio is a small injected interface: createContext(), fetchBytes(url), and the context
  methods decodeAudioData, createBufferSource, destination, resume. Tests use a fake.
- playReminder(tier) looks up soundUrl(tier). When it is null nothing plays. Otherwise it
  decodes the file once, caches the buffer per URL, and plays it.
- When a new sound starts, the previous source still playing is stopped first (the player keeps
  the current source).
- soundUrl reads the active ids from the same snapshot as the notifier. A play before unlock()
  is a silent no-op. A play counter makes the latest playReminder win: a call whose decode
  finishes after a newer call does not start. A test asserts that no promise rejection escapes.
- Known limit: after a fast-forward batch, {minutes} and the game names come from the end of
  the jump, and only the last sound is heard.
- Every failure (no context, fetch error, decode error) is caught. The first one calls
  onWarning with code SOUND_FAILED. Only the warning is limited to one; later plays are still attempted. The app keeps running.
- unlock(): called from the first pointerdown or keydown in main.web.tsx. It creates or
  resumes the context, because browsers block audio before a user action.

## Error handling
| Case | Behaviour |
|---|---|
| Invalid pack | skipped, INVALID_PACK in the log, other packs still load |
| Missing asset file | pack skipped, MISSING_ASSET in the log |
| Saved id names no pack | engine replaces it with the default id, resolveActive falls back |
| Default character not loaded | plain tier name, no sound, no crash |
| Pool missing or empty | plain tier name |
| Audio blocked or file broken | one SOUND_FAILED warning in total, later plays still attempted |

## Correctness properties
- **T1 (effective tier):** for any tier and ceiling, the result is at most both, equals the
  tier when the ceiling is 2, and never changes the engine's tier.
- **T2 (no repeat):** for any pool of 5 to 12 lines and any number of picks with any seed,
  a pick is never among the previous 4 picks of that pool.
- **T3 (coverage):** over a long run every line of a pool is picked at least once.
- **T4 (placeholders):** for any line from the allowed set and any values, fillLine returns
  text in which no {game} or {minutes} token from the line remains. T4 generates game names
  without braces.
- **T5 (same seed):** the same seed and pool sizes give the same index sequence.
- **T5 (same seed):** the same seed and pool sizes give the same index sequence.
T2 to T5 are property tests with fast-check, with generator guards, a liveness check and
mutation runs (18 of 20), as in core-engine.

## Testing
- Unit tests next to the code. The all-packs test lives in src/app (only src/app calls
  import.meta.glob). It loads every file under src/packs (Vitest runs on Vite) and expects no
  warnings. It runs under npm test; build:web does not run tests.
- The template at docs/pack-template/pack.json uses "_help" keys (ignored by the schema). Its
  test loads the file with an import.meta.glob in src/app and checks it against the schema
  only. If the glob cannot load it, stop and report.
- AppProps (src/ui/App.tsx) gains the loaded characters and modifiers. The two DevPanel
  selects dispatch ActivePacksChanged with a de-duplicated pair [characterId, modifierId],
  built from the other select's current resolved value.
- Sound has a fake audio context. Hearing the sounds is manual.
- Task order: pure parts (schemas, loadPacks, themes, lines) can start at once. The wiring
  (notification field, toast message, themeRuntime, buildWebApp, sound) starts after the
  spec platform-and-web-shell is tagged, because it edits files built in its Task 12.

## Working ids and parked items
- The character id "coven" (Moonlit Coven, setting "witchy") is a working id. If the
  character is renamed, rename the folder with git mv and change DEFAULT_CHARACTER_ID.
  Nothing else refers to it.
- The field "setting" is one word (witchy, fantasy, zombies). The theme picker in the spec
  ghost-ui-and-glass can group by it, and the authoring prompt fills it from SETTING.
- Parked, not built: the greeting and welcome-back toasts. They are UI-level, with no engine
  change: the greeting fires on a game start, the welcome-back on a TierChanged whose new tier
  is lower than the old one, both as an info toast. Also parked: several sounds per tier with
  a no-repeat pick; an in-app prompt builder; importing a pack at run time; a second
  character pack; a "portrait" field for a fully custom character; a user-chosen ghost name.
