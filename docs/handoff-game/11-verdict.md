VERDICT: PASS

# Verdict 11: wind streaks (polish), Ghost jump

Verifier ran on branch stretch-game, HEAD c9f52dd, uncommitted working tree.

## 1. Evidence (raw, colour stripped)

`git status --short`:
```
 M .kiro/specs/stretch-game/design.md
 M docs/handoff-game/browser-check.md
 M src/ui/game/GameOverlay.tsx
 M src/ui/game/draw.test.ts
 M src/ui/game/draw.ts
 M src/ui/game/gameCss.test.ts
 M src/ui/game/jumpGame.test.ts
 M src/ui/game/jumpGame.ts
 M src/ui/game/round.test.ts
 M src/ui/game/round.ts
?? docs/handoff-game/screenshots/jump-streaks.png
```
(`11-verdict.md` is the one new file from this verifier, so it was not yet listed when the status above was taken.)

`git diff --stat`: 10 files changed, 264 insertions(+), 3 deletions(-)
(design.md 11, browser-check.md 13, GameOverlay.tsx 2, draw.test.ts 58, draw.ts 9, gameCss.test.ts 10, jumpGame.test.ts 103, jumpGame.ts 49, round.test.ts 8, round.ts 4)

`SPEC=stretch-game npm run verify` (tail; the head with the stat block was cut by my `tail -40`):
```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  86 passed (86)
      Tests  1214 passed (1214)
exit=0
```
86 files / 1214 tests matches the builder's report (baseline 1198, so +16). Task-tick section: all tasks still `- [ ]` (none ticked).

`git status --short -- src/core src/ports src/adapters electron src/ui/glass.css src/ui/tokens.css | wc -l` -> `0`. No change there.

## 2. Code review

