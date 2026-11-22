# Requirements Document

## Introduction
The platform and web shell connects the finished core engine (spec `core-engine`, tag `core-v1`) to a
browser. It defines the `Platform` object and the ports the UI depends on, builds the web adapters
(demo clock, localStorage storage, fake game launcher, in-page toast), runs the engine in a page with a
ticker, offers a developer panel that exercises the core checklist, and deploys the result as a public
static site. It is also the second target that proves the core behaves the same in a browser as in tests.

Visual design, the ghost, sounds and theme content belong to other specs (see Ownership). This spec
produces a plain but fully working app.

All requirements use the pattern: WHEN <event> THE SYSTEM SHALL <behavior>.
Each requirement ends with a **Check** line: `auto` (a Vitest test), or `manual` (a step on the running
page, listed as a task).

## Glossary
- **Platform**: the object the UI receives from a composition root. It holds the clock, rng, storage,
  localTime, ids, process watcher, notifier, sound player, the optional demo field and capability flags. The UI never imports an adapter.
- **Port**: an interface in `src/ports` (or re-exported from `src/core/types.ts`) for a side effect.
- **Adapter**: a concrete port implementation in `src/adapters/web`.
- **Composition root**: `src/app/main.web.tsx`, the only place adapters are chosen.
- **Demo clock**: a `Clock` whose time is real time plus a saved offset; fast-forward adds to the offset.
- **Game source**: anything that sends `GameStarted` and `GameStopped` for a game. Here: the fake game
  launcher (and later, the optional mini game).
- **Toast**: a small in-page message box, shown for a `ReminderIssued` event.
- **Dev panel**: a collapsible panel on the page, shown only when `capabilities.demoControls` is true.

## Ownership
| Area | Owned by |
|---|---|
| Engine, sessions, tiers, reminders, persistence rules | spec 1 `core-engine` (done) |
| Ports, `Platform`, web adapters, composition root, ticker, dev panel, deploy | **this spec** |
| Theme packs, `themes.ts`, `lines.ts`, WebAudio sound implementation | spec 3 `theme-engine` |
| Glass UI, ghost, tier visuals, toast styling, polish | spec 4 `ghost-ui-and-glass` |
| Electron main process, native notifications, real process watcher, file storage | spec 5 `desktop-electron` |

Until spec 3 and 4 land, the toast shows plain text ("Tier N reminder") and the sound player is a no-op.

---

## Requirements

### R1: Ports and the Platform object
**User story:** As a developer, I want one `Platform` object, so that the same UI runs on web and desktop.

1. THE SYSTEM SHALL define the ports `ProcessWatcher`, `Notifier`, `SoundPlayer` and `Scheduler` in `src/ports`, next to the existing `Storage` re-export.
2. THE SYSTEM SHALL define `Platform` with `clock`, `rng`, `storage`, `localTime`, `ids`, `processWatcher`, `notifier`, `sound`, the optional `demo` field and `capabilities { realProcessDetection, demoControls }`. Steam and LLM fields are not defined (out of scope).
3. THE SYSTEM SHALL NOT let any file in `src/ui` or `src/ports` import from `src/adapters`; only `src/app` (and tests next to adapters) wire adapters. This is enforced by an ESLint rule on `src/ui/**` and `src/ports/**`.
4. WHEN the UI needs a feature that differs per target THE SYSTEM SHALL decide from `capabilities`, never from a web-or-desktop check.

**Check:** manual (temporary bad import) plus typecheck.

### R2: Web composition root
**User story:** As a developer, I want one place that wires the web app, so that adapters are never chosen elsewhere.

1. WHEN the web page loads THE SYSTEM SHALL build the adapters, create the engine with `await createEngine(...)`, and render the app only after `createEngine` resolves.
2. THE SYSTEM SHALL pass the engine `knownPackIds` and `defaultPackId` supplied by the composition root. Until spec 3, these are a single placeholder pack id.
3. THE SYSTEM SHALL move the entry from `src/main.web.tsx` to `src/app/main.web.tsx`, use named exports only, and remove unused Vite template files that nothing imports.
4. WHEN `engine.startupEvents` contains warnings THE SYSTEM SHALL show them in the dev panel log.
5. THE SYSTEM SHALL provide a web `LocalTime` (local midnight; Monday week start) and an id function whose ids do not collide with ids saved by an earlier page load.

