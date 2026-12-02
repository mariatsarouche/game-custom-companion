# Report 03d: audit follow-ups (answers to the user after verdict 03c)

Branch: electron. Work commit: d7042f4 (feat(desktop): task 3d audit follow-ups). Previous verdict: 03c-verdict.md, APPROVE (17ed99d).
Step 3d (the manual run in a real Electron) is still pending and is yours. Nothing here ran in a real Electron.

## What you asked, and what I did

| Item | Result |
|---|---|
| 1a. Save the original verdict 01 | docs/handoff/01-verdict-original.md, from `git show 8afe5bf:docs/handoff/01-verdict.md`. `cmp` against the git object: exit 0. The current 01-verdict.md is kept. |
| 1b. Commit the audit text | docs/handoff/audit-01.md, the text between your markers, without the marker lines. |
| 1c. source.cjs PID regex test and mutation | New test in source.test.mjs: names `7x`, `x7`, `a1b`, `1.5`, `-1`, ` 3`, `self` and an empty name all HAVE comm files (and `7x`, `x7` have cmdline files too); only `42` is read. Mutation run below. |
| 1d. Verifier prompt requirements | Added as rules 10 to 16 of docs/handoff/VERIFIER.md, and the 03d verifier prompt requires them (see "Verifier prompt"). |
| 2. design.md: nine CSP directives | Done. I also updated two sentences for the other D13 changes (will-redirect and will-frame-navigate; 404 for anything that is not a regular file), so the design does not contradict the code. |
| 3. Does preload.cjs expose showWindow? | **No.** Grep below. Nothing to remove. main.cjs has its own `showWindow` function used for second-instance (that is the allowed one). |
| 4. Remove credits tracking | Done, see below. |

### 3. showWindow, raw

```
$ grep -n "showWindow" desktop/preload.cjs
(no output) exit=1
$ grep -n "exposeInMainWorld" desktop/preload.cjs
36:contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses });
$ grep -rn "showWindow" desktop src --include=*.cjs --include=*.ts --include=*.tsx --exclude-dir=node_modules | grep -v test
desktop/main.cjs:30:function showWindow() {
desktop/main.cjs:126:  app.on('second-instance', showWindow);
```

preload.test.mjs also asserts that the bridge has exactly one key, `subscribeProcesses`.

### 4. Credits removal

- .kiro/steering/electron-branch.md: the "Credits: ... reach 400" stop line deleted.
- docs/handoff/VERIFIER.md: rule 10 (credits) replaced by the new rules 10 to 16 (rule 16 says: no credits line in the verdict).
- docs/handoff/BUILDER.md rule 6: "credits used so far" dropped from the report contents.
- .kiro/specs/desktop-electron/tasks.md: the note "The report for every task records the credits used so far" deleted. You did not list this file; it said the opposite of your instruction.
- .kiro/specs/desktop-electron/design.md: "and the credit limit" removed from the stop list (same reason).
- docs/handoff/decisions.md: D5 now reads "Two REDOs on one task stop. (The credit stop at 400 credits was withdrawn on 2026-11-29...)"; the "Credits log" table is deleted; D15 records all of this.
- This report and the 03d verdict have no credits line. Old reports and verdicts are not rewritten (verdict files must not be edited).

## Audit status, problems 1 to 8 (audit-01.md, written at aa3373a)

| # | Problem | Status |
|---|---|---|
| 1 | Verifier independence is weak (the verifier is a sub-agent of the builder session; electron-verifier is not in the registry) | **Open.** I cannot fix it from here. The prompt is now stricter (rules 10 to 16), but a sub-agent called by the builder is still not a separate session. The only real fix is that you run the verifier yourself in a separate Kiro session with the electron-verifier agent. |
| 2 | Verdict 01 was overwritten and the replacement is weaker | **Fixed** as far as the repo allows: the original is saved as 01-verdict-original.md (cmp exit 0); D12 and VERIFIER.md rule 15 forbid overwriting; every verdict since was written after an existence check. The current 01-verdict.md stays as you asked. |
| 3 | Verdict 02 cites lines that do not exist | **Fixed for new verdicts** (rule 11: line numbers only from grep -n or sed -n run that turn). Verdict 02 itself stays as written (verdict files are not edited). |
| 4 | Verdicts 02 and 02b do not paste the raw npm run verify output | **Fixed for new verdicts** (rule 10: all sections, only the progress-dots line may be collapsed, and the verifier must say so). |
| 5 | Credits are unmonitored | **Decided:** credit tracking withdrawn (D15). |
| 6 | The source.cjs PID regex is not anchored in the tests | **Fixed:** new test and mutation loop; `^`, `$` and both removed are killed. |
| 7 | A mutation survivor was handled as a REDO | **Decided:** D10 (your ruling, wording as I wrote it). |
| 8 | Tests under desktop/lib are .mjs, neither type-checked nor linted | **Open.** Unchanged (documented decision in report 02; design says `lib/*.test.*`). Options if you want it closed: (a) add `.mjs` files to the ESLint config (an ESLint config change beyond "ignores only", needs your approval); (b) leave it. I recommend (b) until Task 6, because the tests run and are mutation-checked. |

