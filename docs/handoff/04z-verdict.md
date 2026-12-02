# Verdict 04z: APPROVE (Task 4a to 4c as a whole at HEAD, plus item 5 zod jitless)

**Work commit under test:** 8888b80 `feat(desktop): task 4z zod jitless in the desktop entry (no eval probe under the strict CSP)`
**Report commit:** 05ff378 `docs(handoff): report 04z` (HEAD of electron when I checked; both from `git log`)
**Earlier Task 4 commits (from `git log --oneline 434ad88..HEAD`):** 19c5196 (4a, 4b), b3bb4aa (4c), 52ad1ab (04b redo), c2e4c61 (04x), e97ece9 (04y), d80132c (wording, option B), e3573c9 (baseline file); merge fa261fd.
**Baseline:** merge fa261fd, main tip f7223bb (decisions.md D19, VERIFIER.md rule 13).

**Scope of this APPROVE.** It covers Task 4a to 4c and item 5 (zod jitless) only. It does **not** cover:
- **Item 6 (no tier sound):** still open with the user. The report changed nothing, by design. My judgement of the investigation is in section C; two of its conclusions need correcting before a fix is chosen.
- **4d:** the user's manual step. I record the results as the report gives them and verified none of them (a 4d table is in the report; check 2, the fake source, was not reported).
- **4e:** not started, and must not start until item 6 is resolved or the user says skip.

I edited nothing except this file. All drafts and copies are under /projects/sandbox/vf04z (outside the repo). One slip to disclose: one of my shell lines contained `rm -rf /dev/null` by mistake (outside the repo, not inside it). I checked afterwards: `ls -la /dev/null` still shows the character device and writing to it works. Nothing in the repo was removed.

## Open question for the user (not a blocker)

The builder added one `run` line to docs/handoff/mut/run-all.sh (commit 8888b80, shown below in section D). D20 says "No more code changes to the mutation scripts". Read literally, a new line in run-all.sh is a change to a mutation script, so **it needs the user's word**; the intent of D20 (no change in how the scripts work, runs only in a copy) is probably met, because the line only registers a spec in the list, and the builder disclosed it and offered to revert. Without the line, `run-all.sh` with no filter would not run zodJitless.json (I ran that spec by filter, and with the line it also ran in the full run). I accept it for this APPROVE and ask the user to confirm or to say "revert".

## Raw `npm run verify` (complete output, colour codes removed; the single progress-dots line of the test run is collapsed by me, nothing else)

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

(progress-dots line collapsed by me, 1229 characters)

 Test Files  85 passed (85)
      Tests  1229 passed (1229)
   Start at  15:03:51
   Duration  31.70s (tests 87%, import 9%, transform 2%, worker 1%)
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
05ff378 docs(handoff): report 04z
8888b80 feat(desktop): task 4z zod jitless in the desktop entry (no eval probe under the strict CSP)
e3573c9 docs(handoff): baseline fa261fd, 4d commands updated
d80132c docs(handoff): mutation scripts, correct the signal and interruption wording (option B)
fa261fd Merge branch 'main' into electron
```

VERIFY_EXIT=0. The status sections are empty because I ran it on the clean committed tree (HEAD 05ff378). Tests: 85 files, 1229 tests. Baseline fa261fd is 1225, so +4 (zodJitless 2, zodEvalProbe 1, entry order 1) as the report says.

## A. Baseline claim (a): fa261fd has 1225 tests

`git archive fa261fd` into /projects/sandbox/vf04z/fa261fd (outside the repo), node_modules linked, `npx vitest run --reporter=dot` there:

```
 RUN  v5.1.0 /projects/sandbox/vf04z/fa261fd
(dots line collapsed by me)
 Test Files  83 passed (83)
      Tests  1225 passed (1225)
   Start at  15:04:42
   Duration  32.08s (tests 83%, import 9%, transform 7%, worker 1%)
