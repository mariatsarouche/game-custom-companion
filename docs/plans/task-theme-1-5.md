# Plan: theme-engine, Tasks 1 to 5 (final)
Inputs: task-plan, plan-review (CHANGES NEEDED), user decisions (Q1-Q14, changes 1-9).
Nothing in this file has been built, created or ticked.
Run every check with: SPEC=theme-engine npm run verify

## Baseline (run this turn)
git status --short: empty. HEAD a83c54e.
npx vitest --run: 43 files, 689 tests.
Final expected: 50 files, 779 tests (689 + 90).

## Labels
1a 1b 1c 1d 2a 2b 2c 2d 2e 3a 3b 3.1a 4a 4b 4c 4d 4.1a 4.1b 4.1c 4.1d 5a 5b 5c
Relabelled from the plan: 1a-1c, 2a-2c, 4a-4c, 5a-5b (more sub-steps after decisions).

## Standing conventions
- One criterion = exactly one it(). A table is a loop inside that it(), with
  expect(value, 'context') messages. No it.each, so the counts below are exact.
- Test names contain no regex characters (no . ( ) [ ] { } $ ^ * + ? | backslash).
- Mutation runs execute the WHOLE new test file (no -t). Print the skipped count
  every run; it must be 0, else the run is invalid and is redone.
- Save the source first: cp src/core/X.ts /tmp/X.ts.orig. After each mutation:
  cp /tmp/X.ts.orig src/core/X.ts && cmp /tmp/X.ts.orig src/core/X.ts.
- Never run verify in parallel with a mutation.
- Each test file builds its own small fixtures. Do not edit test-helpers.ts.
- Imports in src/core files: zod, vitest, fast-check and same-folder files only.
- Units: minutes is a count of minutes, may be fractional, floored in fillLine only.
  size is a line count. history holds 0-based indices, at most 4 entries.
  Line length is string.length (UTF-16 units). rng.next() is in [0, 1).
- Property tests: no numRuns. Each mutation is run 20 times (fresh seeds); at least
  18 of 20 runs must fail. Guards are counted inside the property run.

## Assumptions (builder must not change them; the user confirms before 1a)
ASM1 Asset path rule: reject a path with a segment equal to "." or "..", or one that
     starts with "/". Examples rejected: ./a.svg, ../a.svg, a/../b.svg, a/./b.svg, /a.svg.
ASM2 "Invalid size" for pickLine means not a non-negative integer: NaN, negative,
     fractional, Infinity.
ASM3 INVALID_PACK message = "<id, or dir if no id>: <path>: <reason>". Path style is
     lines.tier1[3] (dot between names, [n] for indexes). Only the first zod issue is
     reported. Reasons: "empty line", "longer than 90 characters",
     'unknown placeholder "{foo}"'.
ASM4 Offender naming for braces: the complete {...} group with no brace inside, if
     there is one; otherwise the single brace character. Always in double quotes.
ASM5 rng Infinity is treated like a value >= 1; -Infinity like a negative value.
ASM6 presentationFor and composeReminder take a ModifierPack (not null), as design.md
     types them. Only effectiveTier accepts null (Q7). Task 8 decides the null path.
ASM7 A duplicate id that also has a missing asset is unspecified. It is not tested.
     The builder reports which order the code uses.
ASM8 Test 2d.5 (invalid and missing file gives INVALID_PACK only) follows from
     "validity before duplicates" (Q8); it was not decided on its own.
ASM9 R2.1 says loadPacks(raw); the user decided loadPacks(raw, assets).

## B. Files the user creates (touch before the named sub-step)
1a src/core/themes.ts, src/core/themes.test.ts
2a src/core/themes.load.test.ts
3a src/core/themes.present.test.ts
3.1a src/core/themes.property.test.ts
4a src/core/lines.ts, src/core/lines.test.ts
4.1a src/core/lines.property.test.ts
5a src/core/lines.compose.test.ts

# C. FINAL SUB-STEPS
The user authorised up to 5 criteria on unit-test sub-steps. Property sub-steps have 3.
Every sub-step: at most 2 files, at most 1 new exported function.

## Task 1: pack schemas (R1.1-R1.6). Files: themes.ts, themes.test.ts

