Nothing is written yet. `docs/plans/task-ghost-10-13.md` does not exist, and workflow rule 12 says you create files. If you run `touch docs/plans/task-ghost-10-13.md`, I'll write the plan below into it exactly as printed.

## Current state (this turn)

```
$ git status --short
 M src/app/glassCss.test.ts
 M src/ui/App.tsx
D  src/ui/DevPanel.tsx
 M src/ui/Stage.tsx
 M src/ui/glass.css
?? src/ui/cards/CostumeCard.tsx
?? src/ui/cards/costumeView.test.ts
?? src/ui/cards/costumeView.ts
?? src/ui/theme/useTheme.test.ts
?? src/ui/theme/useTheme.ts
$ git log --oneline -3
57ec1fa (HEAD -> main) feat(ui): seeded demo game, Run demo and stale toast helper, Task 7
139f1cc feat(ui): companion, library, goals, notifications and demo cards, Task 6
d23a8b8 (origin/main, origin/HEAD) docs(plan): ghost-ui-and-glass plans for Tasks 1-9
$ npx vitest run --reporter=dot | tail
 Test Files  69 passed (69)
      Tests  930 passed (930)
```

The tree matches your starting point: 930 tests in 69 files, DevPanel deleted, `useTheme` returning `accessoryUrl`.

Facts I read this turn that the plan relies on:
- `themeRuntime.ts` lines 33, 47 and 50 already cap the tier with `effectiveTier` before `inner.notify`. So `toast.tier` is the presentation tier.
- `useTheme.ts` line 40: `lookFor` is a raw lookup and does not cap.
- `ToastHost.tsx` takes only `{ shell, store }`. `glass.css` has no `.toast` rule, no motion block and no `data-flame` rule.
- `.glass-button:focus-visible` uses `var(--accent)` (glass.css, "Buttons" section).
- `ghostStates.ts` line 32 has `HEAD_BOX = '15 80 180 120'`. `ghostAsset.test.ts` line 44 pins that literal.
- `inkscape --query-all docs/art/ghost.svg` gives the ghost bounds x 12 to 197, y 86 to 239. Eyes: left x 51.7 to 80.3, y 127.2 to 165.5. Right x 95.6 to 122.7, y 126.9 to 161.

---

## C. FINAL SUB-STEPS

Labels: 10a 10b 10c 10d 10e 10f | 11a 11b 11c 11d 11e | 12a 12b 12c 12d 12e 12f 12g 12h | 13a 13b 13c 13d 13e 13f 13g 13h

These match `^[0-9]+(\.[0-9]+)?[a-z]$`. Each task starts at `a`, the letters are consecutive, and the last in each task is the read-only cross-check.

Standing conventions:
- One criterion is one `it()`, with no `it.each` and no regex characters in test names.
- Run everything with `SPEC=ghost-ui-and-glass npm run verify`.
- Full mutation loops run only for the two pure functions, 11b `toastView` and 12a `shouldShake`. Each uses the whole test file with no `-t`, and the skipped count must be 0.
- Every CSS or asset test gets one deliberate failure, restored with `cp` and checked with `cmp`.
- TSX sub-steps use grep evidence only.
- Builder reports once per task unless verify turns red.
- Never run verify in parallel with a mutation.
- CSS comments in `glass.css` must not contain the words animation, transition or keyframes outside the motion block. They must not contain `#` followed by 3, 4, 6 or 8 hex-looking characters either. `cssScan.test.ts` scans comments too.

### Task 10 (start 930)

**10a. Draft in /tmp.** R4.3, R4.4. Tests 0, repo files 0. Count 930.
The builder writes `/tmp/coven-accessory.svg` from the brief below and creates nothing in the repo.
- C1: `xmllint --noout` passes, and `grep -c ' id=' ` prints 3. The ids are exactly `flame-0`, `flame-1` and `flame-2`, once each.
- C2: `grep -niE "script|<image|foreignObject|href|url\(|\son[a-z]+\s*=" /tmp/coven-accessory.svg` prints 0 hits.
- C3: `inkscape --query-all` shows every shape inside 0..200 by 0..260. The hat's lowest point is at most y 108, so it stays clear of the eyes, which start at y 125. The lantern's left edge is at least x 134, so it stays clear of the right eye, which ends at x 124.

**10b. You copy it in.** R13.2. Tests 0. Count 930. Expect verify to show 930 in 69 files, unchanged.
- `cp /tmp/coven-accessory.svg src/packs/character/coven/accessory.svg`
- Add `"accessory": "accessory.svg",` to `pack.json`. The value is relative to the pack folder, as `collectPacks.test.ts` line 67 does with `acc.svg`.
- Add the licence row (see section 2).
- If the file name and the entry disagree, the loader skips the whole coven pack and `allPacks.test.ts` fails.

