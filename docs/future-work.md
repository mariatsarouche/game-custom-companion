# Future work (parked)

Only items that were said or decided. The source is in brackets.

## Done since it was parked
- Productivity mode: built as the Prism costume (calm, caring lines such as
  "drink some water", no scares, no medical claims) together with the Kiro
  extension, which counts working time. [my idea, Nov 11; built Dec 2-3]
- More theme options: three costumes (Coven, Prism, Xmas) and two scare
  levels (Mild, Intense). [scope.md checkpoint; built Dec 2]
- Soft delete Steps 4 and 5: re-adding a removed game offers Restore
  (R1.6), and Undo / restoreGame keep the history (R1.7). [built Dec 3]
- Ghost jump pumpkin picture (CC0, Code Inferno Games). [Dec 3]

## Next
- Repeating reminders: while testing the desktop app on a real game, the
  ghost goes quiet after its tier-2 reminder. It should keep reminding
  while you play past your limit. [my test, Dec 1]
- Configurable reminder frequency (today: one reminder per tier per run).
  [planner session, approved with its defaults]
- Ghost jump: sound effects, a smaller toast layout on phones while the
  game is open, and a keyboard route to the toast buttons while it is open.
- Publish the extension on Open VSX (and later the VS Code Marketplace).
- AppImage next to the .deb, for other Linux distributions.

## Known quirks
- Demo clock: after "1 h" + "1 h" (tier 2), a reload ends at tier 0,
  while "3 h" resumes at tier 2. Demo fast-forward only; not seen with
  real play. [Task 13 review, Dec 3]
- Tier baseline: the shake guard uses a 1.5 s settle window after load;
  a cleaner fix is a "first tick done" signal from the engine.
- Two checkbox clicks within 250 ms can act on a stale value (snapshot
  throttle). [Task 13 review, Dec 3]

## Out of scope for the hackathon [scope.md]
- Steam connection (API, owned games, achievements, wishlist).
- LLM provider (Ollama or API key line generation).
- Discount likelihood estimates.
- Windows packaging.
- Signed .deb or a package repository.
- CI workflow.
- Tray icon and auto-start at login.

## Deferred
- 90-day compaction (R10.5) and the dailyTotals map.
- Prettier: dropped from Task 1's list, not installed.
- Theme authoring kit (theme-engine Task 11: a pack template and a
  "make your own pack" guide).

## Decisions still open [kiro-log, Nov 6]
- The modifier-to-ceiling table (tier thresholds are now 0.75 and 1.0).
- Severity-template wording per tier, and the no-repeat window size.
- Steam duplicate handling, and the split between local files and the
  Web API.
