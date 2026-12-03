# Future work (parked)

Only items that were said or decided. The source is in brackets.

## New idea
- Productivity mode: a caring companion for people who work or study, with messages like "drink
  some water" and "stand up for a bit", and no jump scares or scary messages. Keep the wording as
  nudges, with no medical claims (product pillar). [my idea, Nov 11]

## Out of scope for the hackathon [scope.md]
- Steam connection (API, owned games, achievements, wishlist).
- LLM provider (Ollama or API key line generation).
- Discount likelihood estimates.
- Windows packaging.
- Signed or installable `.deb` (a dev build only for v1).
- CI workflow.
- Tray icon and auto-start at login.

## Only if ahead of schedule, decide at the Nov 27 checkpoint [scope.md]
- A second or third option on each theme axis (v1 ships one character pack and one modifier).

## Deferred until after core-v1 [execution order note in tasks.md]
- 90-day compaction (R10.5) and the `dailyTotals` map.
- Soft delete Step 4: `MATCHES_REMOVED` when re-adding a removed game (R1.6).
- Soft delete Step 5: `restoreGame` (R1.7).
- Prettier: dropped from Task 1's list, not installed.
- Configurable notification frequency: the core spec only issues one reminder per tier per run.
  [planner session, approved with its defaults]

## Decisions still open [kiro-log, Nov 6]
- The modifier-to-ceiling table (tier thresholds are now set at 0.75 and 1.0).
- Severity-template wording per tier, and the no-repeat window size.
- Steam duplicate handling, and the split between local files and the Web API.


## Things i noticed while testing 
While testing the desktop app on a real game, I noticed the ghost goes quiet after its tier-2 reminder. The next step is repeating reminders while you keep playing past your limit.
- Ghost jump ideas not done: sound effects, a pumpkin picture of your own at `src/ui/game/pumpkin.svg` (drop it in, no code change), a smaller toast layout on phones while the game is open, and a keyboard route to the toast buttons while the game is open.

- Demo clock: after "1 h" + "1 h" (tier 2), a reload ends at tier 0,
  while "3 h" resumes at tier 2. Demo fast-forward only; not seen
  with real play. Found by the Task 13 review on Dec 3.
- Tier baseline: the shake guard uses a 1.5 s settle window after
  load; a cleaner fix is a "first tick done" signal from the engine.