**10c. `ghostAsset.test.ts`.** R4.3, R4.4. New glob on `../packs/character/coven/accessory.svg`. Tests 2. Count 932.
- C1: the accessory is accepted by `toInlineSvg`. The output has `viewBox="0 0 200 260"`, no `id=`, no `url(`, and no `<defs`.
- C2: for t in 0, 1, 2, `class="flameId(t)"` appears exactly once. No other class starting `flame-` exists.
- Deliberate failures: add `fill="url(#g)"` and C1 fails. Rename `flame-2` to `flame-3` and C2 fails.

**10d. `collectPacks.test.ts`.** R4.3. Tests 1. Count 933.
- C1: in the real folder, coven's `accessory` URL is non-null. `rawSvg.get(url)` equals the file text and `toInlineSvg` accepts it.
- Deliberate failure: point `pack.json` at `acc.svg` and it fails.

**10e. `ghostStates.ts` and `ghostAsset.test.ts`.** R4.4, R4.5. Tests +1. Count 934.
- C1: the existing literal test is updated to the new `HEAD_BOX`. Its bounds checks stay: area under 31200, inside 200 by 260, holds both eyes.
- C2: new test "HEAD_BOX holds the hat and the lantern". It uses a new `ACCESSORY` constant, same pattern as `EYES`, copied from `inkscape --query-all` on `accessory.svg`.
- C3: `toInlineSvg(ghost, { viewBox: HEAD_BOX })` still matches the existing cropped check.
- Provisional value from the brief: `'20 18 156 164'`. Area is 25584. The builder re-measures it. You check it by eye in Task 13.
- Deliberate failure: set `HEAD_BOX` y back to 80 and C2 fails.

**10f. Cross-check, read-only.** Verify shows 934 in 69 files. Map R4.3, R4.4, R13.2 (the licence row is grep evidence, not a test). List MISSING.

### Task 11 (start 934)

**11a. `glass.css` and `glassCss.test.ts`.** R4.4. Tests 2. Count 936.
Three rules, one per tier, each with a two-selector list and `display: none`:
```
.ghost[data-flame='flame-0'] .flame-1,
.ghost[data-flame='flame-0'] .flame-2 { display: none; }
```
The same pattern applies for `flame-1` hiding `.flame-0` and `.flame-2`, and for `flame-2` hiding `.flame-0` and `.flame-1`. The test reads each rule with `rule(css, 'a,\nb')`, the precedent of the `.eye-left,\n.eye-right` test.
- C1: each tier hides exactly the other two flame groups and never its own.
- C2: after `stripMotionBlock(css)` the three rules are still there. They must not live in the no-preference block, because the flame size is a static cue (R12.4).
- Deliberate failures: rename `flame-1` in one selector and C1 fails. Move a rule into a no-preference block and C2 fails.

**11b. `toastView.ts` and `toastView.test.ts`.** R10.1, decision note "Task 11 must test". Export `toastView(toast, lookFor)`.
- You create: `touch src/ui/toastView.ts src/ui/toastView.test.ts`.
- Returns `{ tier, tierName, badge, accent, message: string | null, games: string }`. `lookFor` is `(tier: Tier) => string`.
- Tests 3. Count 939 in 70 files.
- C1: tier name and badge come from `toast.tier`. Tiers 0, 1, 2 give spooky/"Tier 0", scary/"Tier 1", nightmare/"Tier 2".
- C2: the accent is `lookFor(toast.tier)`, called once with the exact tier, with no second cap.
  - With a spy `lookFor`, the recorded args are `[tier]`.
  - With `resolveTheme` under Mild, a tier-2 toast gets `tiers[2].accent`.
- C3: `message` is null when absent (never `''`). `games` is joined with `', '`. A frozen input toast is untouched.
- Mutations:
  - `Math.min(tier, 1)` before `lookFor`: C2.
  - `lookFor(0)`: C2.
  - Two calls to `lookFor`: C2.
  - Swap tier names 1 and 2: C1.
  - Badge `Tier ${tier + 1}`: C1.
  - `message ?? ''`: C3.
  - `join('')`: C3.
- Vacuity: a function returning the fixed `#8a63d2` is caught by C2, because the fixture's three accents differ.

**11c. `glass.css` and `glassCss.test.ts`: toast CSS.** R10.1, R10.2. Tests 3. Count 942.
Classes: `.toast-host .toast .toast-avatar .toast-title .toast-badge .toast-line .toast-actions`. Write one rule per class with no grouped selector that ends in `.ghost` or `.stage-blob`.
- C1: `.toast` has `background: var(--card-fill-solid)`, `border: 2px solid var(--toast-accent)`, `border-radius: var(--radius)`. Its `box-shadow` contains `var(--shadow)` and `color-mix(in srgb, var(--toast-accent) 40%, transparent)`. It has no `backdrop-filter` and no blur.
- C2: `.toast-title`, `.toast-badge` and `.toast-line` take `color: var(--text)`. `.toast-badge` border is `var(--toast-accent)`. No `.toast*` rule contains `var(--accent)`.
- C3: `.toast-host` is `position: fixed`, with `display: flex` and `flex-direction: column` (not `column-reverse`, so issue order is kept). `.toast .ghost` has `transform: none` and a fixed width, so the tier-2 scale 1.12 cannot overflow the avatar.
- Deliberate failures: change the fill to `var(--card-fill)` and C1 fails. Use `var(--accent)` for the badge and C2 fails. Use `column-reverse` and C3 fails.

