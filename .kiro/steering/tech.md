# Tech stack and rules

## Stack
- Language: TypeScript, `strict` mode on.
- UI: React + Vite (same UI for the web demo and the desktop app).
- Desktop: Electron, packaged with electron-builder.
- Tests: Vitest for unit tests, fast-check for property-based tests.
- Validation: zod for theme packs, saved data & settings.
- Lint/format: ESLint + Prettier.
- License: MIT.

## Hard rules
1. **`src/core` is pure TypeScript.** No DOM, no Electron, no Node APIs, no network, no file access.
2. **Inject time and randomness.** Never call `Date.now()`, `new Date()`, or `Math.random()` in `src/core`.
   Use the `Clock` interface (`src/core/clock.ts`) and the `Rng` interface (`src/core/rng.ts`, seedable)
   instead. This keeps tests deterministic and powers the web demo's fast-forward.
3. **Side effects live behind ports** (`src/ports`) and are implemented in adapters (`src/adapters/web`, `src/adapters/electron`).
4. **No `any`.** Prefer discriminated unions and exhaustive `switch` checks.
5. **Time representation:** instants are milliseconds since the Unix epoch (UTC) as `number`.
   Durations in config are in minutes. Convert at the edges only.
6. **Fail soft.** A missing sound, a bad theme file, or a failed Steam/LLM call must never crash the app.
   Fall back to defaults and keep running.
7. **No secrets in the repo.** API keys are entered by the user and stored locally. The repository will be public.
8. **Keep dependencies minimal.** Add a package only when it clearly saves time.

## Escalation and tiers
- There are **three tiers**: `0 = spooky`, `1 = scary`, `2 = nightmare`.
- `src/core/escalation.ts` owns `computeTier(...) -> 0..2`, isolated from the line picker.
- **Escalation rule (placeholder, to be refined):** tier derives from play time relative to the goal.
  A simple starting rule: under 75% of goal = tier 0, 75% to just under 100% = tier 1, 100% or more = tier 2.
- **Modifier ceiling (starting values, to be refined):** the chosen modifier pack caps the tier.
  A milder modifier caps at tier 1; an intense modifier allows tier 2.

## Saved data
- Saved data (goals, active pack IDs, notification settings, session history) carries a schema
  `version` field. Unknown or older versions, and references to missing or renamed pack IDs, fall
  back to defaults rather than crashing (fail soft).

## Testing conventions
- Unit tests live next to the code as `*.test.ts`.
- Property-based tests live next to the code as `*.property.test.ts`.
- Every pure function in `src/core` has tests. Edge cases to always cover: midnight crossing,
  overlapping games, suspend/resume, crash recovery, zero and negative durations.

## Commit conventions
- Small, focused commits. Keep `.kiro/` committed at all times.
- Tag a known-good build (for example `core-v1`) once the core checklist passes.

## Build targets
- `web`: Vite build of `index.web.html` + `src/app/main.web.tsx`, deployed as a static site (the demo).
- `desktop`: Vite build of `index.desktop.html` + `src/app/main.desktop.tsx`, loaded by Electron.
- Both targets share `src/core`, `src/ui`, and `src/packs`. Keep them in one package with no workspace tooling.
- **Packaging (parked, last priority):** Windows installer and `.deb` for Linux Mint via electron-builder.

## Scripts
- `dev:web`, `build:web`, `dev:desktop`, `build:desktop`, `test`, `lint`.
- `typecheck`: `tsc --noEmit`. Enforces strict mode and the "No `any`" rule. Run in CI so type
  errors fail the build (Vite does not fail on type errors on its own).
