VERDICT: PASS

Verifier for Task 10, branch `extension`, commits 852a6d3 (fix, tests, notes) and 5f252a6 (vsix 0.0.4).
`git status` was clean at the start and at the end. Scratch work is under `/projects/sandbox/scratch`
(`pre3/` is 852a6d3~1, `cur/` is HEAD plus throwaway tests). Mutations were done with `.orig` copies,
restored and `cmp`ed, none left behind.

## Root-cause opinion

The causes in `10-state-bug-notes.md` are correct, with two comments.

1. Tier not saved, computed only on a tick (cause 1). Correct. On 0.0.3 `engine.getSnapshot().tier` is 0 until the
   first tick (`src/core/engine.ts`, "Evaluated only on tick (initial 0)"), while continuous is computed live
   from the saved sessions. That is the "Continuous: 30 min, no background" tooltip.
2. Tier drops to 0 when no session is open (cause 2). Correct. `engine.tick` passes `continuousMinutes: running ? ... : 0`.
   `observeRun` keeps `lastReminderTier` for the same run, so the climb back to tier 2 is silent. This is the
   hypothesis of the request ("continuous kept, tier reset to 0, reminded flags kept"), and it is a real cause.
3. Continuous is wall time since the run start (cause 3). Correct: `computeContinuousMinutes = (now - runStart)`
   counts short idle gaps, so 30 > 13 is possible.
4. Stop at the tick time, not when counting ended (cause 4). Correct: the 0.0.3 test "sleep with no ticks" counts 63 min.
5. Settings change does not update the tier until the next tick (cause 5). Correct and visible (test fails on 0.0.3).
   It does NOT lose a message: the request's test 2 (maxContinuous 120 -> 2) passes on 0.0.3, so a settings
   change is not the cause of BUG 1. The notes say this plainly.

BUG 1 (no message at all) is explained only as "a run already reminded at that tier". That is plausible
(causes 2 and 3) but not proven on the user's machine; the notes admit it and point to the Output log. I agree.

The fix addresses all five. The host keeps a counted-only run (`run.ts`), recomputes the tier at activation,
on every poll and on every settings change, stops counting at `min(now, max(sessionStart, activeUntil))`, closes an
open stretch at its last heartbeat on reload and on a sleep (same threshold as the engine), saves the run and the
reminder flags together (`runStore.ts`, zod-validated). `src/core` is untouched.

Comment on the notes: cause 3 says "with idleMinutes 5 plus a 10 minute break a run only ended after 15
untouched minutes". That is still true on 0.0.4 (measured: the run ended after 15 idle minutes, because the
break is measured from the end of counting, last activity + idleMinutes). The fix did not change it and it is
arguably intended; only the wording of the notes is misleading.

## Criteria

| # | Criterion | Result | Evidence |
|---|---|---|---|
| A1 | Tests 1-3 exist, real `./extension` `activate()`, `vi.mock('vscode')`, `fakeVscode.test-helper.ts`, shared globalState across deactivate/activate | PASS | `extension/src/extension.state.integration.test.ts` (10 tests): reload tests use one `makeMemento()` for both activations; settings test uses `fake.setSettings` -> `onDidChangeConfiguration`; idle tests present |
| A2 | Current tree | PASS | `npx vitest run extension/src/extension.state`: 10 passed |
| A3 | On 0.0.3 (`git archive 852a6d3~1`, node_modules symlinked, two files copied) | PASS | 7 failed / 3 passed, identical to the notes table (below) |
| B | Root cause and new-bug review | PASS with minor findings | see Findings |
| C | BUG 3 | PASS | one `createItem` in `statusItems.ts`; text `$(cc-ghost) N min` (`statusView.ts`); `color = settings.colour ?? costumeColour(costume)`; tier background via `TIER_BACKGROUNDS`; tooltip; `item.command = CHOOSE_COSTUME_COMMAND`; no emoji in non-test code (grep of `extension/src` empty) |
| D1 | Version | PASS | `extension/package.json` 0.0.4; vsix `extension/package.json` 0.0.4 |
| D2 | One commit swaps vsix | PASS | `git show --stat 5f252a6`: removes `costume-companion-0.0.3.vsix`, adds `costume-companion-0.0.4.vsix`; `git ls-files | grep vsix`: only 0.0.4 |
| D3 | vsix dist = fresh build | PASS | `cmp` of vsix `extension/dist/extension.js` and a fresh `npm run build`: identical (sha256 4bf081a1...385cf); build is deterministic (same hash before and after) |
| D4 | No tests or src in vsix | PASS | vsix contents: `extension.js`, `cc-ghost.woff`, `icon.png`, `LICENSE.txt`, `package.json`, `readme.md`, manifest, content types |
| D5 | README | PASS | one item, "Continuous time is counted time only", install 0.0.4, privacy mentions saved reminders, 0.0.3 update note |
| E1 | `npx vitest run extension` | PASS | 11 files / 111 tests |
| E2 | Extension typecheck, build | PASS | `tsc -p tsconfig.json --noEmit` exit 0; `npm run build` ok (799.2kb) |
| E3 | Root `npm run verify` x3 | PASS | exit=0 three times, typecheck 0, lint 0, 82 files / 1086 tests each, `git status` empty inside the run |
| E4 | `dist-hash.sh` | PASS | f80b1c8d94eb140da14cc46e73c134bdcd9e8b744ad20a55e876cf97d2ac3e36 = baseline |
| E5 | `git diff f7223bb --stat -- src desktop .kiro/steering vite.config.ts index.web.html index.desktop.html` | PASS | empty |
| E6 | Mutations | PASS with 2 gaps | below |

### A3: result on 0.0.3 per test

