# Verdict 03b: APPROVE (3a to 3c). Step 3d remains for the user.

Answer to 03-verdict.md (REDO, first on Task 3). Checked on branch electron, HEAD fd1bd14, commits 556ee1d (work)
and fd1bd14 (report), against the real code. D12 check: `git pull origin electron` said "Already up to date" and
docs/handoff/03b-verdict.md did not exist before I wrote it.

**Step 3d (a manual run in a real Electron) is not done and I did not treat it as done. It remains the user's
manual STOP.** The fake-electron tests show main.cjs does what it intends with the calls it makes. They do not show
that Electron 45 accepts those calls the same way. Task 4 does not start until the user writes "main merged".

## Result in short

All six REDO items are met. Of my 13 re-run mutants, 13 are killed (M27 was adapted, see below). Of 34 new mutants of
mine, 28 are killed and 6 survive; I judge all 6 equivalent or unreachable, with reasons below (one of them, N20,
is defence in depth and I name it as a small test gap). No security setting changed, no dependency changed, no file
outside the allowed list, root package.json and vercel.json unchanged.

## 1. Allowed files, root files, security settings

```
$ git show --stat --format='%h %s' fd1bd14
fd1bd14 docs(handoff): report 03b
 docs/handoff/03b-report.md | 244 +++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 244 insertions(+)

$ git show --stat --format='%h %s' 556ee1d
556ee1d feat(desktop): task 3 redo, behaviour tests for main.cjs and appPath
 desktop/lib/appPath.cjs             |   3 +-
 desktop/lib/appPath.test.mjs        |   6 +
 desktop/lib/main.behaviour.test.mjs | 514 ++++++++++++++++++++++++++++++++++++
 desktop/lib/window.config.test.mjs  |   4 +-
 desktop/main.cjs                    |   9 +-
 5 files changed, 530 insertions(+), 6 deletions(-)

$ git diff --name-only 88b2de0 HEAD
desktop/lib/appPath.cjs
desktop/lib/appPath.test.mjs
desktop/lib/main.behaviour.test.mjs
desktop/lib/window.config.test.mjs
desktop/main.cjs
docs/handoff/03b-report.md

$ git diff --stat 372d181 HEAD -- package.json vercel.json | wc -l
0
$ git diff --stat 88b2de0 HEAD -- desktop/preload.cjs desktop/package.json index.desktop.html desktop/lib/validate.cjs | wc -l
0
$ grep -rn electron src/ --exclude=noElectronImport.test.ts | grep import   -> no output (rc=1)
```

Every changed path is under desktop/ or docs/handoff/ (allowed). preload.cjs, desktop/package.json,
index.desktop.html and validate.cjs are byte-identical to the state I checked in verdict 03.

Source diff of the two production files in 556ee1d (`git diff 88b2de0 556ee1d -- desktop/main.cjs desktop/lib/appPath.cjs`):

```
--- a/desktop/lib/appPath.cjs
+++ b/desktop/lib/appPath.cjs
-  if (url.username !== '' || url.password !== '' || url.port !== '') return null;
+  // url.host includes a port, so the host check above already rejects one.
+  if (url.username !== '' || url.password !== '') return null;
--- a/desktop/main.cjs
-  mainWindow.webContents.on('will-navigate', (event, url) => {
-    if (!isAppUrl(url)) event.preventDefault();
+  // The target is event.url; the positional url argument is deprecated and only a fallback.
+  // A missing target is not an app URL, so the navigation is blocked.
+  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
+    const target = event.url ?? legacyUrl;
+    if (!isAppUrl(target)) event.preventDefault();
   });
   mainWindow.webContents.setWindowOpenHandler(({ url }) => {
-    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
+    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
     return { action: 'deny' };
```

Security settings, read in main.cjs this turn (lines 45 to 51, 20 to 22, 138 to 142, 72 to 75, 111 to 115): contextIsolation
true (47), nodeIntegration false (48), sandbox true (49), backgroundThrottling false (50), preload path (46),
scheme privileges standard, secure, supportFetchAPI only (21), permissions: notifications only for both handlers
(138 to 142), window open denied (74), sender check on the one IPC channel (111 to 115). None of these lines is in the
diff above. CSP and the bridge are in index.desktop.html and preload.cjs, which are unchanged (0 diff lines).
The `will-navigate` change fails closed: a missing `event.url` and a missing legacy argument give `isAppUrl(undefined)`,
which is false, so the navigation is blocked. The `.catch(() => {})` only swallows a failed open of an http or https link.