**11d. `ToastHost.tsx` and `App.tsx`.** R4.3, R10.1, R10.2. Tests 0. Count 942.
- C1: props gain `lookFor: (tier: Tier) => string` and `accessorySvg?: string`. App passes `theme.lookFor` and the existing `accessorySvg`.
  - `grep -nE "effectiveTier|Math\.min|ceiling|useTheme|characterName" src/ui/ToastHost.tsx src/ui/toastView.ts` prints 0 hits.
  - The render uses `toastView(toast, lookFor)`.
- C2: each toast sets `--toast-accent` inline from `view.accent`, typed like `GhostStyle` with no `any`. It renders `<Ghost tier={toast.tier} crop="head" accessorySvg=…/>` in `.toast-avatar`, plus tier name, badge, `message` when not null, the games, and the buttons "I'm taking a break" and "Dismiss".
- C3: the list is rendered in store order (no `sort`, no `reverse`). The live-region attributes sit where Q3 says.

**11e. Cross-check, read-only.** Verify shows 942 in 70 files. Map R4.4, R10.1, R10.2 and the "must test" note. R10.3 is covered by 7h and 8d. The manual tier-look check moves to 13.

### Task 12 (start 942)

**12a. `moment.ts` and `moment.test.ts`.** R5.4. Export `shouldShake(previous: Tier | null, current: Tier): boolean`.
- You create: `touch src/ui/theme/moment.ts src/ui/theme/moment.test.ts`.
- Tests 3. Count 945 in 71 files.
- C1: true exactly for 0→2 and 1→2.
- C2: `previous` null gives false for all three tiers (load and reload).
- C3: false for 2→2, 2→1, 2→0, 1→1, 0→1 and 0→0.
- Mutations:
  - `<` to `<=`: C3.
  - Drop `current === 2` or use `>= 2`: C3 (0→1).
  - `previous ?? 0`: C2.
  - Remove the null guard: C2.
  - Swap arguments: C1.
  - Return true: C2.
  - Return false: C1.
- Vacuity: a function that never shakes is caught by C1.

**12b. `App.tsx` and `Stage.tsx`.** R5.4. Tests 0. Count 945.
- C1: App keeps `previous` in a `useRef<Tier | null>(null)`. An effect on `theme.tier` calls `shouldShake(previous.current, theme.tier)`, then stores the tier.
- C2: on true it sets the moment and starts `scheduler.setTimeout(…, 450)`. The cleanup calls `scheduler.clearTimeout`. No `window.setTimeout` appears (grep 0 hits).
- C3: `Stage` takes `moment?: boolean` and writes `data-moment="shake"` on the `.stage` root only. No CSS variable is added, so Stage still writes only `--accent`, `--glow` and `--ghost-scale`.

**12c. `Ghost.tsx`.** R5.4. Tests 0. Count 945.
- C1: wrap the current `.ghost` element in `<div className="ghost-shell" data-tier={tier} data-crop={crop}>`. The classes `ghost`, `ghost-layer`, `ghost-base`, `ghost-accessory` and their nesting stay as they are.
- C2: the scale stays on `.ghost` (inline `--ghost-scale`, unchanged).
- C3: `glassCss.test.ts` ('ghost is 160px wide…') and `ghostAsset.test.ts` still pass. Count is unchanged at 945.

**12d. `glass.css` and `glassCss.test.ts`: animations.** R12.1, R5.4. Tests 3. Count 948.
All animations go in one `@media (prefers-reduced-motion: no-preference) {` block, at the end of the file. `cssMotion.ts` matches this exact header, so a combined `… and (…)` query would not be stripped. Selectors:
- `.ghost-shell[data-crop='full'][data-tier='0']` runs `ghost-float` for 6s.
- `.ghost[data-flame='flame-1'] .flame-1` runs `lantern-flicker`.
- `.stage[data-moment='shake'] .ghost-shell[data-crop='full']` runs `ghost-shake` for 400ms, with a peak of 4px.
- The toast fade-in depends on Q2.

