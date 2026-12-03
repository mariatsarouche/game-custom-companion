VERDICT: PASS

Task 1, branch `extension`, commit eebc2a9. Verified read-only with real commands.

| Criterion | Evidence | Result |
|---|---|---|
| `extension/package.json`: engines.vscode ^1.90.0 | `"engines": { "vscode": "^1.90.0" }` | OK |
| Dev deps only, no runtime dependencies | only `devDependencies`; `grep -c '"dependencies"' extension/package.json` = 0 | OK |
| `@vscode/vsce` present | `"@vscode/vsce": "^4.1.1"` in devDependencies | OK |
| `tsconfig.json` | exists, strict, noEmit | OK |
| `esbuild.mjs`: CJS, external vscode | `format: 'cjs'`, `platform: 'node'`, `external: ['vscode']` | OK |
| `.vscodeignore` | exists (`**`, then allows dist/extension.js, package.json, README.md, LICENSE, icon.png) | OK |
| `src/extension.ts` exports `activate` and `deactivate` | both exported; bundle ends with `module.exports = { activate, deactivate }` annotation | OK |
| `npm run build` produces `dist/extension.js` | removed dist, ran build: `dist/extension.js  1.1kb`, `Done in 3ms`, file present | OK |
| dist has no `require` except vscode | `grep -n "require" dist/extension.js` returned no matches (no require at all) | OK |
| Extension typecheck passes | `npm run typecheck` (tsc -p tsconfig.json --noEmit) exit 0 | OK |
| `*.vsix` gitignored | `git check-ignore -v x.vsix` -> `.gitignore:156:*.vsix` | OK |
| No change in src/, desktop/, .kiro/steering/, vite.config.ts, index.*.html vs f7223bb | `git diff f7223bb --stat -- src desktop .kiro/steering vite.config.ts index.web.html index.desktop.html` printed nothing. Whole-branch diff touches only .gitignore (+3), .kiro/specs/kiro-extension/*, docs/handoff-ext/*, extension/* | OK |
| Root `npm run verify` green | typecheck exit=0, lint exit=0, tests exit=0; `Test Files 71 passed (71)`, `Tests 975 passed (975)` (run twice, same result) | OK |
| Web dist hash equals baseline | `bash docs/handoff-ext/dist-hash.sh` -> `f80b1c8d94eb140da14cc46e73c134bdcd9e8b744ad20a55e876cf97d2ac3e36`, equals baseline | OK |
| Working tree clean | `git status --short` empty | OK |

Required fixes: none.