## 2. npm run verify and npm run build:web (run by me; files /projects/sandbox/.mut-verifier/verify03b.txt and build03b.txt)

```
$ grep -nE "^== |^exit=|Test Files|Tests |VERIFY_EXIT|skipped" verify03b.txt   (colour codes stripped)
5:== git status --short ==
6:== git diff --stat ==
7:== git diff --cached --stat ==
8:== typecheck ==
9:exit=0
10:== lint ==
11:exit=0
12:== tests ==
16: Test Files  80 passed (80)
17:      Tests  1097 passed (1097)
21:exit=0
22:== task ticks (core-engine) ==
45:== last commits ==
51:VERIFY_EXIT=0
```

```
$ cat build03b.txt
> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web
vite v8.3.6 building client environment for web...
✓ 175 modules transformed.
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 160ms
WEB_EXIT=0
```

Same file names and sizes as verdict 03 (web-Dw7wzvZG.js 369.65 kB). Tests went from 1069 to 1097 (+28, the new
main.behaviour.test.mjs), 79 to 80 files. `git status --short` was empty after both runs.

## 3. The REDO list, item by item, against the code and tests

| Item | What I found | Judgement |
|---|---|---|
| 1 isAppUrl (M2, M3) | main.behaviour.test.mjs runs main.cjs against a fake electron (same technique as preload.test.mjs) and calls the captured will-navigate handler with allowed URLs (app page, bare origin, path with query and hash) and look-alike or foreign URLs (`app://companion.evil/`, `app://companionx/`, `app://companion@evil.example/`, `APP://companion/`, https, http, file, javascript, data, empty). My M2 and M3 fail the suite. | Met |
| 2 null senderFrame (M4) | Decision recorded as fail closed. The test "ignores a subscription from another origin, a look-alike origin and a missing frame" covers other origin, look-alike, empty url, undefined url, `senderFrame: null` and `undefined`. My M4 and N15 fail the suite. | Met |
| 3 single instance, close, quit, showWindow (M14, M6, M10) | Tests: failed lock quits once, creates no window, registers no second-instance or before-quit handler, no read; second launch restores, shows, focuses a hidden minimised window and does not restore an unminimised one; close prevents and hides, and goes through after before-quit; after `closed` a second launch and a poll do nothing and do not throw. My M14, M6, M10, N19, N24 fail the suite. | Met |
| 4 appPath (M23, M27) | M23: tests `x%2f..`, `x%2f..%2f..`, `x%2f..%2f..%2f..` return null (appPath.test.mjs added lines, and 404 without fetch in the protocol test). Killed. M27: the line was removed; I checked the argument (section 5). The port test (appPath.test.mjs line 66, `app://companion:8080/...`) stays and my M27b kills a change that would need the port check. | Met |
| 5 rerun the verifier's mutants | Done by me in section 4, not taken from the report. | Met |
| 6 report each as killed or equivalent | The 03b-report table lists M2, M3, M4, M5, M6, M9, M10, M11, M12, M13, M14, M23 killed, M26, M27, M18 equivalent. I agree with every row (section 5). | Met |

The new test file is not text matching: it runs main.cjs's real code and calls the captured handlers. The two edits
to window.config.test.mjs only follow the source change (regex for the new will-navigate form and for `.catch`),
and do not weaken anything (git diff shown above in the review, 4 lines).

## 4. My mutants, raw (script /projects/sandbox/.mut-verifier/mut03b.cjs, output mut03b-out.txt)

Method: `cp` backup to /projects/sandbox/.mut-verifier/mut03b_*.bak, one textual replacement that must occur exactly
once, `npx vitest --run desktop/lib` (7 files, 118 tests), `cp` restore, `cmp`. "skipped 0" means vitest printed no
"N skipped" count. M9 and M27 patterns were adapted to the changed code (M9 to the `.catch` form; M27 to M27b,
`url.host` replaced by `url.hostname`, which would let a port through if there were no port check).

