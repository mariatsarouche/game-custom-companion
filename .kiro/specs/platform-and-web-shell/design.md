# Design Document: Platform and Web Shell

## Overview
This spec connects the core engine (`core-v1`) to a browser. It adds ports, a `Platform` object, web
adapters, a shell controller (ticker and event routing), a throttled snapshot hook, a plain UI with a
dev panel, and a Vercel deploy. It adds no engine behaviour. Visuals, theme content and sound belong to
specs 3 and 4.

## Layers and import rules
```
src/core/            unchanged (pure)
src/ports/           ProcessWatcher.ts, Notifier.ts, SoundPlayer.ts, Platform.ts (+ existing Storage.ts)
src/adapters/web/    demoClock.ts, webStorage.ts, webLocalTime.ts, webIds.ts, toastNotifier.ts,
                     webProcessWatcher.ts, noopSound.ts
src/ui/              shell.ts (controller), throttle.ts, toasts.ts (toast model), useSnapshot.ts,
                     App.tsx, DevPanel.tsx, ToastHost.tsx, forms.ts (validation helpers)
src/app/main.web.tsx composition root: the only file that imports adapters
```
- `src/ui` imports only `src/core` types, `src/ports` and React. It never imports an adapter.
- A new ESLint block forbids imports of `**/adapters/**` in every file except `src/app/**` and the
  adapters' own tests. It is added next to the existing `src/core` block in `eslint.config.js`.
- `src/demo/` is not created in this spec. The fake launcher is an adapter plus dev-panel buttons.
- The old Vite template files (`src/App.tsx` template body, `App.css`, `src/assets/*`, `main.desktop.tsx`
  template text) are removed or replaced. `main.desktop.tsx` becomes a stub that spec 5 fills in; it must
  still compile. `index.desktop.html` stays.

## Ports (`src/ports`)
```ts
export interface GameSignal { type: 'GameStarted' | 'GameStopped'; gameId: string; at: Ms }

export interface ProcessWatcher {
  /** Receive start and stop signals. Returns an unsubscribe function. */
  subscribe(listener: (signal: GameSignal) => void): () => void;
  /** The watcher is told which games to watch. A real watcher maps executables to ids. */
  setGames(games: readonly Game[]): void;
}

export interface ReminderNotification {
  reminderId: string; tier: Tier; at: Ms; gameNames: string[];
}
export interface Notifier { notify(n: ReminderNotification): void }

export interface SoundPlayer { playReminder(tier: Tier): void }

export interface DemoControls {          // present only when capabilities.demoControls
  advance(ms: number): OutgoingEvent[];
  startGame(gameId: string): void;
  stopGame(gameId: string): void;
  reset(): void;
}

export interface Platform {
  clock: Clock; rng: Rng; storage: Storage; localTime: LocalTime; ids: () => string;
  processWatcher: ProcessWatcher; notifier: Notifier; sound: SoundPlayer;
  demo?: DemoControls;
  capabilities: { realProcessDetection: boolean; demoControls: boolean };
}
```
`localTime` and `ids` are added to `Platform` (they differ per target, and the engine needs them). This
extends the shape in `structure.md`; update that file in the same task. `demo` exists exactly when
`capabilities.demoControls` is true.

## Web adapters
### DemoClock (`demoClock.ts`)
```ts
createDemoClock({ realNow: () => Ms, store: KeyValueStore, key: string }): Clock & { advance(ms): void; reset(): void }
```
- `now() = realNow() + offsetMs`.
- `advance(ms)`: if `ms` is a positive integer, `offsetMs += ms` and write the offset to `store` under `key`.
  Otherwise do nothing. (It does not throw, unlike `SimulatedClock`: a bad value must not crash the page.)
- On creation: read the key. A missing, non-integer or negative value gives 0.
- It satisfies the core's `AdvanceableClock`. The same object goes to `createEngine` and to `advance()`.
- `advance` from the core calls `clock.advance` in steps of at most 120 s, so a 3-hour jump writes about
  90 small values. This is acceptable.

### Web storage (`webStorage.ts`)
`createWebStorage(store: KeyValueStore, keys)` implements `Storage` with keys `gcc.data`, `gcc.backup`.
`KeyValueStore` is `{ getItem(k): string | null; setItem(k, v): void; removeItem(k): void }`, which
`localStorage` satisfies. If any call throws, the adapter switches to an in-memory map for the rest of the
page load and reports once through an injected `onFallback` callback (shown as a dev-panel warning).
Only this adapter and the demo clock touch the key-value store.

### Other adapters
- `webLocalTime.ts`: `LocalTime` from `Date` and the browser time zone. `dayStart` is local midnight;
  `weekStart` is the Monday 00:00 local on or before `t`. (Adapters may use `Date`; the lint ban applies
  to `src/core` only.)
- `webIds.ts`: `ids()` returns `crypto.randomUUID()`, falling back to a time-and-counter string if it is
  missing. A per-load counter alone would collide with saved ids after a reload (`ID_COLLISION`).
- `toastNotifier.ts`: `createToastNotifier(store: ToastStore): Notifier`. It adds a toast to the model.
- `noopSound.ts`: `SoundPlayer` that does nothing, until spec 3 supplies WebAudio.
- `webProcessWatcher.ts`: keeps a listener set and the games list. `startGame(id)` and `stopGame(id)`
  emit `GameStarted` and `GameStopped` with `at = clock.now()`. Its `capabilities.realProcessDetection` is false.

