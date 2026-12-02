# Report 03c: Task 3 hardening (approved by the user after verdict 03b)

Branch: electron. Work commit: 434ad88 (feat(desktop): task 3c hardening). Decisions D13 and D14: 0c42700.
Previous verdict: 03b-verdict.md, APPROVE (bf8e558).
Credits used so far: unknown (the session does not show them).

Step 3d (the manual run in a real Electron) is still pending and is yours. Nothing here ran in a real Electron.

## What was asked, and what I did

| Item | Done |
|---|---|
| CSP: add base-uri 'none', form-action 'none', object-src 'none' | Yes. index.desktop.html now has nine directives. Security change approved by you. |
| Block will-redirect and will-frame-navigate like will-navigate | Yes. One handler `blockForeignNavigation` is registered for the three events. |
| app:// handler answers 404 for directories | Yes. `fs.stat(file)` first; anything that is not a regular file, and any stat error, answers 404; net.fetch is not called. |
| Ctrl+Q fallback menu (D14) | Not built. It applies only if 3d check 5 fails. |
| "The audit items" | **Unclear to me.** I took them to be the open points of verdict 03b: the N20 test gap (the `isDestroyed()` guard in `showWindow` that no test could tell apart) and the equivalence reasoning for the other survivors. If you meant a different list, tell me which and I will do it in a 03d round. |

The N20 gap is closed: the fake `BrowserWindow` now throws from `isMinimized`, `restore`, `show`, `hide` and `focus` after
destroy (like Electron), and a new test calls second-instance with a destroyed but still referenced window. The mutant
that removes the guard is killed.

## Changes

`git show --stat 434ad88`:

```
 desktop/lib/main.behaviour.test.mjs | 86 +++++++++++++++++++++++++++++++++++--
 desktop/lib/window.config.test.mjs  | 14 ++++--
 desktop/main.cjs                    | 18 +++++---
 index.desktop.html                  |  2 +-
 4 files changed, 107 insertions(+), 13 deletions(-)
```

main.cjs (diff):

```
+const fs = require('node:fs/promises');
...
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
       try {
+        // Only regular files are served; a directory answers 404, not a listing.
+        const info = await fs.stat(file);
+        if (!info.isFile()) return new Response('Not found', { status: 404 });
         return await net.fetch(pathToFileURL(file).toString());
```

index.desktop.html (diff, CSP line): `...; connect-src 'self' data: blob:` became
`...; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'`.
The built page (`npm run build:page`) carries the new CSP (grep for `base-uri 'none'` in desktop/app/index.desktop.html printed 1).

No other security setting changed. preload.cjs, desktop/package.json and lib/validate.cjs are untouched.
The spec file design.md still says six CSP directives. I did not edit it (it is in the allowed list, but you did not ask).
Tell me if you want it updated.

Two behaviours to know about:
- `will-frame-navigate` also fires for the main frame, in addition to `will-navigate`. Both use the same check, so the result is the same.
- A directory request with a trailing slash, such as `app://companion/assets/`, answers 404 (tested). The app root `app://companion/` still maps to the page.

## Raw evidence

`npm run verify`: `VERIFY_EXIT=0`

```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  80 passed (80)
      Tests  1110 passed (1110)
exit=0
```

Test count: 1097 in report 03b, now 1110 (+13, as counted by Vitest: the navigation tests now run for three events, plus a handlers-exist test, a destroyed-window test and three new protocol tests).

`npm run build:web`: `WEB_EXIT=0`, same names and sizes as the baseline:

```
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 160ms
```