```
M2 isAppUrl prefix without slash: KILLED | Test Files  1 failed | 6 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
M3 isAppUrl bare origin not accepted: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M4 sender check fails open on null senderFrame: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M5 overlap guard removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M6 showWindow no restore: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M9 open external any scheme (adapted): KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
M10 closed handler removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M11 isDestroyed guard in sendProcesses removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M12 no immediate first poll: KILLED | Test Files  1 failed | 6 passed (7) | Tests  5 failed | 113 passed (118) | skipped 0 | restore cmp=0
M13 catch path answers 200: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M14 failed lock does not quit: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
M23 rel empty allowed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
M27b host -> hostname (port then only caught by a port check; there is none): KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N1 will-navigate: legacy first: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N2 will-navigate: || instead of ??: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N3 will-navigate: no legacy fallback: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N4 will-navigate: only legacy: KILLED | Test Files  1 failed | 6 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N5 will-navigate: inverted: KILLED | Test Files  2 failed | 5 passed (7) | Tests  5 failed | 113 passed (118) | skipped 0 | restore cmp=0
N6 will-navigate: undefined target allowed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N7 openExternal catch rethrows: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N8 openExternal no catch: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N9 openExternal never called: KILLED | Test Files  2 failed | 5 passed (7) | Tests  3 failed | 115 passed (118) | skipped 0 | restore cmp=0
N10 window open allowed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N11 slice off by one: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N12 name length off by one: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N13 setTimeout instead of setInterval: KILLED | Test Files  2 failed | 5 passed (7) | Tests  3 failed | 115 passed (118) | skipped 0 | restore cmp=0
N14 reply to window instead of sender: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N15 empty frame url accepted: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N16 permission prefix (informational): KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N17 request handler grants all: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N18 check handler grants all: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N19 close does not hide: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N20 showWindow isDestroyed guard removed: SURVIVED | Test Files  7 passed (7) | Tests  118 passed (118) | skipped 0 | restore cmp=0
N21 showWindow null guard removed: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N22 poll isDestroyed guard removed (expected equivalent): SURVIVED | Test Files  7 passed (7) | Tests  118 passed (118) | skipped 0 | restore cmp=0
N23 poll null guard removed: SURVIVED | Test Files  7 passed (7) | Tests  118 passed (118) | skipped 0 | restore cmp=0
N24 second-instance does nothing: KILLED | Test Files  2 failed | 5 passed (7) | Tests  3 failed | 115 passed (118) | skipped 0 | restore cmp=0
N25 scheme bypassCSP: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N26 nodeIntegration true: KILLED | Test Files  2 failed | 5 passed (7) | Tests  3 failed | 115 passed (118) | skipped 0 | restore cmp=0
N27 backgroundThrottling true: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N28 start url changed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N29 NUL check removed: KILLED | Test Files  2 failed | 5 passed (7) | Tests  2 failed | 116 passed (118) | skipped 0 | restore cmp=0
N30 empty pathname not mapped: KILLED | Test Files  1 failed | 6 passed (7) | Tests  1 failed | 117 passed (118) | skipped 0 | restore cmp=0
N31 join instead of resolve (expected equivalent): SURVIVED | Test Files  7 passed (7) | Tests  118 passed (118) | skipped 0 | restore cmp=0
N32 root not resolved: SURVIVED | Test Files  7 passed (7) | Tests  118 passed (118) | skipped 0 | restore cmp=0
N33 sep literal (equivalent on POSIX): SURVIVED | Test Files  7 passed (7) | Tests  118 passed (118) | skipped 0 | restore cmp=0
N34 protocol inverted: KILLED | Test Files  2 failed | 5 passed (7) | Tests  10 failed | 108 passed (118) | skipped 0 | restore cmp=0
mutants run=47 survived=6
```

After the runs (the file lists the cmp of the final restore too):

```
$ git status --short            -> empty
$ cmp mut03b_desktop_main.cjs.bak desktop/main.cjs               -> exit=0
$ cmp mut03b_desktop_lib_appPath.cjs.bak desktop/lib/appPath.cjs -> exit=0
$ git diff --stat HEAD -- desktop | wc -l                         -> 0
```

The mutants around the new code are all killed: N1 to N6 (the `event.url ?? legacyUrl` fallback, in six
variants: order swapped, `||`, no fallback, only legacy, inverted test, undefined let through) and N7 to N10
(`openExternal(url).catch`: rethrow, no catch, never called, window open allowed).

## 5. Equivalence arguments, judged by me

- **M26 (`path.isAbsolute(rel)` removed), equivalent on POSIX, accepted.** In 03b the survivor was #7 of the
  appPath run. `path.relative(root, target)` returns an absolute path only when the two paths have different roots
  (drives on Windows). On Linux that cannot happen. The app is Linux only. I did not rerun M26 in this turn
  beyond what I said in verdict 03; the code is unchanged on that line (appPath.cjs line 33).
