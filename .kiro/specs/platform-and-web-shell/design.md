# Design Document: Platform and Web Shell

## Overview
This spec connects the core engine (`core-v1`) to a browser. It adds ports, a `Platform` object, web
adapters, a shell controller (ticker and event routing), a throttled snapshot hook, a plain UI with a
dev panel, and a Vercel deploy. It adds no engine behaviour. Visuals, theme content and sound belong to
specs 3 and 4.

## Layers and import rules
```
src/core/            unchanged (pure)
src/ports/           ProcessWatcher.ts, Notifier.ts, SoundPlayer.ts, Scheduler.ts, Platform.ts (+ existing Storage.ts)
src/adapters/web/    demoClock.ts, keyValueStore.ts, webStorage.ts, webLocalTime.ts, webIds.ts,
                     toastNotifier.ts, webProcessWatcher.ts, noopSound.ts, demoControls.ts
src/ui/              shell.ts (controller), throttle.ts, toasts.ts (toast model), log.ts (LogSink),
                     useSnapshot.ts, App.tsx, DevPanel.tsx, ToastHost.tsx, forms.ts (validation helpers)
src/app/main.web.tsx composition root: the only file that imports adapters
```
- `src/ui` imports only `src/core` types, `src/ports` and React. It never imports an adapter.
- A new `no-restricted-imports` block forbids imports of `**/adapters/**` and applies only to `src/ui/**`
  and `src/ports/**`; it never applies to `src/core`. It is added next to the existing `src/core` block in
  `eslint.config.js`.
