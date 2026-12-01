# Verdict 05: Task 5 (packaging: 5a unpacked app, 5b .deb, 5c time box)

**APPROVE** (covers the electron-builder config, the `--dir` build, the .deb build and the time-box record. Steps E and F are the user's manual STOP steps and are NOT done.)

Work commit under test: 6f754eb (feat(desktop): task 5 electron-builder config (dir and deb), config tests).
Report commit: f9eb69b (docs(handoff): report 05).
Branch: electron. Baseline: merge fa261fd, main tip f7223bb (D19, rule 13). Previous verdict: 04f (f82b182).
Sources of the commit names (git log --format='%h %s' -3, run this turn):

```
f9eb69b docs(handoff): report 05
6f754eb feat(desktop): task 5 electron-builder config (dir and deb), config tests
f82b182 verdict 04f
```

Start state (this turn): `git branch --show-current` = electron; `git pull origin electron` = "Already up to date."; `ls docs/handoff/05-verdict.md` = "No such file or directory" (rule 15 satisfied).
Scratch folder for everything extracted or built outside the repo: /projects/sandbox/v05-scratch. Nothing was removed with rm; no checkout, stash, reset or main access.

## 1. npm run verify (rule 10): complete output, colour codes removed

Run with `npm run verify` at the repo root, exit 0 (`VERIFY_EXIT=0`). The reporter printed no progress-dots line in this run, so nothing is collapsed: this is the whole output.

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

 Test Files  87 passed (87)
      Tests  1260 passed (1260)
   Start at  22:29:36
   Duration  34.53s (tests 84%, import 12%, transform 3%, worker 1%)

    Isolate  87 workers spawned · ~195ms startup each (spawn + environment, per file)
             at least ~2.23s faster with isolate: false — reuses workers across files instead of one per file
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
f9eb69b docs(handoff): report 05
6f754eb feat(desktop): task 5 electron-builder config (dir and deb), config tests
f82b182 verdict 04f
17c4a1c docs(handoff): report 04f, Task 4 final
5940207 docs(handoff): D24, manual results of 4d to 4f
VERIFY_EXIT=0
```

Test count 1260 = 1255 (after Task 4) + 5 config tests, as the report says. Status and diff sections are empty: the tree was clean.

## 2. Web build against a real build of f7223bb (rule 13)

Commands: `git archive f7223bb | tar -x -C /projects/sandbox/v05-scratch/base`, node_modules symlinked, `npm run build:web` in both trees, then `diff -r` and `cmp` per file.

```
(base)  dist/assets/web-NCNKVmGp.js         406.12 kB │ gzip: 135.24 kB   ✓ built in 194ms
(branch) dist/assets/web-NCNKVmGp.js        406.12 kB │ gzip: 135.24 kB   ✓ built in 186ms   WEB_EXIT=0
--- diff -r base/dist dist
DIFF_EMPTY
--- cmp each
same ./assets/accessory-DzW8Wsni.svg
same ./assets/tier1-Czy9piEz.mp3
same ./assets/tier2-CPcwRXXW.mp3
same ./assets/web-B_NBT_ux.css
same ./assets/web-NCNKVmGp.js
same ./favicon.svg
same ./icons.svg
same ./index.web.html
files: 8 8
```

(The build outputs above are the last 6 lines of each build; the `BASE_EXIT=0` printed in that run was the exit of `tail`, not of vite, but the base dist was built and compared, which is what matters.)
Protected paths: `git diff f7223bb HEAD --stat -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed `0`.

## 3. Desktop build, R8.2 (rule 14)

`cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` : `CI_EXIT=0` (npm printed audit warnings; no package was added). `npm run build:page`: `PAGE_EXIT=0`:

```
desktop/app/index.desktop.html                    0.77 kB │ gzip:   0.43 kB
desktop/app/assets/ghost-icon-256-DCccydEl.png   10.46 kB
desktop/app/assets/tier1-Czy9piEz.mp3            24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg        36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3            40.94 kB
desktop/app/assets/desktop-B_NBT_ux.css          10.66 kB │ gzip:   2.79 kB
desktop/app/assets/desktop-CkHm0MEm.js          406.99 kB │ gzip: 135.54 kB
```

`grep -n "href=\|src=" app/index.desktop.html`:

```
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-CkHm0MEm.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-B_NBT_ux.css">
```

`grep -n -E '(href|src)="(/|https?:)' app/index.desktop.html` printed `NO_ABSOLUTE_OR_REMOTE`. All paths are relative.

## 4. Check (a): the commits and the dependency question

`git show --stat --format='%h %s' 6f754eb f9eb69b`:

```
6f754eb feat(desktop): task 5 electron-builder config (dir and deb), config tests
 desktop/lib/package.config.test.mjs       | 49 +++++++++++++++++++++++++++++++
 desktop/package.json                      | 30 +++++++++++++++++++
 docs/handoff/decisions.md                 | 12 ++++++++
 docs/handoff/mut/README.md                |  1 +
 docs/handoff/mut/run-all.sh               |  1 +
 docs/handoff/mut/specs/package-build.json | 15 ++++++++++
 6 files changed, 108 insertions(+)
f9eb69b docs(handoff): report 05
 docs/handoff/05-report.md | 236 ++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 236 insertions(+)
```

All six files are under desktop/** or docs/handoff/**: allowed. `git diff --name-only f7223bb HEAD` filtered against the allowed list shows one file outside it: docs/asset-licenses.md. It comes from 75f8833 (Task 4z2, `git log f7223bb..HEAD -- docs/asset-licenses.md`), not from Task 5, and from `git diff --name-only fa261fd HEAD` nothing is outside the list (`NONE_OUTSIDE_ALLOWED_SINCE_MERGE`). Not a Task 5 finding.

`git diff f82b182 6f754eb -- desktop/package.json` (raw):

```
@@ -4,7 +4,9 @@
   "author": "Costume Companion",
+  "license": "MIT",
   "main": "main.cjs",
+  "desktopName": "costume-companion.desktop",
   "scripts": {
@@ -14,5 +16,33 @@
   "devDependencies": {
     "electron": "^45.5.0",
     "electron-builder": "^26.18.0"
+  },
+  "homepage": "https://github.com/mariatsarouche/game-custom-companion",
+  "build": {
+    "appId": "dev.costumecompanion.desktop",
+    "productName": "Costume Companion",
+    "executableName": "costume-companion",
+    "directories": { "output": "release", "buildResources": "build" },
+    "files": [ "main.cjs", "preload.cjs", "lib/**/*.cjs", "app/**/*", "package.json" ],
+    "linux": { "target": ["deb"], "icon": "build/icon.png", "category": "Utility",
+               "maintainer": "Maria Tsarouchi", "synopsis": "A ghost companion that tracks your game sessions",
+               "description": "Costume Companion: a ghost that wears the costume you choose, tracks your game sessions and reminds you to take a break.",
+               "syncDesktopName": true }
   }
