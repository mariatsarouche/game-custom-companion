I can't write `docs/plans/task-ghost-1-5.md`. Your rules say I never create files, and the task-plan skill is read-only. The plan is below, and you can paste it into that file. Create the file first with `touch docs/plans/task-ghost-1-5.md`.

Two other notes:
- `docs/plans/task-theme-6-9.md` does not exist. I used `docs/plans/task-theme-1-5.md` as the format reference.
- `tasks.md` has no "Execution order" note. Its Notes block is lines 3 to 11, and I read it.

# Plan: ghost-ui-and-glass, Tasks 1 to 5 (draft, not approved)

Run every check with `SPEC=ghost-ui-and-glass npm run verify`.

## Current state (run this turn)
```
git status --short        -> (empty)
git log --oneline -3      -> 30d7e58 (HEAD -> main) docs(spec): ghost-ui-and-glass fixes from verifier review
                             c953fbf (tag: theme-v1, origin/main, origin/HEAD) docs(spec): tick theme-engine Task 13
                             38aea1c docs(spec): tick theme-engine Task 12 and record results
npx vitest run            -> Test Files 55 passed (55) / Tests 852 passed (852)
```
Expected final: 66 files, 918 tests (852 + 66). Task 1 adds 0 tests.

## Labels
`1a 1b 1c 1d | 2a 2b 2c 2d 2e 2f 2g 2h 2i | 3a 3b 3c | 4a 4b 4c 4d 4e 4f 4g 4h 4i 4j 4k 4l 4m 4n 4o | 5a 5b 5c 5d 5e 5f`

Each label is the task number plus one lowercase letter, consecutive, and the last letter of each task is the read-only cross-check. These labels differ from the a, b, c letters in tasks.md. The tasks.md letters are builder sub-steps, not checkboxes (tasks.md line 9).

## Standing conventions
- One criterion is one `it()`. A table is a loop inside that `it()` with `expect(value, 'context')`. No `it.each`, so the counts are exact.
- Test names contain no regex characters.
- Mutation runs execute the whole new test file (no `-t`). Print the skipped count every run. It must be 0, or the run is invalid and is redone.
- Save before mutating: `cp <file> /tmp/<name>.orig`. After each mutation: `cp /tmp/<name>.orig <file> && cmp /tmp/<name>.orig <file>`.
- Never run verify in parallel with a mutation.
- A mutation that passes where it should fail is reported, not fixed.
- CSS text tests live in `src/app`. They read files with `import.meta.glob('../ui/**/*.css', { query: '?raw', import: 'default', eager: true })`, following the `collectPacks.ts` pattern.
- Each test file builds its own fixtures. Imports are vitest and same-folder files only.
- Units:
  - tier is a count (0, 1 or 2).
  - glow, vignette, pattern, scrim and alpha are unitless fractions from 0 to 1.
  - Colour channels are 0 to 255.
  - Contrast ratio is unitless, from 1 to 21.
  - Widths and breakpoints are px.
  - viewBox values are SVG user units.
  - No minutes or ms are used in Tasks 1 to 5. The 400 ms transition belongs to Task 12.

## Files you create (touch before the named sub-step)
```
2a  touch src/ui/tokens.css src/app/tokens.test.ts
2b  mkdir -p src/ui/theme && touch src/ui/theme/atmosphere.ts src/ui/theme/atmosphere.test.ts
2c  touch src/ui/theme/contrast.ts src/ui/theme/contrast.test.ts   (2d reuses both files)
2e  touch src/app/tierContrast.test.ts
2f  touch src/ui/cssMotion.ts src/ui/cssMotion.test.ts
2g  touch src/app/motionScan.test.ts
2h  touch src/app/hexScan.test.ts
3a  touch src/ui/GlassCard.tsx
3b  touch src/ui/glass.css src/app/glassCss.test.ts   (5a to 5c reuse both)
4a  mkdir -p src/ui/ghost && touch src/ui/ghost/ghostStates.ts src/ui/ghost/ghostStates.test.ts
4c  touch src/ui/ghost/inlineSvg.ts src/ui/ghost/inlineSvg.test.ts
4k  cp docs/art/ghost.svg src/ui/ghost/ghost.svg && touch src/app/ghostAsset.test.ts
4m  touch src/ui/ghost/Ghost.tsx
5d  touch src/ui/Stage.tsx
5e  mkdir -p src/ui/cards && touch src/ui/cards/RoomCard.tsx
```
Task 1 needs no new file.

## Task 1: rename (R1.2)

Test count stays 852. No test exists for any criterion in Task 1 (see Q2). The evidence is a grep, and verify must show 852.

**1a** edit `src/ui/App.tsx`.
- C1: the h1 reads "Costume Companion".
  - Evidence: `grep -n "<h1" src/ui/App.tsx`, then 852 tests.
  - Only the h1 line changes.
- Mutation: none, because there is no test.
- Vacuity: a no-op edit is caught by the grep.

**1b** edit `index.web.html` and `index.desktop.html`, line 7.
- C1: the titles read "Costume Companion (web)" and "Costume Companion (desktop)".
  - This keeps the suffixes. Q2b asks you to confirm.
- Evidence: `grep -n "<title>" index.web.html index.desktop.html`.

**1c** edit `.kiro/steering/product.md`, line 1 only.
- C1: the title line reads "# Product: Costume Companion".
- Evidence: `git diff --stat` shows 1 line changed.

**1d** cross-check, read-only.
- Run `grep -rn "gameCustomCompanion" index*.html src/ui/App.tsx .kiro/steering/product.md`. Expect 0 hits.
- Expect `git diff --stat` to show 4 files and verify to show 852 tests in 55 files.

## Task 2: tokens and atmosphere (R2.1, R3.2, R5.2)