Tests:
- C1: the block exists exactly once. `stripMotionBlock(css)` differs from `css` and contains no `@keyframes`, `animation` or `transition`. This is the liveness check, because a file with no block would pass the scan trivially.
- C2: the float is 6s and is bound to tier 0 on the full ghost only. The flicker is bound to `flame-1` only.
- C3: the shake is 400ms with 4px. Every rule that names `data-moment` targets only `.ghost-shell`, so there is no page effect. No `.stage-blob`, `.stage-vignette` or `.stage-scrim` rule names it.
- Deliberate failures: move one `@keyframes` outside the block (cssScan and C1 fail). Change 6s to 5s (C2). Change 4px to 6px and add `.stage[data-moment='shake'] .stage-blob` (C3).

**12e. `glass.css` and `glassCss.test.ts`: transitions.** R5.5, R12.1. Tests 3. Count 951.
- C1: `.stage-blob` has `transition: opacity 400ms …` inside the block.
- C2: `.ghost` has `transition: transform 400ms …` inside the block.
- C3: those are the only two `transition` declarations in the file. None names `--glow`, `--ghost-scale`, `all`, `filter`, vignette, pattern or the eyes. There is no `@property`.
- `glassCss.test.ts` existing tests use `rule(css, '.stage-blob')` and `rule(css, '.ghost')`, which also catch rules inside the block. They still read the first `opacity:` and `transform:` declaration, so put the block last in the file.
- Deliberate failures: add `transition: all` (C3). Add `@property --glow` (C3). Change 400ms to 300ms (C1).

**12f. `glass.css` and `glassCss.test.ts`: focus ring.** R12.3. Tests 2. Count 953.
Replace `.glass-button:focus-visible` with one top-level `:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }`. It covers summary, button, input and select.
- C1: the `:focus-visible` rule has exactly `2px solid var(--text)` and an `outline-offset` of at least 2px.
- C2: no rule whose selector contains `focus` mentions `--accent`. Neither `glass.css` nor `index.css` contains `outline: none` or `outline: 0`.
- Deliberate failures: put `--accent` back (C1 and C2). Add `outline: none` to `index.css` (C2).

**12g. `toastView.test.ts`: not colour alone.** R12.4. Tests 1. Count 954.
- C1: across tiers 0, 1, 2 the tier names are three different strings, the badges three different strings, and the `eyeState` values three different values. This reads `toastView`, `tierName` and `eyeState` together.
- Deliberate failure: make `EYES` tiers 0 and 1 equal and C1 fails.

**12h. Cross-check, read-only.** Verify shows 954 in 71 files. Map R3.3, R5.4, R5.5, R10.4, R12.1 to R12.4. The R10.4 reading depends on Q2. Reduced-motion and keyboard checks go to Task 13.

### Task 13 (count stays 954)

**13a. Builder edits `tasks.md`, Task 13 only (existing file).** Add sub-steps e onward for the checklist items below. Do not tick anything. Check: `git diff --stat` shows only `tasks.md`, and the count of `- [x]` lines is unchanged.

**13b. You: 1366x768, intense.** Checklist A, screenshots S1 to S5. First run `mkdir -p docs/screenshots`.

**13c. You: 390 and 360 px.** Checklist B, screenshots S6 and S7.

**13d. You: keyboard only.** Checklist C, screenshot S11.

**13e. You: reduced motion.** Checklist D.

**13f. You: card flows and persistence.** Checklist E.

**13g. Defect loop.** See the defect rule at the end of this section.

**13h. Cross-check, read-only.** Verify shows 954 in 71 files. Map R1.4, R3.3, R12.2, R12.3, R13.3 and every checklist item (A1 to E12) to a screenshot name or a note in `docs/writeup-notes.md`. List MISSING. Run `find docs/screenshots -size +500k`, which must print nothing.

#### Manual checklist (every item from tasks.md and the decisions note)

**A. Layout and Run demo at 1366x768**
- A1: `/` and `/index.web.html` show one page (R1.1). Open states are right: Room, Companion, Costume, Library, Goals and Notifications open, Demo controls collapsed (R2.3). Tab title is "Costume Companion (web)". The favicon shows the ghost (4f).
- A2: Ghost is about 240 px wide on a wide screen (R4.5). Room has the gradient because coven ships no room picture (R5.1). Hat and lantern are visible. The HEAD_BOX crop is checked by eye in the Costume preview and the toast avatar (decision, Task 4).
- A3: Intense modifier, default goals 240/120/10. One press of Run demo walks tier 0, 1, 2 with no console errors (7g). The button shows "Step n of 3". A second press cancels. "Press Reset demo before running again." appears after a run. With `demodemo` removed the button is disabled with a hint (Q11).
- A4: Each tier: glow and ghost scale change and the page accent stays (8e). The eyes go relaxed, narrowed, wide (R4.2). The lantern flame goes full, small, out (R4.4). Tier name and badge show at every tier (R12.4).
- A5: The toast accent follows the tier (8e). Tiers 1 and 2 look different from each other (11c, see Q4 for tier 0). Avatar, tier name, badge, line and both buttons are present. There is no character name. Several toasts stack in issue order. The "Take a break" button clears the toast.
- A6: The tier-2 shake plays once on the rise to 2 and not on load or reload (R5.4). Float at tier 0 and flicker at tier 1 are visible (R12.1). The glow and scale ease over 400 ms (R5.5).
- A7: Take a break after tier 2. Toasts of a higher tier clear (R10.3).
- A8: Squint test at thumbnail size, at all three tiers (R3.3). Text is readable at every tier.
- A9: Performance on an ordinary laptop is acceptable, with at most seven blurred cards (R2.4). If not, lower `--blur`, then drop a blob.
- A10: Mild modifier: presentation tier stops at 1. Toasts show tier 1. The engine tier in Demo controls reaches 2 (7g).
- A11: Library `demodemo` is seeded once on an empty library. After removing it and reloading it is not re-added (R11.2).
- A12: Companion shows "idle" with no open session (R6.2).

