# Report 04y: answer to verdict 04x (STOP): the mutation guard hole

Branch: electron. Work commit: e97ece9 (feat(desktop): task 4y mutation guard needs the copy marker, README corrected). Previous: 04x-verdict.md, STOP (df140d9).
4d, 4e and 4f are still manual STOP steps for you; the 4d commands are in docs/handoff/04-report.md section 8.

## What the verdict said and what I did

Verdict 04x resolved the N9 STOP of 04b (my two tests kill N9 and its construction-time variants) and stopped on **item 1 of your audit-03 list**: `mutate.cjs`
only refused when the current folder had a `.git` entry, so starting it from a subfolder such as `desktop/` was not refused and mutated the real file; and the
README promised a restore on interruption that SIGHUP and SIGKILL do not give. It offered A (fix the guard and the README, recommended), B (README only), C (A plus
tests for the snapshot frozen at the first read).

**I did option A.** Your instruction was already explicit ("mutate.cjs must never edit the working tree"), so closing the hole carries it out; it changes only the
mutation scripts and the README, no source and no test. I did not do C: the verifier says the first-read freeze also survives against buildWebApp.test.ts, so the
desktop build matches the merged web baseline; say so if you want those two tests. Say too if you wanted B instead; the A guard does not change anything else.

### The guard (docs/handoff/mut/mutate.cjs)

A positive check and a negative check, both must pass, otherwise `REFUSED ...` and exit 4:

1. The current folder must hold a marker file `.mutation-copy`, which only `in-copy.sh` writes (into the root of the copy). A real tree has none.
2. Neither the current folder nor any parent folder may have a `.git` entry.
3. The file to mutate must resolve inside the current folder.

So `desktop/` (no marker, parent has `.git`), the real root, and a subfolder of the copy are all refused. Setting `MUT_IN_COPY=1` by hand does not help: `mutate.cjs`
checks the marker, not the variable. `run-all.sh` now exits with the worst exit code of its runs (before, a refusal still gave exit 0).

### The scripts and README

- `in-copy.sh` finds the real repository from its own location (`BASH_SOURCE`), not from the current folder, so it works from any folder; it stops with a message when
  `node_modules` is missing (exit 2); it writes the `.mutation-copy` marker; the fingerprint now uses `git -C "$REAL"`.
- `run-all.sh` finds its folder the same way. Inside the copy there is no `.git`, so the old `git rev-parse` call printed `fatal: not a git repository`; that noise is gone.
- README: describes the marker, the subfolder refusal, that `MUT_IN_COPY=1` does not bypass it, and the true interruption behaviour: restore at a normal end, after an
  uncaught error and on SIGINT between two mutants; a hard kill (SIGKILL, SIGHUP) leaves the copy mutated, which is harmless because the copy is deleted and the real tree
  was never touched. The comment at the top of mutate.cjs says the same.

## Proof (raw)

```
$ node docs/handoff/mut/mutate.cjs desktop/lib/validate.cjs desktop/lib/validate.test.mjs docs/handoff/mut/specs/validate.json     (real root)
REFUSED: /projects/sandbox/game-custom-companion has no .mutation-copy marker file (it is not the root of a copy made by in-copy.sh).
mutate.cjs edits files, so it only runs at the root of a throw-away copy made by in-copy.sh.
Use: bash docs/handoff/mut/run-all.sh [filter]   or   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <filter> <spec>
exit=4

$ cd desktop && node ../docs/handoff/mut/mutate.cjs lib/validate.cjs lib/validate.test.mjs ../docs/handoff/mut/specs/validate.json     (the verifier's hole)
REFUSED: /projects/sandbox/game-custom-companion/desktop has no .mutation-copy marker file (it is not the root of a copy made by in-copy.sh).
... exit=4

$ MUT_IN_COPY=1 bash docs/handoff/mut/run-all.sh validate     (real tree, variable set by hand)
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
REFUSED: /projects/sandbox/game-custom-companion has no .mutation-copy marker file (...)
exit=4

$ bash docs/handoff/mut/in-copy.sh bash -c 'cd desktop && node ../docs/handoff/mut/mutate.cjs lib/validate.cjs ...'     (a subfolder of the copy)
REFUSED: /tmp/mut-copy.j0NIKy/desktop has no .mutation-copy marker file (...)
real working tree unchanged (fingerprint 193237a9...)

$ cd desktop && bash ../docs/handoff/mut/in-copy.sh ...      (in-copy.sh started from a subfolder of the real tree)
.mutation-copy        (the marker is in the copy)
ls: cannot access 'dist': No such file or directory         (ignored files are not copied)
ls: cannot access 'desktop/app': No such file or directory
desktop/node_modules, node_modules                          (linked)

untracked, not ignored file zz-untracked.txt: copied.      scratch repo without node_modules: "in-copy.sh: .../node_modules is missing; run npm ci in the repository root first", exit=2
```

