# Verdict 03: REDO

Task 3, sub-tasks 3a to 3c (commits e494fb0 and 0804f2b), checked on branch electron against the real code.
Step 3d is a manual STOP for the user. It is not done and I did not treat it as done.

Why REDO (D10): my own mutants of main.cjs and lib/appPath.cjs survive the full suite (1069 passed). They sit in
the security predicates and in the single-instance rule. The code itself matches R2, R3, R4.1, R8 and the design;
the problem is that the tests cannot tell if those parts are removed or weakened. No spec conflict, no setting
change, no dependency change: so REDO and not STOP. This is the first REDO on Task 3.

## REDO list (what to fix)

1. `isAppUrl` (main.cjs lines 36 to 38) is the gate for will-navigate (lines 66 to 68) and for the sender check
   (lines 108 to 112). Nothing tests its behaviour; the config tests only match source text. Mutants M2
   (`startsWith(APP_ORIGIN)` without the slash, so `app://companion.evil/` passes) and M3 survive.
2. The sender check falls open when `event.senderFrame` is null (line 109, mutant M4 survives). Decide the
   intended rule (fail closed is the safer one, and `senderFrame` is typed `WebFrameMain | null` in
   desktop/node_modules/electron/electron.d.ts line 9529) and pin it with a test.
3. Single instance (lines 115 to 121): mutant M14 (a failed lock no longer calls `app.quit()`) survives. A second
   process would stay alive without a window. Also untested in behaviour: second-instance showing the window,
   close hiding unless quitting, before-quit setting the flag (only regexes), and `showWindow` restoring a
   minimised window (M6 survives).
4. lib/appPath.cjs: M23 (remove `rel === ''`, line 32) and M27 (remove the `url.port !== ''` check, line 20) survive.
   M23 is reachable: `app://companion/x%2f..` decodes to the app root, and `net.fetch` of a directory file URL
   can answer with a directory listing instead of a 404. Add tests for both (a path that resolves to the app
   folder itself, a URL with a port).
5. Recommended way to fix 1 to 3: add a test that runs main.cjs against a fake `electron` module, the same
   technique preload.test.mjs already uses (a `require` that returns a fake for 'electron'). Capture the handlers
   (will-navigate, setWindowOpenHandler, the permission handlers, close, before-quit, second-instance,
   ipcMain.on, protocol.handle, requestSingleInstanceLock returning false) and assert behaviour. Then rerun my
   mutants M2, M3, M4, M5, M6, M10, M11, M12, M13, M14, M23, M27 (script in the Evidence section).
6. After the fix the builder must report each of those mutants as killed, or as equivalent with a reason. My
   view of the rest: M26 is equivalent on POSIX (`path.relative` returns an absolute path only on Windows);
   M18 does not change the exposed surface (a listener that is not exposed); M3 is close to equivalent because
   Chromium canonicalises `app://companion` to `app://companion/`, but it should still be killed or argued.

Not part of the REDO (risks to carry into 3d, no code change demanded): see "Risks".

## What I checked (all against the code, not the report)

### Allowed files and root files

```
$ git show --stat --format='%h %s' e494fb0
e494fb0 feat(desktop): task 3 window, preload bridge, CSP
 desktop/lib/appPath.cjs            |  36 +++++++
 desktop/lib/appPath.test.mjs       |  79 +++++++++++++++
 desktop/lib/preload.test.mjs       | 192 +++++++++++++++++++++++++++++++++++++
 desktop/lib/window.config.test.mjs | 171 +++++++++++++++++++++++++++++++++
 desktop/main.cjs                   | 144 ++++++++++++++++++++++++++++
 desktop/preload.cjs                |  36 +++++++
 index.desktop.html                 |   4 +
 7 files changed, 662 insertions(+)

$ git show --stat --format='%h %s' 0804f2b
0804f2b docs(handoff): report 03
 docs/handoff/03-report.md | 347 ++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 347 insertions(+)

$ git diff --name-only aa3373a HEAD     (aa3373a = verdict 02b, the last approved point)
desktop/lib/appPath.cjs
desktop/lib/appPath.test.mjs
desktop/lib/preload.test.mjs
desktop/lib/window.config.test.mjs
desktop/main.cjs
desktop/preload.cjs
docs/handoff/03-report.md
docs/handoff/decisions.md
index.desktop.html
$ ... | grep -vE '^(desktop/|index\.desktop\.html$|docs/handoff/)'   -> no output, exit 1 (nothing outside the list)

$ git diff --stat 372d181 HEAD -- package.json vercel.json   -> no output; diff lines: 0
$ grep -rnE "electron" src/ --exclude=noElectronImport.test.ts   -> no output, exit 1
```

