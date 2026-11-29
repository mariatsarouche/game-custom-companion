# Verdict 03c: APPROVE (hardening round, D13). Step 3d remains the user's manual STOP.

Checked on branch electron, HEAD 60f0ae8, commits 434ad88 (work), 0c42700 (D13, D14), 60f0ae8 (report), against the real code.
D12: `git pull origin electron` said "Already up to date" and docs/handoff/03c-verdict.md did not exist before I wrote it.
I did not edit 03b-verdict.md, the report or any source. Nothing ran in a real Electron.

## Result in short

The three approved CSP directives, the two extra navigation events and the directory 404 are in the code, and they are the
only security-relevant changes. Nothing else was weakened. D14 (Ctrl+Q menu) is not built (no `Menu` use in main.cjs).
verify and build:web pass (1110 tests). Of 31 mutants run by me, 26 are killed and 5 survive; all 5 are the equivalent
ones I accepted in 03b. N20, the gap I named in 03b, is now killed. 6 are reruns from 03b (N20, N22, N23, N31, N32, N33) and 25 are new mutants of mine (V1 to V25) around the new code.

## 1. Files, root files, untouched files

```
$ git show --stat --format='%h %s' 434ad88
434ad88 feat(desktop): task 3c hardening (CSP, redirects and frames, directories 404)
 desktop/lib/main.behaviour.test.mjs | 86 +++++++++++++++++++++++++++++++++++--
 desktop/lib/window.config.test.mjs  | 14 ++++--
 desktop/main.cjs                    | 18 +++++---
 index.desktop.html                  |  2 +-
 4 files changed, 107 insertions(+), 13 deletions(-)
$ git show --stat --format='%h %s' 60f0ae8
60f0ae8 docs(handoff): report 03c
 docs/handoff/03c-report.md | 225 +++++++++++++++++++++++++++++++++++++++++++++
$ git show --stat --format='%h %s' 0c42700
0c42700 docs(handoff): decisions D13, D14
 docs/handoff/decisions.md | 8 ++++++++
$ git diff --name-only bf8e558 HEAD
desktop/lib/main.behaviour.test.mjs
desktop/lib/window.config.test.mjs
desktop/main.cjs
docs/handoff/03c-report.md
docs/handoff/decisions.md
index.desktop.html
$ git diff --stat bf8e558 HEAD -- package.json vercel.json desktop/preload.cjs desktop/package.json desktop/lib/validate.cjs | wc -l
0
```

