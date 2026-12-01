# Report 04f: Task 4 final (4a to 4f), for the Task 4 verdict

Branch: electron. HEAD 5940207 (docs(handoff): D24). No code changed since b282bad (verdict 04e2, APPROVE) except the README line of 99f41a0 (D23).
Baseline: merge fa261fd, main tip f7223bb (D19).

## Task 4 commits

| Commit | What |
|---|---|
| 19c5196 | 4a desktop process watcher, 4b OS notifier |
| b3bb4aa | 4c desktop composition and entry |
| 52ad1ab | 04b redo: tests for the copied composition and the entry |
| c2e4c61 | 04x: mutation in a copy, N9 tests, `http:example.com` test, baseline wording, csp.json names |
| e97ece9, d80132c | 04y: mutation guard marker; README wording (option B) |
| 635cc6f, fa261fd | the user's merges of main (baselines 99d538c, then f7223bb) |
| 8888b80 | 04z: zod jitless (no eval probe under the strict CSP) |
| 75f8833 | 04z2: sound unlocked at start, autoplayPolicy pinned, warnings to console, title "Costume Companion", ghost icon |
| b282bad | 04e2: showWindow bridge for the notification click, stricter icon test |
| 99f41a0 | README line for the Show button on Linux Mint (D23, no verifier round, the user's word) |
| 5940207 | D24, the manual results |

Verdicts: 04 REDO, 04b STOP, 04x STOP, 04y STOP (the user chose option B), 04z APPROVE (4a to 4c and item 5), 04z2 APPROVE, 04e2 APPROVE.

## Manual steps (the user's runs)

| Step | Result | Record |
|---|---|---|
| 4d check 1: page renders, Demo card, footer and Start/Stop hidden, toast space | PASS | 04z report |
| 4d check 2: fake source (session in about 5 s, idle about 10 s after emptying the file) | PASS | D24 |
| 4d check 3: real processes detected, sessions counted, tier 1 and 2 toasts | PASS | 04z report |
| 4d check 4: Notification.permission 'granted', test notification shown | PASS | 04z report |
| 4d item 5: "CSP blocks eval" | fixed (8888b80); 4e item 5 PASS: "No issues detected" | D24 |
| 4d item 6: no tier sound | cause: gesture-only unlock (check C); fixed (75f8833); check C retest PASS | D21, 04e2 report |
| 4e item 1: not focused: toast, OS notification "Costume Companion", sound, ghost icon | PASS | 04e2 report |
| 4e item 2: focused: toast and sound only | PASS | D24 |
| 4e item 3: hidden (closed with X): OS notification | PASS | 04e2 report |
| 4e item 4: click on the notification brings the window back | first FAIL, fixed with showWindow (b282bad); PASS through the notification's Show button (clicking the body only closes the popup: Cinnamon) | D23 |
| 4f: real game "kiss": session, tier 1 and 2 with toast, sound and OS notification, idle after quitting | PASS | D24 |
| 4f: Ctrl+Q leaves no process; restart keeps Library, Goals, Notifications, Costume (R11.3) | PASS | D24 |
| Extra: midnight rollover (today 0, the week kept yesterday) | PASS | D24 |
| Console: no errors, no [Costume Companion] warning lines | PASS | D24 |

## Requirements of Task 4 and where they are shown

| Requirement | Automatic | Manual |
|---|---|---|
| R5.1 to R5.4 | desktopProcessWatcher.test.ts, presence.test.ts, buildDesktopApp.test.ts | 4d checks 2 and 3, 4f |
| R6.1 to R6.5 | osNotifier.test.ts, buildDesktopApp.test.ts, shell.ts gate (verdict 04 section 8) | 4e items 1 to 4 |
| R7.1, R7.2 | buildDesktopApp.test.ts | 4d check 1, 4f restart |
| R11.1 to R11.3, R11.5 | | 4d, 4e, 4f |
| R2.5 (CSP strict, no eval report) | zodJitless.test.ts, window.config.test.mjs | 4e item 5 |

## Next

The verifier decides the Task 4 verdict (04f). After an APPROVE, Task 5 (packaging) starts.