**2a** `src/ui/tokens.css` plus `src/app/tokens.test.ts`. R2.1. Tests: 1. Count: 853.
- C1, test `tokens.css declares every design token with its design value`:
  - It reads the `:root` declarations and checks exactly these 22 name:value pairs from design lines 44 to 51.
  - Colour and shadow tokens: --bg-base, --text, --text-dim, --card-fill, --card-border, --accent, --shadow.
  - Dimension and opacity tokens: --blur, --radius, --gap, --pad, --glow, --vignette, --pattern, --scrim, --ghost-scale.
- Mutations (each must fail):
  - Change --radius 20px to 16px.
  - Rename --blur to --blurr.
  - Delete --scrim.
  - Change --bg-base to #0b0d15.
  - Change --glow .25 to .26.
  - Drop the --ghost-scale line.
- Vacuity: an empty file is caught by C1.

**2b** `src/ui/theme/atmosphere.ts` plus its test. R5.2. New export: `tierAtmosphere(tier)` (return type `Atmosphere`, a type only). Tests: 2. Count: 855.
- C1, test `tierAtmosphere returns the design table for each tier`:
  - Tier 0: glow .25, vignette .35, pattern .03, scrim .30, ghostScale 1.
  - Tier 1: .40, .55, .05, .40, 1.
  - Tier 2: .60, .80, .08, .50, 1.12.
- C2, test `tierAtmosphere returns exactly five keys for each tier`.
- Mutations:
  - Change each of the 15 cells by one step. Tier 2 ghostScale 1.12 to 1.1 is the key one.
  - Swap the tier 1 and tier 2 rows.
  - Return the tier-0 row for every tier.
  - Add a sixth key (caught by C2).
- Vacuity: an always-tier-0 implementation fails C1.

**2c** `contrast.ts` plus its test. R3.2. New export: `contrastRatio(fg, bg)` (WCAG 2.x). Tests: 3. Count: 858. Colour format is pending Q5. Hex is used as notation below.
- C1, test `contrastRatio of white on black is 21 and black on white is 21`.
- C2, test `contrastRatio of equal colours is 1`:
  - Use white, black, #808080 and #9b1d3f.
- C3, test `contrastRatio matches known WCAG values for single channels`:
  - Red on black is 5.25, green on black is 15.3, blue on black is 2.44. Compare to 2 decimals.
  - Also #767676 on white is about 4.54, a mid-value check against the WCAG reference (the builder pastes the reference).
- Mutations:
  - Drop the +0.05 term (white on black becomes divide by 0). Fails C1.
  - Use gamma 2.2 instead of the 2.4 sRGB curve. Fails C3.
  - Swap the 0.2126 and 0.0722 coefficients. Fails C3, because red and blue differ.
  - Divide darker by lighter (ratio below 1). Fails C1.
  - Skip the lighter/darker ordering, so black on white gives 1/21. Fails C1.
  - Use only the linear branch of the sRGB curve. Fails C3.
- Vacuity: always 1 passes C2 and fails C1. Always 21 passes C1 and fails C2.

**2d** `contrast.ts` plus its test. R3.2. New export: `compositeOver(fg, alpha, bg)`. Tests: 3. Count: 861.
- C1, test `compositeOver returns bg at alpha 0 and fg at alpha 1`.
- C2, test `compositeOver blends each channel and weights fg by alpha`:
  - Use fg (200,100,0) and bg (0,100,200), with alpha .25 and .75.
  - Expected values: 50/100/150 and 150/100/50.
  - The two results must differ. This catches an fg/bg swap and a channel mix-up.
- C3, test `compositeOver of card fill white at .06 over bg-base gives the design example`:
  - White at .06 over #0b0d14 gives (11+.06*244, 13+.06*242, 20+.06*235) = (25.64, 27.52, 34.1).
  - Rounding follows Q5.
- Mutations:
  - Use alpha as the bg weight (fg and bg swapped).
  - Use (1-alpha)*fg + alpha*bg.
  - Blend only the r channel.
  - Use 255 instead of the actual fg value.
  - Clamp alpha to at most 0.5.
- Vacuity: returning bg always fails C1 at alpha 1.

How the card fill is composited (for 2e):
```
blob     = compositeOver(tierAccent, glow(tier), --bg-base)     // accent at the glow alpha over the base
cardFill = compositeOver(#ffffff, 0.06, blob)                   // --card-fill rgba(255,255,255,0.06) over the blob
ratio    = contrastRatio(--text, cardFill)
```
The scrim (R3.1) is not included, per R3.2 lines 66 to 69. That is the pessimistic case, because the scrim only darkens. The blob is a radial gradient and its peak is what gets tested.

**2e** `src/app/tierContrast.test.ts` (no source file). R3.2. Tests: 3. Count: 864. It reads `tokens.css` and the packs through `collectPacks()`, as `allPacks.test.ts` does.
- C1, test `body text on the card over the blob is at least 4.5 to 1 for every pack accent at every tier`:
  - Loop over every loaded character pack and over tiers 0, 1, 2.
  - For each, take accent `tiers[tier].accent` and glow `tierAtmosphere(tier).glow`.
- C2, test `the token accent also passes at each tier glow when no pack is loaded`.
  - This is the "no character" fallback from design line 106.
- C3, test `the checker rejects a hostile background and finds at least 3 pack checks`:
  - A white accent at tier 2 must give a ratio below 4.5.
  - The pack-check count must be at least 3.
  - This is the liveness guard.
- Mutations (a tokens.css edit counts as a mutation here):
  - Set --text to #777777. Fails C1 and C2.
  - Set --card-fill alpha to .6.
  - Set --bg-base to #ffffff.
  - Composite the card fill over bg-base instead of the blob. C1 passes, so it is reported, not fixed (the test cannot see that error).
  - Use glow 1 for tier 2 and a very bright accent.
  - Make `collectPacks` return nothing. Fails C3.
