# Verdict 03e: APPROVE

Work commit under test: d9207e7 (feat(desktop): task 3e will-navigate opens web links, mutation scripts).
Report commit: 972a3f1 (docs(handoff): report 03e).
Both taken from `git log` in this turn (HEAD was 972a3f1 after `git pull origin electron`, "Already up to date").
Branch: electron (`git branch --show-current` printed `electron`). Rule 15: after the pull, `ls docs/handoff/03e-verdict.md` gave
"No such file or directory", so this file is new.

Short result: the code does what R2.3 and D16 ask, nothing else in main.cjs changed, every rule has a test, 36 new mutants of mine and the three
requested run-all specs leave only the survivors the README lists, the scripts are portable, and the web dist is byte-identical to a real build of
372d181. No STOP condition. Three small observations at the end, none blocks.

I edited nothing except this file. No checkout, switch, stash, reset, clean, restore, rebase, merge, tag, worktree, no touch of main.
`git status --short` was empty after every run below (shown where I ran it).

## 1. npm run verify (complete raw output, colour codes removed)

Only the single progress-dots line of the test run is collapsed (it is 1122 characters long); it is marked in the output. Nothing else is cut.

```
> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
== git diff --stat ==
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==

(progress dots line collapsed, length 1122 chars)

 Test Files  80 passed (80)
      Tests  1122 passed (1122)
   Start at  10:36:28
   Duration  32.64s (tests 88%, import 9%, transform 2%, worker 1%)

exit=0
== task ticks (core-engine) ==
29:- [x] 1. Project scaffolding
36:- [x] 2. Core types and ports
52:- [x] 4. Sessions
58:  - [x] 4.1 Property test P7: idempotence of duplicate events.
61:- [x] 5. Play totals
68:  - [x] 5.1 Property tests P4 (non-negative), P5 (union lower bound: overall >= largest per-game), P6 (midnight conservation).
71:- [x] 6. Goals
76:- [x] 7. Continuous play and breaks
79:  - [x] 7.1 Property test P3: break reset.
82:- [x] 8. Escalation
85:  - [x] 8.1 Property tests P1 (range 0..2) and P2 (monotonic within a run, no break).
88:- [x] 9. Reminders
91:  - [x] 9.1 Property test P10: at most one reminder per tier per continuous run.
94:- [x] 10. Suspend and crash recovery
97:  - [x] 10.1 Property test P9: suspend gaps never counted.
100:- [x] 11. Persistence
105:  - [x] 11.1 Property test P8: save/load round-trip.
108:- [x] 12. Engine
112:  - [x] 12.2 Engine part 2: tick, suspend, tier, reminders, outgoing events, advance (fast-forward). _Requirements: R2.2, R5.1-R5.4, R7, R8.5, R9.1-R9.5, R11.1, R11.3, R11.4_
113:  - [x] 12.3 Engine part 3: load and startup recovery, saves, subscribe, evening integration tests, final cross-check. _Requirements: R5.3, R5.4, R10.1-R10.4, R10.6, R11.1-R11.4_
114:  - [x] 12.1 Property test P11: determinism over random event sequences (same clock + seed).
119:- [x] 14. Checkpoint
== last commits ==
972a3f1 docs(handoff): report 03e
d9207e7 feat(desktop): task 3e will-navigate opens web links, mutation scripts
3e79d2f verdict 03d
fcee57e docs(handoff): report 03d
d7042f4 feat(desktop): task 3d audit follow-ups (source test, design CSP, credits removed, verifier rules)
VERIFY_EXIT=0
```

The status and diff sections are empty because the tree was clean (the work is committed). I did not tick anything.

## 2. npm run build:web, and the web dist against a real build of 372d181 (rule 13)

```
$ npm run build:web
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

✓ built in 148ms
WEB_EXIT=0
```

Baseline: my own new folder outside the repo, `/projects/sandbox/verifier-base-372d181-03e`, made with
`git archive 372d181 | tar -x -C <folder>` plus a symlink `node_modules -> /projects/sandbox/game-custom-companion/node_modules`
(no checkout, no worktree, no stash). Then `npm run build:web` there:

```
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

✓ built in 145ms
```

(The `BASE_WEB_EXIT=0` I printed there was the exit code of a `sed` pipe, so I do not use it; the build output above shows it succeeded.)

```
$ diff -r /projects/sandbox/verifier-base-372d181-03e/dist dist
(no output)
diff exit=0
$ ls dist dist/assets
dist:   assets  favicon.svg  icons.svg  index.web.html
dist/assets:   tier1-Czy9piEz.mp3  tier2-CPcwRXXW.mp3  web-CStHyHbD.css  web-Dw7wzvZG.js
(the baseline dist lists the same names)
cmp assets/web-Dw7wzvZG.js exit=0
cmp assets/web-CStHyHbD.css exit=0
cmp index.web.html exit=0
cmp assets/tier1-Czy9piEz.mp3 exit=0
cmp assets/tier2-CPcwRXXW.mp3 exit=0
```

