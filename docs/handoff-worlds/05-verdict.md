VERDICT: PASS

Task 5 (R13, Xmas pack), read-only verification. Reviewed first as uncommitted changes, then as commit 9974a81, which landed while verify ran. Content is identical.

- src/packs/character/xmas/pack.json: id xmas, name "Xmas", accessory.svg, backdrop.webp, rim #d5deee. Sounds snd/tier1.mp3 and snd/tier2.mp3 exist.
- Lines: script diff against docs/drafts/lines.md (xmas tier1 and tier2, lines 30-52) is an exact match, 10 + 10. Longest line is 69 chars (<=90). The only placeholders are {game} and {minutes}.
- Accents vs --card-fill-solid #161a28 (src/ui/tokens.css:6): #6fb4e8 = 7.73, #e6b422 = 9.00, #e8505b = 4.73. All >= 3:1.
- Hat bounds, recomputed from the path data of src/packs/character/xmas/accessory.svg (40 paths, control points included, so a superset): x 36.52..176.76, y 33.35..119.20. This matches XMAS_HAT in src/app/ghostAsset.test.ts:22. HEAD_BOX '6 10 176 176' (src/ui/ghost/ghostStates.ts:31) spans x 6..182, y 10..186, so it holds the hat.
- The SVG has no id=, url( or <defs.
- Tests: src/app/allPacks.test.ts has DRAFTED = ['prism','xmas'] (line 93) and a new xmas describe at about line 145. src/app/ghostAsset.test.ts has the xmas hat test, which checks for no ids, url or defs, that toInlineSvg accepts the file, and that HEAD_BOX holds the hat.
- SPEC=pack-worlds npm run verify: exit 0. Typecheck and lint were reported OK in the output tail. 71 test files and 1034 tests passed (task 4 had 1032). Task tick 5 is still unchecked in tasks.md, which is expected.
- No change in desktop/ or extension/. Neither directory exists, and the commit touches only the 3 files above.

Minor, not a defect:
- src/app/allPacks.test.ts:111: the test title was garbled to "...as resolved URLs, as resolved URLs". The original ended "and every set backdrop resolves too". The assertions are unchanged. Consider restoring the title.