- Vacuity: an empty pack list passes C1, and C3 catches it.

**2f** `src/ui/cssMotion.ts` plus its test. R12 (Task 12 uses it). New export: `stripMotionBlock(css)`. Tests: 2. Count: 866.
- C1, test `stripMotionBlock removes the no-preference block by brace matching and keeps the css around it`:
  - The block contains a nested `@keyframes x { from { a: 1 } to { a: 2 } }` and a rule with braces.
  - The rules before and after the block must survive intact.
- C2, test `stripMotionBlock leaves other media blocks and css without the block unchanged`:
  - Cover `@media (min-width: 900px)`, `@media (prefers-reduced-motion: reduce)`, and a file with no block.
- Mutations:
  - Stop at the first `}`. Fails C1.
  - Remove to the end of the file. Fails C1, because the trailing rule is lost.
  - Match any `@media`. Fails C2.
  - Match `reduce` as well. Fails C2.
  - Never strip. Fails C1.
- Vacuity: identity (returns its input) fails C1.

**2g** `src/app/motionScan.test.ts`. R12 (Task 12 uses it). Tests: 3. Count: 869. It uses a local detector regex `animation|transition|@keyframes`.
- C1, test `no css file has animation or transition or keyframes outside the no-preference block`:
  - Run over every `.css` file under `src/ui` and `src/index.css`.
  - The glob must find at least 3 files, which at this point are `tokens.css`, `glass.css` and `index.css` (the glob path decides, see Q6).
- C2, test `the detector flags animation-name, transition-duration and a keyframes rule outside the block and ignores the same text inside it`.
- C3, test `the glob reads tokens.css and index.css`. This is the liveness guard.
- Mutations:
  - Add `transition: opacity .4s` to `glass.css` outside the block.
  - Add `@keyframes` to `tokens.css`.
  - Add `animation-name: x` to a rule.
  - Restrict the glob so it finds nothing.
  - Make the detector match only `transition:`.
- Vacuity: a detector that never matches passes C1 and fails C2.

**2h** `src/app/hexScan.test.ts`. R2.1. Tests: 3. Count: 872.
- C1, test `no hex colour appears in any css file except tokens.css`.
  - Liveness: the number of files scanned is at least 2.
  - tokens.css must itself contain at least 5 hex values, which proves the regex works.
- C2, test `the hex detector flags 3, 4, 6 and 8 digit colours in either case`:
  - Cover `#fff`, `#FFFF`, `#aBc123` and `#aabbccdd`.
- C3, test `the hex detector ignores id selectors and url fragments`:
  - Cover `#root`, `#app-shell` and `url(#grad)`.
  - This is a design edge case. `#add`, `#bad` and `#face` look like hex, which is open question Q8.
- Mutations:
  - Put `color: #fff` in glass.css.
  - Put `#ffffffcc` in glass.css.
  - Put `#abc` in `index.css`.
  - Change the detector to 6 digits only (fails C2).
  - Exclude `glass.css` from the scan.
  - Make the detector match `#root` (fails C3).
- Vacuity: a detector that never matches fails C2.

**2i** cross-check, read-only.
- Map R2.1, R3.2 and R5.2 to the tests above and list MISSING.
- Known gaps:
  - R2.1 "gap and tier glow values" are partly in TypeScript, not in tokens.css (see Q4).
  - R5.2 "vignette light, medium, heavy" is covered only numerically by 2b.

## Task 3: GlassCard (R2.2, R2.4)

**3a** `src/ui/GlassCard.tsx`. R2.2, R2.4. New export: `GlassCard`. Props `{ title, defaultOpen, children }`. Tests: 0 (see Q3). Count: 875.
- C1: it is built on `details` and `summary`.
  - Evidence: `grep -n "<details\|<summary" src/ui/GlassCard.tsx`.
  - Final check: manual in 5f and 13b.
- C2: the open attribute comes from `defaultOpen` once, with no state saved.
  - Evidence: grep for no `useState`, no storage, no `localStorage`.
  - Final check: manual 5f, open, reload, and check that the state resets.
- Mutation: none, because there is no test. An `open={true}` constant would be caught only by the manual check, which is reported as a gap.
- Vacuity: not applicable.

**3b** `src/ui/glass.css` plus `src/app/glassCss.test.ts`. R2.2, R2.4. Tests: 3. Count: 875 (3a adds 0, so the count after 3a is 872).
- Correction for the running total: 872 + 3 = 875 after 3b.
- C1, test `card class blurs with var(--blur) only and nothing animates a blur`:
  - Every `blur(` in glass.css is `blur(var(--blur))`.
  - No `transition` or `@keyframes` mentions `filter` or `backdrop-filter`.
- C2, test `card class takes border, radius, shadow and fill from tokens`:
  - It uses `var(--card-border)`, `var(--radius)`, `var(--shadow)` and `var(--card-fill)`.
- C3, test `card falls back to a solid 0.92 fill under @supports not backdrop-filter`:
  - The fallback has no blur.
  - The fill colour source is open question Q4b. The test must not add a raw hex or rgb.
- Mutations:
  - `blur(12px)`.
  - `transition: backdrop-filter .4s`.
  - Border `1px solid #fff`. This is also caught by 2h.
  - Radius 16px.
  - Fallback alpha 0.5.
  - Remove the `@supports not` block.
- Vacuity: an empty `.glass-card` rule fails C1 (fewer than one blur) and C2.

