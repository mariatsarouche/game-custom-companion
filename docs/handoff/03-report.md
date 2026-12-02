# Report 03: Task 3 (the window, 3a to 3c; 3d is a STOP step)

Branch: electron. Work commit: e494fb0 (feat(desktop): task 3 window, preload bridge, CSP).
Earlier on this branch: verdict 02b APPROVE (aa3373a), decisions D9 to D12 (b15afac).
Credits used so far: unknown (the session does not show them).

Nothing in this task could be run in a real Electron window: the sandbox has no Electron binary
(ELECTRON_SKIP_BINARY_DOWNLOAD=1) and no display. What is verified here is the code text (greps),
pure helpers, and the preload run against a fake `electron` module. The real behaviour is step 3d.

## What changed

| File | Change |
|---|---|
| desktop/main.cjs | new (3a): privileged scheme app, protocol handler with 404, one BrowserWindow with the required options, navigation and window-open handlers, permission handlers, single instance lock, hide on close and quit flag, 5 second polling, processes channel |
| desktop/preload.cjs | new (3b): exposes desktopBridge.subscribeProcesses only; validation inlined (D9) |
| index.desktop.html | 3c: Content-Security-Policy meta tag (4 added lines) |
| desktop/lib/appPath.cjs | new helper, not in the design's layout (see Decisions): URL to file path inside desktop/app, null otherwise |
| desktop/lib/appPath.test.mjs | new: 9 tests |
| desktop/lib/preload.test.mjs | new: 13 tests (preload run against a fake electron module, parity test) |
| desktop/lib/window.config.test.mjs | new: 21 tests (grep-style checks of main.cjs, the CSP, the scripts) |

`git show --stat e494fb0`:

```
 desktop/lib/appPath.cjs            |  36 +++++++
 desktop/lib/appPath.test.mjs       |  79 +++++++++++++++
 desktop/lib/preload.test.mjs       | 192 +++++++++++++++++++++++++++++++++++++
 desktop/lib/window.config.test.mjs | 171 +++++++++++++++++++++++++++++++++
 desktop/main.cjs                   | 144 ++++++++++++++++++++++++++++
 desktop/preload.cjs                |  36 +++++++
 index.desktop.html                 |   4 +
 7 files changed, 662 insertions(+)
```