### 1a  R1.1 R1.5 R1.6  | 5 tests | 689 + 5 = 694 (44 files)
Exports: characterPackSchema, modifierPackSchema, DEFAULT_CHARACTER_ID,
DEFAULT_MODIFIER_ID, types PackWarning, PackWarningCode, and the design.md pack types.
The character schema in 1a covers only: id, name, setting, tone, tiers (accent and
optional sound as plain strings), lines.tier1 and lines.tier2 as string arrays.
Later sub-steps tighten it. No new function.
Tests (themes.test.ts):
 t1 accepts a valid character pack
    Fixture: id coven, name Moonlit Coven, setting witchy, tone dry, accents #7a8fd6
    #d68a3c #c8283c, sounds snd/tier1.mp3 snd/tier2.mp3, 5 lines in tier1 and tier2.
    Expect success true and data.id coven.
 t2 modifier ceiling accepts 1 and 2, rejects 0, 3, one and a half, and a missing name
    Expect success for ceiling 1 and 2; failure for 0, 3, 1.5; failure with no name.
 t3 id accepts lowercase digits hyphens and rejects uppercase space underscore empty, both kinds
    Pass: a-b-2. Fail: Coven, a b, a_b, empty string. Run against both schemas.
 t4 default ids are coven and intense
 t5 PackWarning is assignable to the engine Warning event
    const w: PackWarning = {type:'Warning', code:'INVALID_PACK', message:'m'};
    const e: Extract<OutgoingEvent, {type:'Warning'}> = w; then expect(e.code)
    toBe INVALID_PACK. Compiles under tsc (verify) and passes in vitest.
Mutations (each must fail the named test):
 - id regex without ^ ...... t3 (a b)      - id regex without $ ...... t3 (a b)
 - id regex allows _ ....... t3 (a_b)      - id regex gets the i flag . t3 (Coven)
 - ceiling min(1).max(2) ... t2 (1.5)      - swap the two default ids . t4
 - modifier schema z.any() . t2            - character schema z.any() . t3
 - PackWarning.code typed number ... npm run typecheck fails (t5 line); not vitest.
Vacuity: a schema rejecting everything fails t1; z.any() fails t2 and t3.

### 1b  R1.2 R1.3 R1.4  | 5 tests | 694 + 5 = 699
Tighten lines in the character schema. No new export.
Tests (themes.test.ts), base pack = 1a fixture; fiveLines = l1..l5:
 t1 line length 90 passes and 91 fails naming pool and index, length is UTF-16 units
    tier1[3] = 90 x 'a' passes; 91 x 'a' fails with issue.path ['lines','tier1',3] and
    message 'longer than 90 characters'. 45 x U+1F600 (length 90) passes; 46 x U+1F600
    (length 92) fails.
 t2 empty and whitespace-only lines fail naming pool and index
    tier2[0] = '' , '   ' and a tab: path ['lines','tier2',0], message 'empty line'.
 t3 game and minutes tokens pass and any other brace fails and is named
    Pass: 'Hi {game}', '{minutes} min', '{game}{minutes}{game}'. At tier1[1] fail with
    path ['lines','tier1',1] and message containing the quoted offender:
    'x {foo} y' -> "{foo}"; '{Game}' -> "{Game}"; '{}' -> "{}"; 'oops {' -> "{";
    'a {game' -> "{"; 'oops }' -> "}".
 t4 tier1 and tier2 need 5 lines, 4 fails, missing fails
    4 lines in tier1 fails with path ['lines','tier1']; 4 in tier2 fails; 5 pass;
    lines without tier1 fails; without tier2 fails.
 t5 optional tier0 and welcomeBack need 5 lines, line rules apply, absent passes
    5 lines pass; 4 fail with path ['lines','tier0'] and ['lines','welcomeBack'];
    welcomeBack[2] of 91 chars fails with path ['lines','welcomeBack',2]; absent passes.