**3c** cross-check, read-only.
- R2.4 "at most seven cards blur" has no test. It is a count of `<GlassCard` in `App.tsx`, and Task 5 is the first place it can be counted. It is MISSING until 5f.
- Manual item 3c ("card opens and closes with the keyboard") cannot run before a card is on the page, so it moves to 5f and then Task 13b (see Q15).

## Task 4: Ghost (R1.5, R4.1, R4.2, R4.4, R4.5)

**4a** `src/ui/ghost/ghostStates.ts` plus its test. R4.2. New export: `eyeState(tier)`. Tests: 2. Count: 877.
- C1, test `eyeState gives relaxed, narrowed and wide for tiers 0, 1 and 2`:
  - Tier 0 is `{scaleX 1, scaleY 1}`, tier 1 is `{1, 0.45}`, tier 2 is `{1.15, 1.35}`.
- C2, test `eyeState returns exactly scaleX and scaleY`.
- Mutations:
  - Tier 1 scaleY to 0.5.
  - Tier 2 scaleX to 1.
  - Swap tiers 1 and 2.
  - Return tier 0 always.
  - Add a key.
- Vacuity: a constant `{1,1}` fails C1.

**4b** `ghostStates.ts` plus its test. R4.4. New export: `flameId(tier)`. Tests: 2. Count: 879.
- C1, test `flameId gives flame-0, flame-1 and flame-2`.
- C2, test `flameId results are distinct and match the flame-n pattern that toInlineSvg keeps`.
- Mutations:
  - Return flame-0 always.
  - Return `flame-${tier+1}`.
  - Return `flame-${2 - tier}`.
  - Return `flame_${tier}`.
- Vacuity: a constant fails C1.

**4c** `inlineSvg.ts` plus its test. R4.1. New export: `toInlineSvg(raw, options)`. Tests: 3. Count: 882. The skeleton.
- C1, test `toInlineSvg returns null when there is no svg root`:
  - Cover the strings `hello`, `<g/>` and empty.
  - Cover the lookalike `<svgx viewBox="0 0 1 1">`.
- C2, test `toInlineSvg returns null when the root has no viewBox`.
  - The root has width and height but no viewBox.
- C3, test `toInlineSvg returns a string for a minimal valid svg`:
  - Input `<svg viewBox="0 0 10 10"><g/></svg>` gives a string that starts with `<svg`.
  - This is the liveness test, because an always-null function would pass C1 and C2.
- Mutations:
  - Always return null (fails C3).
  - Always return the input (fails C1 and C2).
  - Make the viewBox check case-insensitive (fails C2, if C2 includes `viewbox`).
  - Accept `<svgx`.
- Vacuity: identity fails C1.

**4d** `inlineSvg.ts` plus its test. R4.1. No new export (one function, extended). Tests: 3. Count: 885. Script and foreignObject.
- C1, test `toInlineSvg returns null for a script element`:
  - Cover `<script>`, `<script type="x">` and `<script/>`.
- C2, test `toInlineSvg returns null for a foreignObject element`:
  - Cover `<foreignObject>` and `<foreignObject x="1">`.
- C3, test `toInlineSvg does not reject element names that only start with script or foreignObject`:
  - Cover `<scripture/>` and `<foreignObjects/>`.
  - Both must give a non-null result.
- Mutations:
  - Drop the whitespace/`/`/`>` boundary on script (C3 fails).
  - Drop the boundary on foreignObject (C3 fails).
  - Remove the script rejection (C1 fails).
  - Match only `<script>` (C1 fails).
  - Compare case-sensitively: depends on Q9e.
- Vacuity: never-null fails C1 and C2.

**4e** `inlineSvg.ts` plus its test. R4.1. Tests: 2. Count: 887. The image element.
- C1, test `toInlineSvg returns null for an image element`:
  - Cover `<image href="#a"/>`, `<IMAGE ...>`, `<image/>` and `<image>`.
- C2, test `toInlineSvg does not reject an imagery element`.
  - `<imagery>x</imagery>` gives non-null.
- Mutations:
  - Remove the boundary, so `<image` alone matches (C2 fails).
  - Match `<image>` only (C1 fails: `<image href=..`).
  - Match lower-case only (C1 fails: `<IMAGE`).
  - Drop the image rejection (C1 fails).
- Vacuity: never-null fails C1.

**4f** `inlineSvg.ts` plus its test. R4.1. Tests: 2. Count: 889. On-events.
- C1, test `toInlineSvg returns null for an onload attribute`:
  - Cover `<svg onload="x">`, `<g onclick = "x">`, and a tab or newline before the name.
  - Also `ONLOAD`.
- C2, test `toInlineSvg does not reject data-on-x, font-size, transform-origin or the text onion`:
  - The result must be non-null for each of these four.
- Mutations:
  - Drop the whitespace boundary, so `data-on-x` matches (C2 fails).
  - Drop `\s*=`, so the text `onion` matches (C2 fails).
  - Make it lower-case only (C1 fails on `ONLOAD`).
  - Check only `onload` instead of `on[a-z]+` (C1 fails on `onclick`).
- Vacuity: never-null fails C1.

**4g** `inlineSvg.ts` plus its test. R4.1. Tests: 3. Count: 892. The href attributes.
- C1, test `toInlineSvg returns null for an external href value`:
  - Table: `http://x`, `https://x`, `//x`, `data:image/png;base64,x`, `javascript:x`.
  - Cases for `href=`, with single quotes, and with spaces around `=`.
- C2, test `toInlineSvg returns null for an external xlink:href value`.
  - The same five values.
- C3, test `toInlineSvg allows an internal href and xlink:href that start with #`:
  - Both `href="#a"` and `xlink:href="#a"` give non-null.
