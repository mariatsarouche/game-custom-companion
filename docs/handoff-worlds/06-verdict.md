VERDICT: PASS

Task 6 (R14 welcome notes), commit 6d1cec9, branch pack-worlds. Read-only review.

## Checks
- `SPEC=pack-worlds npm run verify`: exit 0. typecheck exit=0, lint exit=0, tests exit=0 (72 files, 1048 tests passed). Task 6 tick in tasks.md is still `[ ]` (line 12), left for the controller.
- Not touched by HEAD: desktop/, extension/, RoomCard.tsx, CompanionCard.tsx, companionView.ts.
- glass.css `.welcome-note` / `.welcome-text` (lines ~573-591): only var(--...) tokens (all defined in tokens.css), no raw colours, no backdrop-filter.
- Pack text: all three pack.json carry both notes, identical to docs/drafts/lines.md lines 55-60.
- Schema src/core/themes.ts:116-122: non-blank, <=90 (MAX_LINE_LENGTH), no braces; optional. Tests in themes.load.test.ts assert "a: welcome.firstOpen: ..." style messages.
- No notifier/sound port use: useWelcome.ts, welcome.ts, WelcomeNote.tsx only use clock, localTime and the store. WelcomeNote.tsx:4 has role="status" and a Dismiss button.
- Keys gcc.welcome.day / gcc.welcome.active: welcome.ts:7. App takes optional welcomeStore (App.tsx); buildWebApp.ts:137 passes `store`; desktop does not.

## Logic review
- StrictMode double effect: wasRunning is a ref, so the second run sees before=false and returns null. The note survives, no double note (useWelcome.ts:24-29).
- firstOpen and afterBreak never both on open: afterBreak only in the `!before && running` branch, never when before===null (welcome.ts:66-68).
- Effect re-running on snapshot.now: it runs each tick but only calls setText when stepWelcome returns a kind, and that happens only on open or a not-running to running transition. Per tick it does one setItem while running, which is intended. No setState spam.
- Clock: uses platform.clock.now() and localTime.dayStart, not Date.now, so the demo clock is respected.
- Dismiss clears the note; the note is not auto-cleared otherwise.

## Minor observations (not defects)
- useWelcome.ts:30 a later afterBreak replaces an undismissed firstOpen note. Reasonable.
- If a session is already running at page open after a long gap, afterBreak does not show (only firstOpen can). Matches "first session started while the page is open".