The web build is byte-identical to the 372d181 build. The baseline folder is outside the repo and still exists (I do not use rm).

## 3. Desktop build (R8.2, rule 14)

```
$ cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci     (tail)
added 283 packages, and audited 284 packages in 2s
...
CI_EXIT=0
$ npm run build:page
> costume-companion-desktop@0.0.0 build:page
> cd .. && vite build --mode desktop

vite v8.3.6 building client environment for desktop...
transforming...
✓ 4 modules transformed.
rendering chunks...
computing gzip size...
desktop/app/index.desktop.html          0.69 kB │ gzip: 0.40 kB
desktop/app/assets/desktop-P2Xu9kJm.js  0.67 kB │ gzip: 0.38 kB

✓ built in 32ms
PAGE_EXIT=0
$ grep -n "href=\|src=" app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-P2Xu9kJm.js"></script>
$ grep -nE "(href|src)=\"(/|https?:)" app/index.desktop.html
(no output, exit=1)
$ grep -nE "https?://" app/index.desktop.html
(no output, exit=1)
```

Both references are relative (`./favicon.svg`, `./assets/...`). No absolute path and no remote URL. R8.2 holds. `git status --short` was empty afterwards.

## 4. (a) R2.3 in desktop/main.cjs

Lines below come from `grep -n` run in this turn:

```
$ grep -n "isAppUrl\|isWebUrl\|navigationTarget\|blockForeignNavigation\|will-\|setWindowOpenHandler\|openExternal\|isMainFrame\|sandbox\|contextIsolation\|nodeIntegration" desktop/main.cjs
37:function isAppUrl(url) {
41:function isWebUrl(url) {
52:      contextIsolation: true,
53:      nodeIntegration: false,
54:      sandbox: true,
71:  // argument of will-navigate is deprecated and only a fallback. A missing target is
73:  // - will-navigate (main frame): an app URL is allowed; an http or https URL is
75:  // - will-redirect: anything that is not an app URL is prevented, nothing is opened.
76:  // - will-frame-navigate: subframes only (the main frame is handled by will-navigate,
78:  const navigationTarget = (event, legacyUrl) => event.url ?? legacyUrl;
79:  const blockForeignNavigation = (event, legacyUrl) => {
80:    if (!isAppUrl(navigationTarget(event, legacyUrl))) event.preventDefault();
82:  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
83:    const target = navigationTarget(event, legacyUrl);
84:    if (isAppUrl(target)) return;
86:    if (isWebUrl(target)) shell.openExternal(target).catch(() => {});
88:  mainWindow.webContents.on('will-redirect', blockForeignNavigation);
89:  mainWindow.webContents.on('will-frame-navigate', (event, legacyUrl) => {
90:    if (event.isMainFrame === true) return;
91:    blockForeignNavigation(event, legacyUrl);
94:  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
95:    if (isWebUrl(url)) shell.openExternal(url).catch(() => {});
135:  if (!isAppUrl(frameUrl)) return;
```

Line 85 and the body of `isWebUrl` (not matched by the grep above), from `sed -n` in this turn:

```
$ sed -n "41,43p;85p" desktop/main.cjs
function isWebUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}
    event.preventDefault();
```

So `isWebUrl` is lines 41 to 43 and `event.preventDefault()` of the will-navigate handler is line 85.

Reading of the code against the rules:

- will-navigate (handler starts at line 82): app URL returns at line 84 (allowed, nothing opened). Otherwise it prevents (line 85), and only an http or https
  target is opened with `shell.openExternal(target).catch(() => {})` (line 86). Any other scheme is prevented and not opened. OK.
- will-redirect (line 88): `blockForeignNavigation`, which only prevents (line 80), never opens. OK.
- will-frame-navigate (handler starts at line 89): returns for `isMainFrame === true` (line 90), otherwise the same prevent-only handler (line 91). It never opens.
  A missing or non-true `isMainFrame` is treated as a subframe and blocked (fail closed). OK.
- setWindowOpenHandler (line 94, opener at line 95): same `isWebUrl`, then `{ action: 'deny' }`. Unchanged behaviour.
- `isWebUrl` (line 41 and the next line): string and `/^https?:\/\//i`.

`git diff 3e79d2f d9207e7 -- desktop/main.cjs` (whole output, shown in this turn) has these changes only: the new `isWebUrl` function, the new
`navigationTarget` helper, `blockForeignNavigation` calling it, a dedicated will-navigate handler, a dedicated will-frame-navigate handler with the
main-frame skip, `setWindowOpenHandler` using `isWebUrl`, and comment text. The `webPreferences` block (lines 52 to 54: contextIsolation true,
nodeIntegration false, sandbox true), the permission handlers, the protocol handler, the preload path and the IPC code are not in the diff. No
security setting changed. CSP is in index.desktop.html, which is not in the commit (see section 7).

