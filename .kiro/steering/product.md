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
4. **Works with nothing connected.** The app is fully useful offline with no accounts.
   Steam and an LLM provider are optional extras that make the lines more personal and varied.

## Notifications
- The standard term for the ghost's in-character messages is **notification**.
- When the user starts a game, a session begins and notifications fire relative to the goal:
  some before the limit, one at the limit, and more after it.
- The user can customize **notification frequency**.
- **Mute** (silences sound only) and **disable notifications** (stops notifications only) are two
  independent switches.

## Game sources
- The user can add games **manually** (name + executable) and via **Steam**. Both sources coexist;
  a game can come from either.
- Build **manual first**; Steam is a later, optional layer.

## Startup (desktop only)
- The desktop app **auto-starts at login and lives in the tray**, with a setting to **disable
  auto-start**. This keeps the companion running so it catches game launches without the user
  remembering to open it. This is a convenience layer, not day-one work; core tracking works
  regardless. The web demo has no startup concept.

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

## Optional layers (only after the core checklist passes)
- Steam connection: owned games, achievements, best-effort wishlist; placeholders like {game}, {hours} in lines.
- LLM provider: optional (Ollama if detected, or the user's own API key). If configured, it generates
  extra fragments for the same character x tier coordinates using the same rules, widening the pool the
  picker draws from. It never bypasses the escalation or no-repeat logic, and falls back to curated lines
  if it fails. Never required.
- Discount likelihood estimates: stretch feature, last priority.

## Non-goals
- No custom-trained model. No required accounts. No cloud backend for user data.
- No auto-import from every game launcher. Manual add + Steam only; keep the provider interface open.

## Hackathon rules that affect the code and assets
- All code is written during the submission period; disclose any pre-existing code.
- Sounds and images must be original or properly licensed. No copyrighted music.
- Do not use third-party trademarks in assets or demo (no Steam logos, real game icons or box art).
- The `/.kiro` folder must stay committed and must never be in `.gitignore`.
- The public repo must contain everything needed to run the project, plus an open-source license (MIT).