## The source.cjs mutation loop

Method as before: backup with cp, one textual replacement that must occur exactly once, run the test file, restore with cp, compare with cmp.
`skipped 0` means vitest printed no "N skipped" summary. This is the first time source.cjs is mutated (the design names only three pure files).

22 mutants, 19 killed, 3 survived. The survivors are equivalent:

- #10 (the `if (comm === null && cmdline === null) return null;` skip removed): the entry becomes `{ comm: '', cmdline: '' }`, and
  parseProcesses drops an empty comm and an empty cmdline, so it adds no name. Same output.
- #12 and #13 (`comm ?? ''` and `cmdline ?? ''` removed): a null field reaches parseProcesses, which checks `typeof ... === 'string'` and
  treats anything else as empty (its tests "returns [] for empty and invalid input" and "skips a process with a missing cmdline field").
  Same output. The fallbacks are defensive and stay.

The first run also had #5 (`^\d+$` to `^\d*$`) surviving; I added the empty-name entry to the new test and it is killed now.
The audit's own mutant (`/^\d+$/` to `/\d+/`) is #3: killed.

```
#1 PID regex: no ^: KILLED | 1 failed | 17 passed (18) | skipped 0
#2 PID regex: no $: KILLED | 1 failed | 17 passed (18) | skipped 0
#3 PID regex: no ^ and no $ (audit mutant): KILLED | 1 failed | 17 passed (18) | skipped 0
#4 PID regex: \d to \w: KILLED | 2 failed | 16 passed (18) | skipped 0
#5 PID regex: + to *: KILLED | 1 failed | 17 passed (18) | skipped 0
#6 PID filter removed: KILLED | 2 failed | 16 passed (18) | skipped 0
#7 PID filter inverted: KILLED | 10 failed | 8 passed (18) | skipped 0
#8 fake env: empty allowed: KILLED | 1 failed | 17 passed (18) | skipped 0
#9 fake env: ignored: KILLED | 3 failed | 15 passed (18) | skipped 0
#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
#11 both-null skip uses ||: KILLED | 5 failed | 13 passed (18) | skipped 0
#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
#14 cap 64 to 128: KILLED | 1 failed | 17 passed (18) | skipped 0
#15 cap 64 to 32: KILLED | 1 failed | 17 passed (18) | skipped 0
#16 limiter: >= to >: KILLED | 2 failed | 16 passed (18) | skipped 0
#17 limiter: active not decremented: KILLED | 3 failed | 15 passed (18) | skipped 0
#18 readdir error not caught: KILLED | 1 failed | 17 passed (18) | skipped 0
#19 fake read error not caught: KILLED | 2 failed | 16 passed (18) | skipped 0
#20 readOrNull error not caught: KILLED | 6 failed | 12 passed (18) | skipped 0
#21 procDir ignored: KILLED | 1 failed | 17 passed (18) | skipped 0
#22 cmdline path wrong: KILLED | 2 failed | 16 passed (18) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=3
```

## Raw evidence

`git show --stat d7042f4`:

```
 .kiro/specs/desktop-electron/design.md |  16 ++---
 .kiro/specs/desktop-electron/tasks.md  |   1 -
 .kiro/steering/electron-branch.md      |   1 -
 desktop/lib/source.test.mjs            |  20 ++++++
 docs/handoff/01-verdict-original.md    | 108 +++++++++++++++++++++++++++++++++
 docs/handoff/BUILDER.md                |   2 +-
 docs/handoff/VERIFIER.md               |  20 +++++-
 docs/handoff/audit-01.md               |  87 ++++++++++++++++++++++++++
 docs/handoff/decisions.md              |  22 +++----
 9 files changed, 255 insertions(+), 22 deletions(-)
```

