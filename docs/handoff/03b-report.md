# Report 03b: Task 3 redo (answer to verdict 03, REDO)

Branch: electron. Work commit: 556ee1d (feat(desktop): task 3 redo, behaviour tests for main.cjs and appPath).
Verdict answered: docs/handoff/03-verdict.md (88b2de0), REDO, the first REDO on Task 3 (a second one is a STOP).
Credits used so far: unknown (the session does not show them).

Still not run in a real Electron. Step 3d stays a manual STOP after APPROVE.

## The REDO list, item by item

1. **isAppUrl untested (M2, M3).** Done. New desktop/lib/main.behaviour.test.mjs runs main.cjs against a fake
   `electron` module and a fake process source (the technique of preload.test.mjs; a `require` that returns the fakes
   and the real helpers). It calls the captured will-navigate handler with allowed and look-alike URLs
   (`app://companion.evil/`, `app://companionx/`, `app://companion@evil.example/`, `APP://companion/`, https, file,
   javascript, data, empty, missing, non-string). M2 and M3 are killed.
2. **Sender check with a null senderFrame (M4).** Decision: it fails closed. The code already did that (`''` is not an
   app URL, so the subscription is ignored). It is now pinned by a test over other origin, look-alike origin, empty
   and undefined url, `senderFrame: null` and `undefined`. M4 is killed.
3. **Single instance, close, quit, showWindow (M14, M6, M10).** Done by behaviour tests: failed lock quits and creates no
   window, no second-instance or before-quit handler and no read; second-instance restores, shows and focuses a
   hidden, minimised window and does not restore a window that is not minimised; close prevents and hides unless
   before-quit ran; after `closed` nothing throws and nothing is sent. M14, M6, M10 are killed.
4. **appPath.cjs (M23, M27).**
   - M23 (`rel === ''`): new tests `x%2f..` (the app folder itself), `x%2f..%2f..` and `x%2f..%2f..%2f..` return null; the
     same paths answer 404 without fetching in the protocol handler test. Killed.
   - M27 (port check): equivalent, so I removed the dead check instead of testing it. `url.host` includes the port
     (`app://companion:8080/` has host `companion:8080`), so the host comparison on the line before already rejects every
     port. The test with port 8080 is still there and passes. The mutant no longer exists (the code line is gone).
5. **Rerun the verifier's mutants.** Done, table below.
6. **Report each as killed or equivalent with a reason.** Done, table below.

Two things from the verdict's risk list that I changed because they were cheap and in the same file:
- `will-navigate` now reads `event.url` first and the positional argument only as a fallback
  (`event.url ?? legacyUrl`), because the positional argument is deprecated. A missing target is blocked.
- `shell.openExternal(url).catch(() => {})`: a failing open does not produce an unhandled rejection (tested).

Not changed (no code change demanded): `will-frame-navigate` and `will-redirect`, directory listing for a directory path
inside desktop/app, no `base-uri` or `form-action` in the CSP, the Ctrl+Q question (step 3d item 5).

## The verifier's mutants, result now

| Verdict mutant | Result | Where |
|---|---|---|
| M2 isAppUrl prefix without slash | KILLED (2 failed) | #1 in main.cjs run |
| M3 bare origin no longer accepted | KILLED (1 failed) | #2 |
| M4 sender check fails open on null senderFrame | KILLED (1 failed) | #5 |
| M5 overlap guard removed | KILLED (1 failed) | #7 |
| M6 showWindow no restore | KILLED (1 failed) | #9 |
| M9 open external any scheme | KILLED (2 failed) | #27 (pattern adapted to the `.catch` form) |
| M10 closed handler removed | KILLED (1 failed) | #13 |
| M11 isDestroyed guard in sendProcesses removed | KILLED (1 failed) | #14 |
| M12 no immediate first poll | KILLED (5 failed) | #16 |
| M13 404 path answers 200 | KILLED (1 failed) | #17 |
| M14 failed lock does not quit | KILLED (1 failed) | #19 |
| M18 extra ipc listener in the preload | equivalent (not changed, argued below) | not run again |
| M23 rel empty allowed | KILLED (1 failed) | #3 in appPath run |
| M26 isAbsolute removed | equivalent on POSIX (argued below) | #7 in appPath run, SURVIVED |
| M27 port check removed | equivalent, dead code removed | line deleted |