```

(The `build` object is shown on fewer lines than in the file to keep this readable; the added lines and their values are the ones in the diff, and the file is formatted one value per line.) The diff shows only the `build` field plus `license`, `homepage` and `desktopName`. The `scripts`, `devDependencies` and `dependencies` fields have no changed lines. `git diff --stat f82b182 6f754eb -- desktop/package-lock.json | wc -l` printed `0`: the lock file is unchanged.

Is any of it a "new or changed dependency" or a security setting under electron-branch.md? **No.**
- Dependencies: electron and electron-builder were already devDependencies with the same ranges; nothing was added, removed or re-ranged, and the lock is untouched. The config test also pins "no `dependencies` field" and exactly the two devDependencies.
- Security settings (contextIsolation, nodeIntegration, sandbox, CSP, permissions, bridge): main.cjs, preload.cjs and src/ are not in the diff. The commit adds no `--no-sandbox` anywhere (`dist` and `start` scripts unchanged). The chrome-sandbox chmod and AppArmor logic in the .deb come from electron-builder's own template, not from this config (see 5).
- The packaging row of the design's pre-approved table ("--dir first; .deb optional, stop after one hour") and design.md "Build and scripts" (the packaged files: main.cjs, preload.cjs, lib/, app/; the dist script) cover the config. `license`, `homepage`, `desktopName` and the maintainer string are metadata choices recorded in D25; I accept them as in-task choices (rule 9), with the maintainer question flagged in section 9.

`grep -rn "from 'electron'\|require('electron')" src` finds three lines, all in src/adapters/desktop/noElectronImport.test.ts (lines 33, 37, 39), string fixtures of the guard test, not imports.

## 5. Check (b): my own builds

### 5a. `npx electron-builder --linux --dir` (after `npm run build:page`)

Exit 0 (`DIR_EXIT=0`), real 0m4.989s. Raw output (tail of the run):

```
  • electron-builder  version=26.18.0 os=6.1.190-237.442.amzn2023.x86_64
  • loaded configuration  file=package.json ("build" field)
  • executing @electron/rebuild  electronVersion=45.5.0 arch=x64 buildFromSource=false workspaceRoot=/projects/sandbox/game-custom-companion/desktop projectDir=./ appDir=./
  • installing native dependencies  arch=x64
  • completed installing native dependencies
  • packaging       platform=linux arch=x64 electron=45.5.0 appOutDir=release/linux-unpacked
  • downloaded      label=electron progress=100%
  • downloaded electron zip extracted successfully  output=/projects/sandbox/game-custom-companion/desktop/release/linux-unpacked
  • searching for node modules  pm=npm searchDir=/projects/sandbox/game-custom-companion/desktop
  • no node modules found in collection, trying next search directory  pm=npm searchDir=/projects/sandbox/game-custom-companion/desktop
  • searching for node modules  pm=traversal searchDir=/projects/sandbox/game-custom-companion/desktop
  • using manual traversal of node_modules to build dependency tree
  • no node modules found in collection, trying next search directory  pm=traversal searchDir=/projects/sandbox/game-custom-companion/desktop
  • no node modules returned while searching directories  searchDirectories=[""]
