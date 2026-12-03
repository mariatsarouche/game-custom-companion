VERDICT: PASS

Task 8 (commits 6d7aae2 A, 3c70a50 B, 059f52f C), branch `extension`. `git status` was clean at start and at end.

| # | Criterion | Result | Evidence |
|---|-----------|--------|----------|
| A1 | Counting = focused AND activity within `idleMinutes` | OK | `extension/src/activity.ts`: `isActive()` is `focused && now - last < idleMs`; default 5 |
| A2 | `idleMinutes` setting | OK | `package.json`: integer, min 1, max 60, default 5. `settings.ts` `idleMinutesOf` falls back to 5 (test covers 0, 61, -3, 2.5, '10', null, NaN, Infinity) |
| A3 | Eight activity sources, content-change filter, focus-gained = activity | OK | `activitySources.ts`; `extension.ts` passes all eight vscode events to `registerActivitySources` |
| A4 | No file watcher; old fixed window gone | OK | grep `createFileSystemWatcher\|chokidar\|fs.watch` and `ACTIVITY_WINDOW_MS\|windowMs\|onEdit\|2 minute` in extension/src and README: no hits |
| A5 | 15 s tick kept; `host.applySettings` sets idle minutes live | OK | `POLL_MS = 15_000`; `host.ts:67` `tracker.setIdleMinutes`; settings test "sets the idle cut-off of the tracker" |
| A6 | Deviation: `output` and `log` schemes ignored | Reported, accepted | `IGNORED_SCHEMES` in `activitySources.ts`; README line 20 says "Log and output panels do not count"; tests "ignores documents of log panels (output, log) for every document event" and "counts other schemes such as untitled and notebook cells" |
| A7 | Tests per event and idle boundary | OK | one test per event; `activity.test.ts` "stays active one ms before the idle cut-off and stops exactly at 5 minutes" |
| B1 | Glyph SVG | OK | one path, `fill-rule="evenodd"`, no stroke. Rendered with resvg to PNG and viewed: solid body, two eye holes, no outline |
| B2 | WOFF valid | OK | magic `wOFF`. opentype.js parses it: glyph `cc-ghost` at U+F101, 3 contours (86, 24, 27 points). Signed areas +2385 (body) vs -106 and -87 (eyes), so the eyes wind opposite to the body and show as holes with nonzero fill |
| B3 | `contributes.icons` | OK | `cc-ghost`, fontPath `./fonts/cc-ghost.woff`, fontCharacter `\\F101` |
| B4 | Tool not a dependency | OK | no fantasticon or paper in either package.json (only named in the licence row as dev-time) |
| B5 | `.vscodeignore` ships the font | OK | `!fonts/cc-ghost.woff`; the font is inside the vsix |
| B6 | Two status items | OK | `statusItems.ts`: priorities 100 (icon, no colour) and 99 (minutes, costume colour); same tooltip, tier background and command. Status tests cover each. Mutation (d) confirms priority is tested |
| B7 | Emoji gone | OK | the only 👻 hit is `statusView.test.ts:29`, which asserts its absence. README has none |
| B8 | Licence row | OK | `docs/asset-licenses.md:21` covers the .svg and .woff: own work, derived from ghost.svg |
| C1 | Version and vsix tracking in one commit | OK | version 0.0.2. `git ls-files extension \| grep vsix` gives only 0.0.2. `git show --stat 059f52f` shows 0.0.1 deleted and 0.0.2 added |
| C2 | vsix contents | OK | valid zip: package.json (0.0.2, `^1.90.0`), dist/extension.js, fonts/cc-ghost.woff, icon.png, readme.md, LICENSE.txt, plus vsix manifest and Content_Types |
| C3 | Reproducible build | OK | `cmp` of vsix `dist/extension.js` against a fresh `npm run build`: identical. vsix woff is byte-equal to the committed file |
| C4 | README | OK | install name 0.0.2; counting rule and activity list; overcount note says up to `idleMinutes`; `idleMinutes` row in the settings table |
| G1 | `npx vitest run extension` | OK | 82 tests in 8 files: icon 3, activity 11, activitySources 15, statusItems 9, settings 17, reminders 10, host 10, statusView 7 |
| G2 | Mutations (cp to .orig, edit, run, restore, cmp) | OK | (a) `<=`: 4 failures. (b) drop `if (state.focused) touch()`: 2 failures. (c) visible-ranges touch removed: 1 failure ("scrolling counts"). (d) priority 98: 1 failure. (e) `<= 600`: 1 failure. All restored. Afterwards `git status --short` and `git diff` empty, no .orig left |
| G3 | Typecheck and build | OK | extension `npm run typecheck` exit 0; `npm run build` OK |
| G4 | Protected paths | OK | `git diff f7223bb --stat -- src desktop .kiro/steering vite.config.ts index.*.html` is empty |
| G5 | Root verify and hash | OK | `npm run verify` exit 0 three times, each 79 files / 1057 tests. `dist-hash.sh` gives `f80b1c8d…ac3e36`, equal to the baseline |
| G6 | Smoke test | Not run | `/tmp/smoke8.cjs` does not exist in this sandbox (the sandbox `/tmp` is unreliable, so I could not check it either way) |

Test quality notes (not blocking):
- The wiring in `extension.ts` (eight events, two items) has no automated test because it needs the real `vscode` module. I checked it by reading the file.
- The idle boundary is tested at both the tracker level and through the sources.
- Mutations (b) and (c) each fail only their own targeted tests, so the per-event tests do isolate behaviour.
- The README says "After 5 idle minutes" in a sentence that otherwise refers to `idleMinutes`. This is cosmetic.
