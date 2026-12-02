VERDICT: PASS

Task 4 (R7, Prism pack), commit 94cc0ef.

- pack.json lines: 10 tier1 + 10 tier2 equal docs/drafts/lines.md (prism tier1 lines 7-16, tier2 lines 19-28) character by character (script). Max length 75 (tier1), 70 (tier2); only {game}/{minutes}.
- Fields: id prism, name Prism, setting calm, no accessory, tone as specified, rim #bfeeff, backdrop.webp, snd/tier1.mp3 and snd/tier2.mp3 (files exist).
- Accent ratios vs --card-fill-solid #161a28: #62c6e6 8.86, #b79df0 7.50, #f29bb8 8.38 (all >= 3).
- tierContrast.test.ts: backdrop param defaults false, and pageBase(...,false) equals the old compositeOver(accent, glow, --bg-base). Non-backdrop packs and the fallback source are unchanged. Backdrop packs (coven, prism) get the stricter worst case (white pixel, blob, raised scrim). No check weakened.
- allPacks.test.ts: drafts-equality, 10+10, mp3 sounds, coven first, Mild (effectiveTier 2 and 1 -> 1) present.
- Changed files: allPacks.test.ts, tierContrast.test.ts, prism/pack.json. No desktop/ or extension/ change.
- SPEC=pack-worlds npm run verify: exit 0; typecheck exit 0, lint exit 0, 71 test files and 1032 tests passed.

Minor notes (not defects): the sounds test title says "every set backdrop resolves too" but only checks the mp3 suffix. The Mild test is independent of pack content (tests effectiveTier only). tasks.md tick for 3 and 4 still unchecked (line 9-10).