All paths are allowed (desktop/**, index.desktop.html, docs/handoff/**). Root package.json, vercel.json, preload.cjs,
desktop/package.json and validate.cjs are unchanged since bf8e558 (03b). No dependency change.

## 2. Source diff, `git diff bf8e558 434ad88 -- desktop/main.cjs index.desktop.html` (verbatim, changed lines)

```
+const fs = require('node:fs/promises');
-  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
+  const blockForeignNavigation = (event, legacyUrl) => {
     const target = event.url ?? legacyUrl;
     if (!isAppUrl(target)) event.preventDefault();
-  });
+  };
+  mainWindow.webContents.on('will-navigate', blockForeignNavigation);
+  mainWindow.webContents.on('will-redirect', blockForeignNavigation);
+  mainWindow.webContents.on('will-frame-navigate', blockForeignNavigation);
...
+        // Only regular files are served; a directory answers 404, not a listing.
+        const info = await fs.stat(file);
+        if (!info.isFile()) return new Response('Not found', { status: 404 });
         return await net.fetch(pathToFileURL(file).toString());
-content="default-src 'self'; ... connect-src 'self' data: blob:"
+content="default-src 'self'; ... connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
```

Judgement: the hunk list is complete (main.cjs 3 hunks, index.desktop.html 1 line). contextIsolation, nodeIntegration,
sandbox, permission handlers, window-open handler, the IPC sender check, the scheme privileges and the preload are not in
the diff. The existing directives (default-src, script-src, style-src, img-src, media-src, connect-src) are unchanged
text. The only tightening is: two more events use the same fail-closed handler, a non-regular file now answers 404, and
three directives are added. The test diff only adds assertions and changes `6` to `9` for the directive count, which
follows D13 (nine directives); the old per-directive assertions stay.

## 3. npm run verify and npm run build:web (run by me; files /projects/sandbox/.mut-verifier/verify03c.txt, build03c.txt)

```
$ sed 's/\x1b\[[0-9;]*m//g' verify03c.txt | grep -nE "^== |^exit=|Test Files|Tests |VERIFY_EXIT|skipped"
5:== git status --short ==
6:== git diff --stat ==
7:== git diff --cached --stat ==
8:== typecheck ==
9:exit=0
10:== lint ==
11:exit=0
12:== tests ==
16: Test Files  80 passed (80)
17:      Tests  1110 passed (1110)
21:exit=0
22:== task ticks (core-engine) ==
45:== last commits ==
51:VERIFY_EXIT=0
```

```
$ cat build03c.txt   (colour codes stripped)
> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web
vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB

✓ built in 161ms
WEB_EXIT=0
```

Same names and sizes as 03b. 1097 to 1110 tests (+13) matches the report. `git status --short` was empty afterwards.

## 4. Electron 45 API plausibility (docs: https://www.electronjs.org/docs/latest/api/web-contents, read in full this turn)

- `will-frame-navigate` and `will-redirect` both pass a `details` event whose `url` is the target. The positional `url`
  is listed as deprecated on will-redirect and does not exist on will-frame-navigate. The handler reads `event.url ?? legacyUrl`,
  so it is right for all three events; `legacyUrl` is just undefined for the new ones.
- `preventDefault()` on `details` cancels the navigation for will-frame-navigate and will-redirect, as for will-navigate.
- The docs say `will-frame-navigate` is not emitted for navigation started programmatically with loadURL, `back` and so on,
  nor for in-page (hash) navigation. So the initial `loadURL(START_URL)` is not blocked by it, and even so the start URL is an app URL. The
  report's remark that it "also fires for the main frame" is true for user or page initiated navigation. Both events then run the same check.
- `fs.stat` from `node:fs/promises` returns a `Stats` with `isFile()`. The call is awaited inside the existing try block, so an error
  gives 404. Electron patches `fs` so that paths inside an `.asar` archive can be read and stat'ed; I did not run it (see risks). `lstat` is not used,
  so a symlink to a file inside desktop/app is followed by stat and then fetched. That equals the 03b behaviour for files.
- `net.fetch` after stat is a plain sequence with a small race (file replaced between the two calls). Irrelevant for a read-only app folder.

## 5. Requirement to test, row by row (checked in the test files, not from the report)

| Requirement | Test and my check |
|---|---|
| R2.3 three events block foreign targets | main.behaviour.test.mjs `describe.each(NAVIGATION_EVENTS)` runs the old navigation cases per event; "share one blocking handler" asserts the three keys and `toBe` identity. My V1 to V9 are killed. |
| D13 directory 404 | new tests for `assets`, `assets/`, `empty`, `empty/` (stat 4 times, fetch never), missing file (stat once with `appFile('nope.js')`), stat error (404, no fetch). `world.statted` is `[]` for the outside-path test, so stat is not reached for a null path. My V10 to V17 are killed. |
| D13 CSP nine directives | window.config.test.mjs: exact string per new directive and `split(';').length` 9. My V18 to V25 are killed. |
| N20 destroyed window on second launch | the fake window now throws from hide, show, focus, isMinimized, restore after destroy; new test "does not touch a destroyed window that is still referenced". My N20 is killed. |
| Static pinning in window.config.test.mjs | regexes for `fs.stat(file)`, the isFile line, and `webContents.on('<name>', blockForeignNavigation)` per event. Consistent with the code. |

A small point: the fake `fs.stat` throws ENOENT for unknown paths and `isFile()` from a list, so the tests do not test real filesystem
behaviour (symlinks, permission errors). Accepted; the real run covers it.

## 6. The builder's claim about "the audit items"

The builder says it was unsure and used the open points of 03b. I confirm that this reading is consistent: the open points
of 03b section 5 and 6 were N20 (test gap), the equivalence reasoning, and the carried risks (frames, redirects, directory listing, base-uri and form-action). All of
those are addressed or still carried: the Ctrl+Q check, the chrome-sandbox issue and the notification daemon remain for 3d (D14 covers Ctrl+Q).
The builder's open question 1 is for the user to answer: I cannot tell which list the user meant, and I do not decide it.
The builder's open question 2 (design.md still says six CSP directives; requirements text) is a doc update the user must ask for. It is not a blocker.
One more doc gap: design.md "Security" text is stale against D13 until updated.

## 7. Mutants (script /projects/sandbox/.mut-verifier/mut03c.cjs, output mut03c-out.txt)

Method: `cp` backup to /projects/sandbox/.mut-verifier/mut03c_*.bak, one textual replacement that must occur exactly once, `npx vitest --run desktop/lib`
(7 files, 131 tests), `cp` restore, `cmp`. "skipped 0" means vitest printed no "N skipped" count.

```
N20 showWindow isDestroyed guard removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
N22 poll isDestroyed guard removed (expected equivalent): SURVIVED | Test Files  7 passed (7) | Tests  131 passed (131) | skipped 0 | restore cmp=0
N23 poll null guard removed: SURVIVED | Test Files  7 passed (7) | Tests  131 passed (131) | skipped 0 | restore cmp=0
N31 join instead of resolve (expected equivalent): SURVIVED | Test Files  7 passed (7) | Tests  131 passed (131) | skipped 0 | restore cmp=0
N32 root not resolved: SURVIVED | Test Files  7 passed (7) | Tests  131 passed (131) | skipped 0 | restore cmp=0
N33 sep literal (equivalent on POSIX): SURVIVED | Test Files  7 passed (7) | Tests  131 passed (131) | skipped 0 | restore cmp=0
V1 will-redirect registration removed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  6 failed | 125 passed (131) | skipped 0 | restore cmp=0
V2 will-frame-navigate registration removed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  6 failed | 125 passed (131) | skipped 0 | restore cmp=0
V3 will-navigate registration removed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  6 failed | 125 passed (131) | skipped 0 | restore cmp=0
V4 will-redirect noop handler: KILLED | Test Files  2 failed | 5 passed (7) | Tests  5 failed | 126 passed (131) | skipped 0 | restore cmp=0
V5 will-frame-navigate noop handler: KILLED | Test Files  2 failed | 5 passed (7) | Tests  5 failed | 126 passed (131) | skipped 0 | restore cmp=0
V6 will-frame-navigate typo name: KILLED | Test Files  2 failed | 5 passed (7) | Tests  6 failed | 125 passed (131) | skipped 0 | restore cmp=0
V7 will-redirect once instead of on: KILLED | Test Files  2 failed | 5 passed (7) | Tests  19 failed | 112 passed (131) | skipped 0 | restore cmp=0
V8 frame handler ignores subframes: KILLED | Test Files  2 failed | 5 passed (7) | Tests  5 failed | 126 passed (131) | skipped 0 | restore cmp=0
V9 sets flag instead of preventDefault: KILLED | Test Files  2 failed | 5 passed (7) | Tests  10 failed | 121 passed (131) | skipped 0 | restore cmp=0
V10 isFile check disabled: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 129 passed (131) | skipped 0 | restore cmp=0
V11 directory 200 empty: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 129 passed (131) | skipped 0 | restore cmp=0
V12 directory 403: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 129 passed (131) | skipped 0 | restore cmp=0
V13 non-file still fetched: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 129 passed (131) | skipped 0 | restore cmp=0
V14 stat on parent dir: KILLED | Test Files  2 failed | 5 passed (7) | Tests  5 failed | 126 passed (131) | skipped 0 | restore cmp=0
V15 lstat instead of stat (informational): KILLED | Test Files  2 failed | 5 passed (7) | Tests  6 failed | 125 passed (131) | skipped 0 | restore cmp=0
V16 stat not awaited, isFile not called: KILLED | Test Files  2 failed | 5 passed (7) | Tests  4 failed | 127 passed (131) | skipped 0 | restore cmp=0
V17 fs stubbed always file: KILLED | Test Files  1 failed | 6 passed (7) | Tests  3 failed | 128 passed (131) | skipped 0 | restore cmp=0
V18 base-uri removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
V19 base-uri none plus self: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
V20 form-action removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
V21 form-action wildcard: KILLED | Test Files  1 failed | 6 passed (7) | Tests  2 failed | 129 passed (131) | skipped 0 | restore cmp=0
V22 object-src removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
V23 object-src data: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
V24 extra directive (frame-ancestors meta ignored): KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
V25 base-uri case change: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 130 passed (131) | skipped 0 | restore cmp=0
mutants run=31 survived=5
```

Survivors, all judged equivalent with the reasons already accepted in 03b section 5:
N22 and N23 (guards in `poll`, the throw is swallowed by the try block), N31 (join and resolve agree for an absolute root and a '.'-prefixed
relative part), N32 (`APP_DIR` is built by `path.join(__dirname, 'app')`, absolute and normalised), N33 (`path.sep` is `/` on Linux).
N22 and N23 behave as before: no observable change. D10 allows an equivalent mutant with correct reasoning.

Afterwards:
```
$ cmp mut03c_desktop_main.cjs.bak desktop/main.cjs        -> cmp ok
$ cmp mut03c_desktop_lib_appPath.cjs.bak desktop/lib/appPath.cjs -> cmp ok
$ cmp mut03c_index.desktop.html.bak index.desktop.html    -> cmp ok
$ git status --short  -> empty
```

## 8. Risks for step 3d (not testable by fakes; the user's manual run)

1. **CSP `base-uri 'none'`**: the built page desktop/app/index.desktop.html has no `<base>` tag (grep for `<base|<form|<object|<embed` counted 0), and
   its assets use relative `./assets/...` URLs. A `none` base-uri does not stop relative URL resolution against the document URL, only `<base>` tags.
   Expected harmless. Check: page renders, JS and CSS load, no CSP violation in the console.
2. **CSP `form-action 'none'`**: no `<form>` in the built page. A React `<form>` with onSubmit and preventDefault would still be fine; a form that submits natively would
   now be blocked. Any `<input>` without a form is unaffected. Check: the name entry and any Enter key submit in the UI (if there is one).
3. **CSP `object-src 'none'`**: no object, embed or iframe in the built page. Low risk. `media-src` for the tier mp3 files (blob and data) is unchanged.
4. **Meta CSP limits**: `base-uri`, `form-action` and `object-src` work in a meta tag; `frame-ancestors` would not (not used). Fine.
5. **`will-frame-navigate` and the initial load**: per the docs it does not fire for `loadURL`, and even if it did, `START_URL` is an app URL. Check: the window shows the page, and a
   console `location.href = 'https://example.com'` stays blocked.
6. **`will-redirect`**: app:// has no redirects, so it never fires in normal use. It only matters if a link in the window opens an http page that redirects (the
   page is opened outside by the window-open handler, not here). Low risk.
7. **`fs.stat` inside an asar archive when packaged**: Electron patches `fs`, so `fs.promises.stat` of `app.asar/app/...` should work and `isFile()` is true for files in an archive.
   Not run by me. `net.fetch(file://...)` of an asar path was already the 03b behaviour. If a future `dist` packs into asar, the first run must load the page; if every file answers 404, this stat is the first suspect. Not relevant to the unpacked run in 3d, and the design says an unpacked app first (D7).
8. **Symlinks**: `stat` follows symlinks, as `net.fetch` does. A symlink inside desktop/app pointing out of it would still be served (the path check is on the textual path). Not an issue for a build output folder.
9. **Stale built page**: desktop/app is gitignored. The page in the workspace has the new CSP (grep count 1) but 3d must run `npm run build:page` first so it is current.
10. **Ctrl+Q (3d check 5)**: unchanged; D14 is built only if that check fails. I verified it is not built.
11. **Unchanged risks from 03b**: the chrome-sandbox setuid issue on a normal Linux install, the notification daemon.

## Credits and loop state

Credits used on this branch: not visible to me. No REDO in this round. Nothing was ticked, only docs/handoff/03c-verdict.md was created,
main was not touched, and no git command beyond status, show, diff, log, pull origin electron, add, commit and push was run.

## Verdict

APPROVE. Step 3d, the manual run in a real Electron, remains the user's STOP. Task 4 waits for "main merged".
