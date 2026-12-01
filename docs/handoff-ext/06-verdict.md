VERDICT: PASS

Note: when I started, the Task 6 changes were still uncommitted (status showed them). Commit 3580bc4 landed while I was verifying. Its four files match what I checked, and `git status` is clean now.

| Criterion | Evidence | Result |
|---|---|---|
| icon.png is 128x128 RGBA | `file`: 128 x 128, 8-bit/color RGBA, non-interlaced. IHDR decoded: bit depth 8, colour type 6. | OK |
| Image looks right | Viewed with read_file. The whole ghost is visible, not clipped, with a cream body and black hand-drawn outline. It is roughly centred with a small margin, and no white or light square shows. | OK |
| Corners alpha 0 | Decoded the PNG with zlib and unfiltered it. Alpha at (0,0), (127,0), (0,127), (127,127) is 0, 0, 0, 0. The centre pixel is f4f1ea ff (cream #f4f1ea). | OK |
| Opaque bbox centred | Margins: left 5, right 6, top 16, bottom 16 px. Horizontal and vertical are each balanced. The ghost is wider than tall, so the top and bottom margins are larger. | OK |
| Manifest and vscodeignore | `extension/package.json` has `"icon": "icon.png"`. `.vscodeignore` contains `!icon.png`. | OK |
| Render tool not a dependency | `grep resvg\|pngjs\|sharp` on root and extension `package.json` finds nothing. `docs/handoff-ext/render-icon.mjs` documents the process: `npx @resvg/resvg-js-cli`, a bbox crop, a 10% square with the ghost centred, and a scratch-dir pngjs install. | OK |
| `npx vitest run extension` | 6 files, 54 tests passed. | OK |
| Extension typecheck and build | `npm run typecheck` exit 0. `npm run build` made dist/extension.js (787.2kb). | OK |
| No change vs f7223bb | `git diff f7223bb --stat -- src desktop .kiro/steering vite.config.ts index.web.html index.desktop.html` is empty. | OK |
| Root `npm run verify` x3 | exit=0 each time, 77 files / 1029 tests passed each time. | OK |
| Web dist hash | `dist-hash.sh` gives f80b1c8d94eb140da14cc46e73c134bdcd9e8b744ad20a55e876cf97d2ac3e36, which equals the baseline. | OK |

Minor, no action needed: `render-icon.mjs` needs pngjs from a scratch dir. Its header says so. `icon.test.ts` is an extra test file and adds 3 of the 54 tests.
