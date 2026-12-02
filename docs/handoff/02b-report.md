# Report 02b: Task 2 redo (answer to verdict 02, REDO)

Branch: electron. Work commit: dfc10b4 (feat(desktop): task 2 redo, test for names ending in exe without a dot).
Verdict answered: docs/handoff/02-verdict.md (2cb2bf0), REDO, first REDO on Task 2.
Credits used so far: unknown (the session does not show them).

## The two REDO items

1. Add a test that kills the mutant `endsWith('.exe')` to `endsWith('exe')` (parseProcesses.cjs line 34).
   Done. Added to desktop/lib/parseProcesses.test.mjs (5 lines, nothing else changed):

   ```js
   it('ignores arguments that end in exe without a dot', () => {
     const names = parseProcesses([{ comm: 'x', cmdline: nul('/bin/x', '/opt/game/runexe', 'foo-exe', 'EXE', 'a_exe') }]);
     expect(names).toEqual(['x']);
   });
   ```

   No source file changed. The mutant needed `runexe`, `foo-exe`, `EXE` and `a_exe` to be
   added as names to fail; the test expects only `x`.

2. Re-run the mutation loop for parseProcesses.cjs with the verifier's mutant added. Done. Raw
   output below: 33 mutants (the 32 from report 02 plus the verifier's, as #33), 32 killed, 1
   survived (#29, the equivalent LF-only split already accepted in verdict 02), every line
   `skipped 0`, `restore cmp exit=0`.

## Raw evidence

`git show --stat dfc10b4`:

```
 desktop/lib/parseProcesses.test.mjs | 5 +++++
 1 file changed, 5 insertions(+)
```

`npm run verify`: `VERIFY_EXIT=0`

```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  76 passed (76)
      Tests  1026 passed (1026)
exit=0
```

(1025 in report 02, now 1026: the one new test.)

`npm run build:web`: `WEB_EXIT=0`, same hashed names and sizes as the baseline:

```
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB
✓ built in 160ms
```

`git diff --stat -- package.json vercel.json | wc -l` printed 0.

Mutation loop, parseProcesses.cjs, raw:

```
#1 baseName split only on /: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 baseName split only on backslash: KILLED | 10 failed | 11 passed (21) | skipped 0
#3 baseName takes first part: KILLED | 7 failed | 14 passed (21) | skipped 0
#4 baseName no trim: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 add: empty check removed: KILLED | 2 failed | 19 passed (21) | skipped 0
#6 add: dedupe removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#7 entries not array returns names (non-array loop): KILLED | 1 failed | 20 passed (21) | skipped 0
#8 null entry check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 object check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 comm not trimmed: KILLED | 2 failed | 19 passed (21) | skipped 0
#11 comm not added: KILLED | 7 failed | 14 passed (21) | skipped 0
#12 comm type check always true: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 cmdline type check always true: KILLED | 2 failed | 19 passed (21) | skipped 0
#14 split on newline not NUL: KILLED | 10 failed | 11 passed (21) | skipped 0
#15 empty args kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 first arg not added: KILLED | 4 failed | 17 passed (21) | skipped 0
#17 first arg: wrong index: KILLED | 6 failed | 15 passed (21) | skipped 0
#18 first arg guard >= 0: KILLED | 5 failed | 16 passed (21) | skipped 0
#19 .exe: case sensitive: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 .exe: includes instead of endsWith: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 .exe: startsWith: KILLED | 4 failed | 17 passed (21) | skipped 0
#22 .exe: full arg added, not base name: KILLED | 4 failed | 17 passed (21) | skipped 0
#23 .exe loop removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#24 parseFake: no trim: KILLED | 2 failed | 19 passed (21) | skipped 0
#25 parseFake: blank kept: KILLED | 6 failed | 15 passed (21) | skipped 0
#26 parseFake: comments kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 parseFake: dedupe removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 parseFake: comment test includes: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
#30 parseFake: non-string guard removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 parseFake: seen.add removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 add: seen.add removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#33 verifier mutant: endsWith('exe') without dot: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=33 survived=1
```

## Notes

- Equivalent mutant #29 (`split(/\r?\n/)` to `split(/\n/)`): the leftover `\r` is removed by
  `line.trim()`, so the output is identical for every input. Accepted in verdict 02.
- validate.cjs and presence.ts are unchanged since report 02, so their mutation results in
  report 02 stand (validate 18/18 killed; presence 36 of 37 killed, 1 equivalent).
- Steering note: electron-branch.md lists "a mutation that passes" as a stop condition.
  The verifier treated this survivor as a REDO. I followed the loop instructions for a REDO
  (fix, re-report as 02b, call the verifier). Please tell me if you want the strict reading
  next time. The survivors found in my own first run (report 02) were fixed inside the task
  in the same way before the report was written.

## Open questions

None.

## Credits

Credits used so far: unknown.

## Next

The verifier is called for 02b. If APPROVE, I start Task 3a to 3c.
