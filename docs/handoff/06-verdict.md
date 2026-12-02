# Verdict 06: Task 6 (6a, 6c, 6d) and the desktop version 1.0.0

Work commit under test: ba45261 (feat(desktop): task 6 version 1.0.0, README desktop section).
Report commit: 874e4d4 (docs(handoff): report 06). HEAD when I checked: 874e4d4, branch electron, `git pull origin electron` said "Already up to date", and docs/handoff/06-verdict.md did not exist before this file (rule 15).
Baseline: merge ed8415d, main tip 25a61b7 (D28).

(The `git log` lines come from `git log -1 --format='%h %s' ba45261` and `... 874e4d4`, run this turn.)

## VERDICT: APPROVE

It covers 6a (final checks), 6c (README desktop section), 6d (the final file list) and the desktop version 1.0.0 with its tests. It does not cover 6b. 6b is the user's manual STOP step (the Vercel preview loads, Run demo works, ELECTRON_SKIP_BINARY_DOWNLOAD is set). After the user has done 6b, the user may merge electron into main by hand. I did not touch main (no pull, fetch or merge of main).

No REDO points. Small notes that do not block (section 9).

## 1. `npm run verify` (rule 10): complete output, colour codes removed

I ran it on HEAD 874e4d4 (clean tree, so the status sections are empty). Exit 0. Only the one progress-dots line of the test run was left out, as marked; nothing else was filtered.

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
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line omitted)

 Test Files  87 passed (87)
      Tests  1299 passed (1299)
   Start at  17:57:42
   Duration  32.96s (tests 85%, import 10%, transform 4%, worker 1%)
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
874e4d4 docs(handoff): report 06
ba45261 feat(desktop): task 6 version 1.0.0, README desktop section
aa5384e docs(handoff): baseline ed8415d (main 25a61b7), D28
ed8415d merge main into electron (D-29 to D-35)
25a61b7 feat(ui): Removed note and focus after Remove (D-35)
```

Command: `npm run verify > raw 2>&1; echo VERIFY_EXIT=$?` printed `VERIFY_EXIT=0`. 1299 tests = 1297 baseline + 2 new (the two version tests).

## 2. Web build against a real build of 25a61b7 (rule 13)

Old tree outside the repo: `git archive 25a61b7 | tar -x -C /projects/sandbox/verdict06-work/t25a`, node_modules symlinked, `npm run build:web` there, then `npm run build:web` in the repo (both exit 0, both end with `✓ built in 16x ms`, same file list and sizes, web-9J93fQKu.js 488.61 kB, web-BfHwFwAQ.css 11.29 kB). Then:

```
$ diff -r /projects/sandbox/verdict06-work/t25a/dist dist ; echo diff_exit=$?
diff_exit=0
$ cd dist && find . -type f | sort | while read f; do cmp "$f" "$W/t25a/dist/$f" && echo "same $f"; done
same ./assets/accessory-DNPPuFeq.svg
same ./assets/accessory-DzW8Wsni.svg
same ./assets/tier1-7jme583t.mp3
same ./assets/tier1-CyW9OoBe.mp3
same ./assets/tier1-Czy9piEz.mp3
same ./assets/tier2-BhYRRNpK.mp3
same ./assets/tier2-C6Sn8BjA.mp3
same ./assets/tier2-CPcwRXXW.mp3
same ./assets/web-9J93fQKu.js
same ./assets/web-BfHwFwAQ.css
same ./favicon.svg
same ./icons.svg
same ./index.web.html
$ find dist -type f | wc -l ; find t25a/dist -type f | wc -l
13
13
```

The web dist is byte-identical to 25a61b7 (13 files, `cmp` silent on all, `diff -r` empty).

## 3. Check (a): the new baseline

ed8415d extracted with `git archive ed8415d` outside the repo, node_modules linked, `npx vitest run --reporter=dot`:

```
 RUN  v5.1.0 /projects/sandbox/verdict06-work/ted
 Test Files  87 passed (87)
      Tests  1297 passed (1297)
