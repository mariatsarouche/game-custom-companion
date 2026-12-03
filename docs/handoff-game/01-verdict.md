VERDICT: PASS

# Verdict, Task 1 (pure game module and harness), branch stretch-game

## 1. Raw evidence

### git status --short / git diff --stat (before mutations)
```
 M .kiro/specs/stretch-game/design.md
 M .kiro/specs/stretch-game/tasks.md
?? src/ui/game/
 .kiro/specs/stretch-game/design.md | 18 ++++++++++--------
 .kiro/specs/stretch-game/tasks.md  |  6 +++---
 2 files changed, 13 insertions(+), 11 deletions(-)
```
`src/ui/game/` holds exactly: harness.test.tsx, jumpGame.property.test.ts, jumpGame.test.ts, jumpGame.ts. No other file changed. Spec edits: design.md (names/signatures, `unitsPerPoint`), tasks.md (216 -> 228 twice, `pointsPerUnit` -> `unitsPerPoint`).

### SPEC=stretch-game npm run verify (colour stripped, tail)
```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  74 passed (74)
      Tests  1041 passed (1041)
   Start at  07:37:59
   Duration  33.13s (tests 88%, import 10%, transform 2%, worker 1%)
exit=0
== task ticks (stretch-game) ==
77:- [ ] 1. Pure game module and the test harness check
```
Baseline 71 files / 1010 tests. Now 74 / 1041: +3 files, +31 tests (30 in the two jumpGame files, 1 harness). Matches the builder's report. No skipped tests.

### Forbidden-name grep
```
$ grep -nE "\b(Date|window|document|requestAnimationFrame|any)\b|Math\.random" src/ui/game/jumpGame.ts
(no output, exit 1)
```
Clean, comments included. The only import is `import type { Rng } from '../../core/rng';`.

## 2. Criteria table

| Task 1 bullet | Test (file > name) | Result |
|---|---|---|
| createGame: ready, speed 180, score 0 | jumpGame.test.ts > createGame and jump > createGame starts ready on the ground at the start speed with score 0 | covered |
| step in ready and over returns same state | ... > step in ready and over returns the same state | covered |
| first jump ready -> running, upward velocity | ... > the first jump goes from ready to running with upward velocity | covered |
| gravity and landing, ghostY never below 0 | ... > a jump rises, falls and lands exactly on the ground in about air time (checks ghostY >= 0 every step, ends at 0 with vy 0) | covered. "Exact landing frame" is checked as a window (air time -20/+40 ms), not one exact frame. Judged acceptable. |
| no double jump | ... > jump does nothing in the air and nothing when over; J5 | covered |
| jump again after landing | ... > after landing the ghost can jump again | covered (extra) |
| dt clamp: 1000 ms = 50 ms; negative moves nothing | jumpGame.test.ts > step time > a long step counts as 50 ms, a zero or negative or invalid step moves nothing | covered |
| speed at 0/40/80 s = 180/300/420, cap at 200 s | > speed and score > speedAt is 180, 300, 420 at 0, 40 and 80 s and stays at the cap | covered |
| reduced 228 at 40 s, cap reached later | > reduced motion speeds up at 40 percent of the rate: 228 at 40 s, the cap at 200 s; also > a running round reaches the speed for its elapsed time (normal and reduced) | covered |
| score = floor(distance/10) | > score is floor(distance / 10) at every step | covered |
| collision: touching no hit, 1 overlap hit, 1 apart none (both axes) | > collision > touching edges is no hit, ... (horizontal); > touching, overlapping and clear heights (vertical) | covered |
| ghost high enough: none; just below top: hit | > collision > just below the top of an obstacle is a hit, high enough is clear | covered |
| hitbox graze | > collision > the default hitbox forgives a graze ... | covered |
| phase over and score freezes | > collision > a hit ends the round, and the round then ignores steps (score frozen) (asserts `toBe(over)`, same object, so the score cannot change) | covered |
| first obstacle at distance 240 | > obstacles > the first obstacle enters at the right edge on the first step at or past distance 240 | covered |
| obstacles leave the left edge | > obstacles > an obstacle that has left the world on the left is dropped | covered |
| sizes only from the fixed list | > obstacles > sizes come only from the fixed list | covered |
| peak clears tallest by >= 10 | > jump numbers > the jump peak clears the tallest obstacle by at least 10 units | covered |
| J1 determinism + guards (seeds 0, 2^32-1, 0 and many steps) + liveness | property > J1 determinism > the same seed and the same inputs ...; > different seeds give different obstacle sequences (liveness) | covered. Guard object asserts zero, max, short, long. |
| J2 fair gaps, perfect bot 120 s on 20 seeds, late bot dies | property > J2 fair gaps > every spawn leaves at least ...; > a centred-jump bot survives 120 s on 20 seeds, and a late bot dies on all of them | covered. Guards: spawnCount > 100, min speed < 200, max speed > 415. |
| J3 monotonic and bounds | property > J3 monotonic values and bounds > ... | covered. Guards: negative and long dt, airborne, scored. |
| J4 reduced slower | property > J4 reduced motion is slower > ... | covered |
| J5 no double jump | property > J5 no double jump > a jump call at any moment ... (liveness: airborneCalls > 20) | covered |
| source scan | jumpGame.test.ts > purity > jumpGame.ts uses no clock, random, DOM, React or any (reads source via import.meta.glob ?raw, guards length > 500, strips comments, checks the import list equals `['../../core/rng']`) | covered |
| harness test | harness.test.tsx > test harness > renderToStaticMarkup renders a component in this Vitest setup ... | covered, passes |
| golden value for draw order (mutation g) | jumpGame.test.ts > golden run > seed 42 gives the recorded obstacles | covered |