Full run of `bash docs/handoff/mut/run-all.sh` (14 runs, 396 mutants), ending with `real working tree unchanged`; `git status --short` was identical before and after. Survivors: 8, the README's equivalent list
(parseProcesses #29, presence #34, osNotifier #15, source #10 #12 #13, appPath #7, main-behaviour #15).

```
copy: /tmp/mut-copy.PFVU4M (no .git; the real tree is /projects/sandbox/game-custom-companion)
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json (tests: desktop/lib/parseProcesses.test.mjs)
baseline (unmutated): 21 passed (21)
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
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
baseline (unmutated): 9 passed (9)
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
=== src/adapters/desktop/presence.ts  <-  presence.json (tests: src/adapters/desktop/presence.test.ts)
baseline (unmutated): 26 passed (26)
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
=== src/adapters/desktop/desktopProcessWatcher.ts  <-  desktopProcessWatcher.json (tests: src/adapters/desktop/desktopProcessWatcher.test.ts)
baseline (unmutated): 22 passed (22)
#1 missingLimit not passed to the tracker: KILLED | 2 failed | 20 passed (22) | skipped 0
#2 array check removed: KILLED | 1 failed | 21 passed (22) | skipped 0
#3 array check inverted: KILLED | 16 failed | 6 passed (22) | skipped 0
#4 games not given to the tracker: KILLED | 16 failed | 6 passed (22) | skipped 0
#5 at is not clock now: KILLED | 3 failed | 19 passed (22) | skipped 0
#6 at read before update only once (constant): KILLED | 2 failed | 20 passed (22) | skipped 0
#7 started not emitted: KILLED | 15 failed | 7 passed (22) | skipped 0
#8 stopped not emitted: KILLED | 6 failed | 16 passed (22) | skipped 0
#9 stopped emitted before started: KILLED | 1 failed | 21 passed (22) | skipped 0
#10 started emitted as stopped: KILLED | 7 failed | 15 passed (22) | skipped 0
#11 stopped emitted as started: KILLED | 6 failed | 16 passed (22) | skipped 0
#12 emit iterates the live set (no copy): KILLED | 1 failed | 21 passed (22) | skipped 0
#13 only the first listener is called: KILLED | 3 failed | 19 passed (22) | skipped 0
#14 bridge subscribed on every listener: KILLED | 2 failed | 20 passed (22) | skipped 0
#15 bridge never subscribed: KILLED | 19 failed | 3 passed (22) | skipped 0
#16 bridge presence not checked: KILLED | 1 failed | 21 passed (22) | skipped 0
#17 bridge subscribed with another callback: KILLED | 16 failed | 6 passed (22) | skipped 0
#18 listener not added: KILLED | 18 failed | 4 passed (22) | skipped 0
#19 listener not removed: KILLED | 2 failed | 20 passed (22) | skipped 0
#20 leaves bridge at once (<= 1): KILLED | 2 failed | 20 passed (22) | skipped 0
#21 never leaves the bridge: KILLED | 1 failed | 21 passed (22) | skipped 0
#22 leaves the bridge without checking listeners: KILLED | 3 failed | 19 passed (22) | skipped 0
#23 unsubscribeBridge not reset: KILLED | 1 failed | 21 passed (22) | skipped 0
#24 bridge unsubscribe not called: KILLED | 1 failed | 21 passed (22) | skipped 0
#25 setGames keeps the caller's array: KILLED | 1 failed | 21 passed (22) | skipped 0
#26 setGames ignored: KILLED | 16 failed | 6 passed (22) | skipped 0
#27 setGames runs an update: KILLED | 2 failed | 20 passed (22) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=27 survived=0
=== src/adapters/desktop/osNotifier.ts  <-  osNotifier.json (tests: src/adapters/desktop/osNotifier.test.ts)
baseline (unmutated): 21 passed (21)
#1 title is not the tier name: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 title is fixed: KILLED | 4 failed | 17 passed (21) | skipped 0
#3 body ignores the line: KILLED | 4 failed | 17 passed (21) | skipped 0
#4 body is always the line (no fallback): KILLED | 1 failed | 20 passed (21) | skipped 0
#5 body uses || (empty line falls back): KILLED | 1 failed | 20 passed (21) | skipped 0
#6 body joins games with another separator: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 permission is requested when granted: KILLED | 4 failed | 17 passed (21) | skipped 0
#8 permission is always requested: KILLED | 2 failed | 19 passed (21) | skipped 0
#9 permission is never requested: KILLED | 3 failed | 18 passed (21) | skipped 0
#10 request not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 sync request error not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 toast not shown: KILLED | 10 failed | 11 passed (21) | skipped 0
#13 toast shown after the OS notification: KILLED | 9 failed | 12 passed (21) | skipped 0
#14 toast notified with another reminder: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 missing Notification not handled: SURVIVED | 21 passed (21) | skipped 0
#16 focus rule inverted: KILLED | 7 failed | 14 passed (21) | skipped 0
#17 focus rule removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#18 permission rule removed: KILLED | 4 failed | 17 passed (21) | skipped 0
#19 permission rule: not denied only: KILLED | 2 failed | 19 passed (21) | skipped 0
#20 permission rule inverted: KILLED | 9 failed | 12 passed (21) | skipped 0
#21 notification created without a body: KILLED | 2 failed | 19 passed (21) | skipped 0
#22 notification created with swapped title and body: KILLED | 2 failed | 19 passed (21) | skipped 0
#23 click handler not set: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 click does not focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 click focus error not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 failure handler rethrows: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=26 survived=1
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 36 passed (36)
#1 capabilities: demoControls true: KILLED | 1 failed | 35 passed (36) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 35 passed (36) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 34 passed (36) | skipped 0
#5 watcher gets no bridge: KILLED | 9 failed | 27 passed (36) | skipped 0
#6 watcher gets another clock: KILLED | 6 failed | 30 passed (36) | skipped 0
#7 clock is not real time: KILLED | 9 failed | 27 passed (36) | skipped 0
#8 clock adds a stored offset: KILLED | 2 failed | 34 passed (36) | skipped 0
#9 OS notifier removed from the chain: KILLED | 3 failed | 33 passed (36) | skipped 0
#10 OS notifier gets no Notification: KILLED | 3 failed | 33 passed (36) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 3 failed | 33 passed (36) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 35 passed (36) | skipped 0
#13 OS notifier focus does nothing: KILLED | 1 failed | 35 passed (36) | skipped 0
#14 toast notifier removed (OS only): KILLED | 10 failed | 26 passed (36) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 2 failed | 34 passed (36) | skipped 0
#16 theme runtime without the toast store: KILLED | 10 failed | 26 passed (36) | skipped 0
#17 storage is not the injected store: KILLED | 4 failed | 32 passed (36) | skipped 0
#18 audio port ignored: KILLED | 2 failed | 34 passed (36) | skipped 0
#19 unlockAudio does nothing: KILLED | 3 failed | 33 passed (36) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 35 passed (36) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#23 knownPackIds without modifiers: KILLED | 2 failed | 34 passed (36) | skipped 0
#24 returned app lacks toasts: KILLED | 10 failed | 26 passed (36) | skipped 0
#25 line rng ignored: KILLED | 3 failed | 33 passed (36) | skipped 0
#26 B2 default line rng fixed seed: KILLED | 2 failed | 34 passed (36) | skipped 0
#27 B3 engine rng seed 2: KILLED | 1 failed | 35 passed (36) | skipped 0
#28 B4 default pack id wrong: KILLED | 1 failed | 35 passed (36) | skipped 0
#29 B7 rawSvg empty: KILLED | 1 failed | 35 passed (36) | skipped 0
#30 B9 storage fallback code changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#31 B9b storage fallback message changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#32 B11 sound player without the theme sound url: KILLED | 2 failed | 34 passed (36) | skipped 0
#33 B13 shell created without the shared log: KILLED | 1 failed | 35 passed (36) | skipped 0
#34 B14 sound warnings not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#35 B15 an extra notifier key overrides the real one: KILLED | 12 failed | 24 passed (36) | skipped 0
#36 B16 characters empty: KILLED | 2 failed | 34 passed (36) | skipped 0
#37 B17 modifiers empty: KILLED | 1 failed | 35 passed (36) | skipped 0
#38 N9 the snapshot is frozen once the engine exists: KILLED | 2 failed | 34 passed (36) | skipped 0
#39 N9b theme runtime snapshot is always empty: KILLED | 2 failed | 34 passed (36) | skipped 0
#40 N9c theme runtime ignores the active packs: KILLED | 1 failed | 35 passed (36) | skipped 0
#41 N9d getSnapshot never wired to the engine: KILLED | 13 failed | 23 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=41 survived=0
=== src/app/main.desktop.tsx  <-  mainDesktopEntry.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 36 passed (36)
#1 M1 bridge not passed: KILLED | 1 failed | 35 passed (36) | skipped 0
#2 M2 hasFocus always true: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 M2b hasFocus always false: KILLED | 1 failed | 35 passed (36) | skipped 0
#4 M3 focusWindow does nothing: KILLED | 1 failed | 35 passed (36) | skipped 0
#5 M4 Notification not passed: KILLED | 1 failed | 35 passed (36) | skipped 0
#6 M5 keydown unlock removed: KILLED | 1 failed | 35 passed (36) | skipped 0
#7 M6 pointerdown unlock removed: KILLED | 1 failed | 35 passed (36) | skipped 0
#8 M7 unlockAudio never called: KILLED | 1 failed | 35 passed (36) | skipped 0
#9 M7b unlock listeners not removed: KILLED | 1 failed | 35 passed (36) | skipped 0
#10 M8 StrictMode dropped: KILLED | 1 failed | 35 passed (36) | skipped 0
#11 M9 a demo seed is added: KILLED | 1 failed | 35 passed (36) | skipped 0
#12 M10 clock is Date.now() + 1: KILLED | 1 failed | 35 passed (36) | skipped 0
#13 M11 localStorage setItem goes nowhere: KILLED | 1 failed | 35 passed (36) | skipped 0
#14 M11b localStorage getItem returns null: KILLED | 1 failed | 35 passed (36) | skipped 0
#15 M12 audio port removed from the call: KILLED | 1 failed | 35 passed (36) | skipped 0
#16 M13 the AudioContext cast changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#17 M14 buildWebApp used instead: KILLED | 1 failed | 35 passed (36) | skipped 0
#18 M15 randomUUID not passed: KILLED | 1 failed | 35 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
=== desktop/lib/source.cjs  <-  source.json (tests: desktop/lib/source.test.mjs)
baseline (unmutated): 18 passed (18)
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
=== desktop/lib/appPath.cjs  <-  appPath.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 V-M22 host check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#2 protocol check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#3 V-M23 rel empty allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 V-M24 startsWith ..: KILLED | 1 failed | 142 passed (143) | skipped 0
#5 V-M25 ../ prefix check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#6 rel === '..' removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
#8 username check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 password check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 V-M28 no decode: KILLED | 4 failed | 139 passed (143) | skipped 0
#11 decode error not caught: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 NUL check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#13 V-M29 no dot prefix: KILLED | 11 failed | 132 passed (143) | skipped 0
#14 empty path not mapped to page: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 root path not mapped to page: KILLED | 2 failed | 141 passed (143) | skipped 0
#16 page name changed: KILLED | 2 failed | 141 passed (143) | skipped 0
#17 URL parse error not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
=== desktop/preload.cjs  <-  preload.json (tests: desktop/lib/preload.test.mjs)
baseline (unmutated): 13 passed (13)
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
=== desktop/main.cjs  <-  main-config.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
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
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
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
#76 web: isWebUrl slashes not required: KILLED | 4 failed | 139 passed (143) | skipped 0
#77 web: isWebUrl one slash is enough: KILLED | 3 failed | 140 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=77 survived=1
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src adds a remote https host: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src adds a remote ws host: KILLED | 1 failed | 142 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
=== desktop/package.json  <-  package-scripts.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 main changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 start has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 dev lacks no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 build:page changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 dist is not builder: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 build:page has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
real working tree unchanged (fingerprint 193237a98de97e641487d23ef2b2f7792e080a47c227eff8d6d35b6bc08e83bd)
```

## Raw evidence

Only docs/handoff/mut/** changed in this round (README.md, in-copy.sh, mutate.cjs, run-all.sh). No source file, no test, nothing the web entry imports
(`git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0).

`npm run verify` (colour codes removed; the progress-dots line is collapsed, as marked). It ran before the commit, so the status section lists the uncommitted work. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M docs/handoff/mut/README.md
 M docs/handoff/mut/in-copy.sh
 M docs/handoff/mut/mutate.cjs
 M docs/handoff/mut/run-all.sh
== git diff --stat ==
 docs/handoff/mut/README.md  | 20 +++++++++++++++-----
 docs/handoff/mut/in-copy.sh | 28 +++++++++++++++++++---------
 docs/handoff/mut/mutate.cjs | 28 ++++++++++++++++++++++------
 docs/handoff/mut/run-all.sh | 11 ++++++++---
 4 files changed, 64 insertions(+), 23 deletions(-)
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line omitted)

 Test Files  83 passed (83)
      Tests  1218 passed (1218)
   Start at  21:24:13
   Duration  31.45s (tests 86%, import 9%, transform 3%, worker 1%)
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
df140d9 verdict 04x
4813973 docs(handoff): report 04x
c2e4c61 feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests
817f61c verdict 04b
9be0acd docs(handoff): report 04b
```

Test count unchanged: 1218 (1139 baseline).

`npm run build:web`, `WEB_EXIT=0`: `diff -r /projects/sandbox/.baseline-99d538c/dist dist` printed nothing (`DIST_IDENTICAL`), `cmp` on every file printed nothing.
Desktop build: `npm run build:page` exit 0; the html has only `./favicon.svg`, `./assets/desktop-DtAE_Ei4.js`, `./assets/desktop-D9bszat7.css`; the grep for absolute or remote src and href prints nothing (exit 1).

## Still open

1. audit-02.md and audit-03.md: the texts never arrived; nothing is committed under those names.
2. Option C (two tests for the snapshot frozen at the first read): not done; tell me if you want it.

## Next

The verifier is called for 04y. After that I stop. 4d is yours.
