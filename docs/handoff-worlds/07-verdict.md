VERDICT: REDO

Reviewed commit 04e3337 (HEAD; the task 7 work, not the 6d1cec9 that `git show HEAD` showed when I started).

Defects
1. docs/asset-licenses.md has no row for any of the three backdrops (src/packs/character/{coven,prism,xmas}/backdrop.webp). The R15 core is missing.
2. docs/asset-licenses.md lines ~17-19: the Images section is corrupted. The header reads `| File | Origin X and drawings` (cut off), the "## Ghost and drawings" heading and the original Images table header are gone. The table is now broken Markdown.
3. The new test "asset licences" in src/app/allPacks.test.ts fails: `src/packs/character/coven/backdrop.webp: expected ... to contain '| src/packs/character/coven/backdrop...'`. Task 7 is ticked in tasks.md and committed with a failing test.
4. `SPEC=pack-worlds npm run verify` prints `exit=1` internally and shows 1 failed | 1048 passed (1049) tests, 1 failed | 71 passed (72) files, but the npm command itself returned exit code 0. The script's exit code does not reflect the failure, so don't trust it alone.

Passing
- Backdrops: coven 180,582 B, prism 44,954 B, xmas 216,050 B (all under 300 KB). `file` reports 1920x1080 VP8 WebP for all three.
- "not used yet" is removed from the sound and xmas accessory rows. The test's `not.toContain` check on it is sound.
- Lines row added for prism/xmas pools and the welcome notes (6 lines).
- README "Themes" section: no screenshots. The claims match the pack.json files (coven gold #d4af37 with hat, prism #bfeeff with no accessory, xmas #d5deee with hat, each with welcome.firstOpen/afterBreak). Prism's "iridescent" and xmas "wreath" match backdrop-sources.md. Mild/Intense in the Scare level card was not checked in the UI code.
- No desktop/ or extension/ directory exists, and nothing in either changed. The working tree is clean.

Needed fix
- Repair the Images heading and header (restore the `| File | Origin | Author | Licence | Changes | Date |` header, and restore the "## Ghost and drawings" heading if it is meant to be a separate section).
- Add three backdrop rows with exact title, author and URL from docs/drafts/backdrop-sources.md. Examples are "a group of candles lit" by Akira Eshi, the prism-film title by Carlos Vega, and "green Christmas wretch" by Eli Cordero. Each row needs "Unsplash License" and "cropped to 1920x1080, WebP". The sources file's xmas "Not used yet" note should also be updated if it is meant to match.
