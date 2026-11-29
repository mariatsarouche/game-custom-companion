# Verdict 02: REDO

Branch electron, after `git pull origin electron` ("Already up to date"). Checked: report
docs/handoff/02-report.md, work commit e2f7f3c, report commit 1ba3980. `docs/handoff/02-verdict.md`
did not exist before this file.

The work is sound and one test is missing. REDO because a mutation I made survives and is not
equivalent. This is the first REDO on Task 2.

## REDO list

1. Add a test to desktop/lib/parseProcesses.test.mjs that kills this mutant of
   parseProcesses.cjs line 34: `arg.toLowerCase().endsWith('.exe')` changed to
   `endsWith('exe')`. The tests pass with the mutant (20 passed). An argument that ends in
   "exe" without a dot (for example `/opt/game/runexe`, or `foo-exe` as a non-first
   argument) is wrongly added as a name by the mutant and no test says it must not be.
   R4.3 says "ending in .exe". The existing test at lines 64 to 66 uses `foo.exe.bak`,
   `a.exefile` and `.exe/dir`, none of which ends in "exe".
2. Re-run that mutant and the report's mutation loop for parseProcesses.cjs, and put the
   raw result (killed, `skipped 0`, cmp exit 0) in report 02 again.

Nothing else is required. No source change is expected, only a test.

## Raw evidence

### git state

```
$ git branch --show-current
electron
$ git pull origin electron
Already up to date.
$ git diff --stat cac22ee HEAD
 desktop/lib/parseProcesses.cjs        |  54 +++++++
 desktop/lib/parseProcesses.test.mjs   | 139 +++++++++++++++++
 desktop/lib/source.cjs                |  89 +++++++++++
 desktop/lib/source.test.mjs           | 181 ++++++++++++++++++++++++++++++
 desktop/lib/validate.cjs              |  22 +++
 desktop/lib/validate.test.mjs         |  65 ++++++++
 docs/handoff/02-report.md             | 278 ++++++++++++++++++++++++++++++++++
 src/adapters/desktop/presence.test.ts | 204 +++++++++++++++++++++++++
 src/adapters/desktop/presence.ts      |  72 +++++++++
 9 files changed, 1104 insertions(+)
$ git diff --stat cac22ee HEAD -- package.json vercel.json src/core src/ports src/ui src/packs | wc -l
0
$ grep -rnE "from ['\"]electron|require\(['\"]electron" src
(no output)
```