Mutations:
 - max(90) -> max(91) ... t1       - max(90) -> max(89) ... t1
 - length by code points (Array.from) ... t1 (46 emoji)
 - min(1) -> min(0) ... t2         - no trim on the empty check ... t2 (spaces)
 - add foo to the allowed list ... t3
 - placeholder match case-insensitive ... t3 ({Game})
 - stray braces not checked ... t3 (oops {)
 - tier pool min(5) -> min(4) ... t4 (4 passes)   - min(5) -> min(6) ... t4
 - tier1 pool made optional ... t4 (missing passes)
 - optional pool min(5) -> min(4) ... t5          - tier0 made required ... t5
Vacuity: schemas accepting any strings fail t1 to t4.

### 1c  R1.1 R1.2  | 5 tests | 699 + 5 = 704
Tighten tiers and optional asset fields. No new export.
Tests (themes.test.ts):
 t1 accent accepts either case, rejects short, named and malformed colours in every tier
    Pass #7a8fd6, #7A8FD6, #aBc123. Fail #fff, red, #GGGGGG, 7a8fd6, #7a8fd6a, empty.
    Each fail in tiers 0, 1 and 2 has path ['tiers','<tier>','accent'] (the tier
    differs per case). A missing accent in each tier fails with the same path.
 t2 sound tiers 1 and 2 required, tier 0 optional, only mp3 and ogg lowercase
    Missing tier1 sound: path ['tiers','1','sound']; missing tier2 likewise. Missing
    tier0 sound passes. Pass a.mp3 and a.ogg. Fail a.wav, a.MP3, a.png, a (also in tier 0).
 t3 background optional per tier, only svg webp png lowercase
    Absent in all tiers passes. Pass .svg .webp .png. Fail .gif .jpg .PNG with path
    ['tiers','2','background'] (and tiers 0 and 1).
 t4 accessory room pattern optional, each with its own extensions
    All three absent passes. accessory: .svg ok, .png and .webp fail. room: .svg .webp
    .png ok, .gif and .SVG fail. pattern: .svg ok, .png and .webp fail.
 t5 unknown keys at pack tier and lines level are ignored including help keys
    Add extra:1 and _help at pack level, note in tiers['1'], _help in lines: success true.
Mutations:
 - accent regex without # ... t1     - accent regex with {3} instead of {6} ... t1
 - accent lowercase only ... t1      - accent allows 8 digits ... t1 (#7a8fd6a)
 - add gif ... t3        - drop webp ... t3        - extension check case-insensitive ... t2
 - accessory accepts png ... t4      - pattern accepts png ... t4   - room accepts gif ... t4
 - tier1 sound optional ... t2       - tier0 sound required ... t2
 - .strict() on pack, tier or lines (one run each) ... t5
 - accent optional ... t1
Vacuity: all fields optional fails t1, t2 and t4.

### 1d  R1.1 R1.3  | 4 tests | 704 + 4 = 708
Asset path shape, setting, name, tone, missing fields. No new export.
Tests (themes.test.ts):
 t1 asset paths with dot, dot dot or a leading slash are rejected in all nine fields
    Nine fields: background tiers 0,1,2; sound tiers 0,1,2; accessory; room; pattern.
    Per field, with a valid extension: ./a.svg, ../a.svg, a/../b.svg, a/./b.svg, /a.svg
    fail with the field path; img/a.svg passes (ASM1).
 t2 setting is one word like an id
    Pass witchy, sci-fi, a1. Fail 'two words', Witchy, a_b, empty, ' witchy'. Path ['setting'].
 t3 name and tone must not be empty after trim
    '' and '   ' fail with path ['name'] and ['tone']; ' Moonlit ' passes.
 t4 missing id, name, setting, tone, tiers or lines fails naming the field
    Remove each in turn: path [field]. Remove tiers['1']: path ['tiers','1'].
Mutations:
 - skip the path check for one field at a time (9 runs) ... t1
 - check only a leading ./ ... t1 (a/../b.svg)    - allow a leading / ... t1
 - setting regex allows space ... t2               - setting regex allows uppercase ... t2
 - name min(1) without trim ... t3                 - tone not checked ... t3
 - any of the six fields optional (one run each) ... t4
Vacuity: a schema ignoring these fields fails t2 and t3.

## Task 2: loader and selection (R2.1-R2.4, R3.1, R3.2). Files: themes.ts, themes.load.test.ts
Fixtures in themes.load.test.ts: fullPack(id) with all nine asset fields, distinct
accents per tier (#000001 #000002 #000003); minimalPack(id); assets maps keyed
'character/<id>/<path>' with URLs like '/u/bg0.webp'.

### 2a  R2.1 R2.4  | 5 tests | 708 + 5 = 713 (45 files)
New exports: loadPacks, type RawPack. 2a implements dir kind, schema parse and URL
lookup only; duplicates and missing assets come in 2c and 2d. Tests give every asset.
 t1 kind comes from the first dir segment and lists keep input order
    raw: character/coven, modifier/mild, character/ghoul, modifier/intense.
    characters ids [coven, ghoul]; modifiers ids [mild, intense], ceilings [1, 2];
    warnings []; characters[0].lines.tier1 equals its 5 input lines.
 t2 asset paths become URLs from the assets map
    fullPack coven: tiers[0..2].background, tiers[0..2].sound, accessory, room,
    pattern each equal the literal URL given in the map (nine distinct URLs).
 t3 absent optional fields become null
    minimalPack: accessory, room, pattern, three backgrounds and tier 0 sound are null
    (toBeNull, so undefined fails).
 t4 tier keys 0 1 2 become a tier keyed record
    tiers[0].accent '#000001', tiers[1].accent '#000002', tiers[2].accent '#000003';
    Object.keys(tiers) equals ['0','1','2'].
 t5 empty input gives empty lists and no warnings
    loadPacks([], new Map()) toEqual {characters: [], modifiers: [], warnings: []}.
Mutations:
 - kind from the last segment ... t1       - raw path returned instead of URL ... t2
 - undefined instead of null ... t3        - tiers shifted by one ... t4
 - loader returns empty lists ... t1, t2   - lines dropped from output ... t1
 - modifier ceiling dropped ... t1
Vacuity: always-empty loadPacks fails t1 and t2.

### 2b  R2.2  | 4 tests | 713 + 4 = 717
No new export. Adds INVALID_PACK reporting and the dir rules.
 t1 INVALID_PACK message is id, path and reason
    dir character/bad, id bad, tier1[3] = 91 x 'a'. warnings toEqual [{type:'Warning',
    code:'INVALID_PACK', message:'bad: lines.tier1[3]: longer than 90 characters'}].
 t2 INVALID_PACK for a pack without an id names the dir
    dir character/broken, data {name:'x'}: one INVALID_PACK, message starts with
    'character/broken: '.
 t3 one bad pack among good ones, the others load in input order
    [good g1, bad, good g2]: characters ids [g1, g2]; one warning, code INVALID_PACK.
 t4 dir rules reject unknown first segment, last segment not the id, deeper modifier dir
    Rejected, each with one INVALID_PACK whose message contains the dir and nothing
    loaded: theme/coven; coven; character/other (data id coven); modifier/x/mild.
    Accepted: character/pack/coven (given matching assets).
Mutations:
 - message without the id ... t1           - path style lines.tier1.3 ... t1
 - reason text changed ... t1              - stop at first bad pack (break) ... t3
 - dir check skipped ... t4 (theme/coven)  - last-segment check skipped ... t4
 - modifier dir allowed to be deeper ... t4
 - id missing and message omits dir ... t2

### 2c  R2.3  | 3 tests | 717 + 3 = 720
No new export. Adds duplicate handling.
 t1 a repeated id keeps the first and reports DUPLICATE_PACK with the id
    Dirs character/coven (name First), character/a/coven (Second), character/b/coven
    (Third): characters has one pack named First; two warnings, code DUPLICATE_PACK,
    each message contains coven.
 t2 ids are unique across kinds
    character mild then modifier mild: the modifier is skipped with DUPLICATE_PACK.
    Reversed order: the character is skipped.
 t3 validity comes before duplicates
    [valid coven, invalid coven]: warnings are exactly one INVALID_PACK, no
    DUPLICATE_PACK. [invalid coven, valid coven]: coven loads; only INVALID_PACK.
Mutations:
 - keep the last duplicate ... t1          - duplicate check per kind only ... t2
 - duplicate check before the schema ... t3 (invalid gets DUPLICATE_PACK)
 - invalid pack registers its id ... t3 (second case reports DUPLICATE_PACK)
 - report INVALID_PACK for duplicates ... t1

### 2d  R2.4  | 5 tests | 720 + 5 = 725
No new export. Adds the asset existence check. Nine fields: background tiers 0,1,2;
sound tiers 0,1,2; accessory; room; pattern.
 t1 MISSING_ASSET for each background and sound field
    Loop over 6 fields: fullPack, assets without only that key. characters [],
    one warning MISSING_ASSET, message contains the full key.
 t2 MISSING_ASSET for accessory room and pattern
    Loop over 3 fields, same expectations.
 t3 asset key is dir plus slash plus path and the warning names it
    Map keyed 'img/room.webp' (no dir): MISSING_ASSET, message contains
    'character/coven/img/room.webp'. Map keyed with the dir: the pack loads.
 t4 a pack missing an asset is skipped and the others load
    [good, one missing, good]: two characters in input order; one warning.
 t5 an invalid pack with a missing file reports INVALID_PACK only
    91-char line plus a missing key: warnings are exactly one INVALID_PACK (ASM8).
Mutations:
 - skip the check for one field at a time (9 runs: bg0 bg1 bg2 s0 s1 s2 accessory
   room pattern) ... t1 for the first six, t2 for the last three
 - key built without dir ... t3 and t1     - code INVALID_PACK instead ... t1
 - load the pack anyway with the raw path ... t1, t4
 - asset check before the schema ... t5
Vacuity: a loader that never checks assets fails t1 and t2.

### 2e  R3.1 R3.2  | 5 tests | 725 + 5 = 730
New export: resolveActive(ids, characters, modifiers) returning
{ character: CharacterPack | null, modifier: ModifierPack | null }.
Fixtures: characters [coven, ghoul]; modifiers [mild, intense] (coven and intense are
the defaults).
 t1 two valid ids give that character and modifier, reversed order gives the same
    ['ghoul','mild'] and ['mild','ghoul'] both give ghoul and mild.
 t2 the first id of each kind wins
    ['ghoul','coven','mild','intense'] gives ghoul and mild (last-match gives
    coven and intense).
 t3 an unknown modifier replaced by the default character id keeps the character
    ['ghoul','coven'] gives character ghoul and modifier intense (the default).
 t4 an empty list gives both defaults
    characters listed as [ghoul, coven]: [] gives coven and intense, not the first
    loaded pack.
 t5 a default that is not loaded gives null
    characters [ghoul] with [] gives character null. modifiers [mild] with [] gives
    modifier null (not mild). ['ghoul'] with characters [ghoul] gives ghoul.
Mutations:
 - take the last match ... t2              - position 0 and 1 instead of kinds ... t1
 - first loaded pack instead of default ... t4, t5
 - throw instead of null ... t5            - ignore ids, return defaults ... t1
Vacuity: always-defaults fails t1.

## Task 3: effective tier and presentation (R4.1-R4.4). Files: themes.ts, themes.present.test.ts
Fixture (present): looks tier0 accent #111111 bg /u/bg0 sound /u/s0; tier1 #222222
/u/bg1 /u/s1; tier2 #333333 /u/bg2 /u/s2; accessory 'acc', room 'room', pattern 'pat'.

### 3a  R4.1 R4.4  | 3 tests | 730 + 3 = 733 (46 files)
New export: effectiveTier(tier, modifier) with modifier ModifierPack | null.
 t1 effective tier table for every tier and both ceilings
    (0,1)->0 (1,1)->1 (2,1)->1 (0,2)->0 (1,2)->1 (2,2)->2.
 t2 mild modifier at tier 2 gives tier 1
 t3 a null modifier means ceiling 2
    null with tiers 0, 1, 2 gives 0, 1, 2.
Mutations: Math.min -> Math.max ... t1, t2    - ceiling replaced by 2 ... t1, t2
 - ceiling - 1 ... t1       - null treated as ceiling 1 ... t3
 - null throws ... t3       - returns tier ... t2
Vacuity: returning the input tier fails t2.

### 3b  R4.2 R4.4  | 5 tests | 733 + 5 = 738
New export: presentationFor(character, modifier, tier) (ASM6).
 t1 intense modifier presents the look of each tier
    Tiers 0,1,2 give result.tier 0,1,2 and that tier's accent, background, sound.
 t2 mild modifier presents tier 1 at tier 2
    Ceiling 1: input 0 gives tier 0 and look 0; input 1 gives tier 1 and look 1;
    input 2 gives tier 1, accent #222222, /u/bg1, /u/s1.
 t3 accessory room and pattern come back as given or null
    'acc', 'room', 'pat' in their own fields; a pack with all null gives three nulls.
 t4 a missing background gives null
    Tier 2 background null: result.background toBeNull; other tiers keep theirs.
 t5 a missing tier 0 sound gives null
    toBeNull (not '' and not undefined).
Mutations: raw tier used for the look ... t2     - result.tier is the raw tier ... t2
 - swap room and pattern ... t3        - '' for an absent background ... t4
 - undefined for an absent background ... t4     - '' for an absent sound ... t5
 - look of tier + 1 (clamped) ... t1   - always tier 0 look ... t1
Vacuity: a function returning tier 0's look fails t1.

### 3.1a  T1 property for effectiveTier  | 3 tests | 738 + 3 = 741 (47 files)
File: themes.property.test.ts. Arbitraries: tier fc.constantFrom(0,1,2); ceiling
fc.constantFrom(1,2); modifier built from the ceiling. No numRuns (100 runs cover 6).
 t1 T1 the result is at most the tier and at most the ceiling
 t2 T1 the result equals the tier when the ceiling is 2 and is lowered otherwise
    Oracle without Math.min: ceiling 2 -> tier; ceiling 1 -> (tier === 2 ? 1 : tier).
    Also a null modifier gives the tier.
 t3 T1 guard all six combinations are generated and tier above ceiling really lowers
    Count each of the 6 pairs: each > 0. Count of (2,1) > 0 and for those the result is 1.
Mutations (20 runs each, at least 18 must fail): Math.min -> Math.max ... t1, t2
 - ceiling replaced by 2 ... t1, t2    - return tier ... t1, t2    - ceiling - 1 ... t2
Vacuity: always 0 fails t2; returns-its-input fails t1 on (2,1).
R4.3 (engine tier unchanged) has no test: primitive input, vacuous (decision Q10).

## Task 4: placeholders and picker (R5.1-R5.5, R6.1-R6.4). Files: lines.ts, lines.test.ts

### 4a  R5.1-R5.4  | 5 tests | 741 + 5 = 746 (48 files)
New export: fillLine(line, { gameNames, minutes }). No min/cap yet (4b).
 t1 game names join with commas and and
    ['Halo'] -> 'Halo'; ['A','B'] -> 'A and B'; ['A','B','C'] -> 'A, B and C';
    ['A','B','C','D'] -> 'A, B, C and D' (line '{game}').
 t2 names are trimmed, blank names dropped, duplicates kept
    [' A ','','   ','B','B'] -> 'A, B and B'; [' A '] -> 'A'.
 t3 no usable name gives your game
    [] and ['',' '] -> 'your game'.
 t4 minutes are rounded down
    'Played {minutes}': 59.9 -> 'Played 59'; 0.9 -> 'Played 0'; 60 -> 'Played 60';
    1.999 -> 'Played 1'.
 t5 a repeated token is replaced each time and a line without tokens is unchanged
    'Hi {game}, {game}! {minutes} and {minutes}' with ['A'] and 5 -> 'Hi A, A! 5 and 5';
    'no tokens here' -> 'no tokens here'.
Mutations: Oxford comma 'A, B, and C' ... t1     - ' & ' ... t1
 - 'your game' text changed ... t3      - Math.round ... t4     - Math.ceil ... t4
 - no g flag ... t5                     - no trim ... t2        - blanks kept ... t2
 - duplicates removed ... t2
Vacuity: returning the line fails t1 to t4.

### 4b  R5.1 R5.4 R5.5  | 5 tests | 746 + 5 = 751
No new export. Adds guards, one-pass replacement, the 999999 cap.
 t1 minutes that are NaN, negative or infinite become 0
    'M={minutes}': NaN, -1, -0.5, Infinity, -Infinity, -0, 0, 0.5 all give 'M=0'.
 t2 a game name containing the minutes token is not re-scanned
    '{game} for {minutes}', ['{minutes}'], 5 -> '{minutes} for 5'.
 t3 a game name with dollar patterns is inserted literally
    'x {game} y' with names ['a$&b'], ['$1'], ["$'"], ['$`'], ['$$'] gives the
    literal name in place.
 t4 a game name containing the game token is not re-scanned
    '{game}' with ['{game}','x'] -> '{game} and x'.
 t5 huge minutes are capped at 999999
    1e21, 1234567.8, 999999.9 -> '999999'; 999999 -> '999999'; 999998.9 -> '999998'.
Mutations: no isFinite guard ... t1 (Infinity)    - negative guard `< -1` ... t1 (-0.5)
 - guard after floor with wrong test ... t1       - {game} pass then {minutes} pass ... t2
 - string replacement instead of a function ... t3
 - loop until stable ... t4     - cap 1000000 ... t5     - no cap ... t5 (1e+21)
Vacuity: output 0 for every number fails 4a t4.

### 4c  R6.1 R6.2  | 5 tests | 751 + 5 = 756
New export: pickLine(history, size, rng): { index: number | null; history: readonly number[] }.
 t1 size 0 gives a null index and the history unchanged
    pickLine([2,3], 0, rng) -> {index:null, history:[2,3]}; rng.next not called.
 t2 an invalid size gives a null index and the history unchanged
    NaN, -1, 2.5, Infinity, -Infinity with history [1]: index null, history [1] (ASM2).
 t3 a pool of 5 never repeats within 4 picks over 40 seeded picks
    SeededRng(42), size 5, 40 picks: each index integer 0..4 and not among the
    previous min(i,4) picks (taken from the returned indices).
 t4 history keeps the last 4 entries and the input history is not mutated
    Frozen [0,1,2,3], size 6, stub rng 0: candidates [4,5] -> index 4, history
    [1,2,3,4]; input still [0,1,2,3]. [] with size 5, rng 0 -> index 0, history [0].
 t5 pools of 1 to 4 lines use a window of size minus 1
    Stub rng 0. size 1: [] -> 0, [0] -> 0. size 2: [] -> 0, [0] -> 1, [0,1] -> 0.
    size 3: [0,1] -> 2, [0,1,2] -> 0. size 4: [0,1,2] -> 3, [0,1,2,3] -> 0.
Mutations: window 4 -> 3 ... t3     - window 4 -> 5 ... t3 (no candidate)
 - drop the candidate filter ... t3, t5      - Math.round ... 4d t1
 - keep the whole history ... t4      - mutate the input ... t4 (frozen)
 - small window size - 2 ... t5       - size 0 gives index 0 ... t1
 - invalid size treated as 0 pool size 1 ... t2
Vacuity: always index 0 fails t3; never picking fails t3.

### 4d  R6.1 R6.2  | 4 tests | 756 + 4 = 760
No new export. Fixture: size 5, history [0,1], candidates [2,3,4].
 t1 rng 0 picks the first candidate and just below 1 picks the last
    stub 0 -> 2; 0.33 -> 2; 0.34 -> 3; 0.5 -> 3; 0.999999 -> 4.
 t2 an rng value of 1, negative, NaN or infinite is clamped
    1 -> 4; 5 -> 4; Infinity -> 4; -0.5 -> 2; -Infinity -> 2; NaN -> 2 (ASM5).
 t3 each pick calls only next, exactly once
    A Proxy rng throws on any property other than next and counts next calls: one call
    per pick for sizes 1, 3, 5 and 12 (with a suitable history).
 t4 history entries at or above size or repeated are ignored
    Size 5, history [7,9,1,1] and [1,1,1,1]: candidates [0,2,3,4]; rng 0 -> 0 and
    0.999999 -> 4 in both.
Mutations: Math.floor -> Math.round ... t1 (0.5)    - no clamp ... t2
 - call next twice ... t3                  - read another property of rng ... t3
 - candidates by size minus history length ... t4
 - an out-of-range entry occupies a slot ... t4

### 4.1a  T2 no repeat  | 3 tests | 760 + 3 = 763 (49 files)
File: lines.property.test.ts. Arbitraries: size fc.oneof(fc.constantFrom(5,12),
fc.integer 5..12); picks fc.oneof(fc.constantFrom(5,60), fc.integer 1..60); seed fc.integer().
 t1 T2 a pick is never among the previous 4 picks
    SeededRng(seed); previous picks come from the returned indices, not the history.
 t2 T2 guard sizes 5 and 12 and long runs are generated
    Counts: size 5 > 0, size 12 > 0, picks above 4 in at least 50 percent of cases,
    size 5 with picks of 5 or more > 0.
 t3 T2 liveness every pick is an integer in range and the window fills
    Every index Number.isInteger and 0..size-1; at least one pick has 4 earlier picks.
Mutations (20 runs each, at least 18 fail): window 3 ... t1    - window 5 ... t3, t1
 - no candidate filter ... t1       - never picks (null) ... t3
Vacuity: a picker that never picks fails t3.

### 4.1b  T3 coverage  | 3 tests | 763 + 3 = 766
 t1 T3 every index of the pool is picked within 400 picks
    Size 5..12 (oneof constantFrom(5,12) and integer), any seed; set of picks equals 0..size-1.
 t2 T3 guard sizes above 5 are generated and 30 percent are 8 or more
    Count size > 5 > 0; count size >= 8 at least 30 percent of cases.
 t3 T3 liveness all 400 picks are integers in range
    Number.isInteger and 0..size-1 for each pick; exactly 400 picks made.
Mutations (20 runs each): always index 0 ... t1    - floor(rng * (len - 1)) ... t1
 - first candidate only ... t1       - undefined index ... t3
Vacuity: a picker cycling 0..4 fails t1 for size above 5.

### 4.1c  T4 placeholders  | 3 tests | 766 + 3 = 769
Line generator: 1 to 8 parts, each text (0 to 8 chars, no braces, includes spaces and
unicode), {game} or {minutes}; weights make repeated tokens common. Max length 72.
Names: array of 0 to 4 from constantFrom('', '$&', '$1', 'game', 'minutes', unicode) or
brace-free strings. Minutes: constantFrom(NaN, Infinity, -Infinity, -1, -0.5, 0, 0.5,
59.9, 1e21, 999999, 999999.9) or fc.double or fc.integer. Brace-free names make
adjacent braces impossible (Q1).
 t1 T4 no token from the line remains and fragments keep their order
    Output has no brace; each non-empty fragment is found in order with indexOf.
 t2 T4 guard line shapes names and minutes are all generated
    Counts > 0 for: lines with game only, minutes only, both, a repeated game, a
    repeated minutes; names empty, $&, game, minutes, unicode; minutes NaN, Infinity,
    -Infinity, negative, float, 1e21, 0.
 t3 T4 liveness a line with a token changes and matches the exact text
    Single name (non-blank): expected text built from parts with name.trim() and
    minutes text (not finite or negative -> '0', else min(999999, floor)) .
Mutations (20 runs each): no g flag ... t1, t3   - replace only game ... t1
 - replace only minutes ... t1       - return '' ... t3 (and t1 when fragments exist)
 - return the line ... t1, t3

### 4.1d  T5 same seed same sequence  | 3 tests | 769 + 3 = 772
 t1 T5 the same seed gives the same sequence
    Pool sizes list from fc.array(fc.integer 5..12, 1..4 items), 20..60 picks, two
    SeededRng(seed) runs give identical index sequences.
 t2 T5 control different seeds give different sequences
    Sizes 8..12 only (candidates >= 4 every pick, so collisions are negligible),
    30 picks, seeds a and b with (a >>> 0) !== (b >>> 0): sequences differ in all cases.
 t3 T5 guard sizes runs and non-trivial sequences are generated
    Sizes 5 and 12 each > 0; picks 20..60; sequences with more than one distinct index
    in at least 90 percent of cases.
Mutations (20 runs each): module counter changing the result per call ... t1
 - ignore rng and take the first candidate ... t2   - fixed index 0 ... t2, t3
 - call next twice is deterministic: NOT caught here; caught by 4d t3.
Vacuity: a picker ignoring rng passes t1 and fails t2.

## Task 5: compose a reminder (R7.1, R7.3). Files: lines.ts, lines.compose.test.ts
Fixture: pool tier1 ['T1 a {game}','T1 b {minutes}','T1 c','T1 d','T1 e'], tier2
['T2 a','T2 b','T2 c','T2 d','T2 e']; stub rng 0; gameNames ['Halo']; minutes 0.
Types: ComposeInput { character, modifier, tier, state, rng, gameNames, minutes },
ComposeResult { tier, message: string | null, state }. LineState = Record<PoolName,
readonly number[]>.

### 5a  R7.1  | 4 tests | 772 + 4 = 776 (50 files)
New export: composeReminder(input): ComposeResult. Also exported: EMPTY_LINE_STATE.
 t1 EMPTY_LINE_STATE has four empty pools
    toEqual {tier0:[], tier1:[], tier2:[], welcomeBack:[]}.
 t2 intense at tier 1 picks from tier1, fills the line and grows the tier1 history
    Result {tier:1, message:'T1 a Halo', state:{tier0:[], tier1:[0], tier2:[],
    welcomeBack:[]}}. EMPTY_LINE_STATE still equals four empty arrays afterwards.
 t3 mild at tier 2 uses tier1 pool, returns tier 1 and leaves tier2 history unchanged
    Ceiling 1, tier 2: message 'T1 a Halo', tier 1, state.tier1 [0], state.tier2 [].
 t4 tier1 and tier2 histories stay separate over alternating calls
    Calls tier1, tier2, tier1, tier2 (rng 0): histories end tier1 [0,1], tier2 [0,1]
    with messages 'T1 a Halo', 'T2 a', 'T1 b 0', 'T2 b'.
Mutations: pool by raw tier ... t3     - history key by raw tier ... t3
 - result.tier is the raw tier ... t3  - return the old state after a pick ... t2
 - message not filled ... t2           - EMPTY_LINE_STATE missing a key ... t1
 - mutate the shared constant ... t2   - single shared history ... t4
Vacuity: always-null message fails t2 to t4.

### 5b  R7.3  | 3 tests | 776 + 3 = 779
No new export. rng stub throws if called.
 t1 a missing pool gives message null and the state unchanged
    Character without tier1: message null, tier 1, state equals the input state.
 t2 an empty pool gives message null and the state unchanged
    tier1 = []: same expectations.
 t3 effective tier 0 gives message null and the state unchanged
    Intense at tier 0 and mild at tier 0, with a 5-line tier0 pool present: message
    null, tier 0, state equal to the input.
Mutations: '' instead of null ... t1, t2     - tier0 pool read ... t3
 - pick before the null check (rng throws) ... t1, t2, t3
 - history updated on null ... t1, t2, t3     - throw on a missing pool ... t1

### 5c  read-only cross-check
No edits. Paste: npm run verify exit lines and counts (expect 50 files, 779 tests);
git status --short (expect only the 9 new files, plus tasks.md, design.md and this plan);
cat -n of exports (grep -n "^export" src/core/themes.ts src/core/lines.ts); grep -n
"^import" src/core/themes.ts src/core/lines.ts (only zod and same-folder files).
Table of R1.1-R1.6, R2.1-R2.4, R3.1-R3.2, R4.1-R4.4, R5.1-R5.5, R6.1-R6.4, R7.1, R7.3
against test names. List MISSING items. R2.5 R2.6 R3.3 R4.3 R7.2 R7.4 are not in
Tasks 1-5 and are not checked.

# D. REVIEW TABLE
| Review item | Where applied |
|---|---|
| Req 1: first versus last in resolveActive, R6.1 test | 2e t2; 4d t3 |
| Req 2: exactly one next() test; liveness integer in range | 4d t3; 4.1a t3; 4.1b t3 |
| Req 3: 4.1d control with long runs and distinct seeds | 4.1d t2 (sizes 8..12, 30 picks, a>>>0 != b>>>0) |
| Req 4: nine asset fields, distinct per-tier values, /i and first-vs-last | 2d t1, t2; 3b; 1a t3; 2e t2 |
| Req 5: regex-free test names, skipped count per run | Standing conventions |
| Req 6: criteria limit, one test per criterion, t5 as vitest, counts | up to 5 authorised; 1a t5; counts per step |
| Req 7: loadPacks(raw, assets) and tier-key conversion | ASM9; 2a t4 |
| Req 8: open questions quoted and decided | decisions note; ASM1-ASM9 for what remains |
| Req 9: 4.1c line generator stated | 4.1c header |
| Opt: SPEC=theme-engine verify | taken, in every sub-step |
| Opt: drop Q12, add T5 to design.md | taken (A) |
| Opt: presentationFor tier equals effectiveTier | taken inside 3b t1 and t2 (literals) |
| Opt: rng >= 1 guard test | taken, 4d t2 |
Extra finding from this pass: the 4.1d control at size 5 is flaky (the sequence is
fixed by the first 4 picks, about 1 in 120 collisions), so the control uses sizes 8..12.

# E. BUILDER PROMPT
Use the step-task skill. Spec: .kiro/specs/theme-engine, Tasks 1 to 5.
Binding rules: the section "Decisions (plan-finalize, Tasks 1 to 5)" at the end of
.kiro/specs/theme-engine/tasks.md, and the Assumptions ASM1-ASM9 and Standing
conventions in docs/plans/task-theme-1-5.md. Read that file with cat -n. Section C is
the full sub-step list (labels, tests, fixtures, mutations, expected counts).
Labels: 1a 1b 1c 1d 2a 2b 2c 2d 2e 3a 3b 3.1a 4a 4b 4c 4d 4.1a 4.1b 4.1c 4.1d 5a 5b 5c.
File constraints: edit only the files named in the current sub-step. Create nothing; the
user made every file with touch. If a file is missing, tell me its path and stop.
Standing rules:
- Never run verify or any check in parallel with a mutation.
- Before a mutation: cp the source to /tmp. Restore with cp and confirm with cmp after
  each mutation. Leave no mutation in the file.
- Run mutations on the whole test file, without -t. Print the skipped count each run.
- A mutation that passes where it should fail is reported, not fixed.
- Stop on any conflict with the code or the spec, and ask.
- Do not commit. Do not tick tasks.
After each sub-step paste raw: git status, git diff --stat, cat -n of the new code and
tests, SPEC=theme-engine npm run verify exit lines and counts (compare with the
expected count), each mutation's failing test names, and the cmp output.
Do the first sub-step ONLY (1a), then stop and wait for my continue.