- Mutations:
  - Check `href` only (C2 fails).
  - Check `xlink:href` only (C1 fails).
  - Drop the `//` case.
  - Drop the `data:` case.
  - Drop the `javascript:` case.
  - Reject every href, so `#` fails too (C3 fails).
  - Allow every `#` anywhere, not just a leading one.
- Vacuity: never-null fails C3.

**4h** `inlineSvg.ts` plus its test. R4.1. Tests: 3. Count: 895. Prolog, comments, fills.
- C1, test `toInlineSvg strips the xml prolog`:
  - Cover `<?xml version="1.0" encoding="UTF-8" standalone="no"?>`, with leading whitespace and newline.
- C2, test `toInlineSvg strips all comments including multi-line ones`:
  - The input has two comments, one multi-line, and one with a URL inside it, as in ghost.svg line 2.
- C3, test `toInlineSvg leaves fill attributes and style fills unchanged`:
  - Design step 5.
  - `fill="#000000"` and `style="fill:#f4f1ea"` survive unchanged.
- Mutations:
  - Strip only the first comment (C2 fails).
  - Use a greedy regex that removes everything between the first and last comment (C2 fails, because content between them is lost).
  - Strip the prolog only when it starts at index 0 (C1 fails).
  - Rewrite fills to `currentColor` (C3 fails).
- Vacuity: identity fails C1 and C2.

**4i** `inlineSvg.ts` plus its test. R4.1, R4.5. Tests: 3. Count: 898. Root attributes.
- C1, test `toInlineSvg removes width and height from the root only`:
  - A child `<rect width="10" height="5">` and attributes `stroke-width` and `font-size` keep their values.
- C2, test `toInlineSvg adds aria-hidden true and focusable false to the root`.
- C3, test `toInlineSvg applies options viewBox when given and keeps the original when not`.
- Mutations:
  - Remove width and height everywhere (C1 fails).
  - Remove `stroke-width` too (C1 fails).
  - Set `aria-hidden="false"`.
  - Skip `focusable`.
  - Ignore `options.viewBox`.
  - Apply the options viewBox when the option is undefined (C3 fails).
- Vacuity: identity fails C1 and C2.

**4j** `inlineSvg.ts` plus its test. R4.1. Tests: 3. Count: 901. Ids.
- C1, test `toInlineSvg turns eye-left, eye-right, ghost-body and flame ids into classes`:
  - Cover `eye-left`, `eye-right`, `ghost-body`, `flame-0`, `flame-1`, `flame-2`.
  - Also single-quoted `id='eye-left'`.
  - No `id="eye-left"` remains.
- C2, test `toInlineSvg removes every other id`:
  - Use the real ids from ghost.svg: `svg5`, `defs2`, `layer1`, `path187`, `path189`, `path6740`.
  - No `id=` remains in the output.
- C3, test `toInlineSvg removes near-miss ids instead of converting them`:
  - Cover `eye-leftover`, `ghost-body2`, `myflame-0`, `eye-left-2`.
  - They are removed, and no class is created.
- Mutations:
  - Convert all ids (C2 fails).
  - Keep unlisted ids as ids (C2 fails).
  - Drop the `^` or `$` anchors on the listed ids (C3 fails).
  - Handle `flame-0` only (C1 fails).
  - Keep the `id` attribute next to the new `class` (C1 fails).
  - Forget single quotes (C1 fails).
- Vacuity: identity fails C1 and C2.

**4k** copy plus `docs/asset-licenses.md` plus `src/app/ghostAsset.test.ts`. R1.5, R4.1. Tests: 3. Count: 904. The ghost.svg copy is made by you. This sub-step does an integration check on the real file.
- C1, test `src/ui/ghost/ghost.svg is identical to docs/art/ghost.svg`.
  - Both are read with `?raw`. They must be identical.
- C2, test `toInlineSvg accepts ghost.svg and the output has the three classes and no ids`:
  - The output is non-null.
  - It has `class="eye-left"`, `class="eye-right"`, `class="ghost-body"`.
  - It has no `<?xml`, no `<!--`, no `id=`, and a root `viewBox="0 0 200 260"`.
- C3, test `asset-licenses.md has a row for src/ui/ghost/ghost.svg`.
  - It reads the md file with `?raw`.
- Mutations:
  - Edit one character in the copy (C1 fails).
  - Remove the `eye-left` id from the copy (C2 fails).
  - Add a `<script>` to the copy (C2 fails).
  - Delete the licence row (C3 fails).
- Vacuity: an empty copy fails C1.

**4l** `ghostStates.ts` plus `src/app/ghostAsset.test.ts`. R4.1, R4.5, R8.2, R10.1. Tests: 2. Count: 906. Constant `HEAD_BOX`. This is the one exported constant in Task 4, so no function export is added. The value is open question Q10. The tests are:
- C1, test `HEAD_BOX is four finite numbers with a positive width and height`.
- C2, test `HEAD_BOX lies inside the ghost.svg viewBox`.
  - It reads the viewBox from the copy (0 0 200 260).
- Mutations:
  - `0 0 0 0` (C1 fails).
  - A negative width (C1 fails).
  - `0 0 300 300` (C2 fails).
  - Swap the width and height.
- Gap: the tests can check that the box is sane, not that the head and hat are in the right place. That is a manual check on the toast avatar (Task 11c, Task 13a).
- Vacuity: a constant `0 0 200 260` passes both tests. It is caught only by the manual avatar check, which is reported.

**4m** `src/ui/ghost/Ghost.tsx`. R4.1, R4.2, R4.5. New export: `Ghost`. Props `{ tier, accessorySvg?, crop? }`. Tests: 0 (see Q3). Count: 906.
- C1: two stacked svgs from `toInlineSvg`. The base comes from `ghost.svg?raw`.
  - Evidence: grep for `?raw` and for the `toInlineSvg` calls.
