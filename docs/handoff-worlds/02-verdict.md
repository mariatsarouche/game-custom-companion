VERDICT: PASS

Task 2 (R3, backdrop layer under a raised scrim). Reviewed `git show HEAD` (9d2cd73) and the loader from 928b8f7. Nothing was edited except this file.

## Verify run
- `SPEC=pack-worlds npm run verify`: exit 0. Inner steps both `exit=0`. Vitest: 71 files passed (71), 1025 tests passed (1025).

## Findings
- Layering is correct. `src/ui/glass.css:42-51` `.stage-backdrop` is `position: fixed`, `z-index: -1`, `background-size: cover`, no animation or transition, and the tier is not referenced. `.stage` (glass.css:~31) has `isolation: isolate`, so -1 stays inside the stage and sits above `--bg-base` and below `.stage-blob` (z-index 0). The scrim override is `.stage[data-backdrop] .stage-scrim { opacity: var(--scrim-backdrop) }` (glass.css:100-102), placed after the base scrim rule.
- `src/ui/Stage.tsx:38-41` renders the layer only when `backdropUrl !== undefined`, before the blobs. It sets `data-backdrop` only in that case. `src/ui/App.tsx:70` passes `theme.backdropUrl ?? undefined`.
- `--scrim-backdrop: 0.75` is in `src/ui/tokens.css:19` and in the token fixture in `tierContrast.test.ts:146`. No new raw colours in CSS or TSX outside tokens.css. The only new literals are `#ffffff` in tests, matching the existing test convention.
- Nothing changed under desktop/ or extension/. Those directories do not exist, and `git diff 7d12b25 HEAD --name-only` touches only src/ui, src/app and src/packs.
- Loader (928b8f7): `src/core/themes.ts:72,125,175-186` accepts only `.webp`, resolves to a URL, and omits the field when absent. `themes.load.test.ts:375-385` covers ok, absent, wrong extension and missing file (MISSING_ASSET).
- Tests are not vacuous. `tierContrast.test.ts` "backdrop under the scrim" asserts `packs.length >= 1` (line ~335). Coven now declares `backdrop.webp` (coven/pack.json:7), and the file exists (180582 bytes). The negative test (`tierContrast.test.ts:~348`) shows the normal 0.40 scrim over white fails, so the checker can reject.
- Hand recomputation (python, WCAG luminance) with a white backdrop pixel, accent blob, scrim 0.75 over #0b0d14, then card, sheen and specular layers:
  - Worst case is a white accent at glow 0.6. The page colour is about rgb(72,74,79). `--text-dim` on the card is 5.27, against the 4.8 minimum. `--text` on the control is 9.31 and the footer is 6.76.
  - Coven's own accents: #8a63d2 at glow 0.6 gives 7.09 for dim text on the card. Tier accents #e0902e and #ff5c7a at glows 0.3 to 0.6 give 5.87 to 6.85. All pass.
- Minor, not a defect:
  1. The test uses `pack.tiers[0].accent` for all three tiers, not each tier's own accent. The other tier accents are brighter than tier 0 but still pass, as recomputed above.
  2. It models one blob, as the existing page tests do. The three blobs overlap only partly, and each reaches the glow opacity only at its centre.
  3. The pattern layer is ignored, as in the existing tests.
  4. The 0.75 scrim does not need a white-accent margin for real packs, but the 5.27 worst case leaves a small margin (0.47) over the 4.8 minimum.
  5. The only tier-0 glow is 0.25, so tier 0 is not the worst case.