**B. Narrow widths**
- B1: At 390 px and 360 px the layout is one column with the room card first (R1.4). No sideways scroll, including with a toast open at 360 px. The ghost is about 160 px wide.

**C. Keyboard only**
- C1: Tab reaches every control. Every card opens and closes with Enter or Space (3c).
- C2: The focus ring is 2 px in `--text` with an offset. It is visible on summary, buttons, inputs, checkboxes, and the costume segments (Q10) (R12.3).
- C3: Run demo works from the keyboard (13b). Toast buttons are reachable.

**D. Reduced motion (OS setting on, then off)**
- D1: With it on: no float, no flicker, no shake, no toast animation, no transitions (R12.2, R10.4). Glow and scale change instantly.
- D2: Tier is still readable with the sound muted and motion reduced (R3.3, R12.4). With the setting off, motion returns.

**E. Cards and persistence**
- E1: Add game: an error shows under the form and nothing is added (R7.4). A good add clears the fields and the errors (R7.3). Label reads "Executable or process name" (R7.2).
- E2: Remove a game. It leaves the Library list and every readout (R7.1). Per-game minutes are labelled "today" (Q12).
- E3: Goals: a bad value shows errors and keeps the old goals. A good value clears the errors (R9.1). Labels say minutes.
- E4: Notifications: "enabled" off stops toasts and not sound. "Muted" on stops sound and not toasts. The two are independent (R9.2). No frequency setting exists (R9.3).
- E5: Costume: pick each character and each modifier. The ceiling changes at once. The choice survives a reload (9b). The chosen state shows a ring, not an outline (Q8 of Tasks 6-9).
- E6: The ghost appears on the page at least three times (room, costume preview, toast avatar) with no clash of ids (4f).
- E7: The page works with no accounts and offline (product pillar 4). Data survives a reload (core checklist 8).

#### Screenshots for README, write-up and video

All go in `docs/screenshots`, each under 500 KB. PNG or WebP; compress with `convert` if over.

| ID | File | Used for |
|---|---|---|
| S1 | `tier0-1366x768.png` | README tier shot, write-up |
| S2 | `tier1-1366x768.png` (toast visible) | README tier shot |
| S3 | `tier2-1366x768.png` (toast visible) | README tier shot, video thumbnail |
| S4 | `mild-cap-1366x768.png` (Demo controls open: engine 2, presentation 1) | README "how the ghost works" |
| S5 | `demo-controls-1366x768.png` | write-up |
| S6 | `narrow-390-tier2.png` | README (responsive) |
| S7 | `narrow-360-tier2.png` | README, R1.4 evidence |
| S8 | `toast-tier1.png`, `toast-tier2.png` (crops) | write-up, README |
| S9 | `costume-card.png` (chosen ring, hat avatars) | write-up, video |
| S10 | `ghost-tiers-strip.png` (three head crops side by side) | README "how the ghost works" |
| S11 | `focus-ring.png` | write-up (R12.3) |

Video clips (screen recording, not screenshots): the tier-2 shake, the Run demo walk, and the toast stack.

#### Defect rule (13g)
- Log each defect as D-n: checklist id, expected, actual, requirement id. Save to `docs/writeup-notes.md` (existing file). Surprises go there too (13d in tasks.md).
- Blocking defects (crash, console error, sideways scroll, unreadable text, a requirement failed) are fixed now. Each fix is its own sub-step: one source file plus its test, with verify green.
- When a pure helper or a CSS rule could have caught it, add one regression test. Otherwise the evidence is the re-run checklist item and a new screenshot.
- Cosmetic defects are logged first, and you decide whether to fix them before the Dec 2 freeze.
- Anything that needs a spec change stops and goes to you. No new features. Never tick, never commit.

---

## 2. Task 10 art brief, file lookup, tests that change