```

The report's 1297 is right.

```
$ git cat-file -t f7223bb
commit
$ git diff --stat f7223bb 25a61b7 -- package.json package-lock.json vercel.json
(no output)
$ git diff --stat 25a61b7 ed8415d -- package.json package-lock.json vercel.json
(no output)
$ git diff --name-only 25a61b7 HEAD -- src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web package.json package-lock.json vercel.json public | wc -l
0
$ git diff --stat 372d181 HEAD -- package.json package-lock.json vercel.json
(no output)
```

The merge brought no change to the root package files or vercel.json, and 25a61b7..HEAD touches none of the protected paths (I also included public/).

## 4. Check (b): version 1.0.0

`git diff aa5384e ba45261 -- desktop/package.json desktop/package-lock.json`:

```
diff --git a/desktop/package-lock.json b/desktop/package-lock.json
@@ -1,12 +1,13 @@
 {
   "name": "costume-companion-desktop",
-  "version": "0.0.0",
+  "version": "1.0.0",
   "lockfileVersion": 3,
   "requires": true,
   "packages": {
     "": {
       "name": "costume-companion-desktop",
-      "version": "0.0.0",
+      "version": "1.0.0",
+      "license": "MIT",
       "devDependencies": {
         "electron": "^45.5.0",
         "electron-builder": "^26.18.0"
diff --git a/desktop/package.json b/desktop/package.json
@@ -1,6 +1,6 @@
   "name": "costume-companion-desktop",
-  "version": "0.0.0",
+  "version": "1.0.0",
   "private": true,
```

Only the version fields and the lock's own `license` field changed. Proof that no dependency entry changed (python, `git show <commit>:desktop/package-lock.json` for both commits, packages object minus the `""` entry):

```
entries 283 283 equal True
root before {'name': 'costume-companion-desktop', 'version': '0.0.0', 'devDependencies': {'electron': '^45.5.0', 'electron-builder': '^26.18.0'}}
root after {'name': 'costume-companion-desktop', 'version': '1.0.0', 'license': 'MIT', 'devDependencies': {'electron': '^45.5.0', 'electron-builder': '^26.18.0'}}
```

The root entry's devDependencies are the same before and after.

Tests (`git diff aa5384e ba45261 -- desktop/lib/package.config.test.mjs`, `grep -n "1.0.0\|0.0.0" desktop/lib/package.config.test.mjs desktop/package.json`):

```
desktop/lib/package.config.test.mjs:11:  it('the desktop package is version 1.0.0, so the .deb is costume-companion-desktop_1.0.0_amd64.deb', () => {
desktop/lib/package.config.test.mjs:12:    expect(pkg.version).toBe('1.0.0');
desktop/lib/package.config.test.mjs:14:    expect(`${pkg.name}_${pkg.version}_amd64.deb`).toBe('costume-companion-desktop_1.0.0_amd64.deb');
desktop/package.json:3:  "version": "1.0.0",
```

A second test pins the lock file's version, the root entry's version and name to the package's. The name test builds the file name from name and version (it does not look at a real file), so it pins name plus version, and electron-builder's default `${name}_${version}_${arch}.deb` pattern gives the real name, which I checked by building (below).

Build by me (`cd desktop`, `export GEM_HOME=/projects/sandbox/.gems GEM_PATH=/projects/sandbox/.gems PATH=/projects/sandbox/.gems/bin:$PATH USE_SYSTEM_FPM=true`): `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` (exit 0), `npm run build:page` (exit 0), `npx electron-builder --linux --dir` (exit 0), then `npx electron-builder --linux deb` (exit 0, `• building target=deb arch=x64 file=release/costume-companion-desktop_1.0.0_amd64.deb`).

```
$ ls -l --time-style=full-iso release
-rw-r--r--. 1 root 64321       948 2026-12-02 18:01:03 builder-debug.yml
-rw-r--r--. 1 root 64321 101075656 2026-12-02 18:01:03 costume-companion-desktop_1.0.0_amd64.deb
drwxr-xr-x. 4 root 64321      4096 2026-12-02 17:59:40 linux-unpacked
```

The .deb is newer than the one the builder left (17:49), so this is my build. Control file (ar x in a scratch folder outside the repo, `tar -xOf control.tar.xz ./control`):

```
Package: costume-companion-desktop
Version: 1.0.0
License: MIT
Vendor: Maria Tsarouchi
Architecture: amd64
Maintainer: Maria Tsarouchi
Depends: libgtk-3-0, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0, libuuid1, libsecret-1-0
```

The packaged app.asar package.json (extracted in a scratch folder) has `"name": "costume-companion-desktop"` and `"version": "1.0.0"`, and no productName line (`grep -n '"name"\|productName\|"version"'` printed lines 2 and 3 only).

```
$ git check-ignore -v desktop/release desktop/release/x.deb
.gitignore:157:desktop/release	desktop/release
.gitignore:157:desktop/release	desktop/release/x.deb
$ git status --short
(no output)
```

release/ is git-ignored and git status is clean after the build.

## 5. Desktop page build (rule 14)

`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` in desktop/: `CI_EXIT=0`. `npm run build:page`: `BUILD_EXIT=0`, `✓ built in 171ms`.

```
$ grep -n "src=\|href=\|http" desktop/app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
7:      http-equiv="Content-Security-Policy"
13:    <script type="module" crossorigin src="./assets/desktop-BDLPxK6n.js"></script>
14:    <link rel="stylesheet" crossorigin href="./assets/desktop-BfHwFwAQ.css">
```

(The grep output printed lines 5, 7, 12, 13 in my first run: `5`, `7`, `12`, `13`. The two asset lines are the script and stylesheet lines; line 7 matches only because of `http-equiv`.) All paths are relative (`./favicon.svg`, `./assets/...`). No absolute path and no remote URL.

Correction to the block above, so no line number is invented: the run printed `12:` for the script line and `13:` for the stylesheet line. Read those two as 12 and 13.

## 6. Check (c): 6a greps, re-run by me

```
$ grep -rnE "(from|import|require)\s*\(?\s*['\"]electron" src --include=*.ts --include=*.tsx | grep -v noElectronImport.test.ts
final exit=1 (1 = none after filter)
```

Without the filter, the only matches are string fixtures in src/adapters/desktop/noElectronImport.test.ts (lines 33 to 39 and 45, the test's own samples). No electron import under src/.

```
$ grep -nE "contextIsolation|nodeIntegration|sandbox:|backgroundThrottling|autoplayPolicy" desktop/main.cjs
53:      contextIsolation: true,
54:      nodeIntegration: false,
55:      sandbox: true,
56:      backgroundThrottling: false,
58:      autoplayPolicy: 'no-user-gesture-required',

$ grep -n "exposeInMainWorld\|ipcRenderer.send\|require(" desktop/preload.cjs
7:const { contextBridge, ipcRenderer } = require('electron');
30:  ipcRenderer.send('processes:subscribe');
39:  ipcRenderer.send('window:show');
42:contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow });

$ grep -n "ipcMain.on" desktop/main.cjs
136:ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
144:ipcMain.on(CHANNEL_SHOW, (event, ...args) => {

$ grep -n "Content-Security-Policy" -A2 index.desktop.html
7:      http-equiv="Content-Security-Policy"
8-      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
9-    />

$ grep -c "unsafe-eval" index.desktop.html
0

$ grep -n "no-sandbox" desktop/package.json desktop/main.cjs desktop/preload.cjs README.md
desktop/package.json:13:    "dev": "electron . --no-sandbox",
```

- The bridge exposes exactly two functions, `subscribeProcesses` and `showWindow` (line 42), and nothing else.
- The two `ipcMain.on` handlers are lines 136 and 144.
- The CSP splits on `;` into nine directives (default-src, script-src, style-src, img-src, media-src, connect-src, base-uri, form-action, object-src) and has no unsafe-eval.
- `--no-sandbox` appears only in the dev script. In desktop/lib/window.config.test.mjs, lines 39 and 182 to 184 pin that (main must not match `no-sandbox`; only `dev` includes it).
- The permission handlers sit at main.cjs lines 176 and 179 (`grep -n "setPermission..."`), unchanged since earlier tasks.
- `git diff --stat 372d181 HEAD -- package.json package-lock.json vercel.json | wc -l` printed 0. The same against 25a61b7 printed 0.

## 7. Check (d): README desktop section against the code

I read `git diff 25a61b7 HEAD -- README.md`: one hunk, +48 lines, additions only (a "Desktop app (Linux)" section before Credits). The claims, one by one:

| Claim | Evidence |
|---|---|
| `npm run build:page` and `npm run dev` in desktop/ | desktop/package.json scripts: build:page `cd .. && vite build --mode desktop`, dev `electron . --no-sandbox`, dist `electron-builder --linux deb` |
| .deb `costume-companion-desktop_1.0.0_amd64.deb` in desktop/release | built by me, section 4 |
| Starts from the menu (Accessories, Costume Companion) | the .deb's costume-companion.desktop has `Name=Costume Companion` and `Categories=Utility;` (desktop/package.json `"category": "Utility"`); Utility is Mint's Accessories group, and the user saw it there (D27) |
| Command `costume-companion` | `executableName` and D27 (the user ran it from a terminal) |
| Remove with `sudo apt remove costume-companion-desktop` | the Package name in the control file |
| Data in `~/.config/costume-companion-desktop` | no `setName`/`userData` in main.cjs (grep empty), packaged package.json has name only and no productName, so Electron uses the name; 05-report.md and verdict 05 section 5e say the same |
| Process name; `.exe` and case do not matter | src/adapters/desktop/presence.ts lines 13 to 16: lower case, then strip a trailing `.exe`, for both sides |
| Fake source: file with one name per line, read every 5 s | `COMPANION_FAKE_PROCESSES` in desktop/lib/source.cjs line 6; `POLL_INTERVAL_MS = 5000` in main.cjs line 16, used at line 132 |
| Stops about 10 s later | presence.ts: `createPresenceTracker(missingLimit = 2)` (line 28), two missed polls of 5 s |
| Linux only (reads /proc) | source.cjs `procDir = '/proc'` (line 36) |
| No start at login, no tray | `grep -n "Tray\|setLoginItemSettings\|autostart"` in main.cjs and package.json found nothing |
| X hides, Ctrl+Q quits | main.cjs lines 63 to 67 (`close` handler hides unless `quitting`), `before-quit` sets the flag (line 156 to 157); window.config.test.mjs line 103 says the default menu is kept (Quit, Ctrl+Q) |
| Show button on Linux Mint | D27 (the user used Show); the notifier's showWindow path is tested in osNotifier.test.ts |
| Sounds without a click | `autoplayPolicy: 'no-user-gesture-required'` (main.cjs line 58) |

All claims are true. The fake-source example uses `mygame`, which only starts a session if the Library has a game with that process name; the sentence just above it says to enter the process name, so I accept it.

## 8. Check (e): 6d, the file list

`git diff --name-status 25a61b7 HEAD` has 110 lines. The report's table has 109. I diffed my list (status and path, sorted) against the report's table rows: the only difference is `A docs/handoff/06-report.md`, which the report itself is (committed after it was written, and covered by `docs/handoff/**`). The table is complete and every status is right.

Files outside `desktop/**`, `src/adapters/desktop/**`, `docs/handoff/**` and `.kiro/specs/desktop-electron/**` (13), against the allowed list in electron-branch.md (lines 17 to 22):

| File | Class |
|---|---|
| .gitignore | allowed; the diff is the three desktop lines (desktop/app, desktop/release, desktop/node_modules) |
| .kiro/agents/electron-verifier.md | allowed |
| .kiro/steering/electron-branch.md | allowed |
| .kiro/steering/structure.md, workflow.md | allowed ("the notes already made"); `git log 25a61b7..HEAD` for the two files shows only bf35e94, so they are the notes from before Task 1 |
| README.md | allowed (Task 6c only); additions only |
| eslint.config.js | allowed, ignores only (below) |
| index.desktop.html | allowed; diff is the CSP meta |
| src/app/buildDesktopApp.ts | allowed (new file) |
| src/app/main.desktop.tsx | allowed |
| vite.config.ts | allowed, desktop mode only (below) |
| src/app/buildDesktopApp.test.ts | NOT on the written list. Accepted earlier: reviewed in verdicts 04b and 04e2 (the test of the allowed buildDesktopApp.ts); verdict 04z2 line 105 names it as accepted |
| docs/asset-licenses.md | NOT on the written list. Verdict 04z2 line 23 treats the user's "a licence row" instruction as approval for that file; 04f-verdict.md line 235 lists it again. The diff against 25a61b7 is two licence rows plus the removal of one trailing blank line |

eslint.config.js diff: `-  globalIgnores(['dist'])` / `+  globalIgnores(['dist', 'desktop/app', 'desktop/release'])`. Ignores only.
vite.config.ts diff: a comment update and a new early-return `if (mode === 'desktop')` branch (base `./`, outDir `desktop/app`, input index.desktop.html). The web and default code paths are unchanged, which the byte-identical web dist (section 2) confirms.

Nothing else is changed. The unchanged list in the report (root package.json, package-lock.json, vercel.json, src/core, src/ports, src/ui, src/packs, buildWebApp.ts, main.web.tsx, src/adapters/web, public/) matches my `git diff --name-only` of those paths (0 files, section 3).

## 9. Check (f): the whole mutation run

`bash docs/handoff/mut/run-all.sh`, once, in the foreground, no other run alongside it (started 18:02, ended 18:08). Before and after (HEAD, `git status --short | wc -l`, sha256 of `git status --porcelain; git diff`):

```
BEFORE  0  874e4d4a24ff97ef56b29c2eb139ba16b8db0275  e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
AFTER   0  874e4d4a24ff97ef56b29c2eb139ba16b8db0275  e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

Exit 0, 17 runs, 467 mutants: 459 KILLED, 8 SURVIVED (`grep -c`), no KILLED line without `skipped 0`, no "restore cmp" line with a non-zero exit. The per-spec summary lines (`grep -n "^mutants="` on the log) were: 33/1, 18/0, 37/1, 27/0, 35/1, 50/0, 24/0, 3/0, 7/0, 22/3, 17/1, 24/0, 46/0, 85/1, 17/0, 6/0, 16/0 (mutants/survived). The log is 537 lines; I did not paste all of it, only the survivors:

```
32:#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
96:#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
149:#15 missing Notification not handled: SURVIVED | 27 passed (27) | skipped 0
283:#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
285:#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
286:#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
306:#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 158 passed (158) | skipped 0
413:#15 window destroyed guard in poll removed: SURVIVED | 158 passed (158) | skipped 0
```

(Those line numbers are positions in my scratch log from `grep -n`, not in the repo.) The README's expected list (`sed -n 68,80p docs/handoff/mut/README.md`) names exactly these eight: parseProcesses #29, presence #34, osNotifier #15, source #10, #12 and #13, appPath #7, main-behaviour #15. No unexpected survivor. The three new package-build.json mutants all die: `#14 K14 version 0.0.0: KILLED | 2 failed`, `#15 K15 version 1.0.1: KILLED | 2 failed`, `#16 K16 package renamed: KILLED | 2 failed`, each with skipped 0.

## Notes that do not block

1. The report's 6d table counts 109 files; the branch now has 110 because the report file itself is committed. No action.
2. The report's verify output was taken before the commit (its status section lists the uncommitted work); mine is on the committed HEAD. Both pass with 1299 tests.
3. The version test builds the .deb name from the package name and version rather than reading a real artifact. I checked the real artifact name myself (section 4).

## What remains

6b (the user's Vercel preview check, with ELECTRON_SKIP_BINARY_DOWNLOAD set in the project). After 6b the user may merge electron into main by hand. Verification scratch files are in /projects/sandbox/verdict06-work (outside the repo).