| Test | 0.0.3 | 0.0.4 |
|---|---|---|
| (1) reload at tier 2: consistent at once | FAIL | pass |
| (1) reload after idle gap < break: continuous <= today | FAIL | pass |
| (1) reload at tier 1 then tier 2: no silent climb | FAIL | pass |
| reload after a real break: new run | pass | pass |
| (2) maxContinuous 120 -> 2 mid-run: tier 1 and tier 2 messages appear | **pass** (not the cause) | pass |
| status bar shows the new tier when the setting changes | FAIL | pass |
| (3) idle gap < break not counted as continuous | FAIL | pass |
| continuous 0 after a break, today kept | pass | pass |
| (3) sleep without ticks not counted | FAIL | pass |
| invalid saved run state | FAIL (no such state) | pass |

Of the three requested tests: 1 fails on 0.0.3 (cause), 3 fails on 0.0.3 (cause), 2 passes on 0.0.3 (settings change is
not the cause of the lost message; only the status bar lag it exposes is a real, separate bug). Matches the notes.

### E6: mutations (full `npx vitest run extension` each)

| Mutation | Result |
|---|---|
| (a) host.ts `let tier = 0` instead of `computeCurrentTier(...)` | **no test fails (111 pass)**. Equivalent mutant at `activate()` level: `extension.ts` calls `host.applySettings()` before the first render, and `applySettings` calls `updateTier(now)`, which recomputes the tier and runs `observeRun`. The initial line is redundant for the extension; only `host.status()` straight after `createHost` would see tier 0, and no host test reads it. Not a behaviour bug. Gap, see F1 |
| (b) run.ts `>= breakMs` -> `> breakMs` | 1 fails: run.test.ts "a gap of exactly the break starts a new run" (no integration test sees it) |
| (c) host.ts stop at `now` instead of clamped `until` | 1 fails: host.test.ts "closes the session when focus is lost". The sleep and idle integration tests do not fail (idleMinutes 1 and ticks every 15 s make the difference at most 15 s, below the 1-minute floor) |
| (d) run.ts viewRun uses `now - runStart` | 5 fail, incl. 2 integration tests (reload after idle gap, idle gap not continuous) |
| (e) host.ts `running: true` always | **no test fails**. Gap, see F2 |

All files restored and compared with `cmp`; no `.orig` left (`ls extension/src | grep orig` empty).

## Findings

Real behaviour checked with throwaway integration tests in `scratch/cur` (idleMinutes 5, break 10, maxContinuous 10):

- (i) Focus lost 2 min, regained within idleMinutes: the 2 minutes are not counted (3 + 3 min of typing gave today 5, continuous 5). OK.
- (ii) Sleep of 4 min (> 120 s, < idleMinutes): not counted, session closed at the last heartbeat, a new one opens at the next tick. Today/continuous consistent, also after a reload (today 8, continuous 8). OK.
- (iii) breakLength changed mid-run:
  - while counting (10 -> 30): continuous kept, tier kept, no extra message. OK.
  - while idle, 10 -> 1: the run ends at once (continuous 0, tier 0, flags reset), as the core does. Setting back to 30 revives the run (13 min, tier 2) and a second tier-2 warning shows when typing resumes. Only on a flip-flop of the setting. Minor, same semantics as the core. F3.
- Reminders while not counting: lowering maxContinuous during a pause makes the status bar red at once, but no message until counting resumes, then exactly one. Correct. With mutation (e) the message comes during the pause, so the behaviour is right and untested (F2).
- Continuous > today in a same-day run: not found. Stretches use the same start and end instants in the engine and the run (same `now`, same clamp), and both close at the last heartbeat on reload and sleep. One theoretical window: the engine saves through an async queue and the run saves synchronously, so a hard kill between the two writes can leave the run up to one tick (15 s) ahead of the engine session. Cosmetic.
- Run state vs engine sessions: the `else if (open === undefined && run.openSince !== null)` branch keeps them in step after an engine-side close; the reverse mismatch (engine open, run closed) cannot be reached after startup, and heals on the next stop.
- Flags reset wrongly: no. `observeRun` is fed the run start of the counted run; a reload inside the break window keeps the flags (test 3 of the reload group), a reload after a break resets them (test 4).
- Idle window counts: the last `idleMinutes` after the last activity are counted (counting ends at last activity + idleMinutes). So a tier-2 message can arrive up to 5 minutes after the last keystroke. This is the documented "overcount up to idleMinutes" in the README. Not new.

Minor, non-blocking follow-ups (no REDO):

- F1. No test reads the tier directly after `createHost` (mutation a). Add a host.test.ts case: restore a saved tier-2 run, `createHost`, `status().tier === 2` before any `applySettings`/`poll`. Or drop the redundant initial computation.
- F2. No test for "no reminder while not counting" (mutation e). Add an integration test: code 4 min, idle until counting pauses, `setSettings({ maxContinuous: 3 })`, tick, expect 0 messages, then type and expect exactly 1. A working version of this test is in the verifier's scratch (`scratch/cur/extension/src/extra.integration.test.ts`, describe "e-gap"); it passes on the current code and fails under mutation (e).
- F3. breakLength flip-flop can repeat a reminder (see iii). Acceptable.
- F4. `host.poll()` calls `save()` on every poll, so `globalState.update` runs about 4 times per minute even when idle (measured 261 updates in 60 idle minutes). The engine itself only saves on change. Cheap fix: skip the write when the serialised string equals the last one written.
- F5. Notes cause 3 wording (15 untouched minutes) describes behaviour that is unchanged; reword or state that it is by design.
- F6. The notes table was produced on 902d783; the same 7/3 split reproduces on 852a6d3~1.
