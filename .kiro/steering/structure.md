# Project structure

One repository, one npm package, **two build targets** that share the same core and UI:
- **web** = the public demo site (simulated games and clock, guided tour)
- **desktop** = the real Electron app (real process detection, notifications, tray)

Only the entry points and adapters differ. Everything else is shared.

```
src/
  core/                 pure TypeScript: no DOM, no Electron, no Node. Fully testable.
    clock.ts            Clock interface + SimulatedClock
    rng.ts              Rng interface + seedable implementation (deterministic)
    library.ts          Game records (manual and steam sources; both coexist)
    sessions.ts         intervals, merging, daily/weekly totals
    continuous.ts       continuous play and break detection (pure, no I/O)
    escalation.ts       computeTier(...) -> 0..2
    reminders.ts        notification issuing and acknowledgment
    engine.ts           dispatch / tick / getSnapshot / subscribe + outgoing events
    themes.ts           theme-pack zod schemas, loading, fallbacks (pure)
    lines.ts            line picker: character fragment x tier severity template, placeholders, no-repeat
  ports/                interfaces only
    Storage.ts, ProcessWatcher.ts, Notifier.ts, SoundPlayer.ts,
    SteamProvider.ts, LlmProvider.ts, Platform.ts
  adapters/
    web/                localStorage storage, fake ProcessWatcher, in-page notifier, WebAudio sound
    electron/           renderer-side clients for IPC (storage, watcher, notifier)
  app/                  composition roots (the only place adapters are chosen)
    main.web.tsx        builds the Platform from web adapters, renders <App/>
    main.desktop.tsx    builds the Platform from electron adapters, renders <App/>
  ui/                   shared React: App, pages, glass boxes, ghost, theme picker, library, settings
    tokens.css          glass design tokens (blur, tint, glow, borders)
  demo/                 web-only: guided tour, fast-forward panel, fake game launcher
  packs/                theme packs (JSON manifests + assets), one folder per axis
    appearance/  sound/  character/
electron/               desktop-only main process: window, tray, IPC handlers, process polling,
                        native notifications, file storage, auto-start at login, Steam/LLM calls (later)
index.web.html          web entry
index.desktop.html      desktop renderer entry
.github/workflows/      CI: typecheck, build web demo, build Windows installer and .deb
.kiro/                  steering/, specs/, hooks/  (always committed)
docs/                   kiro-log.md, notes for the write-up
```

## Packs vs. saved data
- Theme packs are **read-only data files** in `src/packs/`, validated by zod. Adding a theme must
  not require code changes, and pack content is never copied into saved data.
- **Saved data** stores only user state: schema `version`, the **active pack IDs** (appearance/
  character, sound, modifier), goals, notification settings, and session history. A saved reference
  to a missing or renamed pack falls back to a default pack (fail soft).

## The Platform object (how one UI serves both targets)
The UI never imports an adapter. It receives a `Platform` from the composition root:

```ts
interface Platform {
  clock: Clock;
  rng: Rng;
  storage: Storage;
  processWatcher: ProcessWatcher;
  notifier: Notifier;
  sound: SoundPlayer;
  steamProvider?: SteamProvider;   // optional, present only when configured
  llmProvider?: LlmProvider;       // optional, present only when configured
  capabilities: {
    realProcessDetection: boolean;  // desktop only
    demoControls: boolean;          // web only: fast-forward, fake launcher, tour
    steam: boolean;
    llm: boolean;
  };
}
```
The UI shows or hides features from `capabilities`, never from "am I on web or desktop" checks.

## Conventions
- Named exports only; no default exports. One module per concept.
- `src/core` may import only from `src/core` and types from `src/ports`.
- Only `src/app/*` may import from `src/adapters/*`.
- `src/demo` is imported only by `main.web.tsx`. `electron/` is never imported by the renderer.
- Theme packs are data validated by zod. Adding a theme must not require code changes.
- Glass styling lives in `tokens.css` and shared box components, not per-page CSS.
- Standard term for the ghost's messages is **notification**. **Mute** (sound only) and **disable
  notifications** are two independent switches; notification **frequency** is user-configurable.
- Respect `prefers-reduced-motion` and provide a global mute for sound. Escalation must still read
  through static cues (color, wording, tier indicator) when motion is reduced and sound is muted.
- Scripts: `dev:web`, `build:web`, `dev:desktop`, `build:desktop`, `test`, `lint`, `typecheck`.