- C2: eye state is written as `--eye-sx` and `--eye-sy` from `eyeState(tier)`. The scale comes from `tierAtmosphere(tier).ghostScale`.
  - Evidence: grep for these names.
- C3: null from `toInlineSvg` for the accessory means the plain ghost, and a null for the base renders nothing and does not throw.
  - Evidence: no throw path.
  - Final check: manual in 5f.
- Mutation: none, because there is no test.
- The 240/160 px CSS is in 5c. The component sets no pixel width, so the manual check cannot show the width before 5c (see Q14).

**4n** `public/favicon.svg` plus `src/app/ghostAsset.test.ts`. R1.5. Tests: 3. Count: 909. You supply the file (see Q11). `index.web.html` already links `/favicon.svg` (line 5). Only the favicon is replaced. The licence row goes in `docs/asset-licenses.md`. That is 3 files, so the md edit is done by you or the sub-step splits (Q11).
- C1, test `favicon.svg is the ghost, is accepted by toInlineSvg, and is not the old Vite logo`:
  - It has a viewBox.
  - It does not contain `#863bff`.
  - It has no script, image or foreignObject.
- C2, test `favicon.svg is smaller than the size limit`.
  - The limit is pending Q11.
- C3, test `asset-licenses.md has a row for public/favicon.svg`.
- Mutations:
  - Restore the Vite logo (C1 fails).
  - Add a `<script>` (C1 fails).
  - Add a large path to exceed the size limit (C2 fails).
  - Delete the licence row (C3 fails).
- Vacuity: an empty or one-pixel svg passes C2. Only the manual tab check catches it.

**4o** cross-check, read-only.
- R4.4 (show only the flame for the tier) has only the id map (4b). The CSS `data-flame` hide is Task 11a, so R4.4 is partly MISSING.
- R4.5 (240/160 px) is covered by the 5c CSS test.
- R4.1 "ids eye-left, eye-right and ghost-body" is covered by 4k C2.
- Manual items from Task 4f: three ghosts on one page without id clashes, and the ghost in the tab. See the manual mapping below.

## Task 5: layout, stage and room card (R1.1, R1.3, R1.4, R2.3, R3.1, R5.1, R5.2)

**5a** `glass.css` plus `glassCss.test.ts`. R3.1, R5.2. Tests: 3. Count: 912. Stage layers.
- C1, test `stage layers use the atmosphere variables`:
  - Blob opacity is `var(--glow)`.
  - Pattern opacity is `var(--pattern)`.
  - Scrim opacity is `var(--scrim)`.
  - Vignette opacity is `var(--vignette)`.
- C2, test `layer stacking order is base, blobs, pattern, scrim, vignette, content`.
  - It reads the `z-index` or source order of the layer classes.
- C3, test `blob radial gradients use var(--accent) and no filter blur`.
- Mutations:
  - Swap the scrim and vignette order (C2 fails).
  - Put the scrim below the blobs. This breaks R3.1 and fails C2.
  - Hard-code `opacity: .25` (C1 fails).
  - Use `filter: blur(...)` on a blob (C3 fails).
  - Remove the third blob.
- Vacuity: empty classes fail C1.

**5b** `glass.css` plus `glassCss.test.ts`. R1.3, R1.4. Tests: 3. Count: 915. Grid.
- C1, test `wide grid at 900px or more has the four area rows from the design`:
  - Under `@media (min-width: 900px)`.
  - Rows `"room room companion companion"`, `"room room costume costume"`, `"library library goals notifications"`, `"demo demo demo demo"`.
- C2, test `below 900px the grid is one column`.
  - The base `grid-template-columns` is a single column.
  - The areas are stacked in the order room, companion, costume, library, goals, notifications, demo.
- C3, test `grid children can shrink so there is no sideways scroll`:
  - `minmax(0, 1fr)` or `min-width: 0` is present.
  - A real sideways-scroll check is manual (5f).
- Mutations:
  - Swap two names in a row.
  - Use `min-width: 899px` or `901px` (C1 fails).
  - Use `max-width` in place of `min-width` (C1 fails).
  - Put room last in the narrow order (C2 fails).
  - Drop `min-width: 0` (C3 fails).
- Vacuity: an empty grid fails C1.

**5c** `glass.css` plus `glassCss.test.ts`. R4.2, R4.5. Tests: 3. Count: 918. Buttons and ghost-state classes.
- C1, test `ghost is 240px wide on a wide screen and 160px on a narrow one`.
  - The breakpoint is open question Q14.
- C2, test `eye classes scale with var(--eye-sx) and var(--eye-sy) from the centre`.
  - It needs `transform-box: fill-box` and `transform-origin: center`.
- C3, test `button classes use tokens and the ghost classes set their fill with important`.
  - The listed classes are `.eye-left`, `.eye-right` and `.ghost-body`.
- Mutations:
  - 240px to 200px.
  - 160px to 180px.
  - Drop `transform-box: fill-box` (C2 fails).
  - Change `center` to `top left` (C2 fails).
  - Drop `!important` on the fill (C3 fails).
  - A raw hex in a button rule (also caught by 2h).
- Vacuity: empty classes fail C1.

**5d** `src/ui/Stage.tsx`. R3.1, R5.2. New export: `Stage`. Tests: 0 (see Q3, Q13). Count: 918.
- C1: it renders the layers in the order base, three blobs, pattern, scrim, vignette, content.
  - Evidence: grep for the class names, and check that they match 5a.
- C2: it writes `--accent`, `--glow`, `--vignette`, `--pattern`, `--scrim` and `--ghost-scale` on the root from `tierAtmosphere`.
  - Evidence: grep.
- C3: it sets `data-tier`.
  - Evidence: grep.