Deviations from tasks.md, judged:
- Reduced speed 228 at 40 s: correct (180 + 3 * 0.4 * 40 = 228). tasks.md was fixed in both places (Task 1 and Task 8). OK.
- Signatures: `createGame(options, config?)`, `jump(state, config?)`, `step(state, dtMs, rng, config?)`, `jumpDistance(speed, config?)`, `hits(...)`. design.md was updated to match. OK.
- Doc leftover (non-blocking): the design.md `GameState` block still names `pumpkins: Pumpkin[]` and `nextSpawnX` (lines 86-87), while the code uses `obstacles: Obstacle[]` and `nextSpawnAt`. design.md says "Obstacles are named Obstacle (not Pumpkin)" but not `nextSpawnX`. Later tasks should use the code names.
- Extra exports `airTime`, `jumpPeak`, `speedAt`, `hits`, `DEFAULT_CONFIG` beyond the task's list. Harmless.

## 3. Mutations (only jumpGame.test.ts and jumpGame.property.test.ts run; every run restored and `cmp` reported identical)

Every run printed no "skipped" in the summary, so skipped = 0. Test totals per run: 30 tests (2 files).

| # | Mutation | Failed | Skipped | Failing tests | Result |
|---|---|---|---|---|---|
| a | `gRight > oLeft` -> `>=` | 1 | 0 | test > collision > touching edges is no hit ... (horizontal) | FAILED-AS-EXPECTED |
| b | `hitboxFactor: 0.8` -> `1` | 2 | 0 | test > collision > just below the top ...; > the default hitbox forgives a graze ... | FAILED-AS-EXPECTED |
| c | `Math.min(config.maxSpeed` -> `Math.max` | 6 | 0 | property J2, J4; test golden run, running round speed, reduced 228, speedAt | FAILED-AS-EXPECTED |
| d | `(reduced ? ... : 1)` -> `1` | 3 | 0 | property J4; test running round speed; test reduced 228 | FAILED-AS-EXPECTED |
| e | remove `Math.min(..., config.maxStepMs)` clamp | 1 | 0 | test > step time > a long step counts as 50 ms ... | FAILED-AS-EXPECTED |
| f | `gapMarginFactor: 1.15` -> `1` | 2 | 0 | property J2 fair gaps (spacing test); test golden run | FAILED-AS-EXPECTED |
| g | draw extra spacing before size (edit: `extraFirst = rng.next() * gapRandomExtra` before the `index` line) | 1 | 0 | test > golden run > seed 42 ... | FAILED-AS-EXPECTED |
| h | `Math.floor(distance / unitsPerPoint)` -> `Math.round` | 1 | 0 | test > score is floor(distance / 10) at every step | FAILED-AS-EXPECTED |
| i | `isGrounded` -> `return true;` | 2 | 0 | property J5; test > jump does nothing in the air ... | FAILED-AS-EXPECTED |
| j | `phase !== 'running'` -> `phase === 'ready'` | 2 | 0 | test > collision > a hit ends the round ...; > step in ready and over returns the same state | FAILED-AS-EXPECTED |
| k | `unitsPerPoint: 10,` -> `100,` | 2 | 0 | property J3 (scored guard); test > score is floor(distance / 10) | FAILED-AS-EXPECTED |