Equivalent mutants, with reasons (D10: an equivalent mutant with correct reasoning is not a survivor):

1. appPath M26, `path.isAbsolute(rel)` replaced by `false`: `path.relative(a, b)` returns an absolute path only when the
   two paths are on different roots (different drives on Windows). On POSIX it never does. The app is Linux only.
   The check is kept as a guard for other platforms.
2. M27: described above (the host check subsumes it).
3. M18 (preload, extra `ipcRenderer.on('x', ...)` after the one exposed object): it does not change what is exposed to the page
   (the bridge object and its one function). The tests check the exposed object and that the preload sends exactly one
   message; a listener that nothing exposes and nothing triggers is outside the bridge surface. Not rerun; the preload is
   unchanged since report 03.
4. main.cjs #15 (new in this run, see below): `!mainWindow.isDestroyed()` removed from `poll`. In a destroyed window,
   reading `mainWindow.webContents` throws in Electron. The test's fake window throws too (a getter, added in this
   redo). The throw happens inside `poll`'s try block, which swallows it, so the visible behaviour is the same (nothing
   is sent, no crash). The guard keeps the code from relying on the catch.

## New mutation runs of mine (D10: survivors are reported, not hidden)

- desktop/main.cjs against the whole desktop/lib suite: 44 mutants, 43 killed, 1 survived (#15, equivalent, reason 4 above).
  This list includes the verifier's M2 to M14 (except M7 to M9 variants adapted), eight mutants around will-navigate,
  openExternal, the message filter, the permission handlers, the scheme order and the 404 rules.
- desktop/lib/appPath.cjs against the whole suite: 17 mutants, 16 killed, 1 survived (#7 M26, equivalent, reason 1 above).
  The first run had two more survivors of mine: removing `rel === '..'` (reachable with `x%2f..%2f..`) and removing the
  password check (`app://:secret@companion/`). Both were fixed with tests and are killed now.
- The mutation loops of report 03 were run again against the changed files: main.cjs against window.config.test.mjs 38/38
  killed, preload.cjs 19/19, index.desktop.html 10/10, desktop/package.json 6/6, all with `skipped 0` and `cmp` exit 0.

Method (same as before): backup with cp, one textual replacement that must occur exactly once, run vitest, restore with cp,
compare with cmp. `skipped 0` means vitest printed no "N skipped" summary.

## Raw evidence

`git show --stat 556ee1d`:

```
 desktop/lib/appPath.cjs             |   3 +-
 desktop/lib/appPath.test.mjs        |   6 +
 desktop/lib/main.behaviour.test.mjs | 514 ++++++++++++++++++++++++++++++++++++
 desktop/lib/window.config.test.mjs  |   4 +-
 desktop/main.cjs                    |   9 +-
 5 files changed, 530 insertions(+), 6 deletions(-)
```

Source diff (main.cjs and appPath.cjs):

```
-  if (url.username !== '' || url.password !== '' || url.port !== '') return null;
+  // url.host includes a port, so the host check above already rejects one.
+  if (url.username !== '' || url.password !== '') return null;
...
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

`npm run verify`: `VERIFY_EXIT=0`

```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  80 passed (80)
      Tests  1097 passed (1097)
exit=0
```

Test count: 1069 in report 03, now 1097 (+28 = the new main.behaviour.test.mjs; appPath.test.mjs still has 9 tests with more assertions).

`npm run build:web`: `WEB_EXIT=0`, same names and sizes as the baseline:

```
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 167ms
```

`cd desktop && npm run build:page`: exit 0 (`✓ built in 33ms`). `git diff --stat -- package.json vercel.json | wc -l` printed 0.
Only desktop/** files changed in this commit (allowed list).

### main.cjs mutation run, raw (44 mutants)

```
#1 V-M2 isAppUrl prefix without slash: KILLED | 2 failed | 116 passed (118) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 1 failed | 117 passed (118) | skipped 0
#3 isAppUrl type check removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#4 isAppUrl always true: KILLED | 4 failed | 114 passed (118) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 117 passed (118) | skipped 0
#6 sender check removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 115 passed (118) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 1 failed | 117 passed (118) | skipped 0
#10 showWindow no show: KILLED | 3 failed | 115 passed (118) | skipped 0
#11 showWindow no focus: KILLED | 2 failed | 116 passed (118) | skipped 0
#12 showWindow null guard removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#13 V-M10 closed handler removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 118 passed (118) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 113 passed (118) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 1 failed | 117 passed (118) | skipped 0
#18 fetch failure not caught: KILLED | 1 failed | 117 passed (118) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 117 passed (118) | skipped 0
#20 lock check inverted: KILLED | 26 failed | 92 passed (118) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 116 passed (118) | skipped 0
#22 close never hides: KILLED | 2 failed | 116 passed (118) | skipped 0
#23 V-M9 open external any scheme: KILLED | 2 failed | 116 passed (118) | skipped 0
#24 open external case sensitive: KILLED | 1 failed | 117 passed (118) | skipped 0
#25 openExternal catch removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#26 window open allowed: KILLED | 2 failed | 116 passed (118) | skipped 0
#27 V-M7 permission deny only geolocation: KILLED | 2 failed | 116 passed (118) | skipped 0
#28 V-M8 request handler also allows media: KILLED | 2 failed | 116 passed (118) | skipped 0
#29 check handler allows all: KILLED | 2 failed | 116 passed (118) | skipped 0
#30 poll interval 1000: KILLED | 2 failed | 116 passed (118) | skipped 0
#31 latest list not sent on subscribe: KILLED | 2 failed | 116 passed (118) | skipped 0
#32 latest null check removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#33 message filter: length: KILLED | 2 failed | 116 passed (118) | skipped 0
#34 message filter: type: KILLED | 2 failed | 116 passed (118) | skipped 0
#35 message slice removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#36 scheme registered after whenReady: KILLED | 2 failed | 116 passed (118) | skipped 0
#37 404 for outside removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#38 second-instance not handled: KILLED | 4 failed | 114 passed (118) | skipped 0
#39 sandbox false: KILLED | 3 failed | 115 passed (118) | skipped 0
#40 width: KILLED | 2 failed | 116 passed (118) | skipped 0
#41 will-navigate: ignores event.url: KILLED | 2 failed | 116 passed (118) | skipped 0
#42 will-navigate: ignores legacy url: KILLED | 1 failed | 117 passed (118) | skipped 0
#43 will-navigate: prefers legacy over event.url: KILLED | 1 failed | 117 passed (118) | skipped 0
#44 will-navigate: || instead of ??: KILLED | 1 failed | 117 passed (118) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=44 survived=1
```

### appPath.cjs mutation run, raw (17 mutants)

```
#1 V-M22 host check removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#2 protocol check removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#3 V-M23 rel empty allowed: KILLED | 2 failed | 116 passed (118) | skipped 0
#4 V-M24 startsWith ..: KILLED | 1 failed | 117 passed (118) | skipped 0
#5 V-M25 ../ prefix check removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#6 rel === '..' removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 118 passed (118) | skipped 0
#8 username check removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#9 password check removed: KILLED | 1 failed | 117 passed (118) | skipped 0
#10 V-M28 no decode: KILLED | 4 failed | 114 passed (118) | skipped 0
#11 decode error not caught: KILLED | 1 failed | 117 passed (118) | skipped 0
#12 NUL check removed: KILLED | 2 failed | 116 passed (118) | skipped 0
#13 V-M29 no dot prefix: KILLED | 9 failed | 109 passed (118) | skipped 0
#14 empty path not mapped to page: KILLED | 1 failed | 117 passed (118) | skipped 0
#15 root path not mapped to page: KILLED | 2 failed | 116 passed (118) | skipped 0
#16 page name changed: KILLED | 2 failed | 116 passed (118) | skipped 0
#17 URL parse error not caught: KILLED | 2 failed | 116 passed (118) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
```

## What the behaviour test cannot show

The fake electron is written from the API as main.cjs uses it. It shows that main.cjs does what it intends with the
calls it makes; it does not show that Electron 45 accepts those calls the way the fake does (names, argument
order, the details object of `will-navigate`, the default menu giving Ctrl+Q). Step 3d is the check for that.

## Open questions

None new. (Still open from report 03: keep desktop/lib/appPath.cjs as a separate file. The verifier accepted it.)

## Credits

Credits used so far: unknown.

## Next

The verifier is called for 03b. On APPROVE I stop at step 3d (the commands for you are in docs/handoff/03-report.md) and
wait. I do not start Task 4 until you write exactly "main merged".