**Check:** auto (typecheck, lint; R2.5 fixed-date and id tests); manual (page renders with no console error).

### R3: Demo clock
**User story:** As a visitor, I want to fast-forward time, so that I can see the ghost escalate in seconds.

1. THE SYSTEM SHALL provide a demo clock whose `now()` returns the injected real time plus `offsetMs`.
2. WHEN `advance(ms)` is called with a positive integer THE SYSTEM SHALL add `ms` to the offset and save the offset under its own storage key.
3. WHEN the saved offset is missing, not an integer, negative, or larger than 10 years (315360000000 ms) THE SYSTEM SHALL use 0 (fail soft).
4. THE SYSTEM SHALL work with `advance(engine, clock, ms)` from the core, using the same clock object that was given to `createEngine`.
5. WHEN the user presses "Reset demo" THE SYSTEM SHALL clear the saved offset and the saved document, then reload the page state.

**Check:** auto (offset arithmetic, invalid saved value, persistence call, `advance(engine, clock, ms)` ends at the target time).

### R4: Web storage adapter
**User story:** As a player, I want my data to survive a reload.

1. THE SYSTEM SHALL implement the `Storage` port on top of an injected key-value store (`localStorage` in the browser), with `load`, `save` and `backup` using distinct keys.
2. WHEN nothing has been saved THE SYSTEM SHALL return `null` from `load`.
3. IF the key-value store throws (disabled, private mode, quota) THEN THE SYSTEM SHALL fall back to an in-memory store for this page load and show one dev-panel warning, and SHALL NOT crash.
4. THE SYSTEM SHALL NOT read or write storage outside the web storage adapter, the demo clock and the demo controls.

**Check:** auto (round trip, missing key, throwing store falls back, backup key is separate).

### R5: Ticker and event routing
**User story:** As a player, I want the ghost to react while I play, without me doing anything.

1. WHILE the page is open THE SYSTEM SHALL call `engine.tick()` every 1000 ms through an injectable scheduler.
2. WHEN `dispatch` or `tick` returns outgoing events THE SYSTEM SHALL route them in order: `ReminderIssued` to the log, then the notifier and sound player; `TierChanged` to the log and the tier listeners; `Warning` to the log. Every shell path (tick, dispatch, watcher signal, acknowledge, advance) routes the events it gets back.
3. WHEN `notificationSettings.enabled` is false THE SYSTEM SHALL NOT call the notifier (the engine always emits; the adapter honours the setting).
4. WHEN `notificationSettings.muted` is true THE SYSTEM SHALL NOT call the sound player.
5. WHEN the shell dispatches a value equal to the current one (goals, settings, packs) THE SYSTEM SHALL skip the dispatch.
6. WHEN the page is torn down THE SYSTEM SHALL stop the ticker.

**Check:** auto (fake scheduler: tick count, event routing order, enabled and muted switches, skipped equal dispatch, stop).

### R6: Throttled snapshot for the UI
**User story:** As a player, I want a smooth page, so that every tick does not repaint everything.

1. THE SYSTEM SHALL expose the engine snapshot to React through one hook that subscribes once and unsubscribes on unmount.
2. THE SYSTEM SHALL deliver at most one UI update per 250 ms, always delivering the latest snapshot at the end of a burst.
3. WHEN a `TierChanged` event arrives THE SYSTEM SHALL update the tier immediately, without waiting for the throttle.

**Check:** auto (throttle function with fake timers: bursts, trailing update, immediate tier); manual (page stays responsive during a 3-hour fast-forward).

### R7: In-page toast notifier
**User story:** As a player, I want the reminder to appear on the page, so that I notice it.

1. WHEN a `ReminderIssued` event reaches the notifier THE SYSTEM SHALL show a toast with the tier name (spooky, scary, nightmare), the game context if known, and an "I'm taking a break" button.
2. WHEN the user presses that button THE SYSTEM SHALL dispatch `ReminderAcknowledged` with the reminder's id and the current clock time, and remove the toast.
3. WHEN the user dismisses a toast without pressing the button THE SYSTEM SHALL remove it and SHALL NOT dispatch an acknowledgment.
4. THE SYSTEM SHALL show the tier through text and a static indicator, not only by colour or motion, and SHALL honour `prefers-reduced-motion` (no animation).
5. WHEN several toasts are open THE SYSTEM SHALL stack them in issue order.

