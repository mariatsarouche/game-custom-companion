# Task 10: state after reload, idle counted as continuous, one status bar item

## Reports
- BUG 2 (0.0.2, after Developer: Reload Window, maxContinuous 12): tooltip "Today: 13 min,
  Continuous: 30 min, Mood: spooky", no background; red one tick later.
- BUG 1 (0.0.1): tier 2 background, no message, notification centre empty. Real globalState.
- BUG 3: ghost and minutes were two items with a gap.

## Reproduction (extension/src/extension.state.integration.test.ts, real activate(), mocked
vscode, fake timers, the SAME globalState across deactivate/activate)
Run on the 0.0.3 code (git archive 902d783 plus the new test files): 7 of 10 fail.
| Test | 0.0.3 | 0.0.4 |
|---|---|---|
| reload at tier 2: today, continuous, tier consistent at once | FAIL (tier 0) | pass |
| reload after an idle gap < break: continuous <= today | FAIL (13 > 8) | pass |
| reload at tier 1, then tier 2: one warning, no silent climb | FAIL (tier 0 after reload) | pass |
| reload after a real break: new run, reminders again | pass | pass |
| maxContinuous 120 -> 2 after 1 min: info and warning | pass | pass |
| status bar shows the new tier as soon as the setting changes | FAIL (tier 0 until a tick) | pass |
| idle gap < break not counted as continuous | FAIL (9 vs 4) | pass |
| continuous 0 after a break, today kept | pass | pass |
| sleep without ticks not counted | FAIL (63 min counted) | pass |
| invalid saved run state: new run, logged | FAIL (no such state) | pass |

## Causes
1. The engine's tier is not saved and is only computed on a tick. After activate() the status bar
   read tier 0 next to the restored continuous minutes (BUG 2, first half).
2. The engine computes the tier from continuous time only while a session is open. Right after a
   reload, and every time counting paused, the tier fell to 0 and climbed back at the next
   counted tick. The run's "already reminded" flags are saved, so that climb gave no message
   (BUG 2, "red a tick later", and the silent climb in the hypothesis).
3. The engine counts idle gaps shorter than the break as play (core design, R7). Continuous was
   wall time since the run start, so it could exceed today's counted time (30 > 13), and with
   idleMinutes 5 plus a 10 minute break a run only ended after 15 untouched minutes.
4. When counting stopped, the session was closed at the tick time, not when counting ended. After
   a sleep longer than idleMinutes the whole sleep was counted (today and continuous).
5. A settings change did not update the tier until the next tick.
For BUG 1: the mid-run settings change test shows both messages on 0.0.3, so that path is not
the cause. With saved state, the only way to get no message for a tier rise is a run that was
already reminded at that tier. Causes 2 and 3 made runs long-lived and the tier drop and climb
again silently, which matches what you saw. I cannot see what happened on your machine; the
Output log in 0.0.4 shows it.

## Fix (extension only; src/core unchanged)
- The extension keeps its own run (extension/src/run.ts): counted stretches only; a gap >= break
  starts a new run; an open stretch closes at its last heartbeat on reload and on a sleep (same
  rule and threshold as the engine). Saved with the run's reminder state under
  costumeCompanion.run (runStore.ts, validated with zod; invalid data starts a new run and logs
  RUN_STATE_INVALID).
- Tier and reminders are computed in host.ts with the core's pure functions (computeTier,
  observeRun, expireReminders, issueReminder, acknowledgeReminder) from counted continuous time and
  the engine's today total. The engine still keeps sessions, today and week totals, goals and
  packs; its own tier and reminder events are ignored.
- The tier is computed at activation and on every settings change, not only on ticks. It no longer
  drops to 0 while counting pauses; it ends with the run (after the break).
- Counting stops at the moment it ended (last activity + idleMinutes, or focus lost), not at the
  tick.
- BUG 3: one status bar item "$(cc-ghost) 42 min" in the costume colour, tier background, tooltip,
  Choose costume command.

## Known limits
- A run that crosses midnight can be longer than today's total.
- Updating from 0.0.3 or older starts a new run (no saved run yet); today's total is kept.