(a) `step` (jumpGame.ts, seen in this turn's diff, lines about 205 to 255):
- Streaks only run under `if (streakRng !== undefined && !state.reduced)` (line 237).
- Drift is `speed * config.streakSpeedFactor * dt` (line 238). `speed` is the new speed computed earlier in the same step.
- Filter is `s.x + s.length > 0`, so a streak is dropped only when fully off the left edge.
- Top-up loop `while (streaks.length < config.streakCount)` spawns from the right edge: x = worldWidth + rng * spread.
- The returned state uses `streaks: dead ? [] : streaks`.
- `ready` and `over` hit the early `return state`. No streaks appear or stay.
- Under reduced motion or without a streak rng, `streaks` stays `state.streaks`, which is `[]` from createGame.

(b) Separate rng: `spawnStreak` takes the `streakRng` only. The obstacle code still uses `rng`. The golden-run test diff is purely additive (no existing line changed). The added test runs 400 steps with a streakRng and pins the literal spawn list `408.972 ... 1356.910`. `round.ts` takes the obstacle seed first, so the obstacle seed is unchanged, and a round test pins this.

(c) Purity: `grep -nE "Date|Math.random|window|document|requestAnimationFrame" src/ui/game/jumpGame.ts` printed no match.

(d) `draw`: the streak block sits right after `clearRect`. Guard is `state.phase === 'running' && !state.reduced && state.streaks.length > 0`. It sets `fillStyle = palette.text`, `globalAlpha = config.streakAlpha`, draws `fillRect(x, y, length, 1)`, then sets `globalAlpha = 1`. Ground line, obstacles and ghost come after.

(e) Existing draw tests: the diff in draw.test.ts only adds the `globalAlpha` accessor to the recorder and a new `describe`. No existing call-list expectation changed. Ready-phase states draw no `alpha=` calls (and the new test asserts it).

## 3. Brief-to-test table

| Brief item | Covering test |
|---|---|
| Count 3 to 5 | jumpGame.test.ts "a running round has the configured count, between 3 and 5, at every step" (checks config bounds and length at every step over 20 s) |
| Speed tied to game speed | "streaks drift left at 0.7 of the game speed, so they are faster when the game is faster" (early vs 60 s) |
| None before the first jump | "there are none in a new round, before the first jump" (createGame, started, and step on a ready state); draw: "draws no streaks before the first jump..." (ready case) |
| None after game over | step: "game over clears them, and a finished round keeps none"; draw: over case in the same draw test |
| None under reduced motion | step: "under reduced motion there are never any streaks"; draw: reduced case in "draws no streaks before the first jump, after game over or under reduced motion..." |
| Respawn at right edge | "a streak that has left on the left is replaced by a new one at or beyond the right edge" |
| Seeded random: determinism, other seed differs | "the same streak seed gives the same streaks, another seed gives other ones"; round.test.ts "a round has a separate streak rng..." |
| Obstacles unaffected by wind | "without a streak rng there are no streaks, and the obstacles are the same with or without streaks" (literal spawn list) |
| Behind ghost and obstacles | draw.test.ts "draws the streaks behind the ground line, the obstacles and the ghost" |
| Alpha 0.15 to 0.25 | draw.test.ts "the streak alpha is in the 0.15 to 0.25 band"; "draws each streak ... at low alpha, then puts the alpha back" |
| Thin lines (height 1) | the `fillRect(100,30,20,1)` expectations in draw.test.ts |
| Contrast stays OK | gameCss.test.ts "wind streaks keep the ghost at 3:1 ..." (text colour at streakAlpha over tint over white) |
| Call site passes `game.streakRng` | NOT COVERED (see weaknesses) |

## 4. Mutations

Each mutation: copy of the file to `/projects/sandbox/.tools/v11.orig`, edit, run the five-file vitest command, copy back, `cmp` (printed `restored` every time; helper script `/projects/sandbox/.tools/v11run.sh`). Every run reported only failures (no "skipped" line, so 0 skipped); the 5 files hold 91 tests.

| Mutation | Failed | Catching tests |
|---|---|---|
| (a) STREAKS UNDER REDUCED MOTION: `if (streakRng !== undefined && !state.reduced) {` -> `if (streakRng !== undefined) {` | 1 of 91 | jumpGame.test.ts > wind streaks > "under reduced motion there are never any streaks" |
| (b) STREAKS AFTER GAME OVER: `streaks: dead ? [] : streaks,` -> `streaks,` | 1 of 91 | jumpGame.test.ts > wind streaks > "game over clears them, and a finished round keeps none" |
| (c) draw.ts: remove `!state.reduced && ` | 1 of 91 | draw.test.ts > draw wind streaks > "draws no streaks before the first jump, after game over or under reduced motion, even if the state holds some" |
| (d) draw.ts: remove `state.phase === 'running' && ` | 1 of 91 | same draw.test.ts test as (c) |
| (e) drift uses `config.startSpeed` | 1 of 91 | "streaks drift left at 0.7 of the game speed, so they are faster when the game is faster" |
| (f) `streakCount: 2` | 2 of 91 | "a running round has the configured count, between 3 and 5, at every step"; "a streak that has left on the left is replaced by a new one at or beyond the right edge" |
| (f) `streakCount: 9` | 2 of 91 | same two tests |
| (g) spawn x without `worldWidth +` | 1 of 91 | "a streak that has left on the left is replaced by a new one at or beyond the right edge" |
| (h) `spawnStreak(rng, config)` (obstacle rng) | 2 of 91 | "without a streak rng there are no streaks, and the obstacles are the same with or without streaks"; "the same streak seed gives the same streaks, another seed gives other ones" |
| (i) `streakAlpha: 0.6` | 3 of 91 | draw.test.ts "draws each streak ... at low alpha, then puts the alpha back"; draw.test.ts "the streak alpha is in the 0.15 to 0.25 band"; gameCss.test.ts "wind streaks keep the ghost at 3:1 ..." |

All nine mutations were caught, none was syntax-breaking. Two user-requested deliberate failures: (a) is caught by the reduced-motion step test, (b) by the game-over step test. In both cases the draw-level guard did not need to fire (draw tests with explicit streaks in the state catch (c) and (d) separately).

## 5. Build and browser

`npm run build:web`: passes (`built in 199ms`, GameOverlay chunk 8.56 kB).

Browser items: NOT RUN BY AGENT. I looked at `docs/handoff-game/screenshots/jump-streaks.png` (760x380): four thin grey horizontal lines at different heights in the upper and middle area, ghost at the bottom left, no streak crossing the ghost. That matches `streakCount: 4`, height 1, low alpha, y between 10 and groundY-20. The pixel table (0 / 228 / 0 / 0) is plausible: 4 lines of 12 to 32 world units at the canvas scale give a couple of hundred pixels at alpha 40 to 60, and the 229 vs 228 difference fits streaks that move. I can't confirm the numbers themselves.

## 6. Weaknesses (none blocking)

- Untested glue: `GameOverlay.tsx:160` passes `game.streakRng` as the fifth argument. No test pins that call site. If it were dropped, the game would run with no streaks (silent, all unit tests green). Risk is low (one line, covered by the browser check count of 228), but a component test or a source-scan on that line would close it.
- The optional fifth parameter after `config` forces callers to write `DEFAULT_CONFIG` explicitly. Acceptable and backward compatible, but an options object would be less error-prone. A forgotten argument fails silently as "no streaks".
- Brittle: the literal spawn list `['408.972', ...]` in the obstacle-independence test breaks on any change to obstacle spawn tuning (it is also the golden-run pin, so that is arguably intended). The drift test assumes dt = 16 ms (0.016).
- Not pinned: the vertical range check only uses `streakMinY` and `groundY - 20`, so "streaks never overlap the ground line" is covered only by that bound. Streaks spawned at the first step start beyond the right edge, so the first visible streak appears after a short delay. That fits the brief.
- Contrast test uses `PALETTE_FALLBACK.text`, not the live theme palette. Same approach as the existing ghost-contrast test.

## 7. Final state

`git status --short` and `git diff --stat` after all mutations: identical to section 1 (10 modified files, 264 insertions, 3 deletions, plus the untracked screenshot; no mutation left, every `cmp` printed `restored`). `npx vitest run src/ui src/app`: `Test Files  45 passed (45)`, `Tests  501 passed (501)`.

## REDO list

None.
