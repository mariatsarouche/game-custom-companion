VERDICT: PASS

# Task 2 verdict (frame loop)

## Raw evidence
```
git status --short (before verify, and again at the end):
?? src/ui/game/frameLoop.test.ts
?? src/ui/game/frameLoop.ts
git diff --stat: (empty)

SPEC=stretch-game npm run verify:
== typecheck ==  exit=0
== lint ==       exit=0
== tests ==
 Test Files  75 passed (75)
      Tests  1055 passed (1055)
exit=0
== task ticks == all tasks still "[ ]"
```
Matches the builder: 75 files / 1055 tests (baseline 74 / 1041, so +1 file, +14 tests). Only the two expected new files exist.

Final: `npx vitest run src/ui/game` -> Test Files 4 passed (4), Tests 45 passed (45). Final `git status --short` shows only the two Task 2 files (plus this verdict), `git diff --stat` empty, so no mutation is left. Every mutation run was followed by `cmp` against `/projects/sandbox/.tools/v2.orig`: "restored identical".

## Criteria (src/ui/game/frameLoop.test.ts)
| Bullet | Test |
|---|---|
| first frame dt 0 | "the first frame gives dt 0 and later frames give the timestamp difference" (line 79) |
| later frames = difference | same test, dts [0,16,34] |
| stop cancels pending, no callback after | "stop cancels the pending frame and no callback runs after it" (96) |
| hidden cancels, no onFrame while hidden | "hidden cancels the pending frame and no onFrame runs while hidden" (116), plus "a frame that arrives while hidden does nothing..." (126) |
| visible resumes dt 0 after 10 s | "visible again resumes with dt 0 even after a long pause" (135) |
| start while running: one frame | "start while running does not queue a second frame" (88) |
| hidden at start waits | "start while hidden waits for visible, then starts with dt 0" (156) |
| stop removes listener | "stop removes the visibility listener, and stop twice is harmless" (107) |
| throwing onFrame: loop stops, no dangling request, rethrow | "a throwing onFrame stops the loop, leaves no frame request and rethrows" (193) |

All covered. No NOT COVERED.

## Forbidden names
`grep -nE "window|document|requestAnimationFrame|Date|performance|any" frameLoop.ts` printed no match (the grep exit 1 is "no match"). Clean.

## Mutations (run: `npx vitest run src/ui/game/frameLoop.test.ts`; no "skipped" line printed, so 0 skipped in every run)
| # | Edit | Result | Failed / passed |
|---|---|---|---|
| a | remove `last = null;` in onVisibility else-if branch | FAILED-AS-EXPECTED | 1 failed (visible again resumes with dt 0...), 13 passed, 0 skipped |
| b | remove `cancelPending();` in hidden branch | FAILED-AS-EXPECTED | 3 failed (hidden cancels...; frame arrives while hidden...; visible again resumes...), 11 passed, 0 skipped |
| c | remove `unsubscribe();` in stop | FAILED-AS-EXPECTED | 2 failed (stop removes the visibility listener; throwing onFrame), 12 passed, 0 skipped |
| d | remove `if (running) return;` in start | FAILED-AS-EXPECTED | 1 failed (start while running...), 13 passed, 0 skipped |
| e | `Math.max(0, timestampMs - last)` -> `timestampMs` | FAILED-AS-EXPECTED | 3 failed (first frame/later difference; visible again; backwards), 11 passed, 0 skipped |
| f | remove `stop();` in tick catch | FAILED-AS-EXPECTED | 1 failed (throwing onFrame), 13 passed, 0 skipped |

No mutation passed, so no equivalent-mutant analysis needed.

## Weaknesses (minor, none blocking)
- Mutation a is caught by one test only; mutation d by one test only. Fine, but thin.
- Mutation (c) is also caught by the throw test only because it asserts listenerCount 0.
- Not tested: `stop` before `start` (never started); `onFrame` calling `start` again (re-entrancy); `hidden` check inside `tick` is covered only through the "frame arrives while hidden" test with a cancelled frame, which is a deliberate and good simulation of a late cancel.
- The fake `cancel` only marks the entry; `flushCancelled` is the only way a cancelled frame runs, which is intended.
- No tautologies found: every assertion checks observable dts, pending count, listener count or isRunning.
- Extra tests beyond the bullets (visibility after stop, restart after stop, backwards timestamp, onFrame stopping the loop) cover the cases a reviewer would ask about.