```

`release/linux-unpacked` (`ls -la`, `du -sh` = 275M): `costume-companion` (234,638,664 bytes, executable), `chrome-sandbox` (15,216 bytes, mode 0755 here), `chrome_crashpad_handler`, `libffmpeg.so`, `libvk_swiftshader.so`, `libvulkan.so.1`, `icudtl.dat`, `resources.pak`, `snapshot_blob.bin`, `v8_context_snapshot.bin`, `locales/`, `resources/app.asar` (555,778 bytes). Matches the report (275 MB, 555 KB asar).

`npx --yes @electron/asar list release/linux-unpacked/resources/app.asar`:

```
/app
/app/assets
/app/assets/accessory-DzW8Wsni.svg
/app/assets/desktop-B_NBT_ux.css
/app/assets/desktop-CkHm0MEm.js
/app/assets/ghost-icon-256-DCccydEl.png
/app/assets/tier1-Czy9piEz.mp3
/app/assets/tier2-CPcwRXXW.mp3
/app/favicon.svg
/app/icons.svg
/app/index.desktop.html
/lib
/lib/appPath.cjs
/lib/parseProcesses.cjs
/lib/source.cjs
/lib/validate.cjs
/main.cjs
/package.json
/preload.cjs
```

`... | grep -c -E "test|node_modules"` printed `0`: no test files, no node_modules. This is exactly the report's listing. Every `require` in main.cjs and its lib modules resolves to a packaged file (main.cjs lines 10 to 12 require ./lib/source.cjs, ./lib/validate.cjs, ./lib/appPath.cjs; the app and preload are in the list).

### 5b. `npm run dist` with the bundled fpm: failure reproduced

Exit 1 (`DIST_EXIT=1`), real 0m4.775s. The relevant lines (the stack trace and the repeated message are trimmed; the fpm argument line is shown in full above the error in the real output):

```
Exit code: 127. Command failed: /root/.cache/electron-builder/fpm@2.1.4/fpm-1.17.0-ruby-3.4.3-linux-amd64-1nk0v/fpm -s dir --force -t deb -d libgtk-3-0 -d libnotify4 -d libnss3 -d libxss1 -d libxtst6 -d xdg-utils -d libatspi2.0-0 -d libuuid1 -d libsecret-1-0 --deb-recommends libappindicator3-1 --deb-compression xz --architecture amd64 --after-install /tmp/t-BJVOj6/0-after-install --after-remove /tmp/t-BJVOj6/1-after-remove --description A ghost companion that tracks your game sessions
 Costume Companion: a ghost that wears the costume you choose, ... --version 0.0.0 --package /projects/sandbox/game-custom-companion/desktop/release/costume-companion-desktop_0.0.0_amd64.deb --name costume-companion-desktop --maintainer Maria Tsarouchi --vendor Maria Tsarouchi --url https://github.com/mariatsarouche/game-custom-companion --deb-priority optional --license MIT /projects/sandbox/game-custom-companion/desktop/release/linux-unpacked/=/opt/Costume Companion /projects/sandbox/game-custom-companion/desktop/build/icon.png=/usr/share/icons/hicolor/512x512/apps/costume-companion.png /tmp/t-BJVOj6/4-costume-companion.desktop=/usr/share/applications/costume-companion.desktop