## Shell controller (`src/ui/shell.ts`)
```ts
createShell({ engine, platform, scheduler, log }): Shell
interface Shell {
  dispatch(event: EngineEvent): void;     // skips events equal to current state (R5.5)
  acknowledge(reminderId: string): void;  // dispatches ReminderAcknowledged at clock.now()
  advance(ms: number): void;              // uses core advance with platform.clock, routes the events
  stop(): void;
}
```
- `scheduler` is `{ setInterval(fn, ms): handle; clear(handle) }`, injected, so tests use a fake.
- The ticker runs `engine.tick()` every 1000 ms and passes the result to `route`.
- `route(events)` processes events in order:
  - `ReminderIssued`: if `notificationSettings.enabled`, call `notifier.notify` (game names come from
    `snapshot.openSessions` joined to `snapshot.games`); if `!muted`, call `sound.playReminder`.
  - `TierChanged`: append to the log; the tier itself is read from the snapshot (see the hook).
  - `Warning`: append to the log.
- Settings are read from `engine.getSnapshot()` at routing time.
- The shell subscribes the watcher to the engine: each `GameSignal` becomes a `dispatch`. It calls
  `watcher.setGames(activeGames)` after each snapshot change that alters the games list.
- Equal-value skip: `GoalsChanged` is skipped if all three goals equal the snapshot's; `ActivePacksChanged`
  if the lists are equal in order; `NotificationSettingsChanged` if every provided field already matches.

## Throttled snapshot (`throttle.ts`, `useSnapshot.ts`)
- `createThrottle(fn, ms, scheduler)` runs `fn` at most once per `ms`, with a trailing call carrying the
  latest argument.
- `useSnapshot(engine, scheduler)` subscribes once in an effect, stores the throttled snapshot in React
  state and unsubscribes on unmount. A `TierChanged` event calls `flush()`, so the tier appears at once.
  The hook gets the flush signal from `shell` via a small `onTierChanged` callback.

## Toast model (`src/ui/toasts.ts`)
`createToastStore()` is pure: `add(n)`, `dismiss(id)`, `acknowledged(id)` (removes it), `list()`,
`subscribe()`. `ToastHost.tsx` renders it. Toasts keep issue order. The text shows the tier name, a static
tier badge, and the "I'm taking a break" button. A dismissed toast sends nothing. No animation is used; the
`prefers-reduced-motion` rule is satisfied by having none. Spec 4 restyles it.

## Composition root (`src/app/main.web.tsx`)
1. Build `DemoClock` (realNow `Date.now`), web storage, `webLocalTime`, `webIds`, toast store and notifier,
   process watcher, no-op sound, `SeededRng`.
2. `const engine = await createEngine({ clock, rng, storage, localTime, ids, knownPackIds: [PLACEHOLDER], defaultPackId: PLACEHOLDER })`.
3. `createShell(...)`, render `<App platform shell engine />` with `createRoot`.
4. `engine.startupEvents` go to the log.
Named exports only; the file calls `main()` at module level.

## Reset demo
`demo.reset()` clears `gcc.data`, `gcc.backup` and the offset key, then reloads the page
(`location.reload()`, called from the UI through an injected function so tests can stub it). This is simpler
and safer than rebuilding the engine in place.

## Build and deploy
- `build:web` becomes `tsc -b && vite build --mode web`; `vite.config.ts` picks `index.web.html` as the only
  input when `mode === 'web'`. `build:desktop` is left for spec 5 (the current two-input config is kept for
  the default mode).
- `vercel.json`: `{ "buildCommand": "npm run build:web", "outputDirectory": "dist", "rewrites": [{ "source": "/", "destination": "/index.web.html" }] }`.
- Vercel is connected to the GitHub repository, default branch. Deploy a bare page on the first day to
  surface account and config problems early.
- Fallback: GitHub Pages needs `base: '/<repo>/'` in the Vite config and a rename or copy of
  `index.web.html` to `index.html`. Not built unless Vercel fails.
- The page shows the live-URL check in the README task.

## Error handling
| Case | Behaviour |
|---|---|
| `localStorage` throws | in-memory fallback, one warning in the log |
| Bad saved offset | offset 0 |
| Corrupt saved data | engine's `STORAGE_CORRUPT` path; warning in the log |
| `crypto.randomUUID` missing | fallback id generator |
| Background tab throttles the ticker (gap over 120 s) | engine treats it as a suspend; open sessions close at the last heartbeat. Documented demo behaviour, not a bug. |
| Notification or sound adapter throws | caught in `route`, logged as a warning, ticker continues |

## Correctness properties
Spec 1's properties still hold. New ones, kept few, because this layer is mostly wiring:
- **W1 (demo clock):** for any non-negative `realNow` sequence and any positive integer advances,
  `now()` never decreases and equals `realNow() + sum(advances)`.
- **W2 (offset persistence):** for any sequence of advances, a new clock created from the same store has the
  same offset.
- **W3 (throttle):** for any call sequence, the number of deliveries per window is at most 1 and the last
  call's argument is always delivered eventually.
- **W4 (routing):** for any event list and any `enabled`/`muted` values, the notifier is called exactly for
  `ReminderIssued` when enabled, the sound exactly when not muted, and the order is preserved.
W1 to W4 are property tests with fast-check. Everything else is example tests or manual checks.

## Testing
- Unit and property tests next to the code. Adapters take their globals as parameters (`store`, `realNow`,
  `scheduler`), so no test needs a browser.
- Component tests are not planned. The UI is checked by the manual tasks on the running page.
- One integration test: engine + web storage on a fake store + demo clock: add a game, start, advance 3
  hours, rebuild from the same store, compare the snapshot (R10).