**Brief for `/tmp/coven-accessory.svg`.**
- Root: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260">`. No `width` or `height`, no `<defs>`, no gradients, clipPaths or filters, no `<title>` or `<desc>`.
- Ids go on exactly three groups. `toInlineSvg` removes every other id, so any `url(#…)` reference would dangle. Colours are fixed hex inside the svg.
- Draw order, bottom to top: arm outline, arm, hat brim, hat cone, hat band, lantern ring, cap, glass, three flame groups, base.

| Part | Element and numbers | Colours |
|---|---|---|
| Brim | `<ellipse cx="80" cy="97" rx="50" ry="10">` | fill `#3b2868`, stroke `#cdb8ff` 2 |
| Cone | `<path d="M53 97 C58 74 70 52 84 38 C92 30 101 26 113 28 C105 37 103 47 107 59 C111 74 111 88 108 97 Z" stroke-linejoin="round">` | fill `#4a3380`, stroke `#cdb8ff` 2 |
| Band | `<path d="M55 88 Q81 97 107 88 L108 97 Q81 107 53 97 Z">` | fill `#e0902e` |
| Arm outline | `<path d="M100 154 Q132 126 152 120" fill="none" stroke-linecap="round">` | stroke `#0b0d14` 11 |
| Arm | the same path | stroke `#f4f1ea` 7 |
| Ring | `<circle cx="152" cy="120" r="5" fill="none">` | stroke `#c9a24a` 2 |
| Cap | `<path d="M140 134 L164 134 L158 126 L146 126 Z">` | fill `#c9a24a` |
| Glass | `<rect x="141" y="134" width="22" height="36" rx="3">` | fill `#2a2230`, stroke `#c9a24a` 2 |
| Base | `<rect x="138" y="170" width="28" height="6" rx="2">` | fill `#c9a24a` |

The arm start (100,154) sits inside the ghost body, which spans x 26 to about 104 at y 150.

The three flames, all inside the glass (y 134 to 170) and centred on x 152:

| Group | Content |
|---|---|
| `<g id="flame-0">` (full) | `M152 140 C161 150 161 162 152 168 C143 162 143 150 152 140 Z` fill `#ffb340`, plus an inner `M152 151 C156 156 156 163 152 166 C148 163 148 156 152 151 Z` fill `#fff1b8` |
| `<g id="flame-1">` (small) | `M152 156 C157 161 157 166 152 168 C147 166 147 161 152 156 Z` fill `#ff9a1f` |
| `<g id="flame-2">` (out) | wick `M151 168 L151 163 L153 163 L153 168 Z` fill `#6b5f78`, plus smoke `M152 160 C147 154 157 150 152 144` stroke `#9aa0b4` 2, no fill, `opacity="0.6"` |

Whole accessory bounds: x 30 to 166, y 26 to 176. These numbers are a first draft. The decisions note says to check HEAD_BOX by eye in Task 13.

`toInlineSvg` hazards the builder avoids: attribute names starting with `on`, any `href`, text nodes containing ` one = `, and a prolog or comments (they are stripped, but not needed).

**How the file is found.**
- `collectPacks()` already globs `../packs/**/*.{mp3,ogg,svg,webp,png}` as `?url` and `../packs/**/*.svg` as `?raw`. A new svg under `src/packs/character/coven/` appears with no code change.
- `assets` gets the key `character/coven/accessory.svg`. `rawSvg` is keyed by the URL value.
- `loadPacks` resolves `pack.json` `accessory: "accessory.svg"` to that URL.
- `resolveTheme` returns it as `accessoryUrl`, and App reads `rawSvg.get(theme.accessoryUrl)`.

**cssScan colour rule.** `cssScan.test.ts` globs only `../ui/**/*.css` and `../index.css`. Hex inside an svg is not scanned, so that test needs no change. 10c adds the svg-side guard: no `url(` and no ids.

**Licence rows (`docs/asset-licenses.md`).**
- Add one row under "Ghost and drawings", in the style of the favicon row: `src/packs/character/coven/accessory.svg | Own design (witch hat, lantern), drafted by Kiro from numbers, adjusted by hand | Maria Tsarouchi (concept), draft by Kiro | original, MIT with the repo | Draft by Kiro, copied unchanged | <date>`.
- No row is needed for HEAD_BOX or for screenshots. Task 14b revisits the table for the README.

---

## 3. Task 11 answers

- **Where `ToastHost` gets `theme.lookFor`.** From a prop. App already calls `useTheme`, so it passes `lookFor={theme.lookFor}` and `accessorySvg={accessorySvg}`. `ToastHost` does not import `useTheme` or `effectiveTier`.
- **How `toast.tier` stays uncapped.** `themeRuntime.ts` lines 33, 47 and 50 cap it once, before `inner.notify`. `toastView(toast, lookFor)` passes `toast.tier` unchanged to `lookFor`, and `lookFor` does not cap. The two guards are the C2 test in 11b and the grep in 11d C1.
- **`data-flame` selectors.** `Ghost.tsx` already writes `data-flame="flame-N"` on `.ghost`, and `toInlineSvg` turns the ids into classes. 11a uses the three two-selector rules shown above. They sit outside the motion block.
- **What tests can cover it.** The pure `toastView` (11b), the flame rules (11a), the toast CSS (11c), and the accessory asset (10c, 10d). The rendering itself is manual (A4 and A5).

