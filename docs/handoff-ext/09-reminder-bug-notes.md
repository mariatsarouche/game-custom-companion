# Task 9: "no reminder message in real Kiro" (reported on 0.0.1)

## Report
Real Kiro, maxContinuous 2 then 10. Status bar reached tier 2 (error background) both times.
No information or warning message, notification centre empty.

## What was checked (all on the 0.0.1 bundle extracted from commit de6f96f, and on HEAD)
- The full path, engine tick -> host.poll() -> reminders.handle() -> vscode.window.show*Message,
  traced by loading the real dist/extension.js in node with a stubbed `vscode` module and a fake
  clock: tier 1 gives one showInformationMessage, tier 2 one showWarningMessage, both
  `Costume Companion: <line>` with Got it. Same with maxContinuous 2 and 10.
- Settings changed mid-run (120 -> 2): one warning message (0 -> 2 jump), as designed.
- Reload with the same globalState inside one run: no second message at the same tier, as
  designed (one reminder per tier per run; the run survives a reload shorter than the break).
- Random use (typing, idle gaps, settings changes, reloads): every first rise to a tier inside a
  run produced its message.
- New test extension.integration.test.ts runs the real activate() with a mocked vscode and fake
  timers. On the committed code (HEAD before this task) its two message tests PASS and its logging
  tests FAIL (no output channel). Final file: 7 tests, 5 of them fail on the pre-fix code.

## Result
No code defect found in the path from the engine's reminder events to the message calls.
Two silent spots were found and fixed, so a failure in Kiro can no longer stay invisible:
1. A rejected show*Message promise was swallowed (`() => undefined`). Now logged.
2. An exception inside the 15 s tick was not caught or logged. Now caught and logged, and the
   next tick still runs.

## What the "Costume Companion" output channel now shows
settings in use, every tier change, every reminder issued, shown (information or warning),
Got it or dismissed, failed, or why it was not shown (notifications disabled, no pack, no line),
"no reminder for tier N" when the tier rises again in a run that already had that reminder, and
every engine warning (startup, settings, tick).

## Remaining causes outside the code (to check in Kiro with 0.0.3)
- Do Not Disturb (bell in the status bar) hides information and warning messages.
- Notifications from this extension turned off via the gear on a message.
- After the first reminder, a tier rise in the same run gives no message by design. A run ends
  only after breakLength (10 min) with no counted time.