### The will-frame-navigate skip for isMainFrame === true: judged

I read the Electron sources instead of guessing (https://github.com/electron/electron, file `shell/browser/electron_navigation_throttle.cc`, main branch,
fetched in this turn; the installed Electron is 45.5.0 per `desktop/node_modules/electron/package.json`, and its docs say the same, see the doc
lines below). In `ElectronNavigationThrottle::WillStartRequest()` the order is:

1. `will-frame-navigate` is emitted for every frame. If a listener prevents it, the throttle returns CANCEL immediately.
2. Only if that did not cancel, and the navigation is in the main frame, `will-navigate` is emitted. If a listener prevents it, CANCEL.

Both steps run only for renderer-initiated navigations (a link click, `location.href = ...`, a form, a script). `webContents.loadURL`, `back` and
`reload` from the main process emit neither event, as the docs say. `will-redirect` comes from `WillRedirectRequest()` for every redirect hop in any frame.

Consequences for the skip:

- Without the skip, will-frame-navigate would fire first for a main-frame web link, prevent it, and CANCEL before will-navigate runs. The link would be
  blocked and never opened in the browser, which breaks the D16 rule. So the skip is needed for the feature.
- With the skip, a main-frame navigation always reaches will-navigate right after (step 2 follows whenever step 1 did not cancel), and will-navigate
  allows the app origin and prevents everything else. A foreign main-frame navigation cannot get through: the only way will-navigate would not run is that
  the listener is not registered, and the tests (a registration test, and the grep pin) fail then. Mutants #24 to #27 and #31 of my run below confirm
  that removing or inverting either side fails the suite.
- Redirects of a main-frame navigation go through will-redirect, which blocks every non-app target. Same-document navigations (hash, pushState) fire
  neither event and stay inside the app origin by construction.
- The skip only trusts `event.isMainFrame === true`, a value Electron sets itself (`dict.Set("isMainFrame", is_main_frame)` in `EmitNavigationEvent`).
  The page cannot forge it.

I consider the skip acceptable and do not want it changed. If the user wants a belt and braces version, the alternative is to drop the skip and make
will-frame-navigate itself open the web link for the main frame, which duplicates the logic; I do not recommend it.

Docs lines checked (electron docs/api/web-contents.md, main branch, fetched in this turn): will-navigate "Emitted when a user or the page wants to start
navigation on the main frame. It can happen when the `window.location` object is changed or a user clicks a link"; will-frame-navigate "fired when
the main frame or any of its subframes attempts to navigate. When the navigation event comes from the main frame, `isMainFrame` will be `true`".
Both "will not emit" for `loadURL`/`back` and for in-page navigations. The docs list the events in the order did-start-navigation, will-frame-navigate,
will-navigate.

## 5. (b) Tests and mutation runs

### What the tests cover (read from `git diff 3e79d2f d9207e7 -- desktop/lib/main.behaviour.test.mjs desktop/lib/window.config.test.mjs`)