All files are on the allowed list (desktop/**, index.desktop.html). No dependency, root file or
config changed. A security setting was *set* (this is the first task that creates the window), none
was changed from the design.

## Raw evidence

`npm run verify`: `VERIFY_EXIT=0`

```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  79 passed (79)
      Tests  1069 passed (1069)
exit=0
```

Test count: baseline 951, after Task 1 953, after Task 2 1026, now 1069 (+43 = 9 + 13 + 21).

`npm run build:web`: `WEB_EXIT=0`, same hashed names and sizes as the baseline:

```
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 159ms
```

`cd desktop && npm run build:page` still works with the CSP tag, exit 0:

```
desktop/app/index.desktop.html          0.63 kB │ gzip: 0.38 kB
desktop/app/assets/desktop-P2Xu9kJm.js  0.67 kB │ gzip: 0.38 kB
✓ built in 36ms
```

Also: `git diff --stat -- package.json vercel.json | wc -l` printed 0.
`node --check` passed for main.cjs, preload.cjs and lib/appPath.cjs.
No electron import under src/ (the guard grep, excluding its own test): no output, grep exit=1.

### Greps (raw)

```
$ grep -nE "contextIsolation|nodeIntegration|sandbox|backgroundThrottling|preload:|width:|height:" desktop/main.cjs
42:    width: 1280,
43:    height: 800,
46:      preload: path.join(__dirname, 'preload.cjs'),
47:      contextIsolation: true,
48:      nodeIntegration: false,
49:      sandbox: true,
50:      backgroundThrottling: false,

$ grep -nE "registerSchemesAsPrivileged|protocol.handle|status: 404|net.fetch|will-navigate|setWindowOpenHandler|action:|setPermission|allowPermission|requestSingleInstanceLock|second-instance|before-quit|on\(.close|hide\(\)|POLL_INTERVAL_MS|ipcMain|\.send\(" desktop/main.cjs
8:const { app, BrowserWindow, ipcMain, net, protocol, session, shell } = require('electron');
15:const POLL_INTERVAL_MS = 5000;
20:protocol.registerSchemesAsPrivileged([
55:  mainWindow.on('close', (event) => {
58:      mainWindow.hide();
61:  mainWindow.on('closed', () => {
66:  mainWindow.webContents.on('will-navigate', (event, url) => {
69:  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
71:    return { action: 'deny' };
85:  webContents.send(CHANNEL_PROCESSES, toMessage(names));
104:  setInterval(poll, POLL_INTERVAL_MS);
108:ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
115:if (!app.requestSingleInstanceLock()) {
118:  app.on('second-instance', showWindow);
119:  app.on('before-quit', () => {
124:    protocol.handle('app', async (request) => {
126:      if (file === null) return new Response('Not found', { status: 404 });
128:        return await net.fetch(pathToFileURL(file).toString());
130:        return new Response('Not found', { status: 404 });
135:    const allowPermission = (permission) => permission === 'notifications';
136:    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
137:      callback(allowPermission(permission));
139:    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => allowPermission(permission));

$ grep -nE "exposeInMainWorld|ipcRenderer\.|require\(" desktop/preload.cjs
7:const { contextBridge, ipcRenderer } = require('electron');
29:  ipcRenderer.on('processes', listener);
30:  ipcRenderer.send('processes:subscribe');
32:    ipcRenderer.removeListener('processes', listener);
36:contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses });

$ grep -n "no-sandbox" desktop/package.json desktop/main.cjs
desktop/package.json:11:    "dev": "electron . --no-sandbox",

$ grep -n "Content-Security-Policy" -A2 index.desktop.html
7:      http-equiv="Content-Security-Policy"
8-      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:"
9-    />
```

## Deliberate failures (one per grep or config test)

Method: same script as in report 02 (backup with cp, one textual replacement that must occur exactly once, run the
test file, restore with cp, compare with cmp). `skipped 0` means vitest printed no "N skipped" summary. Because the
config tests are grep tests, each mutant is a deliberate failure of one check (a changed option, a removed handler,
a loosened CSP directive, an added second exposed function and so on).

- desktop/main.cjs against window.config.test.mjs: 38 mutants, 38 killed, 0 survived.
- index.desktop.html against window.config.test.mjs: 10 mutants, 10 killed, 0 survived.
- desktop/package.json against window.config.test.mjs: 6 mutants, 6 killed, 0 survived.
- desktop/preload.cjs against preload.test.mjs: 19 mutants, 19 killed, 0 survived (includes the parity test: a changed limit inside the function, a removed copy, a comment added inside the function, a changed constant).

The loop for the pure logic of Task 2 is not repeated here (unchanged files). Task 3 has no mutation loop in tasks.md; appPath.cjs
and the preload were not requested for one, the preload got one anyway because it is the security boundary.

### main.cjs (raw)

```
#1 preload path removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 contextIsolation false: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 nodeIntegration true: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 sandbox false: KILLED | 2 failed | 19 passed (21) | skipped 0
#5 backgroundThrottling true: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 webSecurity false added: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 width 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#8 height 600: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 remote start url: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 second window: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 scheme not secure: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 scheme not fetch: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 scheme registered after ready (moved): KILLED | 1 failed | 20 passed (21) | skipped 0
#14 app dir wrong: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 404 removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 resolveAppPath bypassed: KILLED | 1 failed | 20 passed (21) | skipped 0
#17 will-navigate allows all: KILLED | 1 failed | 20 passed (21) | skipped 0
#18 window open allowed: KILLED | 1 failed | 20 passed (21) | skipped 0
#19 open external removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 permission: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 permission: wrong name: KILLED | 1 failed | 20 passed (21) | skipped 0
#22 permission check: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#23 close not intercepted: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 close: hide removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 close: quitting check inverted: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 before-quit flag removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 menu removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 single instance lock removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 second-instance does not show: KILLED | 1 failed | 20 passed (21) | skipped 0
#30 show without focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 poll 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 setInterval removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#33 channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
#34 extra send: KILLED | 1 failed | 20 passed (21) | skipped 0
#35 extra ipc handle: KILLED | 1 failed | 20 passed (21) | skipped 0
#36 subscribe origin check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#37 latest not sent: KILLED | 1 failed | 20 passed (21) | skipped 0
#38 message not filtered: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=38 survived=0
```

### index.desktop.html (raw)

```
#1 csp meta removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#2 default-src any: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 19 passed (21) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 img-src https: KILLED | 2 failed | 19 passed (21) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 connect-src remote: KILLED | 2 failed | 19 passed (21) | skipped 0
#10 extra directive: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=10 survived=0
```

### desktop/package.json (raw)

```
#1 main changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 start has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 dev lacks no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 build:page changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 dist is not builder: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 build:page has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
```

### preload.cjs (raw)

```
#1 parity: max names 2001 in function: KILLED | 3 failed | 10 passed (13) | skipped 0
#2 parity: copy removed: KILLED | 2 failed | 11 passed (13) | skipped 0
#3 parity: comment added in function: KILLED | 1 failed | 12 passed (13) | skipped 0
#4 limit const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#5 limit len const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#6 validation not applied: KILLED | 3 failed | 10 passed (13) | skipped 0
#7 null check dropped: KILLED | 2 failed | 11 passed (13) | skipped 0
#8 subscribe not sent: KILLED | 2 failed | 11 passed (13) | skipped 0
#9 subscribe sent with data: KILLED | 2 failed | 11 passed (13) | skipped 0
#10 listener not registered: KILLED | 6 failed | 7 passed (13) | skipped 0
#11 wrong channel: KILLED | 6 failed | 7 passed (13) | skipped 0
#12 unsubscribe does nothing: KILLED | 2 failed | 11 passed (13) | skipped 0
#13 callback type check removed: KILLED | 1 failed | 12 passed (13) | skipped 0
#14 second exposed function: KILLED | 1 failed | 12 passed (13) | skipped 0
#15 second expose call: KILLED | 2 failed | 11 passed (13) | skipped 0
#16 object renamed: KILLED | 1 failed | 12 passed (13) | skipped 0
#17 extra require: KILLED | 9 failed | 4 passed (13) | skipped 0
#18 ipc invoke added: KILLED | 7 failed | 6 passed (13) | skipped 0
#19 validation function renamed: KILLED | 7 failed | 6 passed (13) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=19 survived=0
```

## Requirement to test

| Requirement | Evidence |
|---|---|
| R2.1 one window, page from disk, no remote content | main.cjs lines 42 to 43 (1280 x 800), `loadURL(START_URL)` with `app://companion/index.desktop.html`; window.config.test.mjs "one 1280 by 800 window..." (one BrowserWindow, one loadURL, no quoted http URL, no loadFile); remote-URL and second-window mutants killed |
| R2.2 contextIsolation on, nodeIntegration off, preload, sandbox on | main.cjs lines 46 to 49; test "contextIsolation true..." and "no weakening option"; mutants killed (#1 to #6 of main.cjs) |
| R2.3 block navigation, deny new windows, links open in the browser | main.cjs lines 66 to 72; tests "blocks navigation..." and "denies every new window..." |
| R2.4 deny every permission except notifications | main.cjs lines 135 to 139 (request and check handler); test "grants only the notifications permission..." |
| R2.5 CSP in the desktop page | index.desktop.html lines 7 to 9; "content security policy" tests check each directive; 10 CSP mutants killed |
| R2.6 background throttling off | main.cjs line 50; test; mutant killed |
| R2.7 close hides, second launch shows, menu and Ctrl+Q quit | main.cjs lines 55 to 60 (close), 115 to 121 (lock, second-instance, before-quit); tests "close, quit, single instance"; the default menu is kept (test: no setApplicationMenu or Menu). Real behaviour: step 3d |
| R3.1 exactly one object with one function | preload.cjs line 36; preload.test.mjs "exposes exactly one object..." (fake electron records the calls), grep above |
| R3.2 only an array of strings reaches the page; the page sends nothing but the subscription | preload.test.mjs (subscribe sends `['processes:subscribe']` with no data; no invoke, sendSync, sendTo, postMessage); main.cjs: one `.send(` and one `ipcMain.on` (test "sends only on the channel processes...") |
| R3.3 non-array or invalid messages are dropped | preload.test.mjs "drops anything that is not an array of valid strings", "same answers as lib/validate.cjs"; parity tests (D9) |
| R4.1 poll every 5 seconds in the main process | main.cjs lines 15 and 104; test "polls every 5 seconds..." |
| R8.1 scripts; only dev has --no-sandbox | window.config.test.mjs "desktop/package.json: scripts"; grep above (only package.json line 11) |
| Design: app scheme privileged, served from desktop/app, paths outside get 404 | main.cjs lines 20, 124 to 131; appPath.test.mjs (dot segments, encoded slashes, other host, userinfo, port, NUL, bad encoding); window.config.test.mjs "custom protocol" |

## Decisions I made

- **desktop/lib/appPath.cjs (not in the design's layout).** The 404 rule is a path-traversal guard, so it is a
  pure function with its own tests instead of untested lines in main.cjs. It lives in desktop/lib (allowed). It is a
  private helper, but it is a new file; tell me if you want it inlined in main.cjs.
- **setPermissionCheckHandler as well as setPermissionRequestHandler**, same rule (only notifications). Without a
  check handler, permission checks made by the page are not covered by the request handler.
- **Sender check on the subscribe message**: main only answers a frame whose URL is under `app://companion`.
- **toMessage in main.cjs**: names longer than 256 characters are dropped one by one and the list is cut to 2000 before
  sending, so one odd name cannot make the preload drop the whole list (R3.3 would otherwise hide all detection).
- **Single instance, failed lock**: the second process calls `app.quit()`; the first one shows its window.
- **will-navigate** only blocks (R2.3 says block). It does not open the link in the browser. Links with a new window
  (`window.open`, `target=_blank`) open http and https URLs with `shell.openExternal`.
- **No CSP header on the protocol response**; the meta tag is the one place (R2.5, design).
- **CSP has no object-src or base-uri**; the design lists six directives and the test pins exactly six.
- **The poll runs once at start** and then every 5 seconds, and an overlapping poll is skipped (`polling` flag).
- **Preload parity test** reads both files from disk and compares the function text (D9). `Function.toString()` of the
  imported module is not usable: vitest transforms the file (it printed `};` instead of `}`).

## Findings

- Design says the preload uses lib/validate.cjs with the sandbox on. A sandboxed preload can only require 'electron',
  so D9 inlines the function. The preload test runs the preload with a `require` that throws for any module other than
  electron, so a later `require('./lib/...')` fails the test.
- `new URL('app://companion/..')` normalises dot segments, so `/../x` becomes `/x` and is served from inside
  desktop/app. Encoded slashes (`..%2f`) stay in the path and are caught by the confinement check (null, then 404).
- `new URL('app://companion').pathname` is empty (non-special scheme); `host` ignores user info, so
  `app://user@companion/` had the right host. appPath.cjs now maps an empty path to the page and rejects user info and
  a port. Both came from my own failing tests.
- Not verifiable here: that Electron 45 accepts these calls (names taken from the Electron API as used in main.cjs:
  `protocol.registerSchemesAsPrivileged`, `protocol.handle`, `net.fetch`, `setWindowOpenHandler`,
  `setPermissionRequestHandler`, `setPermissionCheckHandler`, `requestSingleInstanceLock`). `node --check` only proves the
  syntax. That is what step 3d tests.
- Not verifiable here: `--no-sandbox` is only for dev. `npm run start` needs a working chrome-sandbox on the user's
  machine; if it fails with a sandbox error on a normal Linux install, that is the known setuid or user-namespace
  issue and not a code error. Say so at 3d and I will look.
- npm audit findings in desktop/ are unchanged and untouched.

## Open questions

- Keep desktop/lib/appPath.cjs as a separate file, or inline it? (Recommended: keep.)

## Credits

Credits used so far: unknown.

## Step 3d (STOP): manual A, for you, Linux, in the worktree on branch electron

Run these in order. The page stays blank until Task 4c, because main.desktop.tsx is still empty. That is expected.

```
git pull origin electron
npm install
cd desktop && npm install && npm run build:page
npm run dev
```

(Without `ELECTRON_SKIP_BINARY_DOWNLOAD`, `npm install` in desktop/ downloads the Electron binary.)

For the fake source later (not needed for 3d): `COMPANION_FAKE_PROCESSES=/tmp/fake.txt npm run dev`.

Expected:

1. The window opens (1280 by 800, a blank page with the title "Costume Companion (desktop)").
2. Open the devtools (View menu, Toggle Developer Tools, or Ctrl+Shift+I). The console shows no errors and no
   Content-Security-Policy violation. A missing favicon request is not expected either.
3. In the devtools console, `typeof window.desktopBridge.subscribeProcesses` prints `"function"`.
   Also useful: `Object.keys(window.desktopBridge)` prints `["subscribeProcesses"]`, and `typeof require` prints
   `"undefined"`.
4. Close the window with the window's close button. The process keeps running (check with `pgrep -a electron` in
   another terminal). In a second terminal run `npm run dev` again in desktop/. The second process exits and the
   first window comes back.
5. Press Ctrl+Q (or File, Quit). The app quits and `pgrep -a electron` shows nothing.

Tell me the result of each item, with any console text. If `npm run dev` fails with a sandbox error, the dev script
already passes `--no-sandbox`; send me the exact message.

## Next

The verifier sub-agent is called for 03. After APPROVE I stop at 3d and wait for your result. I do not start Task 4
until you write exactly "main merged".