ruby: error while loading shared libraries: libcrypt.so.1: cannot open shared object file: No such file or directory
  failedTask=build stackTrace=Error: /root/.cache/electron-builder/fpm@2.1.4/fpm-1.17.0-ruby-3.4.3-linux-amd64-1nk0v/fpm process failed 127
```

The report's claim is confirmed: the bundled fpm's Ruby needs libcrypt.so.1, absent in this Amazon Linux 2023 sandbox. Side effect, not done by me: electron-builder deleted the earlier .deb in release/ (built by the builder at 22:27) at the start of this run; `ls` after the failure showed only builder-debug.yml and linux-unpacked.

### 5c. The .deb with the gem fpm

```
export GEM_HOME=/projects/sandbox/.gems GEM_PATH=/projects/sandbox/.gems PATH=/projects/sandbox/.gems/bin:$PATH
which fpm -> /projects/sandbox/.gems/bin/fpm      fpm --version -> 1.18.0
USE_SYSTEM_FPM=true npm run dist     -> DIST_EXIT=0, real 1m17s (last line: building target=deb arch=x64 file=release/costume-companion-desktop_0.0.0_amd64.deb)
-rw-r--r--. 1 root 64321 100828076 Dec  1 22:32 costume-companion-desktop_0.0.0_amd64.deb
sha256 577700495b18e092d6e3ba01613964909a82e8b86a74a4a84b8409e7790299b0
```

Size 100,828,076 bytes equals the report. The sha256 differs from the report's (f28e3127...); I did not investigate why (a rebuild of the same tree, I expect file times, but I did not check). Nothing in the report depends on the hash.

### 5d. Contents, from a scratch folder (`/projects/sandbox/v05-scratch/deb`, `ar t`, `ar x`, `tar -xf`)

`ar t`: `debian-binary control.tar.xz data.tar.xz`. control:

```
Package: costume-companion-desktop
Version: 0.0.0
License: MIT
Vendor: Maria Tsarouchi
Architecture: amd64
Maintainer: Maria Tsarouchi
Installed-Size: 280687
Depends: libgtk-3-0, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0, libuuid1, libsecret-1-0
Recommends: libappindicator3-1
Section: default
Priority: optional
Homepage: https://github.com/mariatsarouche/game-custom-companion
Description: A ghost companion that tracks your game sessions
  Costume Companion: a ghost that wears the costume you choose, tracks your game sessions and reminds you to take a break.
```

Package, Version, License, Maintainer, Installed-Size and Depends equal the report's block. Not in the report: `Vendor`, `Recommends: libappindicator3-1`, `Section: default`, `Homepage`. None is a problem (Recommends is not a hard dependency).

postinst (full text read): `update-alternatives --install /usr/bin/costume-companion ... '/opt/Costume Companion/costume-companion'` with an `ln -sf` fallback; then `if ! { [[ -L /proc/self/ns/user ]] && unshare --user true; }; then chmod 4755 chrome-sandbox ...; else chmod 0755 ...`; `update-mime-database`, `update-desktop-database`; then, only if `apparmor_status --enabled` works, it copies `/opt/Costume Companion/resources/apparmor-profile` to `/etc/apparmor.d/costume-companion` after a `apparmor_parser --skip-kernel-load --debug` dry run, and loads it with `apparmor_parser --replace --write-cache --skip-read-cache` unless in a chroot; if the dry run fails it prints "Skipping the installation of the AppArmor profile...". postrm: `update-alternatives --remove` (else `rm -f /usr/bin/costume-companion`), and if /etc/apparmor.d/costume-companion exists it unloads (`apparmor_parser --remove`) and deletes it. This matches the report's description.

The profile shipped in resources/ (`cat`):

```
abi <abi/4.0>,
include <tunables/global>