---

## 4. Task 12 answers

- **Inside the no-preference block:** the keyframes `ghost-float`, `lantern-flicker`, `ghost-shake` and, per Q2, `toast-in`. The animation bindings for those four. The two 400 ms transitions, `.stage-blob` on opacity and `.ghost` on transform.
- **Outside the block:** every static rule, including the flame hiding, the toast rules, the focus ring and all colours. Reduced motion then gets everything except motion.
- **Shake wrapper.** 12c adds `div.ghost-shell` around `.ghost`.
  - It leaves the classes `ghost`, `ghost-layer`, `ghost-base` and `ghost-accessory` untouched, so the 'ghost is 160px wide…' test still passes.
  - The scale and its transition stay on `.ghost`. The shake and the float run on `.ghost-shell`, so the two transforms cannot clash.
  - The float is bound to tier 0 and the shake is bound to tier 2, so they never share a moment.
  - `[data-crop='full']` keeps motion off the avatar and the Costume preview.
- **Motion scan and `stripMotionBlock`.**
  - `cssScan.test.ts` test 1 strips the block and fails on any `animation`, `transition` or `@keyframes` left, comments included.
  - The header must read `@media (prefers-reduced-motion: no-preference) {` with no `and`. A block that never closes is not stripped, so the scan fails loudly.
  - The scan alone passes if there is no block at all. 12d C1 is the liveness guard against that.

---

## 6. Existing tests that could break

| Task | Test (file) | Why |
|---|---|---|
| 10b | 'load with zero warnings, and coven is among them (so the checks below are not vacuous)' (`allPacks.test.ts`) | A wrong accessory path or extension makes the loader skip coven |
| 10b | 'the real folder loads with zero warnings' (`collectPacks.test.ts`) | Same reason |
| 10b | 'every rawSvg key is an asset url that ends in svg' (`collectPacks.test.ts`) | Was vacuous, now runs over the new svg |
| 10e | 'HEAD_BOX is four finite numbers, inside the ghost viewBox, smaller than it, and holds both eyes' (`ghostAsset.test.ts`, literal at line 44) | The literal and the 60 percent area rule |
| 10e | 'toInlineSvg accepts ghost.svg and the output has the three classes and no ids, prolog or comments' (`ghostAsset.test.ts`) | Builds a regex from `HEAD_BOX` |
| 11, 12 | 'ghost is 160px wide, 240px from 900px, eyes scale from the centre, fills use important, buttons use tokens' (`glassCss.test.ts`) | `rule(css, '.ghost')` also reads rules inside the block |
| 12e | 'stage layers stack base, blobs, pattern, scrim, vignette, content and use the atmosphere variables' (`glassCss.test.ts`) | `rule(css, '.stage-blob')` reads the block rule too. Safe only if the block comes last |
| 11c, 12d | 'no css file has animation or transition or keyframes outside the no-preference block' (`cssScan.test.ts`) | Any motion word outside the block, comments included |
| 11c | 'no css file except tokens.css has a hex colour or an rgb, rgba or hsl colour' (`cssScan.test.ts`) | A raw colour in toast CSS or a comment |
| 12d | 'card class blurs with var(--blur) only and nothing animates a blur' (`glassCss.test.ts`) | Keyframes must not name a filter |
| 12f | none by name | The old accent focus rule has no test |
| 12c | 'costume chosen state uses border or box-shadow, not outline' (`glassCss.test.ts`) | Only reads the chosen rules, unaffected by the focus rule |

---

## 7. Cross-requirement hits

- **Avatar contents.**
  - `requirements.md` line 176: "the ghost's head and hat for that tier as an avatar".
  - `design.md` line 147: "The ghost head avatar shows that tier (eye state and lantern flame)".
  - These disagree on the lantern. See Q1.
- **Toast animation.**
  - `requirements.md` line 189: "THE SYSTEM SHALL NOT animate the toast under prefers-reduced-motion".
  - `tasks.md` line 203 (12a): "the toast fade-in" inside the no-preference block. This agrees with R10.4 only if read as "not animated under reduced motion". See Q2.
- **Live region.** `requirements.md` line 186: "with role status and aria-live polite". The existing `ToastHost` has `aria-live="polite"` on the host. See Q3.
- **Shake wrapper.** `requirements.md` lines 114 to 115 and `design.md` lines 196 to 198 agree with `tasks.md` 12b: outer wrapper, scale on the inner element.
- **Transitions.** `requirements.md` lines 116 to 119 agree with `design.md` lines 195 to 199 and `tasks.md` 12a.