All files are inside the allowed list (desktop/**, src/adapters/desktop/**, docs/handoff/**).
The only "electron" hits under src/ are the existing guard test noElectronImport.test.ts, a
comment in main.desktop.tsx line 1 and a comment in core/types.ts line 86. No security
setting, bridge or dependency is touched (no main.cjs or preload in this task).

### npm run verify (my run)

The vitest progress dots line (one long line of colored dots) is left out. Everything else is
as printed (ANSI colors removed by me).

```
exit=0
== tests ==
 Test Files  76 passed (76)
      Tests  1025 passed (1025)
   Start at  19:00:46
   Duration  33.16s (tests 87%, import 9%, transform 3%, worker 1%)

exit=0
== task ticks (core-engine) ==
... (existing ticks, unchanged)
== last commits ==
1ba3980 docs(handoff): report 02
e2f7f3c feat(desktop): task 2 pure logic (parse, source, validate, presence)
cac22ee verdict 01
8afe5bf docs(handoff): verdict 01
c91de47 docs(handoff): report 01
VERIFY_EXIT=0
```

The tail I captured starts at "exit=0 / == tests ==", so the typecheck and lint sections
above it were not shown in my capture; both show `exit=0` in the report and verify exited 0.

### npm run build:web (my run)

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

✓ built in 162ms
WEB_EXIT=0
```

Same hashed names and sizes as the report. `git status --short` printed nothing afterwards.

### My own mutations

Method: script /projects/sandbox/.mut-verifier/mut.cjs (outside the repo, not committed). For
each mutant it backs the file up with `cp` to /projects/sandbox/.mut-verifier/, applies one
unique textual replacement (count must be exactly 1), runs `npx vitest run <test file>`,
restores with `cp`, and at the end runs `cmp`. "skipped 0" means the word "skipped" is not in
the vitest output. After all three files `git status --short | wc -l` printed 0.

parseProcesses.cjs (8 mutants, 7 killed, 1 survived):

```
#1 first arg guard > 1: KILLED | exit 1 | Tests  1 failed | 19 passed (20) | skipped 0
#2 no empty-arg filter: KILLED | exit 1 | Tests  1 failed | 19 passed (20) | skipped 0
#3 .exe suffix without dot: SURVIVED | exit 0 | Tests  20 passed (20) | skipped 0
#4 cmdline not type-checked: KILLED | exit 1 | Tests  2 failed | 18 passed (20) | skipped 0
#5 comment marker changed: KILLED | exit 1 | Tests  1 failed | 19 passed (20) | skipped 0
#6 baseName splits on backslash only: KILLED | exit 1 | Tests  9 failed | 11 passed (20) | skipped 0
#7 comm type check removed: KILLED | exit 1 | Tests  1 failed | 19 passed (20) | skipped 0
#8 seen check dropped in parseFake: KILLED | exit 1 | Tests  1 failed | 19 passed (20) | skipped 0
restore cmp exit=0 mutants=8 survived=1
```

Mutant #3 is `endsWith('.exe')` to `endsWith('exe')` (line 34). It is not equivalent: for the
input argument `/opt/game/runexe` the original adds nothing and the mutant adds `runexe`.

validate.cjs (6 mutants, 6 killed):

```
#1 max names +10: KILLED | exit 1 | Tests  1 failed | 8 passed (9) | skipped 0
#2 number-only type check: KILLED | exit 1 | Tests  1 failed | 8 passed (9) | skipped 0
#3 returns empty array: KILLED | exit 1 | Tests  4 failed | 5 passed (9) | skipped 0
#4 array check returns value: KILLED | exit 1 | Tests  1 failed | 8 passed (9) | skipped 0
#5 name length 256 to 300: KILLED | exit 1 | Tests  2 failed | 7 passed (9) | skipped 0
#6 length check removed: KILLED | exit 1 | Tests  1 failed | 8 passed (9) | skipped 0
restore cmp exit=0 mutants=6 survived=0
```

presence.ts (8 mutants, 8 killed):

```
#1 stop at misses>=limit: KILLED | exit 1 | Tests  9 failed | 17 passed (26) | skipped 0
#2 matched keeps misses: KILLED | exit 1 | Tests  1 failed | 25 passed (26) | skipped 0
#3 dup id skip removed: KILLED | exit 1 | Tests  1 failed | 25 passed (26) | skipped 0
#4 removal check inverted: KILLED | exit 1 | Tests  16 failed | 10 passed (26) | skipped 0
#5 normalize slice -4 to -3: KILLED | exit 1 | Tests  15 failed | 11 passed (26) | skipped 0
#6 missingLimit default 3: KILLED | exit 1 | Tests  7 failed | 19 passed (26) | skipped 0
#7 matched ignores present: KILLED | exit 1 | Tests  9 failed | 17 passed (26) | skipped 0
#8 executable not normalized: KILLED | exit 1 | Tests  17 failed | 9 passed (26) | skipped 0
restore cmp exit=0 mutants=8 survived=0
```

The two survivors in the report (parseProcesses #29 LF-only split, presence #34 live keys) I
accept as equivalent. #29: the leftover `\r` is removed by `line.trim()` (parseProcesses.cjs
lines 45 and 46). #34: deleting the current Map entry during `for...of` is defined in
JavaScript and skips no entry.

## Requirement-to-test table, checked against the code

| Row | Result |
|---|---|
| R4.3 names (comm, first argument base name, .exe arguments) | Code parseProcesses.cjs lines 17 to 38 matches. Tests exist, but one gap: no test for an argument ending in "exe" without a dot (REDO item 1). |
| R4.4 fake file, read on every poll | parseFake lines 41 to 52 and source.cjs readFake lines 188 to 194 (read inside `read()` each call, lines 229 to 233). Matches. My mutants #5 and #8 on parseFake were killed. |
| R4.5 pure parsing | parseProcesses.cjs has no I/O (only exports). Matches. |
| R4.2 /proc numeric folders, vanishing processes | source.cjs line 214 (`/^\d+$/`), readOrNull lines 197 to 205, skip only when both reads fail (line 221). Matches the report's decision. |
| R4.1 poll every 5 seconds | Not in this task. Belongs to Task 3a (tasks.md line 85 to 87 names the 5 second polling in main.cjs). Accepted. |
| Cap of 64 concurrent reads | createLimiter lines 157 to 177, default MAX_CONCURRENT_READS 64 at line 153. The report counts reads, not processes. Accepted: the design says "reads ... cap of 64 at a time". |
| R3.3 at most 2000 strings of at most 256 characters | validate.cjs lines 59 to 74. Boundaries 2000/2001 and 256/257 are in the mutants I ran and were killed. |
| R5.2 match ignoring case and .exe, no executable never matches | presence.ts normalizeName lines 90 to 93 and key/matched lines 120 and 121. Matches. |
| R5.3 start on match, stop after two misses | presence.ts lines 123 to 135. Matches. |
| R5.4 Library changes while running | presence.ts lines 138 to 143. Matches. |

I did not run source.test.mjs mutations of my own (the task named three files). The test
count (+72 = 20 + 17 + 9 + 26) matches 951 + 2 + 72 = 1025 as the report says.

## Notes (no action needed)

- The report's process note says verdict 01 was overwritten by a sub-agent. Not part of
  Task 2. This verdict was written only after checking that 02-verdict.md was absent.
- Credits used on this branch: not visible to me. The stop at 400 is not triggered by anything I can see.
- Test files `.test.mjs` under desktop/lib are not type-checked or linted. This is a decision
  in the report and matches the design text "lib/*.test.*". Accepted.
- Steering lists "a mutation that passes" as a stop. I treat this one as a REDO because it is
  a missing test the builder can add inside the task. If the user reads the steering rule
  strictly, this REDO is a pause until the user decides.