- Mutation: none, because there is no test.

**5e** `src/ui/cards/RoomCard.tsx` plus `src/ui/App.tsx`. R1.1, R1.3, R2.3, R5.1. New export: `RoomCard`. Tests: 0 (see Q3, Q13). Count: 918.
- C1: the room card has the ghost at the top left. The background is the room picture, or a gradient of the accents when there is no picture.
- C2: App renders `Stage`, then the grid, with the cards `defaultOpen` for Room, Companion, Costume, Library, Goals and Notifications, and collapsed for Demo controls. The h1 stays.
- C3: there is one page and no router.
  - Evidence: grep for no `react-router`, no `history`.
- What exists at this point: Companion, Costume, Library, Goals and Notifications are built in Tasks 6 to 9. This sub-step can only wrap the existing DevPanel pieces and the RoomCard (Q13).

**5f** cross-check, read-only, plus the manual checks (Task 5e in tasks.md).
- Run verify, then check 1366x768, 390 px and 360 px. See the manual mapping below.

## Sizing check

| Sub-step | Criteria | Files edited or tested | New exports |
|---|---|---|---|
| 1a | 1 | 1 | 0 |
| 1b | 1 | 2 | 0 |
| 1c | 1 | 1 | 0 |
| 1d | 0 (read-only) | 0 | 0 |
| 2a | 1 | 2 | 0 |
| 2b | 2 | 2 | 1 |
| 2c | 3 | 2 | 1 |
| 2d | 3 | 2 (reused) | 1 |
| 2e | 3 | 1 | 0 |
| 2f | 2 | 2 | 1 |
| 2g | 3 | 1 | 0 |
| 2h | 3 | 1 | 0 |
| 2i | 0 | 0 | 0 |
| 3a | 2 | 1 | 1 |
| 3b | 3 | 2 | 0 |
| 3c | 0 | 0 | 0 |
| 4a | 2 | 2 | 1 |
| 4b | 2 | 2 (reused) | 1 |
| 4c | 3 | 2 | 1 |
| 4d | 3 | 2 | 0 |
| 4e | 2 | 2 | 0 |
| 4f | 2 | 2 | 0 |
| 4g | 3 | 2 | 0 |
| 4h | 3 | 2 | 0 |
| 4i | 3 | 2 | 0 |
| 4j | 3 | 2 | 0 |
| 4k | 3 | 2 (md and test; copy made by you) | 0 |
| 4l | 2 | 2 | 1 (constant) |
| 4m | 3 | 1 | 1 |
| 4n | 3 | 3 (over the limit, see Q11) | 0 |
| 4o | 0 | 0 | 0 |
| 5a | 3 | 2 | 0 |
| 5b | 3 | 2 | 0 |
| 5c | 3 | 2 | 0 |
| 5d | 3 | 1 | 1 |
| 5e | 3 | 2 | 1 |
| 5f | 0 | 0 | 0 |

Row 4n breaks the 2-file limit (favicon, licence md, test). Row 1b touches two files but both are the same one-line edit. The `1x` and `3a`, `4m`, `5d` and `5e` rows have criteria with no test. Everything else is within the limits.

## 1. Criteria with no test

These are the rows where I could not name a test: 1a, 1b, 1c, 3a, 4m, 5d and 5e. Their evidence is grep plus the manual checks. This conflicts with the skill rule "a criterion with no test is not allowed". It is Q3.

## 2. toInlineSvg: every edge case as its own test

| Edge case | Sub-step and test |
|---|---|
| no svg root | 4c C1 |
| missing viewBox | 4c C2 |
| script rejected | 4d C1 |
| foreignObject rejected | 4d C2 |
| `<scripture>`, `<foreignObjects>` allowed | 4d C3 |
| `<image` rejected (`<IMAGE`, `<image/>`) | 4e C1 |
| `<imagery>` allowed | 4e C2 |
| `onload` rejected | 4f C1 |
| `data-on-x`, `font-size`, `transform-origin`, text "onion" allowed | 4f C2 |
| external `href` rejected | 4g C1 |
| external `xlink:href` rejected | 4g C2 |
| `#id` allowed for both | 4g C3 |
| XML prolog stripped | 4h C1 |
| comments stripped | 4h C2 |
| fills untouched | 4h C3 |
| width and height removed from the root only | 4i C1 |
| aria-hidden and focusable | 4i C2 |
| options.viewBox | 4i C3 |
| listed ids to classes | 4j C1 |
| other ids removed | 4j C2 |
| near-miss ids not converted | 4j C3 |
| real ghost.svg result | 4k C2 |

## 3. contrastRatio

White on black = 21 and equal colours = 1 are 2c C1 and C2. The card-fill compositing is described under 2d.

## 4. Manual-only parts and the check that covers each

| Manual part | Covered by (Task 13) | Gap |
|---|---|---|
| Card opens and closes with the keyboard (3c) | 13b | none, once cards are on the page |
| Ghost shows three times with no id clashes, and ghost in the tab (4f) | no Task 13 step | Gap: Task 13a screenshots may show it, nothing checks it |
| 1366x768, 390 px, 360 px layout (5e) | 13a covers 1366x768 and 390 | Gap: 360 px is in R1.4 and in Task 5e only. Task 13 has no 360 px step |
| No sideways scroll | 13a (visual) | same 360 px gap |
| Squint test (R3 check line) | none | Gap: no task has it |
| Ghost width 240/160 | 13a | none |
| Open/collapsed defaults | 13b | none |
| HEAD_BOX shows head and hat | 11c, 13a | none until Task 10 |

## 5. Existing tests that could break