---

## 8. Open questions (not decided)

- **Q1.** Does the toast avatar include the lantern? R10.1 says "head and hat". Design line 147 says "eye state and lantern flame". This sets `HEAD_BOX`. The brief above includes the lantern and gives `20 18 156 164`. Without the lantern it would be about `20 18 120 90`-wide.
- **Q2.** Is there a toast fade-in at all? `tasks.md` 12a lists "the toast fade-in". R10.4 and your Task 12 note say no toast animation. If there is one, it sits inside the block only.
- **Q3.** Where do `role="status"` and `aria-live="polite"` go? The host now has `aria-live`. Nested live regions can announce twice.
- **Q4.** Reminders exist only for tiers 1 and 2 (pools are `tier1` and `tier2`). What does "tiers 0, 1 and 2 each look different" mean for the toast at tier 0 (11c, `tasks.md`)?
- **Q5.** Which element carries `data-moment`? The spec says "App sets data-moment" and names no element. The plan puts `data-moment="shake"` on `.stage`. Is the value `shake` right?
- **Q6.** The float, flicker and shake amplitudes and the flicker duration are not in the spec. Only "6 s", "400 ms" and "4 px" are given. Suggested defaults: float ±6 px, flicker 1.4 s on opacity from 0.7 to 1. The plan puts motion on the room ghost only (`data-crop='full'`).
- **Q7.** The avatar and Costume preview ghost get the tier-2 scale 1.12 from `Ghost.tsx`. The plan sets `transform: none` there. Is that right?
- **Q8.** Fixed hex in the svg, as in the brief, or `style="fill:var(--accent,#8a63d2)"` on the band so it follows the pack accent? Fixed hex shows the same in a standalone preview.
- **Q9.** File name and place: `src/packs/character/coven/accessory.svg`, no copy in `docs/art/` (the ghost has one). Right?
- **Q10.** `.costume-segments` has `overflow: hidden`, which clips the focus ring of the inner buttons. Use `outline-offset: -2px` on `.costume-segment:focus-visible`, or drop the overflow? R12.3 says "with an offset".
- **Q11.** `ToastHost` takes its accent from the pack active now, not the pack active when the toast was issued. If the user switches pack, open toasts change accent. Accept?
- **Q12.** `ACCESSORY` bounds in the 10e test are copied by hand from `inkscape --query-all`, the same as `EYES`. Accept that pattern?
- **Q13.** Who edits `tasks.md` Task 13 (13a)? The builder may edit the existing file but must not tick. Confirm.
- **Q14.** Risk to confirm manually (A6): a reload at tier 2 must not shake. `useSnapshot` takes `engine.getSnapshot()` after `buildWebApp` awaits the load. If the engine recomputes the tier on its first tick, a 0→2 rise could look like a shake.

---

## Sizing-check table

| Sub-step | Criteria | Files | New exports | Tests |
|---|---|---|---|---|
| 10a | 3 (command evidence) | 0 repo | 0 | 0 |
| 10b | 1 (verify stays green) | you | 0 | 0 |
| 10c | 2 | 1 | 0 | 2 |
| 10d | 1 | 1 | 0 | 1 |
| 10e | 3 | 2 | 0 (const changes) | 1 |
| 10f | cross-check | 0 | 0 | 0 |
| 11a | 2 | 2 | 0 | 2 |
| 11b | 3 | 2 | 1 | 3 |
| 11c | 3 | 2 | 0 | 3 |
| 11d | 3 (grep) | 2 | 0 | 0 |
| 11e | cross-check | 0 | 0 | 0 |
| 12a | 3 | 2 | 1 | 3 |
| 12b | 3 (grep) | 2 | 0 | 0 |
| 12c | 3 (grep) | 1 | 0 | 0 |
| 12d | 3 | 2 | 0 | 3 |
| 12e | 3 | 2 | 0 | 3 |
| 12f | 2 | 2 | 0 | 2 |
| 12g | 1 | 1 | 0 | 1 |
| 12h | cross-check | 0 | 0 | 0 |
| 13a | 1 | 1 | 0 | 0 |
| 13b to 13f | manual | 0 | 0 | 0 |
| 13g | per defect | 2 | 0 | per defect |
| 13h | cross-check | 0 | 0 | 0 |

No row breaks a limit (at most 3 criteria, at most 2 files, at most 1 new export).

Expected totals: 930, then 934 after Task 10, 942 after Task 11, 954 after Task 12. Test files: 69, then 70 (11b), then 71 (12a). Sub-steps that add no test file need no extra `touch`.

## Suggestions (out of scope)
- Share one `tierBadge(tier)` helper between `companionView` and `toastView`. Both now format `Tier ${tier}`.
- Add a small `docs/art/` copy of the accessory if you want the art source kept next to `ghost.svg`.

Plan not approved. Waiting for the user.