Property-mutation repeats (`npx vitest run src/ui/game/jumpGame.property.test.ts` x 20 on the mutated file):
- (f) gap margin 1.15 -> 1: detected 20/20 (need >= 18).
- (i) jump while airborne: detected 20/20 (need >= 18).

Raw sample of one run (mutation f, colour stripped, filtered):
```
 FAIL  src/ui/game/jumpGame.property.test.ts > J2 fair gaps > every spawn leaves at least jumpDistance * 1.15 + width before the next, at every speed reached
 FAIL  src/ui/game/jumpGame.test.ts > golden run > seed 42 gives the recorded obstacles (guards the order of random draws)
 Test Files  2 failed (2)
      Tests  2 failed | 28 passed (30)
RESTORED-IDENTICAL
```

## 4. Property test quality and weaknesses

Good:
- Seeds 0 and 2^32-1 are in `seedArb` and J1 asserts they were generated. J1 scripts include 0 to 10 and 620 to 900 steps, asserted. J3 includes negative dt (-20) and dt up to 200 (over 50), asserted. J2 asserts liveness and low/high speed coverage. A late bot proves the perfect bot's survival is not trivial. J2 uses the literal 1.15, not the config constant, so it is not tautological for the margin.

Weaknesses (none blocking; listed for later tasks or a cleanup):
1. J1 cannot detect a draw-order change. It compares two runs of the same code, so mutation g is caught only by the seed-42 golden test. The golden test is the sole guard for draw order.
2. J1 and J3 use random jump scripts, so most rounds end in the first seconds (a collision). Later steps of the long scripts are no-ops on an `over` state. J3 frames are at most 400 x 200 ms, but in practice speeds stay far below the 420 cap, so the "speed <= maxSpeed" assertion in J3 is exercised only by unit tests and J2 (c was still caught by J2, J4 and unit tests).
3. J3 bounds read `DEFAULT_CONFIG.startSpeed` and `maxSpeed`, the same constants the code uses (a mild tautology). The unit tests pin the literals 180/300/420, which covers this.
4. J4's generator stops at 79.9 s, so it never tests the region between 80 s and 200 s where the reduced speed is below the cap while normal is at the cap. A fixed assertion at 150 s covers one point.
5. J5 airborne check uses an obstacle-free config and a fresh `SeededRng(1)` per step, so it never tests jump during a round with obstacles. The liveness count guard is present.
6. J2 has no assertion that seeds 0 and 2^32-1 were generated (J1 does). With 20 runs, `fc.oneof` will usually include them, but this is not guarded. J2 and J3 never feed NaN or Infinity as dt (the unit test covers NaN only).
7. The landing test uses `airTime()` and `jumpPeak()` from the module under test for its tolerance window. The separate "jump numbers" test pins the literals (0.4769, 85.8, 200.3, 73.9), so the combination is sound.
8. The mutation script's regexes in the task text are source-specific; no test inspects the source for them, which is correct.

## 5. Final state proof

After all mutations:
```
$ git status --short
 M .kiro/specs/stretch-game/design.md
 M .kiro/specs/stretch-game/tasks.md
?? src/ui/game/
$ git diff --stat
 .kiro/specs/stretch-game/design.md | 18 ++++++++++--------
 .kiro/specs/stretch-game/tasks.md  |  6 +++---
 2 files changed, 13 insertions(+), 11 deletions(-)
$ cmp src/ui/game/jumpGame.ts /projects/sandbox/.tools/v1.orig && echo same
same
$ npx vitest run src/ui/game
 Test Files  3 passed (3)
      Tests  31 passed (31)
```
Output matches the pre-mutation state. This verdict file is the only new file in the repo (`docs/handoff-game/01-verdict.md`, new folder). Helper files for the mutations (`v1.orig`, `vmut.py`, `vrun.sh`) were written to `/projects/sandbox/.tools/`, outside the repo.

## 6. REDO list

None.