```

Confirmed: 1225 tests in 83 files.

## B. Item 5 (zod jitless)

### B1. What zod does (grep -n and sed -n run this turn; zod 4.6.7)

```
node_modules/zod/v4/core/util.js:218:export const allowsEval = /* @__PURE__*/ cached(() => {
node_modules/zod/v4/core/util.js:219:    // Skip the probe under `jitless`: strict CSPs report the caught `new Function` as a `securitypolicyviolation` even though the throw is swallowed.
node_modules/zod/v4/core/util.js:220:    if (globalConfig.jitless) {
node_modules/zod/v4/core/schemas.js:1194:    const jit = !core.globalConfig.jitless;
node_modules/zod/v4/core/schemas.js:1195:    const allowsEval = util.allowsEval;
node_modules/zod/v4/core/schemas.js:1196:    const fastEnabled = jit && allowsEval.value; // && !def.catchall;
node_modules/zod/v4/core/schemas.js:1211:        if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
node_modules/zod/v4/core/doc.js:35:        const factory = new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {\n${content.join("\n")}\n};`);
node_modules/zod/v4/core/compile.js:184:        const factory = new F(...constantNames, factoryCode);
node_modules/zod/v4/core/core.js:137:export function config(newConfig) {
```

Reading: the probe `allowsEval` is lazy and cached (util.js:218). `jit` is false when `jitless` is set (schemas.js:1194), and `fastEnabled = jit && allowsEval.value` (schemas.js:1196) short-circuits, so `.value` is never read and the probe never runs. The compiled parsers (doc.js:35) are only reached when `fastEnabled` (schemas.js:1211). `compile.js:184` is a second `new Function` site; it belongs to zod's separate opt-in compile API, which no file under src imports (grep for `from 'zod` in src, non-test files: only src/adapters/desktop/zodJitless.ts:1, src/core/persistence.ts:1, src/core/themes.ts:1, all the plain `zod` entry). The config lives in `globalThis.__zod_globalConfig` (core.js, the `config` function at line 137 does `Object.assign(globalConfig, newConfig)`), so one `config({ jitless: true })` call applies to every zod instance in the page.

### B2. Source: the config runs before any schema is built (ESM order)

```
$ grep -n "" src/app/main.desktop.tsx | sed -n 1,11p
1:// First import: turns off zod's eval probe before any schema exists, so the strict CSP reports nothing (see the module).
2:import '../adapters/desktop/zodJitless';
3:import { StrictMode } from 'react';
...
10:import { App } from '../ui/App';
11:import { buildDesktopApp } from './buildDesktopApp';
```

`src/adapters/desktop/zodJitless.ts` is `import { config } from 'zod';` plus comments plus `config({ jitless: true });` (printed in full with `cat` this turn). ES modules evaluate imports in order, depth first, so the first import (line 2) is fully evaluated, including its `config` call, before `../ui/App` (line 10) and `./buildDesktopApp` (line 11), which pull in src/core/persistence.ts and src/core/themes.ts and build their object schemas at module load. `import '../index.css'` and react do not build zod schemas. The test src/app/buildDesktopApp.test.ts requires the first `import` line of the entry to be exactly `import '../adapters/desktop/zodJitless';` and that it occurs once (`grep -n zodJitless src/app/buildDesktopApp.test.ts` this turn: line 113 `expect(imports[0]).toBe("import '../adapters/desktop/zodJitless';");`, line 114 the count of 1). The full mutation run (section E) kills the three entry mutants for it (import removed, moved after react, moved after buildDesktopApp): mainDesktopEntry.json 21 of 21 killed.

### B3. Built bundle: the config runs before any schema (commands and output)

`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` in desktop/ (exit 0, "added 283 packages"), then `npm run build:page` (exit 0):

```
desktop/app/index.desktop.html               0.77 kB │ gzip:   0.43 kB
desktop/app/assets/tier1-Czy9piEz.mp3       24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3       40.94 kB
desktop/app/assets/desktop-B_NBT_ux.css     10.66 kB │ gzip:   2.79 kB
desktop/app/assets/desktop-BugeKSVt.js     406.57 kB │ gzip: 135.33 kB
PAGE_EXIT=0
```

```
$ grep -bo 'jitless' desktop/app/assets/desktop-BugeKSVt.js
2625:jitless          (zod's probe: `if(Ue.jitless||...)return!1;try{return Function(``),!0}catch{return!1}`)
37320:jitless         (zod object schema init: `l=!Ue.jitless,u=l&&ee.value`)
37439:jitless
86361:jitless         (our call: `...function Ks(e,t){return pa(e,t)}We({jitless:!0});var qs=e((e=>{var`)
$ grep -bo 'schemaVersion:' desktop/app/assets/desktop-BugeKSVt.js
351013:schemaVersion:   (persistence.ts, first app schema)   351207, 351399
```

The call at byte 86361 comes before the first app schema at 351013. Byte offsets are not proof of run order by themselves (definitions can be early and instances late), so I also **ran the real built bundle** in Node with a recording proxy on `Function` (stubs for window, document and localStorage; script in /projects/sandbox/vf04z/bundle/run.mjs) and a control copy with only the config call cut out (`sed 's/We({jitless:!0});//'`; `cmp` says they differ at byte 86358):

```
real.mjs Function calls: [] total 0
nojit.mjs Function calls: [["call",[""]]] total 1
```

With the call, the bundle makes no `Function` call at load. Without it, the probe `Function('')` is made. That is the Issues-panel entry, and it proves the order in the built output, not only in the source. (Limit: Node, not Electron. It covers module-load schema construction; the sandbox has no GTK so Electron cannot start here.)

### B4. The two tests and the process isolation

zodJitless.test.ts (grep -n): the Function proxy is set in `beforeEach` (lines 22 to 31); test 1 (lines 39 to 49) imports `./zodJitless` and then zod dynamically, parses a nested object three times and rejects bad input, and requires `zodCalls()` to be empty (line 48); test 2 (lines 51 to 66) loads the real packs through `loadPacks` and round-trips `parseSavedData`, with the same assertion at line 65. zodEvalProbe.test.ts (lines 30 to 37): without the module it requires `config().jitless` not true (line 33) and a recorded `Function('')` (line 36). `zodCalls()` matches the exact probe (`Function('')`, one empty-string argument) and any compiled parser source (`return function (`), lines 12 to 18.

Together, then separately (raw):

```
### vitest run src/adapters/desktop/zodJitless.test.ts
 ✓ src/adapters/desktop/zodJitless.test.ts (2 tests) 94ms
      Tests  2 passed (2)
### vitest run src/adapters/desktop/zodEvalProbe.test.ts
 ✓ src/adapters/desktop/zodEvalProbe.test.ts (1 test) 36ms
      Tests  1 passed (1)
### vitest run src/adapters/desktop/zodJitless.test.ts src/adapters/desktop/zodEvalProbe.test.ts
 ✓ src/adapters/desktop/zodEvalProbe.test.ts (1 test) 50ms
 ✓ src/adapters/desktop/zodJitless.test.ts (2 tests) 106ms
      Tests  3 passed (3)
### vitest run src/adapters/desktop/zodEvalProbe.test.ts src/adapters/desktop/zodJitless.test.ts   (order swapped)
      Tests  3 passed (3)
```

Proof that the files really run in separate processes, with the repo's own vitest config (no pool or isolate setting in vite.config.ts; `grep -n "pool\|isolate"` printed nothing). In a copy of HEAD outside the repo I added three throw-away test files that print `process.pid` and zod's global config; file c imports `./zodJitless` first:

```
PIDPROBE a pid=172 zodcfg=null
PIDPROBE b pid=178 zodcfg=null
PIDPROBE c pid=171 zodcfg={"jitless":true}
```

Three files, three processes, and the `jitless` setting of file c is not visible in a and b. Further, with `--no-isolate --maxWorkers=1 --fileParallelism=false` (forcing a shared process) the control **fails loudly** at its own assertion (zodEvalProbe.test.ts:33, `expected true not to be true`). So if the isolation ever broke, the control would fail instead of passing silently. Judgement: the two tests do what the report says. One residual: test 1 and test 2 of zodJitless.test.ts share a process, but both import `./zodJitless` before using zod, and `beforeEach` re-arms the recorder, so the order is irrelevant.

Mutant that removes the config call, by the required command:

```
$ bash docs/handoff/mut/run-all.sh zodJitless
copy: /tmp/mut-copy.oK79i5 (no .git; the real tree is /projects/sandbox/game-custom-companion)
=== src/adapters/desktop/zodJitless.ts  <-  zodJitless.json (tests: src/adapters/desktop/zodJitless.test.ts)
baseline (unmutated): 2 passed (2)
#1 J1 config call removed: KILLED | 2 failed (2) | skipped 0
#2 J2 jitless false: KILLED | 2 failed (2) | skipped 0
#3 J3 config without the option: KILLED | 2 failed (2) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=3 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
RUN_EXIT=0
```

### B5. CSP unchanged, no unsafe-eval, web entry does not import it, web dist identical

```
$ git diff 434ad88 HEAD -- index.desktop.html | wc -l
0
$ grep -n "unsafe-eval" index.desktop.html desktop/app/index.desktop.html ; echo exit $?
(no output)  exit 1
$ grep -n "Content-Security-Policy" -A1 index.desktop.html
7:      http-equiv="Content-Security-Policy"
8:      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
$ grep -rn "zodJitless" src --include=*.ts --include=*.tsx | grep -v "\.test\."
src/app/main.desktop.tsx:2:import '../adapters/desktop/zodJitless';
$ grep -rn "zodJitless" src/app/main.web.tsx src/app/buildWebApp.ts index.web.html ; echo exit $?
(no output)  exit 1
$ grep -c "zodJitless" dist/assets/web-NCNKVmGp.js
0
```

(The whole CSP is unchanged since 434ad88; the empty diff above is the evidence.)

```
$ npm run build:web            (repo, HEAD)   -> WEB_EXIT=0
✓ 175 modules transformed.
dist/index.web.html                   0.46 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-B_NBT_ux.css         10.66 kB
dist/assets/web-NCNKVmGp.js         406.12 kB
$ npm run build:web            (f7223bb copy) -> BASE_EXIT=0   (the same 175 modules and the same six lines and sizes)
$ diff -r /projects/sandbox/vf04z/f7223bb/dist dist ; echo DIFF_EXIT=$?
DIFF_EXIT=0
$ cmp on every file (./assets/accessory-DzW8Wsni.svg, tier1-Czy9piEz.mp3, tier2-CPcwRXXW.mp3, web-B_NBT_ux.css, web-NCNKVmGp.js, ./favicon.svg, ./icons.svg, ./index.web.html)
same ./assets/accessory-DzW8Wsni.svg   same ./assets/tier1-Czy9piEz.mp3   same ./assets/tier2-CPcwRXXW.mp3
same ./assets/web-B_NBT_ux.css         same ./assets/web-NCNKVmGp.js      same ./favicon.svg
same ./icons.svg                       same ./index.web.html
```

(cmp printed nothing for each file; "same" is my echo after a zero exit.)

Desktop page, rule 14:

```
$ grep -n 'src=\|href=' desktop/app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-BugeKSVt.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-B_NBT_ux.css">
$ grep -nE '(src|href)="(/|https?:|//)' desktop/app/index.desktop.html ; echo exit $?
(no output)  exit 1
```

All paths are relative, no absolute path and no remote URL.

## C. Item 6: the investigation (nothing was changed; I judge the investigation itself)

The user's follow-up (same four questions: MIME type, CSP, how sounds load, audio unlock; "investigate before changing anything"; "do not start 4e until item 6 is resolved or I say skip") is covered by the report and by this section. I implemented nothing and started nothing.

### C1. Each factual claim against the code (all from grep -n / sed -n this turn)

| Claim in the report | Result | Evidence |
|---|---|---|
| Handler sets no MIME type; it returns `net.fetch(file URL)` | Confirmed | desktop/main.cjs:149 `protocol.handle('app', ...)`, :156 `return await net.fetch(pathToFileURL(file).toString());` and no Content-Type anywhere in main.cjs (grep for `mime\|Content-Type` printed nothing). The value (`audio/mpeg`) is **not verifiable here**; the report says so too. It does not matter for the decode path (bytes only). |
| Scheme is registered with fetch support | Confirmed | main.cjs:21-22 `registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])` |
| CSP `media-src` and `connect-src` are `'self' data: blob:` and `'self'` covers app: | Confirmed by text | index.desktop.html:8 (printed above). The page itself is loaded from `app://companion/...` (`START_URL`, main.cjs:15), and `script-src 'self'` already lets the page load its own bundle from that origin, so `'self'` matches that origin. |
| Sounds are `fetch` + `decodeAudioData`, no `<audio>` | Confirmed | browserAudio.ts:27-30 (`async fetchBytes(url) { const response = await deps.fetch(url); if (!response.ok) throw new Error(`HTTP ...`); return response.arrayBuffer(); }`); webSoundPlayer.ts:58 `loading = opts.audio.fetchBytes(url).then((bytes) => c.decodeAudioData(bytes));` The sound URL is `new URL(`tier1-Czy9piEz.mp3`,import.meta.url).href` in the desktop bundle (grep -o on desktop-BugeKSVt.js) and vite.config.ts:10 has `base: './'`, so it resolves against the script URL (`app://companion/assets/`) to a file that exists (desktop/app/assets/tier1-Czy9piEz.mp3, 24.63 kB). The mapping is fine. |
| A failed fetch or decode is invisible on the desktop | Confirmed | webSoundPlayer.ts:46-51 `warn()` appends a `SOUND_FAILED` Warning through `onWarning` into the log store (buildDesktopApp.ts:107-109); `log` appears in App.tsx only at :32, :38 and :95 (grep `log\b`), and :95 is `<DemoCard ... log={log} ...>` inside `{demo !== undefined && (` (:93); the desktop passes `demoControls: false` (buildDesktopApp.ts:121). |
| Unlock only on the first pointerdown or keydown | Confirmed | main.desktop.tsx:44-51 (the `unlock` function and two `{ once: true }` listeners), webSoundPlayer.ts:91-105 creates the context inside `unlock()` (:95), and :107 `if (!unlocked) return;` returns with no warning. |
| main.cjs sets no autoplayPolicy | Confirmed | `grep -n "autoplay" -ri desktop/*.cjs desktop/lib src` printed nothing; webPreferences are main.cjs:50-56 (preload, contextIsolation, nodeIntegration, sandbox, backgroundThrottling). |
| DemoCard is the only log view | Confirmed (see row 5) | |

So the **code facts are right**. Where I disagree is the ranking and two of the proposed checks.

### C2. Does "most likely cause: gesture-only unlock" follow? Not as stated

1. **The 4d procedure itself contains gestures.** "Max continuous 2 min" is an `<input>` in the page (src/ui/cards/GoalsCard.tsx:40-41), so setting it in the same app run is a pointerdown/keydown in the window, which runs `unlock` (main.desktop.tsx:45-49). The gesture-only theory therefore holds only if the user set the threshold in an earlier run, quit, and restarted without touching the page. The report asks about this only inside the failing branch of check B. **It should be the first question to the user:** "In the run where the tier toasts appeared, had you clicked or typed in the page window in that same run before the first reminder?" If yes, the unlock happened and the cause is elsewhere (fetch, decode, audio output, a hidden mute).
2. **Not considered: the mute switch.** The Notifications card has "Mute sound" (src/ui/cards/NotificationsCard.tsx:28-33, writes `notificationSettings.muted`), the default is `muted: false` (src/core/persistence.ts:99), and shell.ts:54 reads `{ enabled, muted }` and :76 `if (!muted) { ... platform.sound.playReminder(event.tier)`. A saved `muted: true` gives exactly "toasts and OS notifications work, no sound". The user should look at that checkbox. This is the cheapest check and is not in the report.
3. **The `warned` flag** (webSoundPlayer.ts:44 `let warned = false;`, :47-48 `if (warned) return; warned = true;`) shows only the first failure of the whole run, so a later, different failure is invisible; and two silent exits exist besides the locked one: `soundUrl` returns null when no character resolves (themeRuntime.ts:54-59, `if (resolved.character === null) return null;`) and :109 returns on a null URL with no warning. The pack has sounds only for tiers 1 and 2 (src/packs/character/coven/pack.json:13 `"sound": "snd/tier1.mp3"`, :17 `snd/tier2.mp3`; tier 0 has none), which is right for a tier 1 or 2 reminder.
4. **AudioContext creation timing.** The context is created inside `unlock()` (webSoundPlayer.ts:95), that is after the first gesture. The proposed fix (a) would create it before any gesture. That is fine only when Electron really runs with `no-user-gesture-required` (the documented default, as stated by a blog and an old cordova-electron issue that I found by search; I did not open Electron's own page. That issue also says the documented default did not hold in its Electron version, so I would not call (b) a pure no-op; this repo uses Electron ^45.5.0 per desktop/package.json). The fallback listeners then call `unlock()` again, which calls `ctx.resume()` again (webSoundPlayer.ts:100-104), so the combination is sound.
5. **Electron's permission handlers are not involved.** main.cjs:163-167 (`allowPermission = (permission) => permission === 'notifications'` for request and check handlers) only decides permission prompts. Web Audio playback has no permission. I could not run Electron here, so this rests on how Chromium works, not on a run.
6. Not an issue: `backgroundThrottling: false` (main.cjs:55) does not stop audio; tier mapping (the toast text shows a character resolves, and the sound is resolved the same way); OS notifications have no `silent` option (osNotifier.ts:68 `new notification(title, { body })`), so the Mint ping is the OS sound, as the report says.

### C3. The user's devtools checks A and B

- **Check A** (fetch the mp3 from the page, print status, content-type, length) is correct and discriminates the protocol handler, CSP `connect-src`, and the file name (this build: tier1-Czy9piEz.mp3 and tier2-CPcwRXXW.mp3 are in desktop/app/assets, listed above). Run it in the page's console, same origin. Fine.
- **Check B** (create an AudioContext in the console, fetch, decode, play) tests the fetch, decode, codec and the machine's audio output in one go. **But its claim "the console is not a page gesture" is wrong by default.** Chrome DevTools has a Console setting "Treat code evaluation as user action" that is on by default (devtoolstips.org, "Use user gesture restricted APIs in the Console"). With it on, B can print `state at create running` and play even if Electron's real policy would block a gesture-less start. So B cannot prove "Electron's autoplay is fine without a gesture". Fix: tell the user to clear that setting (Console, settings gear) before running B, or to run the check in the page's own code path (below).
- Missing, and it is the check that actually tests the report's main hypothesis (**check C**): start the app, do not touch the page, trigger a reminder; then restart, click once in the page window, trigger a reminder. Sound only after the click means the unlock theory is right. Also look at the Mute checkbox (check D).
- With B corrected, "A and B pass and you hear it, so the cause is the unlock" is still an argument by elimination; C is the direct test.

### C4. The proposed fix

- **(a) startup `unlockAudio()` plus fallback listeners.** Reasonable for a background tray-style app, and safe with the fallback in place. Do it only after C or D shows the cause, otherwise it may change nothing. It touches main.desktop.tsx (allowed file); note `unlocked = true` at startup also removes the silent-return, so failures then reach `warn`.
- **(b) explicit `autoplayPolicy: 'no-user-gesture-required'` in desktop/main.cjs webPreferences.** desktop/** is an allowed path, and autoplayPolicy is not one of the listed security settings (contextIsolation, nodeIntegration, sandbox, CSP, permissions, bridge), so by electron-branch.md it does not need the user's word for the security rule. It does change the main-config tests and mutants (window.config.test.mjs, main-config.json), and it is a window option, so I would still let the user choose. It has value as a pin, and (per section C2.4) possibly more.
- **(c) forward every Warning to `console.warn`, in main.desktop.tsx.** Good and needed whatever the cause, because the desktop has no other view of the log. Keep the change out of webSoundPlayer.ts: that file is under src/adapters/web, which the web entry imports, so any edit there changes the web dist and D17 says that needs the user's word. If the user wants every failure reported (not only the first, section C2.3), that is the file that would change, so it needs a separate yes.
- If B (corrected) or A fails, the report's plan to look at the protocol handler (main.cjs:149-160) is the right next step.

Conclusion on item 6: the investigation is accurate on the code, honest about what could not be run, and its proposed fix is sensible, but it ranks the cause with more confidence than the evidence gives and misses the Mute switch, the in-page gesture from the 4d procedure itself and the console's default user-action setting. The user should answer the gesture question and look at the Mute checkbox first. This does not block the APPROVE of 4a to 4c and item 5.

## D. Scope of the change (allowed files, unchanged files)

```
$ git show --stat --format='%h %s' 8888b80
8888b80 feat(desktop): task 4z zod jitless in the desktop entry (no eval probe under the strict CSP)
 docs/handoff/mut/README.md                   |  3 +-
 docs/handoff/mut/run-all.sh                  |  1 +
 docs/handoff/mut/specs/mainDesktopEntry.json | 15 +++++++
 docs/handoff/mut/specs/zodJitless.json       | 17 +++++++
 src/adapters/desktop/zodEvalProbe.test.ts    | 38 ++++++++++++++++
 src/adapters/desktop/zodJitless.test.ts      | 67 ++++++++++++++++++++++++++++
 src/adapters/desktop/zodJitless.ts           |  9 ++++
 src/app/buildDesktopApp.test.ts              |  7 +++
 src/app/main.desktop.tsx                     |  2 +
 9 files changed, 158 insertions(+), 1 deletion(-)
$ git show --stat --format='%h %s' 05ff378
05ff378 docs(handoff): report 04z
 docs/handoff/04z-report.md | 202 +++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 202 insertions(+)
```

Every path is allowed (docs/handoff/**, src/adapters/desktop/**, src/app/main.desktop.tsx; buildDesktopApp.test.ts is a test of the desktop composition). The `run-all.sh` change is the one line `+run src/adapters/desktop/zodJitless.ts src/adapters/desktop/zodJitless.test.ts zodJitless.json` (open question above). index.desktop.html, desktop/main.cjs, the preload and package files are not in the change, so no security setting, no CSP, no permission handler and no bridge changed. No dependency changed:

```
$ git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l
0
$ git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web
(no output)
$ grep -rnE "from ['\"]electron|require\(['\"]electron" src
src/adapters/desktop/noElectronImport.test.ts:33:      "import { app } from 'electron'",
src/adapters/desktop/noElectronImport.test.ts:34:      'import { app } from "electron"',
src/adapters/desktop/noElectronImport.test.ts:35:      "import electron from 'electron/main'",
src/adapters/desktop/noElectronImport.test.ts:37:      "const e = require('electron')",
src/adapters/desktop/noElectronImport.test.ts:39:      "export { app } from 'electron'",
src/adapters/desktop/noElectronImport.test.ts:45:      "import { x } from 'electron-store'",
```

The only matches are string fixtures inside the guard's own test (noElectronImport.test.ts); there is no electron import in any src source file. The root package.json and vercel.json are in the empty diff above, so they are unchanged since f7223bb. `git status --short` after all my runs printed nothing (clean tree).

## E. Full mutation run (e): `bash docs/handoff/mut/run-all.sh`, once, in a copy, no parallel run

Run in the foreground in one call (two earlier attempts were killed when my shell call returned, so their output is discarded and is not evidence; I ran only one run at a time). Per-spec result, raw lines from the output file (every mutant line also has `skipped 0`; 394 `KILLED` lines, none with a non-zero skipped count, and the only `?` in the file is in a mutant name, `#46 nav: target || instead of ??`, not in a Tests column):

```
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json
#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=33 survived=1
=== desktop/lib/validate.cjs  <-  validate.json
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
=== src/adapters/desktop/presence.ts  <-  presence.json
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
=== src/adapters/desktop/desktopProcessWatcher.ts  <-  desktopProcessWatcher.json
restore cmp exit=0 (0 = identical)
mutants=27 survived=0
=== src/adapters/desktop/osNotifier.ts  <-  osNotifier.json
#15 missing Notification not handled: SURVIVED | 21 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=26 survived=1
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json
restore cmp exit=0 (0 = identical)
mutants=41 survived=0
=== src/app/main.desktop.tsx  <-  mainDesktopEntry.json
restore cmp exit=0 (0 = identical)
mutants=21 survived=0
=== src/adapters/desktop/zodJitless.ts  <-  zodJitless.json
restore cmp exit=0 (0 = identical)
mutants=3 survived=0
=== desktop/lib/source.cjs  <-  source.json
#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=3
=== desktop/lib/appPath.cjs  <-  appPath.json
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
=== desktop/preload.cjs  <-  preload.json
restore cmp exit=0 (0 = identical)
mutants=19 survived=0
=== desktop/main.cjs  <-  main-config.json
restore cmp exit=0 (0 = identical)
mutants=38 survived=0
=== desktop/main.cjs  <-  main-behaviour.json
#15 window destroyed guard in poll removed: SURVIVED | 143 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=77 survived=1
=== index.desktop.html  <-  csp.json
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
=== desktop/package.json  <-  package-scripts.json
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
RUNALL_EXIT=0
```

Totals: 402 mutants (33+18+37+27+26+41+21+3+22+17+19+38+77+17+6), 394 killed, 8 survived. The README's expected list (docs/handoff/mut/README.md, "Expected survivors", read with sed -n this turn) has exactly 8 entries: parseProcesses #29, presence #34, source #10 #12 #13, osNotifier #15, appPath #7, main-behaviour #15. My 8 survivors are those 8, no more, no fewer, and each has the README's equivalence reasoning. No new survivor, so no test gap. `git status --short` is empty afterwards.

## F. What I did not verify

- Anything manual (all of 4d, the item 5 "no eval entry in the Issues panel" in Electron, the item 6 devtools checks). The report's own Chromium test (remote headless Chromium, nine-directive CSP: one `securitypolicyviolation` for `Function('')`) I could not repeat here; my Node run of the real bundle (B3) agrees with it on the mechanism.
- The MIME type the app:// handler returns for .mp3 (needs Electron).
- 4d check 2 (fake source): not reported by the user.

## Decision: APPROVE

Basis: verify exit 0 with 1229 tests (+4 over the 1225 I reproduced at fa261fd); web dist byte-identical to a real f7223bb build (diff -r and cmp on all 8 files); desktop page relative paths only; jitless runs before any schema in source order and in the built bundle (real bundle, with and without the call); the tests run in separate processes and the control fails loudly if they do not; the mutants are 3 of 3 and the full run has exactly the 8 expected survivors; CSP unchanged since 434ad88 with no `unsafe-eval`; the change touches only allowed files, no dependency, no web-entry file; no electron import in src.

**This APPROVE covers Task 4a to 4c and item 5 only.** Still open with the user: (1) item 6 (no tier sound), starting with whether a click happened in the run, the Mute checkbox and check B with the console's "treat code evaluation as user action" setting cleared; (2) the run-all.sh line (confirm or revert); (3) 4d check 2; (4) 4e, which waits for item 6 or "skip".