- **M27 (port check removed), equivalent, accepted, and verified by me.**
  ```
  $ node -e "new URL('app://companion:8080/x')"   -> host "companion:8080", hostname "companion", port "8080"
  $ new URL('app://companion:/x')                 -> host "companion", port ""   (the old check passed this too)
  $ resolveAppPath('/a/app', 'app://companion:8080/x')  -> null
  ```
  `url.host` includes the port, so `url.host !== 'companion'` (appPath.cjs line 19) already rejects every URL with a
  non-empty port. The old `url.port !== ''` could never be the deciding check. My M27b (use `url.hostname` instead of
  `url.host`) is killed by the test at appPath.test.mjs line 66, so the host check carrying the port rule is pinned.
- **M18 (extra `ipcRenderer.on` in the preload), equivalent for the bridge surface, accepted.** I said this in
  verdict 03. preload.cjs is byte-identical since then (0 diff lines against 88b2de0), so there is nothing new to
  rerun.
- **main.cjs #15 of the report, and my N22 and N23 (the guards in `poll`, line 97), equivalent, accepted.**
  `mainWindow` is non-null and destroyed only for a moment before the `closed` handler sets it to null.
  Without `!mainWindow.isDestroyed()` (N22), reading `mainWindow.webContents` on a destroyed window throws, and
  the throw sits inside the try block of `poll` (lines 95 to 99), which swallows it; `finally` resets `polling`.
  Without the null check (N23), `mainWindow.isDestroyed()` on `null` throws a TypeError inside the same try block.
  In both cases the visible result is the same as with the guards: nothing is sent, nothing crashes, the next poll
  runs. The guards avoid depending on the catch, which is the builder's stated reason, and I agree.
- **N31 (`path.join` instead of `path.resolve`) and N33 (`'../'` instead of `'..' + path.sep`), equivalent on POSIX
  with an absolute root.** `path.resolve(root, '.' + p)` and `path.join(root, '.' + p)` give the same normalised
  path when `root` is absolute and the second part is relative, which is always the case here (`'.' + pathname`
  starts with a dot). `path.sep` is `/` on Linux.
- **N32 (`path.resolve(appDir)` replaced by `appDir`), equivalent at the real call site.** main.cjs line 13
  builds `APP_DIR` with `path.join(__dirname, 'app')`, which is absolute and normalised, so `path.resolve` returns
  the same string. Only a relative or un-normalised `appDir` would differ, and nothing passes one.
- **N20 (the `isDestroyed()` half of the guard in `showWindow`, line 30), accepted as unreachable defence in depth,
  and I flag it as a small test gap.** It is not strictly equivalent in code: with a destroyed but non-null
  `mainWindow`, `mainWindow.isMinimized()` would throw in real Electron from the second-instance handler. But the
  `closed` handler (lines 61 to 63) sets `mainWindow = null` when the window goes, and JavaScript events do not
  interleave inside that call, so the "destroyed and non-null" state does not occur on a real run. The test fake
  also does not make `isMinimized()` throw on a destroyed window, so no test could tell the two apart. A fake
  that throws in `isMinimized`, `show` and `focus` after destroy, plus a test that calls the second-instance
  handler in that state, would pin it. Not required for this verdict.

The report's claim "44 mutants on main.cjs, 43 killed, 1 survived" and "17 on appPath.cjs, 16 killed, 1 survived" is
consistent with my runs (my set is different and overlaps on the verifier's mutants). I did not rerun the
report's 38/19/10/6 loops against window.config.test.mjs, preload.cjs, index.desktop.html and desktop/package.json;
those files are byte-identical to the ones I mutated in verdict 03, and my N25 to N28 (security options of main.cjs) are
killed in this run.

## 6. What still carries into step 3d (no code change demanded)

These are the risks from verdict 03 that the 03b report leaves open, correctly: `will-frame-navigate` and
`will-redirect` are not handled (no iframes today, the CSP limits frames); a directory path inside desktop/app
could be listed by `net.fetch` (the folder is the build output; the app folder itself now answers 404);
no `base-uri` or `form-action` in the CSP; the Ctrl+Q question (3d item 5); the sandbox and chrome-sandbox
environment issue on a normal Linux install; notifications need a daemon. All of this is for the real run in 3d.

## Credits and loop state

Credits used on this branch: not visible to me. This is the first REDO answered and approved; no second REDO.
Nothing was ticked, nothing outside this verdict file was edited, main was not touched, no git command beyond
status, show, diff, log, pull origin electron, add, commit and push was run.

## Verdict

APPROVE (3a to 3c). Step 3d, the manual run in a real Electron, remains the user's STOP. Task 4 waits for "main merged".