The only hits for "electron" under src/ are in the guard test src/adapters/desktop/noElectronImport.test.ts
(comments, regexes and sample strings), not imports. desktop/package.json was not touched by these commits.

### npm run verify and npm run build:web (run by me; full output in /projects/sandbox/.mut-verifier/verify03.txt and build03.txt)

```
VERIFY_EXIT=0
8:== typecheck ==
9:exit=0
10:== lint ==
11:exit=0
12:== tests ==
16: Test Files  79 passed (79)
17:      Tests  1069 passed (1069)
21:exit=0

WEB_EXIT=0
> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web
vite v8.3.6 building client environment for web...
✓ 175 modules transformed.
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 158ms
```

The web bundle names and sizes equal the report's. `git status --short` was empty after the build.

### Security settings against R2, R3, R4.1, R8 and the design

| Item | Code (line numbers read this turn) | Result |
|---|---|---|
| contextIsolation true, nodeIntegration false, sandbox true, backgroundThrottling false, preload | main.cjs 46 to 50 | matches R2.2, R2.6, design |
| One window, 1280 by 800, loads `app://companion/index.desktop.html` | main.cjs 14, 41 to 43, 74; no http URL in the file | matches R2.1 |
| Privileged scheme before ready | main.cjs 20 to 22 (standard, secure, supportFetchAPI); `whenReady` at 123 | matches design |
| protocol.handle, 404 outside desktop/app | main.cjs 124 to 132 plus lib/appPath.cjs 12 to 34 | matches design (but see REDO 4) |
| will-navigate blocked unless app origin | main.cjs 66 to 68 | matches R2.3 (behaviour untested, REDO 1) |
| Window open denied, http/https opened externally | main.cjs 69 to 72 | matches R2.3 |
| Permissions: only notifications, request and check handler | main.cjs 135 to 139 | matches R2.4 |
| Single instance, hide on close, quit flag | main.cjs 55 to 60, 115 to 121 | matches R2.7 (behaviour untested, REDO 3) |
| Poll every 5 s, once at start, no overlap | main.cjs 15, 88 to 105 | matches R4.1 |
| Processes channel: one `.send(`, one `ipcMain.on` | main.cjs 85, 108 | matches R3.2 |
| Preload exposes exactly one function | preload.cjs 36; requires only electron (line 7); one `ipcRenderer.send` (line 30) | matches R3.1, R3.2 |
| Preload drops non-array and bad strings | preload.cjs 12 to 20, 25 to 28 | matches R3.3 |
| --no-sandbox only in dev | desktop/package.json `"dev": "electron . --no-sandbox"`, no other script; main.cjs has none | matches R8.1 |
| CSP | index.desktop.html lines 7 to 9; the built desktop/app/index.desktop.html carries the same tag and one external module script, no inline script | exactly the six directives of the design |

Security concerns: none that is a settings error. Two hardening notes, not blocking: the CSP has no `base-uri`,
`form-action` or `object-src` (the design lists six directives, `object-src` falls back to default-src, the other
two do not fall back), and `shell.openExternal(url)` (line 70) returns a promise that nothing catches.

### Parity of validateProcessNames (D9), done by me

```
$ awk '/^function validateProcessNames/{f=1} f{print} f&&/^}/{exit}' desktop/preload.cjs     > fn-preload.txt
$ awk '/^function validateProcessNames/{f=1} f{print} f&&/^}/{exit}' desktop/lib/validate.cjs > fn-validate.txt
  9 fn-preload.txt
  9 fn-validate.txt
$ diff fn-preload.txt fn-validate.txt ; echo "diff exit=$?"
diff exit=0
desktop/lib/validate.cjs:5:const MAX_NAMES = 2000;
desktop/lib/validate.cjs:6:const MAX_NAME_LENGTH = 256;
desktop/preload.cjs:9:const MAX_NAMES = 2000;
desktop/preload.cjs:10:const MAX_NAME_LENGTH = 256;
```

The function text is identical (9 lines each) and the limits are the same. The parity test (preload.test.mjs,
describe "preload: parity with lib/validate.cjs (D9)") reads both files from disk, and its extractor test shows a
changed copy is rejected. main.cjs requires lib/validate.cjs for its own limits (line 10), which is fine in the
unsandboxed main process.

