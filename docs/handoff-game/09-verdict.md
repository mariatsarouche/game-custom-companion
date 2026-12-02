VERDICT: PASS

## Evidence (raw, this turn)

### git status --short / diff --stat
```
 M src/ui/game/draw.test.ts
 M src/ui/game/jumpGame.test.ts
 M src/ui/game/jumpGame.ts
 src/ui/game/draw.test.ts     | 20 ++++++++++----------
 src/ui/game/jumpGame.test.ts | 11 +++++++++++
 src/ui/game/jumpGame.ts      |  4 ++--
 3 files changed, 23 insertions(+), 12 deletions(-)
```
Full `git diff` was read: jumpGame.ts `groundY: 130 -> 158` plus comment; draw.test.ts coordinates
(fillRect(0,158,320,2), arc(..,146,12), fillRect(48,124,26,34), ghostY 10 -> 114, drawImage obstacle y 134, ghost y 124);
jumpGame.test.ts new `describe('world layout')` with two tests (lines 239-248 of the new file). Nothing else changed.

### SPEC=stretch-game npm run verify
```
== typecheck == exit=0
== lint == exit=0
== tests ==
 Test Files  86 passed (86)
      Tests  1182 passed (1182)
exit=0
```
Baseline 86 / 1180, now 86 / 1182 (+2 new tests). No ticks changed (all tasks still `[ ]` as before).

### groundY uses (`grep -rn groundY src`)
```
src/ui/game/jumpGame.ts:19:  groundY: number;
src/ui/game/jumpGame.ts:49:  groundY: 158,
src/ui/game/jumpGame.test.ts:241 / 245 (new tests)
src/ui/game/draw.ts:38 ground line fillRect(0, groundY, w, GROUND_LINE_HEIGHT)
src/ui/game/draw.ts:41 obstacle image y = groundY - o.height
src/ui/game/draw.ts:45 obstacle circle centre y = groundY - o.height/2
src/ui/game/draw.ts:50 ghost top = groundY - ghostY - g.height
```
Judgement: groundY appears only in drawing (draw.ts) and the type/default. `jumpGame.ts` has no other use, so `hits`
(collision, based on heights above the ground) and the physics are independent of it. The property tests (perfect bot
survives 120 s, late bot dies) are unchanged and pass. Peak check: jumpPeak = 620^2/(2*2600) ~ 73.9, so
158 - 73.9 - 34 ~ 50 >= 0 (the ghost top stays well inside the world; previously ~22).

### Build
`npm run build:web` -> `built in 183ms`, no errors.

### Final
git status / diff --stat identical to the above (only the 3 intended files). `npx vitest run src/ui/game`:
Test Files 14 passed (14), Tests 161 passed (161), 0 skipped.

## Criteria
| Criterion | Covered by | Result |
|---|---|---|
| (a) no empty strip under ground line | jumpGame.test.ts 'world layout' > 'the ground line ends at the bottom edge of the world' (groundY + 2 == worldHeight); draw.test.ts 'fills the sky, then draws the ground line' (fillRect(0,158,320,2)) | PASS |
| (b) ghost and obstacle at the right height vs new ground | draw.test.ts: exact-calls frame (circle 146, ghost 124), no-picture circle, every-obstacle circle, circle-when-file-absent, image obstacle y 134, ghost rect at ghostY 10 -> 114, ghost image y 124 | PASS |
| (c) ghost at the top of a jump inside the world | jumpGame.test.ts 'world layout' > 'the ghost at the top of a jump stays inside the world' (groundY - jumpPeak() - ghost.height >= 0) | PASS |
| Browser look (ground line at canvas bottom, ghost mid-jump) | builder's Playwright screenshot only | NOT RUN BY AGENT |

## Mutations (only the 3 game test files run; each restored and `cmp` clean)
| Mutation | Failed | Passed | Skipped | Caught by |
|---|---|---|---|---|
| jumpGame.ts groundY 158 -> 130 | 9 | 33 | 0 | 8 draw tests + 'world layout' ground test (132 != 160) |
| groundY -> 150 | 9 | 33 | 0 | same set (152 != 160) |
| groundY -> 159 | 9 | 33 | 0 | same set (161 != 160) |
| draw.ts GROUND_LINE_HEIGHT 2 -> 1 | 2 | 40 | 0 | draw.test.ts 'fills the sky, then draws the ground line' and 'exact calls' frame only |

Skipped count is 0 in every run (no skip lines in output; Tests lines show only failed/passed).
(Skipped was read from the vitest summary: the grep for "skipped" matched nothing.)

## Weaknesses
- The first 'world layout' test hard-codes `2` rather than importing GROUND_LINE_HEIGHT (not exported from draw.ts).
  Mutating the height to 1 is NOT caught by 'world layout'; it is caught only by the draw.test.ts call-list tests, which
  also hard-code 2. So the strip guarantee relies on two independent hard-coded 2s, and changing the line height requires
  editing both test files; but a silent drift is still caught by draw.test.ts, so this is a minor maintenance cost, not a gap.
  Note with height 1 and groundY 158 the strip would be 1 unit, and no 'world layout' test would flag it; draw.test.ts does.
- The 'world layout' tests do not check the rendered bottom edge directly; (a) is verified by arithmetic plus the draw call.
- Browser behaviour not verified by this agent.

## REDO fix list
None.