`git diff --stat -- package.json vercel.json | wc -l` printed 0. Only desktop/**, index.desktop.html and docs/handoff/** changed.

## Requirement to test

| Requirement or approval | Test |
|---|---|
| R2.3 block navigation, any frame, redirects | main.behaviour.test.mjs `describe.each` over will-navigate, will-redirect, will-frame-navigate: app URLs allowed, look-alike hosts, other schemes, empty, missing and non-string targets blocked; legacy positional fallback; "navigation handlers exist" (three events, one shared handler); window.config.test.mjs pins the registration text |
| D13 directories answer 404 | main.behaviour.test.mjs: `assets`, `assets/`, `empty`, `empty/` answer 404, stat called 4 times, fetch never; missing file 404 with no fetch; stat error 404; fetch error 404; window.config.test.mjs pins `fs.stat(file)` and the isFile check |
| D13 CSP, nine directives | window.config.test.mjs: each directive string, exactly nine parts, no unsafe-eval, no remote host |
| N20 showWindow with a destroyed window | main.behaviour.test.mjs "a second launch does not touch a destroyed window that is still referenced" |

## Mutation runs

Method as before: backup with cp, one textual replacement that must occur exactly once, run vitest, restore with cp, compare with cmp.
`skipped 0` means vitest printed no "N skipped" summary.

- desktop/main.cjs against the whole desktop/lib suite: 57 mutants, 56 killed, 1 survived. The survivor is #15
  (`!mainWindow.isDestroyed()` removed from `poll`), equivalent as argued in 03b and accepted in verdict 03b: the throw is
  swallowed by the try block, so nothing observable changes. New mutants in this run: will-redirect and will-frame-navigate
  not registered, registered with an allow-all handler, registered on a wrong event name; the navigation target choices
  (`??`, `||`, ignoring either url); "never prevents"; stat removed, isFile check removed, isFile inverted, directory answers
  200, stat on the wrong path; and the N20 guard (killed now). Raw list below.
- index.desktop.html against the whole suite: 17 mutants, 17 killed (each new directive removed or loosened to 'self', an extra
  frame-src, a remote connect-src, and the earlier set).
- Rerun of the earlier loops on changed or related files: main.cjs against window.config.test.mjs 38/38 killed; preload.cjs
  19/19; desktop/package.json 6/6; lib/appPath.cjs 17 mutants, 16 killed, 1 survived (M26 `path.isAbsolute`, equivalent on POSIX
  as argued in 03b). All with `skipped 0` and `cmp` exit 0.

### main.cjs mutation run, raw (57 mutants)

```
#1 V-M2 isAppUrl prefix without slash: KILLED | 4 failed | 127 passed (131) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 128 passed (131) | skipped 0
#3 isAppUrl type check removed: KILLED | 4 failed | 127 passed (131) | skipped 0
#4 isAppUrl always true: KILLED | 10 failed | 121 passed (131) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 130 passed (131) | skipped 0
#6 sender check removed: KILLED | 2 failed | 129 passed (131) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 128 passed (131) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 1 failed | 130 passed (131) | skipped 0
#10 showWindow no show: KILLED | 3 failed | 128 passed (131) | skipped 0
#11 showWindow no focus: KILLED | 2 failed | 129 passed (131) | skipped 0
#12 showWindow null guard removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#13 V-M10 closed handler removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 131 passed (131) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 126 passed (131) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 3 failed | 128 passed (131) | skipped 0
#18 fetch failure not caught: KILLED | 3 failed | 128 passed (131) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 130 passed (131) | skipped 0
#20 lock check inverted: KILLED | 39 failed | 92 passed (131) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 129 passed (131) | skipped 0
#22 close never hides: KILLED | 2 failed | 129 passed (131) | skipped 0
#23 V-M9 open external any scheme: KILLED | 2 failed | 129 passed (131) | skipped 0
#24 open external case sensitive: KILLED | 1 failed | 130 passed (131) | skipped 0
#25 openExternal catch removed: KILLED | 2 failed | 129 passed (131) | skipped 0
#26 window open allowed: KILLED | 2 failed | 129 passed (131) | skipped 0
#27 V-M7 permission deny only geolocation: KILLED | 2 failed | 129 passed (131) | skipped 0
#28 V-M8 request handler also allows media: KILLED | 2 failed | 129 passed (131) | skipped 0
#29 check handler allows all: KILLED | 2 failed | 129 passed (131) | skipped 0
#30 poll interval 1000: KILLED | 2 failed | 129 passed (131) | skipped 0
#31 latest list not sent on subscribe: KILLED | 2 failed | 129 passed (131) | skipped 0
#32 latest null check removed: KILLED | 2 failed | 129 passed (131) | skipped 0
#33 message filter: length: KILLED | 2 failed | 129 passed (131) | skipped 0
#34 message filter: type: KILLED | 2 failed | 129 passed (131) | skipped 0
#35 message slice removed: KILLED | 2 failed | 129 passed (131) | skipped 0
#36 scheme registered after whenReady: KILLED | 2 failed | 129 passed (131) | skipped 0
#37 404 for outside removed: KILLED | 2 failed | 129 passed (131) | skipped 0
#38 second-instance not handled: KILLED | 5 failed | 126 passed (131) | skipped 0
#39 sandbox false: KILLED | 3 failed | 128 passed (131) | skipped 0
#40 width: KILLED | 2 failed | 129 passed (131) | skipped 0
#41 nav: ignores event.url: KILLED | 6 failed | 125 passed (131) | skipped 0
#42 nav: ignores legacy url: KILLED | 3 failed | 128 passed (131) | skipped 0
#43 nav: prefers legacy over event.url: KILLED | 3 failed | 128 passed (131) | skipped 0
#44 nav: || instead of ??: KILLED | 3 failed | 128 passed (131) | skipped 0
#45 nav: never prevents: KILLED | 10 failed | 121 passed (131) | skipped 0
#46 nav: will-redirect not registered: KILLED | 6 failed | 125 passed (131) | skipped 0
#47 nav: will-frame-navigate not registered: KILLED | 6 failed | 125 passed (131) | skipped 0
#48 nav: will-navigate not registered: KILLED | 6 failed | 125 passed (131) | skipped 0
#49 nav: will-redirect allows all: KILLED | 5 failed | 126 passed (131) | skipped 0
#50 nav: will-frame-navigate allows all: KILLED | 5 failed | 126 passed (131) | skipped 0
#51 nav: will-redirect on wrong event name: KILLED | 6 failed | 125 passed (131) | skipped 0
#52 dir: stat removed: KILLED | 4 failed | 127 passed (131) | skipped 0
#53 dir: isFile check removed: KILLED | 2 failed | 129 passed (131) | skipped 0
#54 dir: isFile inverted: KILLED | 5 failed | 126 passed (131) | skipped 0
#55 dir: directory answers 200: KILLED | 2 failed | 129 passed (131) | skipped 0
#56 dir: stat on wrong path: KILLED | 5 failed | 126 passed (131) | skipped 0
#57 N20 showWindow isDestroyed guard removed: KILLED | 1 failed | 130 passed (131) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=57 survived=1
```

### index.desktop.html mutation run, raw (17 mutants)

```
#1 csp meta removed: KILLED | 3 failed | 128 passed (131) | skipped 0
#2 default-src any: KILLED | 2 failed | 129 passed (131) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 129 passed (131) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 129 passed (131) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 130 passed (131) | skipped 0
#6 img-src https: KILLED | 2 failed | 129 passed (131) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#9 connect-src remote: KILLED | 2 failed | 129 passed (131) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#11 base-uri self: KILLED | 1 failed | 130 passed (131) | skipped 0
#12 form-action removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#13 form-action self: KILLED | 1 failed | 130 passed (131) | skipped 0
#14 object-src removed: KILLED | 1 failed | 130 passed (131) | skipped 0
#15 object-src self: KILLED | 1 failed | 130 passed (131) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 130 passed (131) | skipped 0
#17 connect-src remote: KILLED | 2 failed | 129 passed (131) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
```

## Open questions

1. "The audit items": which list did you mean? I used the open points of verdict 03b (see the table).
2. Update design.md (six CSP directives) and the requirements text to match D13? Not done without your word.

## Credits

Credits used so far: unknown.

## Next

The verifier is called for 03c. After that I stop. Step 3d is yours (commands in docs/handoff/03-report.md; with the
new CSP and handlers, check 2 is the one to watch: no CSP violation in the console). No Task 4 until you write exactly "main merged".