### Requirement-to-test table, row by row

| Row | Judgement |
|---|---|
| R2.1 | Holds. Regex tests of window.config.test.mjs lines 41 to 50; real code lines 14, 41 to 43, 74. |
| R2.2, R2.6 | Holds. My M1 (contextIsolation false) is killed (2 failed). |
| R2.3 | Text only. The window-open handler regexes are good (my M9 killed), but `isAppUrl` has no behaviour test: M2, M3 survive. |
| R2.4 | Holds. My M7 and M8 killed. The check handler is covered by regex. |
| R2.5 | Holds. My M19, M20, M21 killed. |
| R2.7 | Text only. M14 and M6 survive; close and before-quit rely on regexes. |
| R3.1, R3.2, R3.3 | Strongest area: the preload runs against a fake electron module. My M15 to M17 killed. M18 survives and does not change what the page sees (equivalent for the bridge surface). The main-side sender check is untested (M4). |
| R4.1 | Regex on the 5000 and `setInterval(poll, POLL_INTERVAL_MS)`. Holds; M12 (no first immediate poll) survives, low impact. |
| R8.1 | Holds (package.json parsed, only dev has --no-sandbox). |
| Design: scheme, 404 | appPath tests are real behaviour tests and kill most mutants (M22, M24, M25, M28, M29 killed); M23 and M27 survive. The "net.fetch failure gives 404" path (M13) is text only. |

### Decisions in the report

- lib/appPath.cjs not in the design layout: accepted (private helper in desktop/lib, an allowed path, a pure
  function with tests). Keep it.
- setPermissionCheckHandler as well as the request handler: accepted. The typings list it in Electron 45.5.0
  (electron.d.ts line 14347) and the same rule applies; it closes the case where the page only checks a
  permission. It does not widen what is granted.
- Sender check on the subscribe message: accepted as defence in depth, but it needs the fail-closed decision and a
  test (REDO 2). With one window and one app origin its security value is small.
- toMessage: accepted. It keeps the main process inside the limits the preload enforces, so one long name does not
  drop the whole list. The filter and the slice are pinned by a regex test (I did not write a mutant for it).
- Single instance failed lock, will-navigate only blocking, no CSP header, CSP of six directives, poll at start:
  all consistent with the design text. Same-window link clicks without a target are blocked and not opened in the
  browser; the design says the same (will-navigate blocks, only window-open opens http and https).

## Evidence: my mutants (29 written, 29 run, files backed up with cp, restored with cp, cmp=0 each time)

Script: /projects/sandbox/.mut-verifier/mut03.cjs. Output: mut03-out.txt (desktop/lib tests) and mut03-full.txt
(whole suite for the survivors that matter). Each line prints the vitest Tests line; "skipped 0" means no skipped
count is printed. The first killed lines show "skipped PRESENT" only because my regex matched the word in vitest's
failure text; their totals (for example 2 failed plus 88 passed equal 90) show no skipped tests.

