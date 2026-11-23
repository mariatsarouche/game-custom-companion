# Product: gameCustomCompanion

A customizable ghost companion that wears the costume you choose, tracks your game sessions,
and nudges you toward healthy play. As you approach your goal, the ghost escalates its
notifications in character, from a gentle start to a full nightmare.

Built for the Kiroween 2026 hackathon (Costume Contest category). Deadline: Dec 4, 2026, 2:00 pm PT.

## Who it is for
Gamers who lose track of time and want a reminder that is fun, atmospheric and personal
instead of a boring timer.

## The costume: three independent dials
The "costume" is three separate choices the user makes. Themes are data packs, not hard-coded.

1. **Appearance / character pack (flavor).** The setting and voice of the companion
   (for example thriller, fantasy). Decides vocabulary, tone, and metaphors. Combined with a
   sound theme for presentation.
2. **Modifier pack (intensity ceiling).** The user-facing name is "modifier pack"; internally it
   sets the ceiling for how intense notifications can get. A milder modifier caps escalation low;
   an intense modifier allows the full range.
3. **Tier (how urgent right now).** Driven by play time relative to the goal. There are three
   tiers: `0 = spooky`, `1 = scary`, `2 = nightmare`. The tier climbs during a session and is
   clamped by the modifier pack's ceiling.

A single notification message is chosen by **character pack x modifier ceiling x tier**: a
setting-flavored fragment from the character pack, delivered through a severity template for the
current tier, with placeholders (for example {game}, {hours}) filled in and recent lines avoided
(no-repeat).

## Product pillars
1. **Haunting escalation.** The spooky design is the function. Tiers change the visuals, sound, and
   the ghost's voice. This is our main differentiator. Escalation must stay readable even with sound
   muted and motion reduced, through static cues (color, wording intensity, a visible tier indicator).
2. **Costume = three independent choices.** Appearance/character, sound, and modifier are picked
   separately. Themes are data packs, not hard-coded.
3. **Nudges, not shaming.** Tone is playful and in-character. Never make medical claims or guilt-trip.
4. **Works with nothing connected.** The app is fully useful offline with no accounts. No third-party integrations are required or present in the v1 submission (see scope.md).


## Notifications
- The standard term for the ghost's in-character messages is **notification**.
- When the user starts a game, a session begins and notifications fire relative to the goal:
  some before the limit, one at the limit, and more after it.
- **Mute** (silences sound only) and **disable notifications** (stops notifications only) are two
  independent switches.

## Game sources
- Games are added **manually** (name + executable) for the v1 submission. Steam support is part of the long-term vision but out of scope for Kiroween (see scope.md); the Game type and validation already support a `steam` source for future work.


## Manual sessions and concurrency
Starting a session is not only automatic. You can start or stop a session manually at any time, for a game or for anything else you have added (for example a study app). Manual and automatic starts feed the same tracking — nothing distinguishes how a session began once it's running. Several sessions can run at once (for example a game and a study session together); each is tracked and totaled separately, per R3.6.


## Startup (desktop only)
Auto-start at login and a tray icon are part of the long-term vision but cut for the v1 submission (see scope.md). The desktop app is started manually for now.


## Core checklist (must work reliably before any extras)
1. Add a game manually (name + executable).
2. Detect when it starts and stops, either automatically (process detection) or manually (a Start/Stop control) — both feed the same session tracking.
3. Track sessions: current, today, this week.
4. Let the user set simple goals (daily limit, max continuous session, break length).
5. Escalate through tiers based on play and goals; reset after a real break.
6. Ghost reacts per tier with appearance, sound, and a pre-written line.
7. Notifications fire at the right moments.
8. Data survives closing and reopening the app.
9. Web demo runs the same logic with a simulated clock and fast-forward.

## Optional layers (cut for the Kiroween v1 submission)
Steam connection, an LLM provider, and discount likelihood estimates are part of the long-term product vision but are cut entirely for this hackathon's submission — not deferred-but-planned, not a stretch goal. See `.kiro/steering/scope.md` for the authoritative in/out scope list and why.

- Notification frequency: a user setting for how often the ghost speaks. Post-hackathon.
  The engine issues at most one reminder per tier per continuous run in v1.


## Non-goals
- No custom-trained model. No required accounts. No cloud backend for user data.
- No auto-import from every game launcher. Manual add for v1; Steam only as a future layer (see scope.md). Keep the provider interface open.


## Hackathon rules that affect the code and assets
- All code is written during the submission period; disclose any pre-existing code.
- Sounds and images must be original or properly licensed. No copyrighted music.
- Do not use third-party trademarks in assets or demo (no Steam logos, real game icons or box art).
- The `/.kiro` folder must stay committed and must never be in `.gitignore`.
- The public repo must contain everything needed to run the project, plus an open-source license (MIT).
