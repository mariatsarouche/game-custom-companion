VERDICT: PASS

# Task 3 verdict (session link)

## 1. Raw evidence
```
== git status --short ==
?? src/ui/game/gameSession.test.ts
?? src/ui/game/gameSession.ts
== git diff --stat ==        (empty)
== git diff --cached --stat ==  (empty)
== typecheck ==  exit=0
== lint ==       exit=0
== tests ==
 Test Files  76 passed (76)
      Tests  1067 passed (1067)
exit=0
```
Matches the builder's 76 / 1067 (baseline 75 / 1055: +1 file, +12 tests). Only the two expected
files are new. (verify.sh printed "Exit Code 1" in the sandbox wrapper only after the final
grep with no match; every verify step shows exit=0.)

Final state: `git status --short` shows only the two files above (plus this verdict, written after);
`git diff --stat` empty; `cmp` of `/projects/sandbox/.tools/v3.orig` with gameSession.ts: identical.
`npx vitest run src/ui/game`: 5 files passed, 57 tests passed.

## 2. Criteria table (gameSession.test.ts)
| Criterion | Covering test |
|---|---|
| open(false) starts once with id, startedByGame true | "open with no running session starts the game once, with its id" |
| second open does nothing | "a second open does nothing" (open(false) x2 then open(true)) |
| close stops once, second close nothing | "close stops a session the game started, once; a second close does nothing" |
| close before open nothing | "close before open does nothing" |
| already running: no start, no stop on close, startedByGame false | "already running at open: no start, and close does not stop the session" |
| already running: pagehide no stop | "already running at open: pagehide does not stop the session either" |
| pagehide while open stops once and unsubscribes | "pagehide while open stops a session the game started, once, and unsubscribes" |
| pagehide after close nothing | "pagehide after close does nothing, and close unsubscribes" |
| visibilitychange does not stop; game over not an input | "the public API is open, close, isOpen and startedByGame..." (structural only: the `page` port has only `onPageHide`, so no other event can reach it) |
| throwing start / stop swallowed, isOpen flips | "a throwing startGame is swallowed..." and "a throwing stopGame is swallowed..." |
| reopen after close starts again | "reopening after a close starts again, and ownership is decided at each open" |
| G3.1 | open(false) test + second-open test |
| G3.2 | close test, throwing-start test (stop:g1 recorded) |
| G3.3 | pagehide test; visibilitychange part only structural (API-shape test) |
| G3.4 | API-shape test only (structural; no game-over input exists). Acceptable; the real check belongs to Tasks 6/7 wiring |
| G3.6 (a) not running | open(false)/close tests |
| G3.6 (b) running | the two "already running" tests (close and pagehide) |
| G3.7 | the two throwing tests |
| G3.5 | out of scope (later tasks) |

## 3. Forbidden-name grep
`grep -nE "window|document|Date|any" src/ui/game/gameSession.ts` and the word-bounded `-w` version:
no matches in either. The file's only import is `type DemoControls` from `../../ports/Platform`.

## 4. Mutations (run only `npx vitest run src/ui/game/gameSession.test.ts`; file restored and `cmp`-identical after each; no skipped tests in any run, 12 tests total)
| # | Mutation | Result | Counts | Failing tests (examples) |
|---|---|---|---|---|
| a | drop `if (started)` before startGame | FAILED-AS-EXPECTED | 3 failed, 9 passed, 0 skipped | already running (close), already running (pagehide), reopen |
| b | drop `if (owned)` before stopGame | FAILED-AS-EXPECTED | 3 failed, 9 passed, 0 skipped | same three |
| c | remove `if (opened) return;` in open | FAILED-AS-EXPECTED | 1 failed, 11 passed, 0 skipped | "a second open does nothing" (`['start:g1','start:g1']`) |
| d | remove `unsubscribe();` in close | FAILED-AS-EXPECTED | 3 failed, 9 passed, 0 skipped | pagehide-while-open, pagehide-after-close, throwing stop (listener count 1) |
| e | catch rethrows | FAILED-AS-EXPECTED | 2 failed, 10 passed, 0 skipped | both throwing tests |
| f | startGame('other') | FAILED-AS-EXPECTED | 7 failed, 5 passed, 0 skipped | open(false), close, second open, ... |
| g | stopGame('other') | FAILED-AS-EXPECTED | 5 failed, 7 passed, 0 skipped | close, pagehide tests, reopen, ... |
| h | remove `if (!opened) return;` in close | PASSED-UNEXPECTEDLY | 0 failed, 12 passed, 0 skipped | none |

### Mutant h: equivalent, confirmed
Invariant: `started` becomes true only in `open`, right after `opened = true`, and `close` resets
`started = false` and `unsubscribe = null` whenever it runs past the guard. So whenever
`opened` is false, `started` is false and `unsubscribe` is null (initial state also satisfies it).
Without the guard, a close while not open does `opened = false` (no change), skips unsubscribe
(null), reads `owned = false`, sets `started = false` (no change) and skips stopGame. Every
observable (calls on demo, listener count, isOpen, startedByGame) is identical. The only changed
thing is the early return itself. A stale pagehide listener that survived a failed unsubscribe
would also be harmless for the same reason. No observable behaviour differs. The guard is
defensive redundancy, not a test gap. The task's "`close` without the `isOpen` guard" mutation
therefore cannot be killed by any test and should be recorded as equivalent.

## 5. Test quality
No tautologies: every assertion compares recorded demo calls, listener count, or state against
literal expected values. The fake page source is a real Set, so unsubscribe is observable.

Weaknesses (not blocking):
1. `open(true)` then `open(false)` while open is not tested (only open(false) followed by open(true)).
   The same `if (opened) return;` guards both, and mutant c is killed, so risk is low.
2. A `pagehide` listener invoked after close cannot be tested with this fake, because it removes the
   listener. A fake that keeps a stale listener would exercise the close guard (mutant h stays
   equivalent either way).
3. A throwing `unsubscribe` is not handled by the code: `close` would throw after setting
   `opened = false` and before the `stopGame` call, leaving the session running. G3.7 only names
   start/stop, so this is outside the spec, but it breaks the "overlay can always close" intent
   in the doc comment. Consider a note for Task 7.
4. G3.3 (visibilitychange) and G3.4 (game over) are covered only structurally by the API-shape test.
   This matches the task text ("a test that the public API has only open, close, isOpen"; the
   builder also lists startedByGame, which the design includes).
5. "pagehide while open ... once" calls `pagehide()` twice but the second call hits an
   already-unsubscribed fake, so it checks unsubscribe rather than the close guard.

## 6. REDO fix list
None.