```
M1 contextIsolation false: KILLED | Tests  2 failed | 88 passed (90) | skipped PRESENT | restore cmp=0
M2 isAppUrl prefix without slash (app://companion.evil passes): SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M3 isAppUrl: bare origin no longer accepted: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M4 sender check fails open when senderFrame is null: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M5 overlap guard removed: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M6 showWindow no restore: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M7 permissions: deny only geolocation: KILLED | Tests  1 failed | 89 passed (90) | skipped PRESENT | restore cmp=0
M8 request handler also allows media: KILLED | Tests  1 failed | 89 passed (90) | skipped PRESENT | restore cmp=0
M9 open external any scheme: KILLED | Tests  1 failed | 89 passed (90) | skipped PRESENT | restore cmp=0
M10 closed handler removed: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M11 isDestroyed guard in sendProcesses removed: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M12 no immediate first poll: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M13 catch path answers 200: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M14 failed lock does not quit: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M15 preload non-function returns undefined: KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M16 unsubscribe removes all listeners: KILLED | Tests  2 failed | 88 passed (90) | skipped 0 | restore cmp=0
M17 callback also receives the IPC event: KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M18 extra ipc listener: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M19 CSP unsafe-eval: KILLED | Tests  2 failed | 88 passed (90) | skipped 0 | restore cmp=0
M20 CSP ws:: KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M21 CSP media-src removed: KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M22 appPath host check removed: KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M23 appPath rel empty allowed: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M24 appPath startsWith .. (stricter): KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M25 appPath ../ prefix check removed: KILLED | Tests  1 failed | 89 passed (90) | skipped 0 | restore cmp=0
M26 appPath isAbsolute removed (equivalent on posix): SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M27 appPath port check removed: SURVIVED | Tests  90 passed (90) | skipped 0 | restore cmp=0
M28 appPath no decode: KILLED | Tests  3 failed | 87 passed (90) | skipped 0 | restore cmp=0
M29 appPath no dot prefix (absolute path escape): KILLED | Tests  6 failed | 84 passed (90) | skipped 0 | restore cmp=0
mutants run=29 survived=14

Survivors rerun against the whole suite (npx vitest --run, 79 files):
M2 ... SURVIVED | Tests  1069 passed (1069) | skipped 0 | restore cmp=0
M4 ... SURVIVED | Tests  1069 passed (1069) | skipped 0 | restore cmp=0
M14 ... SURVIVED | Tests  1069 passed (1069) | skipped 0 | restore cmp=0
M23 ... SURVIVED | Tests  1069 passed (1069) | skipped 0 | restore cmp=0
M27 ... SURVIVED | Tests  1069 passed (1069) | skipped 0 | restore cmp=0
mutants run=5 survived=5
```

After the runs: `git status --short` printed nothing (clean), and every restore was confirmed with `cmp` (exit 0).
Backups live in /projects/sandbox/.mut-verifier/ (mut03_*.bak).

Survivor classes: security predicates and single instance (M2, M3, M4, M14, M6): REDO items. Path guard (M23, M27):
REDO items. M26: equivalent on POSIX. M18: no change to the exposed surface. M5, M10, M11, M12, M13: low-impact
robustness code; cover them with the fake-electron test if cheap, otherwise argue each as low risk in the new report.

## What the tests cannot show (the code has never run in Electron)

API-usage risks in main.cjs, from the typings shipped in desktop/node_modules/electron (version 45.5.0):

1. `will-navigate` (line 66) uses the `(event, url)` form. In electron.d.ts the positional `url` argument is marked
   `@deprecated` (the typings at lines 18648 onward) and the documented value is `details.url`. If a later
   Electron drops the positional argument, `isAppUrl(undefined)` returns false and every navigation is blocked:
   it fails closed, so it is safe, but the app's own reloads would be blocked too. Suggest `details.url`.
   I could not open the Electron breaking-changes page (HTTP 403), so I do not know the removal version.
2. `will-navigate` covers the main frame only; subframes use `will-frame-navigate`, and redirects use
   `will-redirect`. The CSP (default-src 'self' gives frame-src 'self') limits the practical risk. The page has no
   iframes today.
3. `protocol.handle` with `net.fetch(file URL)` for a directory path can return a directory listing (see REDO 4);
   symlinks inside desktop/app are not resolved by `path.resolve`. Low risk, the folder is the build output.
4. Ctrl+Q: main.cjs relies on the default application menu (R2.7). I could not confirm from the docs in this
   session which accelerator the default Quit item has on Linux (my searches did not return the Electron source).
   Step 3d item 5 tests it. If Ctrl+Q does nothing, R2.7 needs an explicit menu or accelerator, which is a
   change the user must approve.
5. `quitting` is set by `before-quit`. Quit paths that do not emit it (a SIGTERM or session end) are not covered
   and the hidden window then closes with the process anyway. Acceptable.
6. Hidden window and notification click: `window.focus()` may not show a hidden window. That is the design's
   showWindow fallback (manual step C), not part of 3d as written.
7. `event.senderFrame` can be null (typings line 9529); line 109 handles it, but fails open (REDO 2).
8. On a normal Linux install `npm run start` (without --no-sandbox) can fail with the chrome-sandbox setuid or
   user namespace error. The report already says so. It is an environment issue, not a code error.
9. Notifications on Linux need a running notification daemon; if the permission check handler or the daemon fails,
   the toast still works (design).
10. A failing `shell.openExternal` promise is not caught (line 70).

## Credits and loop state

Credits used on this branch: not visible to me. This is the first REDO on Task 3; a second REDO becomes STOP.
Step 3d (manual run in a real Electron) is not done and must not be started before the fix is re-verified.
Task 4 does not start until the user writes "main merged".

## Verdict

REDO