profile "costume-companion" "/opt/Costume Companion/costume-companion" flags=(unconfined) {
  userns,

  # Site-specific additions and overrides. See local/README for details.
  include if exists <local/costume-companion>
}
```

Desktop entry (`usr/share/applications/costume-companion.desktop`):

```
[Desktop Entry]
Name=Costume Companion
Exec="/opt/Costume Companion/costume-companion" %U
Terminal=false
Type=Application
Icon=costume-companion
StartupWMClass=costume-companion
Comment=Costume Companion: a ghost that wears the costume you choose, tracks your game sessions and reminds you to take a break.
Categories=Utility;
```

Equal to the report's entry plus a `Comment=` line the report left out. Icon path: `usr/share/icons/hicolor/512x512/apps/costume-companion.png` (22,046 bytes), the only file under hicolor.

### 5e. The claim "no productName in the packaged package.json, so the app shares ~/.config/costume-companion-desktop with the dev app"

Extracted from a scratch folder (`cd /projects/sandbox/v05-scratch/asar && npx --yes @electron/asar extract-file <app.asar from the deb> package.json`; `git status` in the repo afterwards printed nothing). Content:

```
{
  "name": "costume-companion-desktop",
  "version": "0.0.0",
  "private": true,
  "description": "Costume Companion desktop app (Electron)",
  "author": "Costume Companion",
  "license": "MIT",
  "main": "main.cjs",
  "desktopName": "costume-companion.desktop",
  "homepage": "https://github.com/mariatsarouche/game-custom-companion"
}
```

`grep -n "productName\|\"name\"" asar/package.json` found only line 2 (`"name": "costume-companion-desktop"`). No productName. Electron derives the app name, and so the userData folder, from package.json `productName`, else `name`. The dev app (`electron .` in desktop/) reads the same `name`, and `grep -n "setName\|userData\|getName" main.cjs lib/appPath.cjs` found no override. So the claim is correct by this reasoning. I could not run the app to show the folder. Step E/F will show it (the Library carries over).

## 6. Check (b, end): ignore rule and tree state

```
$ git check-ignore -v desktop/release desktop/release/costume-companion-desktop_0.0.0_amd64.deb desktop/app desktop/node_modules
.gitignore:157:desktop/release	desktop/release
.gitignore:157:desktop/release	desktop/release/costume-companion-desktop_0.0.0_amd64.deb
.gitignore:156:desktop/app	desktop/app
.gitignore:158:desktop/node_modules	desktop/node_modules
$ git status --short | wc -l   (after all builds and the mutation runs)
0
```

## 7. Check (c): the icon in the .deb

`cmp usr/share/icons/hicolor/512x512/apps/costume-companion.png /projects/sandbox/game-custom-companion/desktop/build/icon.png` printed nothing; the shell echoed `ICON_CMP_SAME`. `git ls-files desktop/build` = `desktop/build/icon.png`; `file` reports `PNG image data, 512 x 512, 8-bit/color RGBA`; the file was committed in 75f8833 (`git log --oneline -2 -- desktop/build/icon.png`). So the deb icon is the committed icon, not a generated one.

## 8. Check (d): config test and mutants

`desktop/lib/package.config.test.mjs` has 5 tests (names, deb target and output folders, the file list without `.mjs` or node_modules, default asar with no runtime dependency, the 512 x 512 icon). They ran inside `npm run verify` (1260 passed).

`bash docs/handoff/mut/run-all.sh package-build` (raw, colour removed, exit 0):

```
copy: /tmp/mut-copy.tTxmrt (no .git; the real tree is /projects/sandbox/game-custom-companion)
=== desktop/package.json  <-  package-build.json (tests: desktop/lib/package.config.test.mjs)
baseline (unmutated): 5 passed (5)
#1 K1 tests packaged (lib/**/*): KILLED | 1 failed | 4 passed (5) | skipped 0
#2 K2 page not packaged: KILLED | 1 failed | 4 passed (5) | skipped 0
#3 K3 preload not packaged: KILLED | 1 failed | 4 passed (5) | skipped 0
#4 K4 output folder changed: KILLED | 1 failed | 4 passed (5) | skipped 0
#5 K5 icon path changed: KILLED | 1 failed | 4 passed (5) | skipped 0
#6 K6 target AppImage: KILLED | 1 failed | 4 passed (5) | skipped 0
#7 K7 product name changed: KILLED | 1 failed | 4 passed (5) | skipped 0
#8 K8 desktopName removed: KILLED | 1 failed | 4 passed (5) | skipped 0
#9 K9 syncDesktopName off: KILLED | 1 failed | 4 passed (5) | skipped 0
#10 K10 asar turned off: KILLED | 1 failed | 4 passed (5) | skipped 0
#11 K11 a runtime dependency added: KILLED | 1 failed | 4 passed (5) | skipped 0
#12 K12 maintainer empty: KILLED | 1 failed | 4 passed (5) | skipped 0
#13 K13 licence removed: KILLED | 1 failed | 4 passed (5) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=13 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

