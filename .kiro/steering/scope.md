# Scope — Kiroween 2026 v1 (LOCKED)

This file is the single source of truth for what is IN and OUT of scope. Do not reintroduce
out-of-scope items without an explicit decision to change this file.

## Submission targets
- **Live web demo** (deployed static site) — the URL judges actually test. Runs the full app logic
  with a simulated clock + fast-forward.
- **Dev `.deb` Electron build** — runs on Linux Mint; used to record the demo video showing the app
  on a real desktop (native notifications). Dev-grade is fine (`electron-builder --dir` / unpackaged).

## Freeze date
- **All dev/polish/fix done by Thu Dec 3, 2026, 20:00 EET.** Dec 4 = video + write-up + submission.
  Dec 4 = submit by ~20:00 EET (hard wall: Dec 4 14:00 PT = ~00:00 Dec 5 EET).

## IN scope (the 9-item core checklist + its presentation)
1. Add games manually (name + executable).
2. Detect start/stop (real on desktop; faked via dev panel on web). Both a real ProcessWatcher (automatic) and a manual Start/Stop UI control are in scope; both dispatch the same GameStarted/GameStopped events, so no core-engine change is needed. The manual control also serves as a fallback demo path if process detection is fiddly on a given machine.
3. Track sessions: current, today, this week.
4. Set goals (daily limit, max continuous, break length).
5. Escalate through tiers (0 spooky / 1 scary / 2 nightmare); reset after a real break.
6. Ghost reacts per tier: appearance (background image swap), color accent, sound, pre-written line.
7. Notifications fire at the right moments (in-app glass toast; native OS notification on `.deb`).
8. Data survives restart.
9. Web demo runs the same logic with simulated clock + fast-forward.

## Theme model (confirmed)
- The glass UI chrome stays CONSTANT across themes. A character pack swaps: background image (per tier), color accent, sound set, and the line pack. Themes are DATA, not hard-coded UI.
- Readability rule: background images must stay dark/low-contrast enough (or use a dark scrim) that frosted-glass text stays legible at all three tiers, with motion reduced and sound muted.
- No-repeat rule: a line may not repeat until at least 4 other lines from the same tier have been shown. This requires a minimum of 5 lines per tier per character pack.


## OUT of scope — do NOT build (cut due to late start + sustainable pace)
- Steam connection (API, owned games, achievements, wishlist).
- LLM provider (Ollama / API key line generation).
- Discount likelihood estimates.
- Windows packaging.
- Signed / installable `.deb` (dev build only).
- CI workflow.
- Tray icon + auto-start at login.
- Notification frequency setting (future scope).

## Timebox (keep only if ahead of schedule)
- Second/third option on each theme axis. Ship ONE character pack + TWO modifiers (mild, intense; data only) first;
  add a second only if specs 1–5 are done and polished (decide at the Nov 27 checkpoint).
- Mini game (platform-and-web-shell Task 17): optional, cut first.

## Fallback ladder (if behind — cut in THIS order)
1. Drop the second theme option (one pack only).
2. Drop UI polish (plainer glass, same escalation logic).
3. Drop the dev `.deb` (screen-record the web demo for the video instead).
4. Drop the live deploy (demo locally in the video only).
Never cut: escalation logic, per-tier visuals/sound, the video, the Kiro write-up, `/.kiro` hygiene.

## Gates (early-warning checkpoints)
- **Nov 19** — core-engine done + tests green, tagged `core-v1` (moved from Nov 15; Task 13 now lives in platform-and-web-shell). If not, drop the second theme pack now.
- **Dec 1** — dev `.deb` runs on Linux Mint. If not, fall back to screen-recording the web demo.
- **Dec 3, 20:00 EET** — HARD FREEZE. No new features after this, bug fixes only.

## Rules-critical (non-negotiable)
- Repo is PUBLIC on GitHub (not GitLab). MIT LICENSE visible in the About section.
- `/.kiro` committed at repo root; NEVER in `.gitignore`.
- Video < 3 min, public on YouTube, shows the `.deb` running on Linux.
- All assets original or licensed (see docs/asset-licenses.md); no trademarks, no copyrighted music.
- Kiro write-up completed; `docs/kiro-log.md` kept daily.