- `src/demo/` is not created in this spec. The fake launcher is an adapter plus dev-panel buttons.
- The old Vite template files (`src/App.tsx` template body, `App.css`, `src/assets/*`, `main.desktop.tsx`
  template text) are removed or replaced. `main.desktop.tsx` becomes a stub that spec 5 fills in; it must
  still compile. `index.desktop.html` is repointed to `/src/app/main.desktop.tsx`.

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
export interface Scheduler {            // src/ports/Scheduler.ts
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface DemoControls {          // present only when capabilities.demoControls
  clock: AdvanceableClock;               // the same object given to the engine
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
createDemoClock({ realNow: () => Ms, store: KeyValueStore, key?: string }): AdvanceableClock
const MAX_OFFSET_MS = 315360000000;  // 10 years
const OFFSET_KEY = 'gcc.offset';
```
- `now() = realNow() + offsetMs`. `realNow` must be non-decreasing.
- `advance(ms)`: if `ms` is a positive integer, `offsetMs += ms` and write the offset to `store` under `key`.
  Otherwise do nothing. (It does not throw, unlike `SimulatedClock`: a bad value must not crash the page.)
- On creation: read the key. The parser is `Number(value)`, accepted only if `Number.isSafeInteger`, `>= 0` and `<= MAX_OFFSET_MS`;
  anything else (missing, non-integer, negative, NaN) gives 0.
- It satisfies the core's `AdvanceableClock`. The same object goes to `createEngine` and to `advance()`.
- `advance` from the core calls `clock.advance` in steps of at most 120 s, so a 3-hour jump writes about
  90 small values. This is acceptable.

### Web storage (`webStorage.ts`)
`createWebStorage({ store, keys?, onFallback? })` implements `Storage`. `keys` defaults to `STORAGE_KEYS` (`gcc.data`, `gcc.backup`).
`KeyValueStore` (in `src/adapters/web/keyValueStore.ts`) is `{ getItem(k): string | null; setItem(k, v): void; removeItem(k): void }`, which
`localStorage` satisfies. If any call throws, the adapter switches to an in-memory map for the rest of the
page load and reports once through an injected `onFallback` callback (shown as a dev-panel warning).
Only this adapter and the demo clock touch the key-value store.

### Other adapters
- `webLocalTime.ts`: `LocalTime` from `Date` and the browser time zone. `dayStart` is local midnight;
  `weekStart` is the Monday 00:00 local on or before `t`. (Adapters may use `Date`; the lint ban applies
  to `src/core` only.)
- `webIds.ts` (see R2.5): `createWebIds({ randomUUID?, now?, random? })` returns an `ids()` that returns `crypto.randomUUID()`, falling back to a time-and-counter string if it is
  missing. A per-load counter alone would collide with saved ids after a reload (`ID_COLLISION`).
- `toastNotifier.ts`: `createToastNotifier(store: ToastStore): Notifier`. It adds a toast to the model; the toast id equals `reminderId`.
- `noopSound.ts`: `SoundPlayer` that does nothing, until spec 3 supplies WebAudio.
- `webProcessWatcher.ts`: takes `clock` in its constructor, keeps a listener set and the games list. `startGame(id)` and `stopGame(id)`
  emit `GameStarted` and `GameStopped` with `at = clock.now()`. Its `capabilities.realProcessDetection` is false.

### Demo controls (`demoControls.ts`)
```ts
createDemoControls({ clock, watcher, store, keys, reload }): DemoControls
```
- `clock` is the demo clock, `watcher` the web process watcher, `store` the `KeyValueStore`, `keys` the three
  key names, `reload` an injected function (`location.reload` in the page).
- `startGame` and `stopGame` call the watcher. `reset()` removes `gcc.data`, `gcc.backup` and the offset key,
  then calls `reload`.
- Built in Task 9 with unit tests.
## Shell controller (`src/ui/shell.ts`)
```ts
createShell({ engine, platform, scheduler, log }): Shell
interface Shell {
  dispatch(event: EngineEvent): void;     // skips events equal to current state (R5.5)
  onTierChanged(listener: () => void): () => void;  // returns an unsubscribe function
  acknowledge(reminderId: string): void;  // dispatches ReminderAcknowledged at clock.now()
  advance(ms: number): void;              // calls core advance(engine, demo.clock, ms), routes the returned events
  stop(): void;
}
```
- `LogSink` is in `src/ui/log.ts`, type only: `interface LogSink { append(event: OutgoingEvent): void }`. The shell logs every outgoing event.
- Shell failures are `Warning` events with codes `NOTIFIER_FAILED` and `SOUND_FAILED` (message from `String(error)`). Each adapter call has its own try/catch, so the sound still runs after a notifier throw. Engine throws are not caught.
- `shell.advance` with no `platform.demo` does nothing. After `shell.advance`, events are routed with the snapshot at the end (known limit: `gameNames` may be empty after a long jump).
- `scheduler` is the `Scheduler` port, injected, so tests use a fake. The ticker uses `setInterval` and `clearInterval`.
- The dev panel calls only `shell.advance`, never `demo.clock.advance` or core `advance` directly.
- The ticker runs `engine.tick()` every 1000 ms and passes the result to `route`.
- `route(events)` processes events in order:
  - `ReminderIssued`: first append a log entry (always, before the enabled and muted checks). Then, if
    `notificationSettings.enabled`, call `notifier.notify` (game names come from
    `snapshot.openSessions` joined to `snapshot.games`); if `!muted`, call `sound.playReminder`.
  - `TierChanged`: append to the log; the tier itself is read from the snapshot (see the hook).
  - `Warning`: append to the log.
- Settings are read from `engine.getSnapshot()` at routing time.
- The shell subscribes the watcher to the engine: each `GameSignal` becomes a `dispatch`. `createShell` calls
  `watcher.setGames(activeGames(snapshot.games))` once at creation and after each operation when the active game ids (in order) differ from the last list passed.
- Equal-value skip: `GoalsChanged` is skipped if all three goals equal the snapshot's; `ActivePacksChanged`
  if the lists are equal in order; `NotificationSettingsChanged` if every provided field already matches.

## Throttled snapshot (`throttle.ts`, `useSnapshot.ts`)
- `createThrottle(fn, ms, scheduler)` uses the `Scheduler` port's `setTimeout` and `clearTimeout`. The first call
  delivers at once. During the window it keeps the latest argument and delivers it when the timer fires.
  `createThrottle` returns `{ call, flush }`; `flush()` delivers the pending argument now.
- `useSnapshot(engine, scheduler)` subscribes once in an effect, stores the throttled snapshot in React
  state and unsubscribes on unmount. The hook calls the throttle's `flush()` from `shell.onTierChanged`, so the tier appears at once.

## Toast model (`src/ui/toasts.ts`)
`createToastStore()` is pure: `add(n)`, `dismiss(id)`, `acknowledged(id)` (removes it), `list()`,
`subscribe()`. `ToastHost.tsx` renders it. Toasts keep issue order. The text shows the tier name, a static
tier badge, and the "I'm taking a break" button. A dismissed toast sends nothing. No animation is used; the
`prefers-reduced-motion` rule is satisfied by having none. Spec 4 restyles it.

## Composition root (`src/app/main.web.tsx`)
1. Build `DemoClock` (realNow `Date.now`), web storage, `webLocalTime`, `webIds`, toast store and notifier,
   process watcher, no-op sound, `SeededRng` (the seed is a constant).
   Active games passed to the watcher are filtered with `activeGames`; panel minutes use `Math.floor`.
2. `const engine = await createEngine({ clock, rng, storage, localTime, ids, knownPackIds: [PLACEHOLDER], defaultPackId: PLACEHOLDER })`.
3. `createShell(...)`, render `<App platform shell engine />` with `createRoot`.
4. `engine.startupEvents` go to the log.
Named exports only; the file calls `main()` at module level.

Reset demo: see Demo controls.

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
- **W1 (demo clock):** for any non-negative, non-decreasing `realNow` sequence and any positive integer advances
  whose sum is below `Number.MAX_SAFE_INTEGER`, `now()` never decreases and equals `realNow() + sum(advances)`.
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