13 of 13 killed, skipped 0, as the report says. (The fingerprint is the sha256 of empty input: the real tree was clean before and after.)

My 5 own mutants on desktop/package.json, run once, one at a time, via `bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs desktop/package.json desktop/lib/package.config.test.mjs /projects/sandbox/v05-scratch/own-spec.json` (spec file outside the repo):

```
baseline (unmutated): 5 passed (5)
#1 V1 main.cjs not packaged: KILLED | 1 failed | 4 passed (5) | skipped 0
#2 V2 package.json not packaged: KILLED | 1 failed | 4 passed (5) | skipped 0
#3 V3 category Game: KILLED | 1 failed | 4 passed (5) | skipped 0
#4 V4 dist script publishes (--publish always): KILLED | 1 failed | 4 passed (5) | skipped 0
#5 V5 electron range ^45.5.0 -> ^44.0.0: SURVIVED | 5 passed (5) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=5 survived=1
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

V5 survives: the test pins which devDependencies exist, not their versions. I accept this (rule 9, not a Task 5 requirement). Version changes are caught by the dependency rule: `desktop/package.json` and `desktop/package-lock.json` diffs (section 4) show no change, and the lock file would also change. Not a REDO.

## 9. Check (e): risks for steps E and F that the sandbox cannot show

None of these were run here (no GTK, no display, no dpkg). They are for the user's manual steps and are not failures of Task 5.

1. **app:// handler inside app.asar.** main.cjs imports `fs` from `node:fs/promises` (line 6 and the handler at lines 161 to 168 of main.cjs: `grep -n "protocol\.\|net\.fetch\|fs\." main.cjs` gave `161:    protocol.handle('app', async (request) => {`, `166:        const info = await fs.stat(file);`, `168:        return await net.fetch(pathToFileURL(file).toString());`). APP_DIR is `path.join(__dirname, 'app')` (line 14), so in the package it is `.../app.asar/app`. Electron patches `fs` (including the promises API) for asar paths, and the Electron release notes for PR 55438 (https://releases.electronjs.org/pr/55438) say a `file:` fetch builds an asar loader factory, which suggests `net.fetch` reads asar paths. That is why I expect it to work, but it is not proven. A 404 or blank window in E would show it; the report's fallback `"asar": false` is a one-line change (it would be a config change the user approves first, and its mutant K10 shows the test pins the default).
2. **chrome-sandbox on Linux Mint.** postinst chooses setuid (4755) only if `unshare --user true` fails when run as root. On Mint 22 (Ubuntu 24.04 base) unprivileged user namespaces may be restricted by AppArmor even though root's `unshare` succeeds. Then postinst picks 0755 and the app relies on the AppArmor profile (`userns`, unconfined) being installed. The profile's dry run needs AppArmor 4 (`abi/4.0`); Mint 21 (22.04 base) skips it, and there the restriction does not exist. If the installed app aborts with a sandbox message, the fix is on the user's side (`sudo chmod 4755 "/opt/Costume Companion/chrome-sandbox"` or check `apparmor_status`) and the exact message should be sent back. Note that the dev script runs with `--no-sandbox` (design: "on; --no-sandbox only in the dev script") and the packaged app does not, so E and F are the first run of the app with the sandbox on a real desktop.
3. **AppArmor profile.** The profile loads only if `apparmor_status --enabled` succeeds and the dry run passes. Its `unconfined` flag means it grants userns and confines nothing else. The postrm unloads and deletes it. Risk: low, and the uninstall path in the report matches the scripts I read.
4. **Single-instance lock shared with the dev app.** main.cjs calls `app.requestSingleInstanceLock()` at line 152 and registers `second-instance` at line 155. The lock lives in the userData folder, which both apps share (5e), so a running `npm run dev` makes the installed app quit at once and show the dev window instead (the report warns about this: "Quit any running copy first"). Expected behaviour, not a bug.
5. **Maintainer without email.** control has `Maintainer: Maria Tsarouchi`. dpkg treats the field as free text and I know of no reason `apt install ./file.deb` refuses it, but I could not run dpkg or lintian here, so I cannot show it. If apt prints a warning or refuses, the fix is a one-line config change (`Name <email>`); that is the user's call (a public email in a public repo).
6. **desktopName and StartupWMClass.** The desktop file has `StartupWMClass=costume-companion` (the executable name), and package.json has `desktopName: costume-companion.desktop` with `syncDesktopName: true`. These agree. Whether Cinnamon on Mint links the running window to the menu entry and shows the ghost icon in the panel is exactly F item 3; I cannot show it here.
7. **Other.** `Depends` lists libgtk-3-0 and libatspi2.0-0, which on Ubuntu 24.04 based systems are provided by the t64 packages (`Provides` satisfies the dependency; not tested here). `Recommends: libappindicator3-1` is harmless (no tray in this app). `Section: default` is cosmetic.

## 10. Check (f): the time box (5c)

`grep -n "D25" -A25 docs/handoff/decisions.md` (this turn) shows D25 at line 124 and its text through line 135, among it: "Task 5 (packaging, 1-hour cap; started 22:15 UTC, built by 22:27)" (line 124) and "so the manual steps E and F decide." (line 135). `grep -n "Task 5\|^- \[.\] 5" -A30 .kiro/specs/desktop-electron/tasks.md` shows task 5c at line 134: "Stop after one hour. Record the outcome in docs/handoff/decisions.md." The outcome is recorded: 12 minutes, inside the hour. Also recorded in D25: the sandbox-only fpm workaround, the metadata choices and "No dependency added or changed."

R9 (requirements.md lines 148 to 158 from `grep -n "R9"`): R9.1 (`--dir` first, then optionally a .deb, configured in desktop/package.json, output git-ignored, exception recorded in decisions.md) is met by sections 4 to 6 and D25. R9.2 (installed app starts from the menu and behaves as R2 to R7) is manual (F), not decided here.

## 11. Report against reality

| Claim in the report | My result |
|---|---|
| package.json: only `build`, `license`, `homepage`, `desktopName` added; lock unchanged | confirmed (section 4) |
| `--dir` build exit 0, about 4.6 s, 275 MB, asar 555 KB, asar listing with no tests/node_modules | confirmed (4.99 s, 275M, 555,778 bytes, listing identical) |
| bundled fpm fails for libcrypt.so.1 | confirmed, exit 127 |
| .deb built with USE_SYSTEM_FPM=true and gem fpm: 100,828,076 bytes | confirmed (sha256 differs, see 5c) |
| control block, desktop entry, icon path | confirmed; the report omits Vendor, Recommends, Homepage, Section and `Comment=` (harmless) |
| postinst/postrm behaviour | confirmed from the scripts |
| no productName, so shared userData with dev | confirmed from the extracted package.json; not run |
| release/ git-ignored | confirmed, `.gitignore:157:desktop/release` |
| 13 mutants killed, skipped 0 | confirmed |
| web dist byte-identical to f7223bb | confirmed (diff -r empty, cmp same for all 8 files) |
| 1260 tests | confirmed in my own verify run |

## 12. Decision

**APPROVE.** The config, the `--dir` build, the .deb build (with the sandbox-only fpm workaround) and the time-box record (D25) are verified against the real code and my own builds. No dependency or security setting changed, no file outside the allowed list was touched by Task 5, and the web dist equals the build of f7223bb.

This approval does NOT cover steps E and F. They are the user's manual STOP steps and remain open: E (the unpacked app starts, `./release/linux-unpacked/costume-companion`) and F (`npm run dist`, `sudo apt install ./release/...deb`, start from the menu, behaviour as Task 4, panel icon). Task 6 starts only after the user reports E and F. The points in section 9 (asar and `net.fetch`, the sandbox/AppArmor behaviour on Mint, the maintainer without email, the panel icon) are what to watch there. On Mint `npm run dist` should work without `USE_SYSTEM_FPM`, as the report says (libcrypt.so.1 is a base-system library there); I could not confirm that here.