**Check:** auto (notifier model: acknowledge dispatches the right event, dismiss does not, ordering); manual (toast text and reduced-motion).

### R8: Fake game launcher (game source)
**User story:** As a visitor, I want to start and stop a game with a click, so that I can try the app without installing anything.

1. THE SYSTEM SHALL provide a web `ProcessWatcher` whose start and stop actions send `GameStarted` and `GameStopped` through the same dispatch path any game source uses.
2. WHEN the launcher starts a game that is already running or stops one that is not THE SYSTEM SHALL do nothing (the engine ignores it as well).
3. WHEN the page reloads THE SYSTEM SHALL start with no game running; sessions left open are closed by the engine's startup recovery.
4. THE SYSTEM SHALL set `capabilities.realProcessDetection` to false on web.

**Check:** auto (events sent on start and stop, idempotence); manual (reload recovery).

### R9: Developer panel
**User story:** As a developer and a judge, I want controls and a readout, so that the core checklist can be verified by hand.

1. WHEN `capabilities.demoControls` is true THE SYSTEM SHALL show the dev panel, collapsible, on the same page.
2. THE SYSTEM SHALL let the user add a game (name and executable, with validation errors shown) and remove it, and SHALL show the `EXECUTABLE_CONFLICT` warning when it occurs (checklist item 1).
3. THE SYSTEM SHALL provide Start and Stop for each active game, usable at the same time for several games (checklist item 2).
4. THE SYSTEM SHALL show today's, this week's and per-game minutes, continuous minutes, the tier and the ignored-reminder count (items 3, 5).
5. THE SYSTEM SHALL provide a form for the three goals, showing rejection of invalid values (item 4).
6. THE SYSTEM SHALL provide fast-forward buttons for 15 minutes, 1 hour and 3 hours, using `advance` (items 5, 9).
7. THE SYSTEM SHALL provide switches for `enabled` and `muted` (item 7) and a log of outgoing events and warnings.
8. THE SYSTEM SHALL provide a "Reset demo" button (R3.5).

**Check:** manual, one task per checklist item with expected values (see tasks). Auto for the form validation helpers.

### R10: Survives reload (checklist item 8)
**User story:** As a player, I want my games, goals, settings and history back after I reload.

1. WHEN the page is reloaded THE SYSTEM SHALL restore games, goals, notification settings, active pack ids and sessions from storage, and the clock offset.
2. WHEN the page is reloaded with a session left open THE SYSTEM SHALL close it at its last heartbeat and SHALL NOT count the time the page was closed.
3. WHEN saved data is corrupt THE SYSTEM SHALL start with defaults, keep a backup, and show the `STORAGE_CORRUPT` warning in the log.

**Check:** auto (engine + web storage adapter + demo clock: write, rebuild, compare); manual (real reload).

### R11: Build and live deploy
**User story:** As a judge, I want to open a link and use the app.

1. WHEN `npm run build:web` runs THE SYSTEM SHALL produce a static site from `index.web.html` and `src/app/main.web.tsx`, with typecheck passing.
2. THE SYSTEM SHALL be deployed on Vercel at a public URL, from the repository's default branch. If that fails by the date set in tasks, THE SYSTEM SHALL be deployed on GitHub Pages instead.
3. WHEN a visitor opens the root URL THE SYSTEM SHALL show the app with no login, no network call for user data and no console error.
4. THE SYSTEM SHALL list the live URL in the README.

**Check:** auto (`build:web` exits 0); manual (open the live URL on a clean browser profile and run the full checklist).

### R12: Mini game (parked, optional)
**User story:** As a visitor, I want to play a small game while the ghost watches.

1. WHERE the mini game is built, THE SYSTEM SHALL register it as one more game source that sends `GameStarted` and `GameStopped` for its own game entry, with no change to the engine or the ports.
2. THE SYSTEM SHALL build it only after R1 to R11 are done and checked on the live URL.

**Check:** manual.