| Rule | Test (behaviour file unless noted) |
|---|---|
| App origin, bare origin, query and hash allowed and nothing opened, for all three events | `allows the app origin, the bare origin and app paths, and opens nothing` (describe.each over the three events) |
| Other schemes and look-alike hosts prevented and nothing opened | `blocks every other scheme and look-alike host, and opens nothing` (app://companion.evil, app://companion@evil.example, APP://, file:, javascript:, data:, ftp:, mailto:, ws:, httpx:, leading space, empty) |
| http and https prevented on all three events | `blocks http and https targets too` (four web targets incl. upper-case and `http://companion/`) |
| Missing or non-string target prevented | `blocks when the target is missing or not a string, and opens nothing` |
| Positional url used only when event.url is missing | `uses the positional url only when the event has no url` |
| will-navigate opens each web target once with exactly that URL | `prevents an http or https target and opens exactly that URL ... once each` |
| will-navigate opens nothing for app or non-web targets, even array or object targets whose string form looks like a URL | `opens nothing for an app URL, and nothing for any non-web target` |
| Legacy positional url opened when event.url missing; event.url wins when both exist | `opens the positional (deprecated) url ... prefers event.url` |
| Failing openExternal still prevents, no unhandled rejection | `a failing openExternal still prevents ...` |
| will-redirect never opens | `will-redirect prevents a web target and does not open it` |
| will-frame-navigate subframe prevented and never opens | `will-frame-navigate prevents a web target in a subframe ...` |
| will-frame-navigate fail closed, and main-frame skip | `treats a missing isMainFrame as a subframe (fail closed)` and `leaves the main frame to will-navigate` (isMainFrame: 'yes' is still blocked) |
| Three handlers registered, each its own function | `registers will-navigate, will-redirect and will-frame-navigate, each with its own rule` |
| Registration text pinned (grep tests) | window.config.test.mjs `handles will-navigate (open web links, block the rest), will-redirect and will-frame-navigate (block)` and `denies every new window and opens only http and https links externally` |

### My own mutants (36, spec written by me in the OS temp folder, never in the repo)

Command: `node docs/handoff/mut/mutate.cjs desktop/main.cjs desktop/lib <my spec in /tmp>`; tests = the whole desktop/lib suite. The spec was created in
the same command (the sandbox deletes /tmp files between commands, so it no longer exists; the mutations are visible in the names below). Raw output:

```
spec written, mutants=36
#1 will-navigate: app URL no longer allowed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 will-navigate: preventDefault removed: KILLED | 8 failed | 135 passed (143) | skipped 0
#3 will-navigate: opens every blocked target: KILLED | 4 failed | 139 passed (143) | skipped 0
#4 will-navigate: never opens: KILLED | 4 failed | 139 passed (143) | skipped 0
#5 will-navigate: openExternal without catch: KILLED | 2 failed | 141 passed (143) | skipped 0
#6 will-navigate: opens event.url, not the target: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 will-navigate: target from legacy url only: KILLED | 6 failed | 137 passed (143) | skipped 0
#8 will-navigate: swap prevent and open (expected equivalent): KILLED | 1 failed | 142 passed (143) | skipped 0
#9 isWebUrl: ^ dropped: KILLED | 3 failed | 140 passed (143) | skipped 0
#10 isWebUrl: case sensitive: KILLED | 3 failed | 140 passed (143) | skipped 0
#11 isWebUrl: https only: KILLED | 3 failed | 140 passed (143) | skipped 0
#12 isWebUrl: http only: KILLED | 6 failed | 137 passed (143) | skipped 0
#13 isWebUrl: slashes dropped: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 isWebUrl: any scheme: KILLED | 4 failed | 139 passed (143) | skipped 0
#15 isWebUrl: typeof check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 navigationTarget: legacy wins: KILLED | 5 failed | 138 passed (143) | skipped 0
#17 navigationTarget: || instead of ??: KILLED | 4 failed | 139 passed (143) | skipped 0
#18 navigationTarget: ignores legacy: KILLED | 5 failed | 138 passed (143) | skipped 0
#19 blockForeign: inverted: KILLED | 14 failed | 129 passed (143) | skipped 0
#20 blockForeign: never prevents: KILLED | 12 failed | 131 passed (143) | skipped 0
#21 will-redirect: not registered: KILLED | 8 failed | 135 passed (143) | skipped 0
#22 will-redirect: opens web targets: KILLED | 2 failed | 141 passed (143) | skipped 0
#23 will-redirect: allows all: KILLED | 6 failed | 137 passed (143) | skipped 0
#24 will-frame-navigate: skip removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#25 will-frame-navigate: truthy skip: KILLED | 2 failed | 141 passed (143) | skipped 0
#26 will-frame-navigate: skip unless false: KILLED | 2 failed | 141 passed (143) | skipped 0
#27 will-frame-navigate: skip inverted: KILLED | 7 failed | 136 passed (143) | skipped 0
#28 will-frame-navigate: never blocks: KILLED | 7 failed | 136 passed (143) | skipped 0
#29 will-frame-navigate: opens web targets: KILLED | 1 failed | 142 passed (143) | skipped 0
#30 will-frame-navigate: not registered: KILLED | 10 failed | 133 passed (143) | skipped 0
#31 will-navigate handler is blockForeignNavigation (no open): KILLED | 5 failed | 138 passed (143) | skipped 0
#32 window open: allow: KILLED | 2 failed | 141 passed (143) | skipped 0
#33 window open: opens non-web: KILLED | 2 failed | 141 passed (143) | skipped 0
#34 window open: never opens: KILLED | 3 failed | 140 passed (143) | skipped 0
#35 window open: no catch: KILLED | 2 failed | 141 passed (143) | skipped 0
#36 isAppUrl: prefix only (look-alike): KILLED | 4 failed | 139 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=36 survived=0
```

All 36 killed, skipped 0, file restored (`cmp` exit 0), `git status --short` empty.

Two of them (#8 swap of preventDefault and openExternal order, #13 `isWebUrl` without the two slashes) are killed only by the grep pins. I
checked this by running the same two mutants against each test file alone:

```
tests: desktop/lib/main.behaviour.test.mjs
#1 swap prevent/open order: SURVIVED | 52 passed (52) | skipped 0
#2 isWebUrl slashes dropped: SURVIVED | 52 passed (52) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=2 survived=2
tests: desktop/lib/window.config.test.mjs
#1 swap prevent/open order: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 isWebUrl slashes dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=2 survived=0
```

The first is a true equivalent (prevent and open are two synchronous calls in one handler). The second would only let a string such as `http:foo` open
in the browser; it is still an http URL, so it is not a security gap. Accepted, see observation 2.

### run-all.sh, the three requested specs (raw output)

`bash docs/handoff/mut/run-all.sh main-behaviour`:

```
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
#1 V-M2 isAppUrl prefix without slash: KILLED | 4 failed | 139 passed (143) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 140 passed (143) | skipped 0
#3 isAppUrl type check removed: KILLED | 5 failed | 138 passed (143) | skipped 0
#4 isAppUrl always true: KILLED | 20 failed | 123 passed (143) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 sender check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 140 passed (143) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 showWindow no show: KILLED | 3 failed | 140 passed (143) | skipped 0
#11 showWindow no focus: KILLED | 2 failed | 141 passed (143) | skipped 0
#12 showWindow null guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 V-M10 closed handler removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 143 passed (143) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 138 passed (143) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 3 failed | 140 passed (143) | skipped 0
#18 fetch failure not caught: KILLED | 3 failed | 140 passed (143) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 142 passed (143) | skipped 0
#20 lock check inverted: KILLED | 50 failed | 93 passed (143) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 141 passed (143) | skipped 0
#22 close never hides: KILLED | 2 failed | 141 passed (143) | skipped 0
#23 V-M7 permission deny only geolocation: KILLED | 2 failed | 141 passed (143) | skipped 0
#24 V-M8 request handler also allows media: KILLED | 2 failed | 141 passed (143) | skipped 0
#25 check handler allows all: KILLED | 2 failed | 141 passed (143) | skipped 0
#26 poll interval 1000: KILLED | 2 failed | 141 passed (143) | skipped 0
#27 latest list not sent on subscribe: KILLED | 2 failed | 141 passed (143) | skipped 0
#28 latest null check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#29 message filter: length: KILLED | 2 failed | 141 passed (143) | skipped 0
#30 message filter: type: KILLED | 2 failed | 141 passed (143) | skipped 0
#31 message slice removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#32 scheme registered after whenReady: KILLED | 2 failed | 141 passed (143) | skipped 0
#33 404 for outside removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#34 second-instance not handled: KILLED | 5 failed | 138 passed (143) | skipped 0
#35 sandbox false: KILLED | 3 failed | 140 passed (143) | skipped 0
#36 width: KILLED | 2 failed | 141 passed (143) | skipped 0
#37 dir: stat removed: KILLED | 4 failed | 139 passed (143) | skipped 0
#38 dir: isFile check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#39 dir: isFile inverted: KILLED | 5 failed | 138 passed (143) | skipped 0
#40 dir: directory answers 200: KILLED | 2 failed | 141 passed (143) | skipped 0
#41 dir: stat on wrong path: KILLED | 5 failed | 138 passed (143) | skipped 0
#42 N20 showWindow isDestroyed guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#43 nav: target ignores event.url: KILLED | 10 failed | 133 passed (143) | skipped 0
#44 nav: target ignores legacy url: KILLED | 5 failed | 138 passed (143) | skipped 0
#45 nav: target prefers legacy: KILLED | 5 failed | 138 passed (143) | skipped 0
#46 nav: target || instead of ??: KILLED | 4 failed | 139 passed (143) | skipped 0
#47 nav: block handler never prevents: KILLED | 12 failed | 131 passed (143) | skipped 0
#48 nav: block handler inverted: KILLED | 14 failed | 129 passed (143) | skipped 0
#49 nav: will-navigate does not allow app urls: KILLED | 3 failed | 140 passed (143) | skipped 0
#50 nav: will-navigate does not prevent: KILLED | 8 failed | 135 passed (143) | skipped 0
#51 nav: will-navigate prevents only non-web: KILLED | 5 failed | 138 passed (143) | skipped 0
#52 nav: will-navigate does not open web links: KILLED | 4 failed | 139 passed (143) | skipped 0
#53 nav: will-navigate opens any string: KILLED | 3 failed | 140 passed (143) | skipped 0
#54 nav: will-navigate opens the event, not the target: KILLED | 2 failed | 141 passed (143) | skipped 0
#55 nav: will-navigate openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#56 nav: will-navigate opens twice: KILLED | 6 failed | 137 passed (143) | skipped 0
#57 nav: will-navigate not registered: KILLED | 11 failed | 132 passed (143) | skipped 0
#58 nav: will-redirect not registered: KILLED | 8 failed | 135 passed (143) | skipped 0
#59 nav: will-redirect opens the browser: KILLED | 5 failed | 138 passed (143) | skipped 0
#60 nav: will-redirect allows all: KILLED | 6 failed | 137 passed (143) | skipped 0
#61 nav: will-frame-navigate not registered: KILLED | 10 failed | 133 passed (143) | skipped 0
#62 nav: will-frame-navigate blocks main frame too: KILLED | 2 failed | 141 passed (143) | skipped 0
#63 nav: will-frame-navigate skip inverted: KILLED | 8 failed | 135 passed (143) | skipped 0
#64 nav: will-frame-navigate skip when not false: KILLED | 2 failed | 141 passed (143) | skipped 0
#65 nav: will-frame-navigate truthy skip: KILLED | 2 failed | 141 passed (143) | skipped 0
#66 nav: will-frame-navigate allows all: KILLED | 7 failed | 136 passed (143) | skipped 0
#67 web: isWebUrl type check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#68 web: isWebUrl case sensitive: KILLED | 3 failed | 140 passed (143) | skipped 0
#69 web: isWebUrl not anchored: KILLED | 3 failed | 140 passed (143) | skipped 0
#70 web: isWebUrl https only: KILLED | 3 failed | 140 passed (143) | skipped 0
#71 web: isWebUrl any scheme: KILLED | 4 failed | 139 passed (143) | skipped 0
#72 window open: any url opened: KILLED | 2 failed | 141 passed (143) | skipped 0
#73 window open: openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#74 window open: nothing opened: KILLED | 3 failed | 140 passed (143) | skipped 0
#75 window open: allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=75 survived=1
```

Survivor: #15, listed in the README as expected. `run-all.sh` prints `git status --short` at its end: nothing printed. My own `git status --short; git diff --stat` after it: empty.

`bash docs/handoff/mut/run-all.sh main-config`:

```
=== desktop/main.cjs  <-  main-config.json (tests: desktop/lib/window.config.test.mjs)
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

`bash docs/handoff/mut/run-all.sh csp`:

```
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src remote: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src remote: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
```

After main-config and csp, `git status --short` printed nothing (empty between my markers in the run).

### The other specs, via run-all.sh filters

For these seven specs I show only the lines that are not `KILLED` (survivors, the `restore cmp` line, the `mutants=` line) and the `git status --short`
after each. This is a filtered view, stated here; the KILLED lines were all printed by the runner but are not repeated.

```
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
git status --short after validate: (empty)
=== src/adapters/desktop/presence.ts  <-  presence.json (tests: src/adapters/desktop/presence.test.ts)
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
git status --short after presence: (empty)
=== desktop/lib/source.cjs  <-  source.json (tests: desktop/lib/source.test.mjs)
#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=3
git status --short after source: (empty)
=== desktop/lib/appPath.cjs  <-  appPath.json (tests: desktop/lib)
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
git status --short after appPath: (empty)
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json (tests: desktop/lib/parseProcesses.test.mjs)
#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=33 survived=1
git status --short after parseProcesses: (empty)
=== desktop/preload.cjs  <-  preload.json (tests: desktop/lib/preload.test.mjs)
restore cmp exit=0 (0 = identical)
mutants=19 survived=0
git status --short after preload: (empty)
=== desktop/package.json  <-  package-scripts.json (tests: desktop/lib/window.config.test.mjs)
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
git status --short after package-scripts: (empty)
```

README expected-survivor rows (from `grep -n "^| .*json |" docs/handoff/mut/README.md | sed -n 11,16p`, this turn):

```
43:| parseProcesses.json | #29 `parseFake: LF only split` | A leftover `\r` is removed by `line.trim()`. |
44:| presence.json | #34 `iterates live keys (no copy)` | Deleting the current entry of a Map during `for...of` is defined and skips nothing. |
45:| source.json | #10 `both-null skip removed` | The empty entry gives no name in parseProcesses (empty comm, empty cmdline). |
46:| source.json | #12 `comm fallback removed`, #13 `cmdline fallback removed` | parseProcesses treats a non-string field as empty. |
47:| appPath.json | #7 `isAbsolute removed (equivalent on POSIX)` | `path.relative` returns an absolute path only across Windows drives. The app is Linux only. |
48:| main-behaviour.json | #15 `window destroyed guard in poll removed` | The throw from reading `webContents` of a destroyed window is swallowed by the try block in `poll`; nothing observable changes. |
```

Survivors against that table: parseProcesses #29, presence #34, source #10 #12 #13,
appPath #7, main-behaviour #15. Every survivor I saw is in the table and nothing else survived. No `PATTERN NOT UNIQUE OR MISSING` line appeared in any
run, so every spec pattern still matches the committed sources. The README's equivalence reasons are plausible (a trailing `\r` is removed by `trim`; Map
deletion during `for...of` is defined; non-string fields count as empty in parseProcesses; `path.relative` gives an absolute result only across
Windows drives; a throw on a destroyed window's `webContents` inside `poll` is swallowed by its try block).

## 6. (c) docs/handoff/mut/

```
$ grep -rn "/projects\|/tmp" docs/handoff/mut
(no output, exit=1)
$ grep -n "tmpdir\|process.cwd\|cmp\|copyFileSync" docs/handoff/mut/mutate.cjs
17:// At the end it restores the file with cp and compares it with cmp. The file is also restored if
32:const repo = process.cwd();
34:const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mut-'));
36:fs.copyFileSync(target, backup);
73:fs.copyFileSync(backup, target);
75:const same = spawnSync('cmp', [backup, target]);
76:console.log(`restore cmp exit=${same.status} (0 = identical)`);
$ grep -n "toplevel\|cd " docs/handoff/mut/run-all.sh
8:cd "$(git rev-parse --show-toplevel)" || exit 2
```

Portable: no `/projects` or `/tmp` path in mutate.cjs, run-all.sh or README.md. The repo root is `process.cwd()` (mutate.cjs) or
`git rev-parse --show-toplevel` (run-all.sh); backups go to `os.tmpdir()`. mutate.cjs (read in full this turn): backs up the target, restores with `cp`
on exit and on SIGINT or SIGTERM, restores again with `copyFileSync` at the end, and finishes with `cmp` and a non-zero exit if the restore differs. It
uses no git command. run-all.sh uses `git rev-parse` and `git status --short` (read-only).

Spec counts (`node` counted the JSON arrays this turn) against the README spec table (counts in its last column):

```
appPath.json 17            README 17
csp.json 17 (16 unique names)   README 17
main-behaviour.json 75     README 75
main-config.json 38        README 38
package-scripts.json 6     README 6
parseProcesses.json 33     README 33
preload.json 19            README 19
presence.json 37           README 37
source.json 22             README 22
validate.json 18           README 18
total 282                  report says 282
```

All counts match. The expected-survivor table is accurate against the runs in section 5 (all ten specs were run by me this turn).

## 7. (d) 3d result in the report and D16

D16 (read from decisions.md in this turn) says: window opens blank, no console or CSP errors, `typeof window.desktopBridge.subscribeProcesses` is
"function", close hides and a second launch shows the window and exits at once, Ctrl+Q quits so the D14 menu is not built, the default menu shows File,
Edit, View and Window, the R2.3 refinement by the user, and the scripts are committed with drafts in the OS temp folder. The report's 3d table has the
same five checks, all Pass, the same menu note, and the same D14 conclusion. The two texts agree. I cannot verify the manual run itself; the user
confirmed it (as stated in the task).

## 8. (e) The report's statement about 03c-verdict.md

```
$ git log --format='%h %ad %s' --date=iso -- docs/handoff/03c-verdict.md
17ed99d 2026-11-29 19:48:43 +0000 verdict 03c
d546329 2026-11-29 19:48:37 +0000 verdict 03c
$ git diff 17ed99d -- docs/handoff/03c-verdict.md
(no output, exit 0)
$ git diff d546329 17ed99d -- docs/handoff/03c-verdict.md
@@ -9,7 +9,7 @@ ... 
-ones I accepted in 03b. N20, the gap I named in 03b, is now killed. 25 of the 31 mutants are new code or reruns around it; 19 are new mutants of mine.
+ones I accepted in 03b. N20, the gap I named in 03b, is now killed. 6 are reruns from 03b (N20, N22, N23, N31, N32, N33) and 25 are new mutants of mine (V1 to V25) around the new code.
```

(The `-`/`+` lines are copied from the diff; the `@@` header is shortened by me, the hunk is `@@ -9,7 +9,7 @@`.) The report is accurate: two commits six
seconds apart, the second changed exactly one line (the sentence about mutant counts), and the file is unchanged since 17ed99d. The rule about
never editing a verdict file arrived in d7042f4, which I confirmed with
`git log --format='%h %s' -S'Never overwrite an existing verdict file' -- docs/handoff/VERIFIER.md` (output: `d7042f4 feat(desktop): task 3d audit follow-ups ...`).

## 9. (f) audit-02.md

```
$ ls docs/handoff | grep -n 'audit'
17:audit-01.md
$ ls docs/handoff/audit-02.md
ls: cannot access 'docs/handoff/audit-02.md': No such file or directory
```

audit-02.md is not present, and I did not create it. The report says the audit text did not arrive and that the builder will commit it unchanged when
the user pastes it (report, table row 1 and "Open questions" 1). That is consistent with the file system.

## 10. (g) Commits, allowed files, root files, src/

`git show --stat --format='%h %s' d9207e7` (the `.kiro` line is design.md):

```
d9207e7 feat(desktop): task 3e will-navigate opens web links, mutation scripts
 .kiro/specs/desktop-electron/design.md      |   6 +-
 desktop/lib/main.behaviour.test.mjs         | 122 ++++++++-
 desktop/lib/window.config.test.mjs          |  17 +-
 desktop/main.cjs                            |  35 ++-
 docs/handoff/decisions.md                   |   7 +
 docs/handoff/mut/README.md                  |  55 ++++
 docs/handoff/mut/mutate.cjs                 |  78 ++++++
 docs/handoff/mut/run-all.sh                 |  29 +++
 docs/handoff/mut/specs/appPath.json         |  87 +++++++
 docs/handoff/mut/specs/csp.json             |  87 +++++++
 docs/handoff/mut/specs/main-behaviour.json  | 377 ++++++++++++++++++++++++++++
 docs/handoff/mut/specs/main-config.json     | 192 ++++++++++++++
 docs/handoff/mut/specs/package-scripts.json |  32 +++
 docs/handoff/mut/specs/parseProcesses.json  | 167 ++++++++++++
 docs/handoff/mut/specs/preload.json         |  97 +++++++
 docs/handoff/mut/specs/presence.json        | 187 ++++++++++++++
 docs/handoff/mut/specs/source.json          | 112 +++++++++
 docs/handoff/mut/specs/validate.json        |  92 +++++++
 18 files changed, 1748 insertions(+), 31 deletions(-)
```

`git show --stat --format='%h %s' 972a3f1`:

```
972a3f1 docs(handoff): report 03e
 docs/handoff/03e-report.md | 533 +++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 533 insertions(+)
```

Every path is on the allowed list in electron-branch.md (desktop/**, .kiro/specs/desktop-electron/**, docs/handoff/**).

```
$ git diff --stat 3e79d2f 972a3f1 -- package.json vercel.json
(no output, exit 0)
$ git diff --name-only 3e79d2f 972a3f1 -- package.json vercel.json src
(no output)
```

Root package.json and vercel.json unchanged, nothing under src/ changed. `desktop/package.json` and its lock are also not in either commit (no dependency
change). The `grep -rn "electron" src` run in this turn matched only `src/adapters/desktop/noElectronImport.test.ts` (the R1.2 test file itself, whose
lines are the regex and its test strings: no real import); no other file under src/ mentions electron, and the test is part of the 1122 passing tests.

design.md edit (`git diff 3e79d2f 972a3f1 -- .kiro/specs/desktop-electron/design.md`, shown in this turn): the new paragraph says will-navigate allows the
app origin, prevents and opens http and https with `shell.openExternal`, prevents the rest; will-redirect and will-frame-navigate (subframes only)
prevent everything that is not the app origin and open nothing; the window-open handler denies every new window and opens http and https links. That
matches main.cjs lines 78 to 95 above point by point.

## 11. (h) Risks the tests cannot show, and observations

Things only a real run can show:

1. Whether `will-navigate` fires for `location.href = ...` and link clicks in the real window. From the throttle code it does (renderer-initiated,
   main frame). I cannot run Electron here (no display, the binary download is skipped). The report's optional manual check
   (`location.href = 'https://example.com/'` in the devtools console: browser opens, window stays) is a good 30-second check, and
   `window.open('https://example.com/')` checks the window-open handler. I recommend the user does it once, for example in Task 4's manual steps. It is not
   a reason to block 03e.
2. `shell.openExternal` on Linux needs a handler for the URL scheme (xdg-open and a default browser). On a machine without one the promise rejects or
   nothing opens; `.catch(() => {})` swallows it, so the app does not crash and the navigation is still prevented (tested with `openFails`). The user
   sees nothing happen. That is acceptable for this app; a log line would be a later nicety.
3. The URL is passed to the OS unchanged (any http or https URL, any length). The only source of such URLs is the app's own page (no remote content is
   loaded: CSP, `app://` only), so this is a user-visible link behaviour, not a new attack surface.
4. A subframe that navigates the top frame (`<a target="_top">`) is a main-frame navigation with an initiator in a subframe. Electron emits
   will-frame-navigate with `isMainFrame: true` (skipped) and then will-navigate (handled), so it is covered. The page has no iframes anyway.
5. Browser-initiated navigations (`loadURL`, reload, back) emit neither event, by Electron design. Only main.cjs calls `loadURL(START_URL)`
   (`app://companion/index.desktop.html`), so nothing can load a foreign page that way.

Observations (none blocks, none is a REDO):

1. README says csp.json has 17 mutants and it does, but #9 and #17 have the same name, `connect-src remote`, with different patterns (the `from` strings
   differ: one ends without `;`). Cosmetic. If the builder touches the file again, rename #17.
2. Two mutants (the order swap in will-navigate and `isWebUrl` without the two slashes) are killed only by the grep pin tests in
   window.config.test.mjs, not by the behaviour tests (section 5). The first is a true equivalent, the second is harmless (still an http URL).
   Accepted under rule 9. Adding a behaviour case such as `http:example.com` would remove the dependency on the pin; optional.
3. The sandbox deleted my temp files between commands, so my mutant spec is not kept. The 36 mutations are named in the output and I can say what each
   one changes if asked. The baseline folder `/projects/sandbox/verifier-base-372d181-03e` (outside the repo) remains.

## 12. Verdict

**APPROVE.** Every check in the task passes: raw verify (exit 0, 80 files, 1122 tests), web dist identical to a real 372d181 build, desktop page
uses relative paths, R2.3 matches D16 and the design, only the listed changes are in main.cjs and no security setting moved, 36 new mutants and the
requested run-all specs leave only the README's expected survivors, the scripts are portable and restore the file, the report is accurate about 03c, 3d and
audit-02, and only allowed files changed. The will-frame-navigate main-frame skip is acceptable as written. Task 4 waits for the user's exact words
`main merged`.
