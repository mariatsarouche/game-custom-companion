# Report 02: Task 2 (pure logic, 2a to 2d)

Branch: electron. Work commit: e2f7f3c (feat(desktop): task 2 pure logic). Previous: verdict 01 APPROVE (cac22ee).
Credits used so far: unknown (the session does not show them).

## Process note (verdict 01)

The verifier sub-agent was run through general-task-execution, because the custom agent
`electron-verifier` is not in the sub-agent registry ("Agent 'electron-verifier' not found in
registry"). A verdict 01 by another session (8afe5bf) already existed on the branch. The
sub-agent overwrote it with its own (cac22ee, also APPROVE). The first version is in git
history. I did not edit either file. For later tasks I check first that NN-verdict.md does not
exist before calling the verifier.

## What changed

| File | Change |
|---|---|
| desktop/lib/parseProcesses.cjs | new: baseName, parseProcesses (R4.3), parseFake (R4.4, R4.5) |
| desktop/lib/parseProcesses.test.mjs | new: 20 tests |
| desktop/lib/source.cjs | new: createSource({ env, fs, procDir, maxConcurrent }), createLimiter (R4.1 reading side, R4.2, R4.4) |
| desktop/lib/source.test.mjs | new: 17 tests, injected fs, no real /proc |
| desktop/lib/validate.cjs | new: validateProcessNames (R3.3) |
| desktop/lib/validate.test.mjs | new: 9 tests |
| src/adapters/desktop/presence.ts | new: normalizeName, createPresenceTracker (R5.2 to R5.4) |
| src/adapters/desktop/presence.test.ts | new: 26 tests |

No file outside the allowed list. No dependency, config, security setting or root file changed.

## Raw evidence

`npm run verify`: `VERIFY_EXIT=0`

```
== git status --short ==
?? desktop/lib/
?? src/adapters/desktop/presence.test.ts
?? src/adapters/desktop/presence.ts
== git diff --stat ==
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  76 passed (76)
      Tests  1025 passed (1025)
exit=0
```

Test count: baseline 951, after Task 1 953, now 1025 (+72 = 20 + 17 + 9 + 26). Vitest picks up
desktop/lib/*.test.mjs with its default include (the files are in the 76).

`npm run build:web`: `WEB_EXIT=0`

```
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip:117.86 kB
✓ built in 158ms
```

(same hashed names and sizes as the baseline). `git diff --stat -- package.json vercel.json | wc -l` printed 0.

`git show --stat e2f7f3c`:

```
 desktop/lib/parseProcesses.cjs        |  54 +++++++++
 desktop/lib/parseProcesses.test.mjs   | 139 +++++++++++++++++++++++
 desktop/lib/source.cjs                |  89 +++++++++++++++
 desktop/lib/source.test.mjs           | 181 ++++++++++++++++++++++++++++++
 desktop/lib/validate.cjs              |  22 ++++
 desktop/lib/validate.test.mjs         |  65 +++++++++++
 src/adapters/desktop/presence.test.ts | 204 ++++++++++++++++++++++++++++++++++
 src/adapters/desktop/presence.ts      |  72 ++++++++++++
 8 files changed, 826 insertions(+)
```

## Mutation loops

Method: whole-file mutation. A script (outside the repo, /projects/sandbox/.mut/mutate.cjs, not
committed) backs the file up with cp, applies ONE textual replacement (each pattern must occur
exactly once, else it reports "PATTERN NOT UNIQUE"), runs `npx vitest run <test file>`, prints
the result and the "skipped" check, then restores with cp and compares with `cmp`. "skipped 0"
means the string "skipped" does not appear in the vitest output. The runs below are the final
runs against the committed files.

Results:

- parseProcesses.cjs: 32 mutants, 31 killed, 1 survived (equivalent, see below). cmp exit=0.
- validate.cjs: 18 mutants, 18 killed, 0 survived. cmp exit=0.
- presence.ts: 37 mutants, 36 killed, 1 survived (equivalent, see below). cmp exit=0.

Survivors:

1. parseProcesses.cjs #29 `parseFake: LF only split` (`split(/\r?\n/)` to `split(/\n/)`).
   Equivalent: the `\r` that is left over is removed by `line.trim()` on the next line, so the
   output is the same for every input. A CRLF test exists and passes both ways.
2. presence.ts #34 `iterates live keys (no copy)` (`[...running.keys()]` to `running.keys()`).
   Equivalent: deleting the current entry of a Map during `for...of` iteration is defined in
   JavaScript and skips nothing. The copy is only defensive.

Mutants that first survived and led to a change:

- parseProcesses `.exe: includes instead of endsWith` survived in the first run. I added the
  test "ignores arguments that only contain .exe in the middle" (foo.exe.bak, a.exefile,
  .exe/dir). It is killed now (output below).
- presence.ts had two redundant guards for empty names (in `present` and in `matched`), so
  each one alone was an equivalent mutant. I removed the redundant one in `present` (now
  `for (const name of names) present.add(normalizeName(name))`) and kept the guard in
  `matched`. Then the `matched` guard mutants and the `present` mutants were all killed.

### parseProcesses.cjs (raw)

```
#1 baseName split only on /: KILLED | 4 failed | 16 passed (20) | skipped 0
#2 baseName split only on backslash: KILLED | 9 failed | 11 passed (20) | skipped 0
#3 baseName takes first part: KILLED | 7 failed | 13 passed (20) | skipped 0
#4 baseName no trim: KILLED | 1 failed | 19 passed (20) | skipped 0
#5 add: empty check removed: KILLED | 2 failed | 18 passed (20) | skipped 0
#6 add: dedupe removed: KILLED | 5 failed | 15 passed (20) | skipped 0
#7 entries not array returns names (non-array loop): KILLED | 1 failed | 19 passed (20) | skipped 0
#8 null entry check dropped: KILLED | 1 failed | 19 passed (20) | skipped 0
#9 object check dropped: KILLED | 1 failed | 19 passed (20) | skipped 0
#10 comm not trimmed: KILLED | 2 failed | 18 passed (20) | skipped 0
#11 comm not added: KILLED | 7 failed | 13 passed (20) | skipped 0
#12 comm type check always true: KILLED | 1 failed | 19 passed (20) | skipped 0
#13 cmdline type check always true: KILLED | 2 failed | 18 passed (20) | skipped 0
#14 split on newline not NUL: KILLED | 9 failed | 11 passed (20) | skipped 0
#15 empty args kept: KILLED | 1 failed | 19 passed (20) | skipped 0
#16 first arg not added: KILLED | 4 failed | 16 passed (20) | skipped 0
#17 first arg: wrong index: KILLED | 5 failed | 15 passed (20) | skipped 0
#18 first arg guard >= 0: KILLED | 5 failed | 15 passed (20) | skipped 0
#19 .exe: case sensitive: KILLED | 1 failed | 19 passed (20) | skipped 0
#20 .exe: includes instead of endsWith: KILLED | 1 failed | 19 passed (20) | skipped 0
#21 .exe: startsWith: KILLED | 4 failed | 16 passed (20) | skipped 0
#22 .exe: full arg added, not base name: KILLED | 4 failed | 16 passed (20) | skipped 0
#23 .exe loop removed: KILLED | 3 failed | 17 passed (20) | skipped 0
#24 parseFake: no trim: KILLED | 2 failed | 18 passed (20) | skipped 0
#25 parseFake: blank kept: KILLED | 6 failed | 14 passed (20) | skipped 0
#26 parseFake: comments kept: KILLED | 1 failed | 19 passed (20) | skipped 0
#27 parseFake: dedupe removed: KILLED | 1 failed | 19 passed (20) | skipped 0
#28 parseFake: comment test includes: KILLED | 1 failed | 19 passed (20) | skipped 0
#29 parseFake: LF only split: SURVIVED | 20 passed (20) | skipped 0
#30 parseFake: non-string guard removed: KILLED | 1 failed | 19 passed (20) | skipped 0
#31 parseFake: seen.add removed: KILLED | 1 failed | 19 passed (20) | skipped 0
#32 add: seen.add removed: KILLED | 5 failed | 15 passed (20) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=32 survived=1
```

### validate.cjs (raw)

```
#1 array check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#2 array check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#3 length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#4 length > to > +1: KILLED | 1 failed | 8 passed (9) | skipped 0
#5 length check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#6 MAX_NAMES 2000 to 1000: KILLED | 2 failed | 7 passed (9) | skipped 0
#7 MAX_NAMES 2000 to 2001: KILLED | 2 failed | 7 passed (9) | skipped 0
#8 type check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#9 type check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#10 type check: continue instead of return: KILLED | 2 failed | 7 passed (9) | skipped 0
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#13 MAX_NAME_LENGTH 256 to 255: KILLED | 2 failed | 7 passed (9) | skipped 0
#14 MAX_NAME_LENGTH 256 to 257: KILLED | 3 failed | 6 passed (9) | skipped 0
#15 item length check: continue: KILLED | 2 failed | 7 passed (9) | skipped 0
#16 returns same array, not a copy: KILLED | 1 failed | 8 passed (9) | skipped 0
#17 returns empty on success: KILLED | 4 failed | 5 passed (9) | skipped 0
#18 returns true on success: KILLED | 4 failed | 5 passed (9) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
```

### presence.ts (raw)

```
#1 normalize: no lowercase: KILLED | 4 failed | 22 passed (26) | skipped 0
#2 normalize: .exe kept: KILLED | 15 failed | 11 passed (26) | skipped 0
#3 normalize: endsWith to includes: KILLED | 1 failed | 25 passed (26) | skipped 0
#4 normalize: slice -3: KILLED | 15 failed | 11 passed (26) | skipped 0
#5 normalize: slice -5: KILLED | 15 failed | 11 passed (26) | skipped 0
#6 normalize: always strip 4: KILLED | 14 failed | 12 passed (26) | skipped 0
#7 default limit 2 to 3: KILLED | 7 failed | 19 passed (26) | skipped 0
#8 default limit 2 to 1: KILLED | 5 failed | 21 passed (26) | skipped 0
#9 duplicate id check removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#10 inLibrary.add removed: KILLED | 16 failed | 10 passed (26) | skipped 0
#11 no-exe game uses 'undefined': KILLED | 1 failed | 25 passed (26) | skipped 0
#12 no-exe check inverted: KILLED | 19 failed | 7 passed (26) | skipped 0
#13 no normalization of executable: KILLED | 17 failed | 9 passed (26) | skipped 0
#14 matched: empty key allowed: KILLED | 2 failed | 24 passed (26) | skipped 0
#15 matched: always false: KILLED | 18 failed | 8 passed (26) | skipped 0
#16 matched: always key check dropped (or): KILLED | 11 failed | 15 passed (26) | skipped 0
#17 start: not started when matched: KILLED | 22 failed | 4 passed (26) | skipped 0
#18 start: running not set: KILLED | 12 failed | 14 passed (26) | skipped 0
#19 start: started not pushed: KILLED | 10 failed | 16 passed (26) | skipped 0
#20 start: initial miss count 1: KILLED | 6 failed | 20 passed (26) | skipped 0
#21 reset removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#22 reset to 1: KILLED | 2 failed | 24 passed (26) | skipped 0
#23 stop: >= to >: KILLED | 9 failed | 17 passed (26) | skipped 0
#24 stop: misses + 1 to misses: KILLED | 9 failed | 17 passed (26) | skipped 0
#25 stop: misses + 2: KILLED | 6 failed | 20 passed (26) | skipped 0
#26 stop: running not deleted: KILLED | 3 failed | 23 passed (26) | skipped 0
#27 stop: stopped not pushed: KILLED | 7 failed | 19 passed (26) | skipped 0
#28 miss count not incremented: KILLED | 7 failed | 19 passed (26) | skipped 0
#29 miss count incremented by 2: KILLED | 1 failed | 25 passed (26) | skipped 0
#30 removed: loop dropped: KILLED | 3 failed | 23 passed (26) | skipped 0
#31 removed: check inverted: KILLED | 16 failed | 10 passed (26) | skipped 0
#32 removed: not deleted: KILLED | 2 failed | 24 passed (26) | skipped 0
#33 removed: not pushed: KILLED | 2 failed | 24 passed (26) | skipped 0
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
#35 present never filled: KILLED | 18 failed | 8 passed (26) | skipped 0
#36 present: names not normalized: KILLED | 5 failed | 21 passed (26) | skipped 0
#37 present: only lowercased: KILLED | 5 failed | 21 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
```

## Requirement to test

| Requirement | Test |
|---|---|
| R4.3 names: comm, first argument base name, every .exe argument base name | parseProcesses.test.mjs: comm only, first argument, .exe arguments (Wine paths with backslashes, Proton, any case), cut comm (15 characters), dedupe, empty and odd input |
| R4.4 fake file, one name per line, read on every poll | parseProcesses.test.mjs `parseFake` (blank, comments, whitespace, CRLF, case); source.test.mjs "source: fake file" (missing, unreadable, empty, changing contents, /proc not touched) |
| R4.5 pure parsing with tests | parseProcesses.cjs has no I/O; both test files; mutation loop |
| R4.2 /proc: numeric folders, comm and cmdline, vanishing processes | source.test.mjs "source: /proc" (non-numeric entries ignored, vanished process, one file vanished, read errors, unreadable /proc, changes between calls) |
| R4.1 poll every 5 seconds | Not in this task. The interval belongs to Task 3a (main.cjs). source.read() is the function it will call. |
| Design: cap of 64 reads at a time | source.test.mjs: peak in flight <= 64 and > 32 with 300 processes; maxConcurrent 3 gives a peak of exactly 3; createLimiter test |
| R3.3 non-array or non-string message is dropped; at most 2000 strings of at most 256 characters | validate.test.mjs (types, boundaries 2000/2001 and 256/257, bad item first, middle and last); mutation loop |
| R5.2 match ignoring case and trailing .exe; no executable never matches | presence.test.ts "matching" and normalizeName |
| R5.3 start on match, stop after two misses | presence.test.ts "start" and "stop after two misses" |
| R5.4 Library changes while running | presence.test.ts "Library changes" (removed, all removed, added back, added while running, executable cleared or changed) |

## Decisions I made

- Test files for desktop/lib are `.test.mjs` (ES module, imports the CommonJS file with a default
  import). The root tsconfig only includes src/, so they are not type-checked; ESLint's
  configured globs cover only ts and tsx, so lint ignores them. The design says `lib/*.test.*`.
- `createSource({ env, fs, procDir, maxConcurrent })` is the injected form of "source.read()".
  `read()` never rejects (errors give an empty list or skip the process). The 5 second poll is
  not in it.
- The cap of 64 counts file reads in flight (a process needs two reads, so up to 64 reads, 32 processes).
  The design says "reads are done in parallel with a cap of 64 at a time".
- A process is skipped only when both its comm and cmdline fail. When one fails, the other is used.
- parseFake also drops duplicate lines, and parseProcesses keeps first-seen order. The design says
  "deduplicated array"; the order is mine.
- presence.ts does not trim names or executables. R5.2 says only "ignoring case and a trailing
  .exe". An executable typed with a space at the end will not match. Not in the spec, so not added.
- presence.ts does not look at `removedAt`. shell.ts already passes only active games to
  `setGames` (src/ui/shell.ts line 29 filters `removedAt === undefined`, line 39 calls `setGames(active)`).
- "reset" in tasks.md 2d is read as "a reappearing name resets the miss counter" (design).
  The tracker has no public reset() method.
- The missing limit defaults to 2 and is a parameter. A limit below 1 is not validated.

## Findings

- Design facts checked against the code: `Game.executable` is optional (types.ts line 22),
  `GameSource` is 'manual' | 'steam', the ProcessWatcher port is as the design says.
  Nothing in the design is wrong for this task.
- The /tmp folder did not survive between commands in this sandbox, so the mutation tooling and
  its output were kept in /projects/sandbox/.mut (outside the repository, not committed).

## Open questions

None.

## Credits

Credits used so far: unknown.

## Next

Stopped after Task 2. The verifier sub-agent is called next. Task 3a to 3c follow only after
an APPROVE.