All paths are on the allowed list. No source file under desktop/ other than a test changed; no security setting changed. Root package.json and vercel.json unchanged.

`npm run verify` (complete output, colour codes removed; the one progress-dots line is collapsed, as marked). It ran before the commit,
so the status section lists the uncommitted work of this task. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M .kiro/specs/desktop-electron/design.md
 M .kiro/specs/desktop-electron/tasks.md
 M .kiro/steering/electron-branch.md
 M desktop/lib/source.test.mjs
 M docs/handoff/BUILDER.md
 M docs/handoff/VERIFIER.md
 M docs/handoff/decisions.md
?? docs/handoff/01-verdict-original.md
?? docs/handoff/audit-01.md
== git diff --stat ==
 .kiro/specs/desktop-electron/design.md | 16 +++++++++-------
 .kiro/specs/desktop-electron/tasks.md  |  1 -
 .kiro/steering/electron-branch.md      |  1 -
 desktop/lib/source.test.mjs            | 20 ++++++++++++++++++++
 docs/handoff/BUILDER.md                |  2 +-
 docs/handoff/VERIFIER.md               | 20 +++++++++++++++++++-
 docs/handoff/decisions.md              | 22 +++++++++++-----------
 7 files changed, 60 insertions(+), 22 deletions(-)
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==

(progress dots line omitted)

 Test Files  80 passed (80)
      Tests  1111 passed (1111)
   Start at  20:19:21
   Duration  33.29s (tests 87%, import 10%, transform 2%, worker 1%)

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
17ed99d verdict 03c
d546329 verdict 03c
60f0ae8 docs(handoff): report 03c
0c42700 docs(handoff): decisions D13, D14
434ad88 feat(desktop): task 3c hardening (CSP, redirects and frames, directories 404)
```

`npm run build:web`, `WEB_EXIT=0`:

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

✓ built in 164ms
```

Web dist against a real build of 372d181 (`git archive 372d181` into /projects/sandbox/.baseline-372d181, outside the repo; node_modules linked;
`npm run build:web` there, exit 0):

```
== diff -r baseline dist vs branch dist
DIST_IDENTICAL (diff -r exit 0)
cmp js exit=0     (web-Dw7wzvZG.js)
cmp css exit=0
cmp html exit=0
374df4d8e31412bf79f25bac5ccc9f2adb53927326e6d426bdaf7b0115283b63  baseline web-Dw7wzvZG.js
374df4d8e31412bf79f25bac5ccc9f2adb53927326e6d426bdaf7b0115283b63  branch   web-Dw7wzvZG.js
```

Desktop build (R8.2): `cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` exit 0, `npm run build:page` exit 0:

```
desktop/app/index.desktop.html          0.69 kB │ gzip: 0.40 kB
desktop/app/assets/desktop-P2Xu9kJm.js  0.67 kB │ gzip: 0.38 kB
$ grep -n 'href=\|src=' app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-P2Xu9kJm.js"></script>
$ grep -nE '(href|src)="(/|https?:)' app/index.desktop.html
(no output) exit=1
```

Test count: 1110 in report 03c, now 1111 (+1, the new PID-folder test).

## Verifier prompt (what the 03d verifier was told)

The prompt for the electron-verifier role, with the rules of .kiro/agents/electron-verifier.md, plus: raw npm run verify output with all sections; line
numbers only from grep -n or sed -n run that turn; the verdict anchored to the work commit; the web dist compared with a real build of 372d181 with cmp on
the JS bundle; `npm ci` and `npm run build:page` in desktop/ with a relative-path check (R8.2); never overwrite an existing verdict file; no credits line.
These are rules 10 to 16 of docs/handoff/VERIFIER.md.

## Open questions

1. Problem 1 (independence): will you run the verifier in a separate session for the next rounds?
2. Problem 8 (.mjs tests not linted): leave as it is, or approve an ESLint change?

## Next

The verifier is called for 03d. After that I stop. Step 3d is yours. No Task 4 until you write exactly "main merged".