- No test imports `App`, `DevPanel` or the html files. I grepped `src`, `scripts` and the root `*.json` and `*.ts` files. The hits were only `src/app/main.web.tsx`, `src/app/buildWebApp.ts`, `src/ui/DevPanel.tsx`, `src/ui/App.tsx`, `vercel.json` and `vite.config.ts`.
- No test checks the title strings or the h1 text.
- `src/index.css` has no hex colours, so the 2h scan passes on it now.
- `main.web.tsx` imports `../index.css` (line 3). If you also import `tokens.css` and `glass.css` there, no test changes.
- Risk: the 2g and 2h scans glob over all CSS. A later task that adds a hex or a transition outside the block fails them. That is intended.

## 6. Open questions (not decided)

- **Q1.** `docs/plans/task-ghost-1-5.md` does not exist and I cannot create it.
- **Q2.** R1.2 line 47 says "Check: auto (grep of the title strings)". Task 1d says the test count must not change. Which wins? (b) Do you want the title suffixes "(web)" and "(desktop)" kept?
- **Q3.** The skill requires a test for every criterion. The project rule (tasks.md line 7 and 8, design line 197) says no component tests. 3a, 4m, 5d and 5e therefore have no test. Is grep plus manual evidence acceptable? One alternative is an SSR `renderToStaticMarkup` test, which needs no jsdom. Not decided.
- **Q4.** (a) R2.1 says every "tier glow value" is in tokens.css (requirements line 52). The design keeps only a default `--glow: 0.25` in tokens.css (design line 50) and the tier table in `atmosphere.ts` (design lines 57 to 62). (b) The 0.92 solid fallback fill (R2.4, tasks line 38) has no token in design lines 44 to 51. A raw `rgba` in glass.css would break R2.1.
- **Q5.** `contrastRatio` and `compositeOver` have no signature in the spec. Is a colour `#rrggbb` text, or `{r,g,b}` numbers? Is the composite rounded per channel or kept as floats? What happens for alpha below 0 or above 1? Is `--text-dim` checked as well as `--text`? Is the scrim left out of the ratio (R3.2 leaves it out)?
- **Q6.** Where are `tokens.css` and `glass.css` imported (`main.web.tsx`, `main.desktop.tsx`, or `App.tsx`)? Nothing in Tasks 1 to 5 says. The 2g glob path decides whether `src/index.css` is scanned.
- **Q7.** `stripMotionBlock` edge cases:
  - Several blocks in one file.
  - Spacing or case in the media header.
  - A combined query such as `... and (min-width: ...)`.
  - Braces inside comments or strings.
  - An unterminated block.
  - `animation: none` inside a `prefers-reduced-motion: reduce` block, which the 2g detector would flag.
- **Q8.** R2.1 says "no raw colour". The test says hex only. Are `rgb()`, `rgba()`, `hsl()` and named colours banned in component CSS? Are inline styles in `.tsx` covered? Is an id selector such as `#add` or `#face` an acceptable false positive?
- **Q9.** `toInlineSvg` design gaps:
  - (a) The boundary `\son[a-z]+\s*=` needs whitespace before the name. The HTML parser also accepts `/` and a closing quote as a separator, for example `<svg/onload=x>` and `<svg a="b"onload=x>`. Those are not caught. The input is repository-only text (design lines 99 to 101), but the question stands.
  - (b) The rejection (step 1) is listed before the comment strip (step 2). A commented-out `<script>` gives null under that order. Which order?
  - (c) Removing every other id leaves `url(#a)` and `href="#a"` pointing at nothing. The real ghost.svg has none, but an accessory could.
  - (d) A relative `href="foo.svg"` is neither `#` nor in the rejected list.
  - (e) Is the match for `<script` and `<foreignObject` case-insensitive?
  - (f) What happens to an element that already has a `class` when its id becomes a class?
  - (g) Must `viewBox` be on the root, or anywhere?
  - (h) Do `data-href` and `data-id` count as href and id?
  - (i) What is the type of `options`?
  - (j) What if the root already has `aria-hidden`?
  - (k) A text node such as ` one = 2` matches the on-event regex and gives null (a safe false positive).
- **Q10.** `HEAD_BOX` is "head and hat", but the hat does not exist until Task 10. The builder cannot render the SVG. Who measures it, and how? Does the box cover the head only for now?
- **Q11.** The favicon:
  - How is the small version made? The base path data is large.
  - What size limit for 4n C2?
  - Who edits `asset-licenses.md`? 4n has three files.
- **Q12.** Order: I put the `ghost.svg` copy (4k) before `HEAD_BOX` (4l), which reverses tasks.md items 4a and 4c. OK?
- **Q13.** Task 5 depends on later tasks: Companion, Costume, Library, Goals and Notifications cards are Tasks 6 and 9. The room picture and accents come from `useTheme` (Task 8). The `App.tsx` h1 position after `Stage` is not given. The default-open table for the cards is not a named function. What exactly does Task 5 render?
- **Q14.** What is the "wide screen" breakpoint for the 240 px and 160 px ghost widths? Is it 900 px, as for the grid?
- **Q15.** Manual checks 3c, 4f and 5e need the cards on the page. Do they wait until Task 13, and when are Tasks 3, 4 and 5 ticked?
- **Q16.** The `Atmosphere` and `RoomCard` props are types only, but a type is also an export. Do types count against the one-export limit?

## SUGGESTIONS (out of scope)
- A test that `tokens.css` defaults (`--glow`, `--vignette`, `--pattern`, `--scrim`, `--ghost-scale`) equal `tierAtmosphere(0)`.
- A pure `stageVars(tier, accent)` and `roomBackground(roomUrl, accents)`, so Stage and RoomCard logic can be unit-tested.
- An idempotence test for `toInlineSvg` (output fed back in gives the same output).
- A 360 px step in Task 13a.

Plan not approved. Waiting for the user.