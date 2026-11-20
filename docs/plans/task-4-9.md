# Plan: platform-and-web-shell, Tasks 4 to 9 (final)

Output of plan-finalize. Inputs: the task-plan for Tasks 4-9 (OQ1-OQ19), the user's review (replaces plan-review) and the user's decisions.
Nothing in this file has been built, created or ticked.

## Raw baseline (this turn)

```
$ git status --short
?? src/adapters/
?? src/ui/
$ git log --oneline -3
35e99aa docs(spec): decisions for Tasks 4-9 (offset cap, key constants, throttle and ids shapes)
e341c5a chore(spec): tick Task 3
46d3ac0 feat(ports): ProcessWatcher, Notifier, SoundPlayer, Scheduler and Platform types (Task 3)
$ npx vitest --run
 Test Files  23 passed (23)
      Tests  495 passed (495)
$ npm run typecheck   -> exit 0
$ npm run lint        -> exit 0
```

Facts that differ from the task-plan:
- `git status` is not clean. Ten EMPTY (0 byte) source files already exist, untracked, from the earlier up-front `touch`:
  `src/adapters/web/{keyValueStore,demoClock,webStorage,webLocalTime,webIds,toastNotifier,webProcessWatcher,demoControls}.ts` and
  `src/ui/{throttle,toasts}.ts`. No test file exists yet. With them present, typecheck, lint and vitest all pass (above).
  They stay as they are. They are filled in by their sub-step. Test files are created per sub-step (change 1).
- Baseline is 23 files, 495 tests, from the run above (matches the log).
- `tsconfig.app.json` has `lib: ["ES2023","DOM"]` and `types: ["vite/client"]` only. It includes all of `src`. So `localStorage` types are available (4b), but `process` may NOT be typed (6a, see RISK R1).
- ESLint: `src/ui/**` and `src/ports/**` must not import `**/adapters/**`. The reverse (adapter imports a type from `src/ui`) is allowed (OQ16).

Risks the builder must check and report, not work around:
- R1. `process.env.TZ` in `webLocalTime.test.ts` (change 7) may fail `npm run typecheck` because Node types are not in the app config. If so, STOP at 6a and report. Do not add types, change tsconfig or switch to `vi.stubEnv` without the user's answer.
- R2. Engine tick counts in 4f rely on `engine.subscribe` being called once per valid tick (engine.ts:226-305, `notify()` at the end of tick). If counts differ, STOP and report.
- R3. Setting `process.env.TZ` after Node has started: if the guard test (`new Date(2026, 6, 1).getTimezoneOffset() === -180`) fails, STOP and report. Every later `webLocalTime` test is invalid without it.

## Labels (checked against `^[0-9]+(\.[0-9]+)?[a-z]$`)

Run order (change 8): 4, 5, 6, 7, 8, 9 first; 4.1 and 7.1 last.

```
4a 4b 4c 4d 4e 4f 4g | 5a 5b 5c 5d 5e 5f | 6a 6b 6c 6d 6e 6f | 7a 7b 7c 7d | 8a 8b 8c 8d 8e 8f 8g | 9a 9b 9c 9d 9e 9f 9g | 4.1a 4.1b 4.1c | 7.1a 7.1b 7.1c
```

Letters are consecutive within each task. Cross-checks (read-only): 4.1c (also closes Task 4), 5f, 6f, 7.1c (also closes Task 7), 8g, 9g. Task 4 and Task 7 therefore have their cross-check after the property sub-steps. The plan's labels are unchanged, no relabelling.

---

## A. DECISIONS NOTE

The spec files (design.md, requirements.md, tasks.md 12a/12c) were already updated in commit 35e99aa. The decisions below are not yet in tasks.md under Tasks 4-9. Paste this once (user action):

```bash
cat >> .kiro/specs/platform-and-web-shell/tasks.md <<'EOF'

Tasks 4-9 decisions: OQ1 4a creates keyValueStore.ts (type only). OQ2 the demo clock has no reset(); its type is AdvanceableClock. OQ3 demoControls may call store.removeItem for the three keys. OQ4 the saved offset is parsed with Number(), accepted only if safe integer, >= 0 and <= MAX_OFFSET_MS = 315360000000 (demoClock.ts); OFFSET_KEY = 'gcc.offset' is exported from demoClock.ts and STORAGE_KEYS = { data: 'gcc.data', backup: 'gcc.backup' } from webStorage.ts. advance ignores a value that would pass the cap, with no setItem. OQ5 a throwing setItem is swallowed and the offset updates in memory. OQ6 a second backup overwrites the first. OQ7 onFallback is optional and called once with no arguments. OQ8 webLocalTime tests pin process.env.TZ = 'Europe/Helsinki' (guard test: new Date(2026, 6, 1).getTimezoneOffset() is -180); the factory takes no parameters; DST tests use 2026-03-29 and 2026-10-25. OQ9 createWebIds({ randomUUID?, now?, random? }). OQ10 the fallback id has an injected random part. OQ11 createThrottle returns { call, flush }. OQ12 a trailing delivery starts a new window. OQ13 ToastStore.list() returns a new array of copies, subscribe returns an unsubscribe function, a no-op dismiss does not notify. OQ14 a duplicate reminderId is ignored. OQ15 Task 8 tests only that the store has no dispatch dependency; the dismiss-sends-no-ack check belongs to 10c. OQ16 the adapter may import the ToastStore type from src/ui/toasts.ts. OQ17 createWebProcessWatcher({ clock }) returns ProcessWatcher & { startGame, stopGame }; createDemoControls({ clock, watcher, store, keys: { data, backup, offset }, reload }). OQ18 startGame for an id not in the list is ignored; removing a running game from the list does not stop it; the shell calls setGames at startup. OQ19 Task 12a covers R8.4, by grep.
Task 10c must test: dismiss dispatches no ReminderAcknowledged. Task 12a must test (grep): capabilities.realProcessDetection is false, and setGames is called with the loaded games at startup. Task 12 must wire: webStorage onFallback to the log (dev-panel warning), and createWebIds with crypto.randomUUID bound (see ASSUMPTION A1).
EOF
```

### ASSUMPTION A1 (confirm before 6d; not one of OQ1-OQ19)
`createWebIds` reads no globals for `randomUUID`: absent or `undefined` means "use the fallback". The composition root (12a) passes `globalThis.crypto?.randomUUID?.bind(globalThis.crypto)`. This is the only way a test can force the fallback with the signature of OQ9. Defaults inside `createWebIds`: `now = Date.now`, `random = Math.random` (adapters may use them; the ban is for `src/core`). If you want the global lookup inside `createWebIds` instead, tell me before 6d; 6d and 6e change.

### Assumption A2 (derived from 7d AC2, say if wrong before 7d)
`flush()` ends the current window: it clears the timer, so the next `call` is immediate. `flush()` with nothing pending does nothing at all (no delivery, no `clearTimeout`, window unchanged). This is why W3's first property excludes flush (change 5).

---

## B. FILES THE USER MUST CREATE

Create each file only right before its sub-step (change 1). Source files already exist empty (see above). Only test files are missing.

| Before | Command |
|---|---|
| 4a | none (`keyValueStore.ts` exists, empty) |
| 4b | `touch src/adapters/web/demoClock.test.ts` |
| 5a | `touch src/adapters/web/webStorage.test.ts` |
| 6a | `touch src/adapters/web/webLocalTime.test.ts` |
| 6d | `touch src/adapters/web/webIds.test.ts` |
| 7a | `touch src/ui/throttle.test.ts` |
| 8a | `touch src/ui/toasts.test.ts` |
| 8f | `touch src/adapters/web/toastNotifier.test.ts` |
| 9a | `touch src/adapters/web/webProcessWatcher.test.ts` |
| 9f | `touch src/adapters/web/demoControls.test.ts` |
| 4.1a | `touch src/adapters/web/demoClock.property.test.ts` |
| 7.1a | `touch src/ui/throttle.property.test.ts` |

No directory needs `mkdir` (both exist). No empty test file may exist when `npm run verify` runs.

---

## Reference shapes (guidance so mutations are exact edits)

The builder writes the simplest code with this shape. If the written code differs, the builder translates each mutation to an equivalent exact edit and prints it in the report. Mutation edits below are written against these shapes.

`demoClock.ts`
```ts
export const MAX_OFFSET_MS = 315_360_000_000;
export const OFFSET_KEY = 'gcc.offset';
function parseOffset(raw: string | null): number {
  if (raw === null) return 0;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 && n <= MAX_OFFSET_MS ? n : 0;
}
export function createDemoClock({ realNow, store, key = OFFSET_KEY }: {...}): AdvanceableClock {
  let offsetMs = parseOffset(store.getItem(key));
  return {
    now: () => realNow() + offsetMs,
    advance(ms) {
      if (!Number.isInteger(ms) || ms <= 0 || offsetMs + ms > MAX_OFFSET_MS) return;
      offsetMs += ms;
      try { store.setItem(key, String(offsetMs)); } catch { /* swallowed (OQ5) */ }
    },
  };
}
```
`webStorage.ts`
```ts
export const STORAGE_KEYS = { data: 'gcc.data', backup: 'gcc.backup' } as const;
// createWebStorage({ store, keys = STORAGE_KEYS, onFallback? }): Storage
// memory = new Map; fellBack = false; fall(): if (fellBack) return; fellBack = true; onFallback?.();
// read(k):  if (!fellBack) { try { return store.getItem(k); } catch { fall(); } } return memory.get(k) ?? null;
// write(k,v): if (!fellBack) { try { store.setItem(k, v); return; } catch { fall(); } } memory.set(k, v);
// load = async () => read(keys.data); save = async (s) => write(keys.data, s); backup = async (s) => write(keys.backup, s);
```
`webLocalTime.ts`
```ts
// dayStart: (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
// weekStart: (t) => { const d = new Date(dayStart(t)); const back = (d.getDay() + 6) % 7; d.setDate(d.getDate() - back); return d.getTime(); }
```
`webIds.ts` fallback id: `${now()}-${Math.floor(random() * 0x100000000).toString(36)}-${++counter}`, counter starts at 0 per `createWebIds` call.
`throttle.ts`
```ts
// let timer: unknown = null; let hasPending = false; let pending: A | undefined;
// open = () => { timer = scheduler.setTimeout(onFire, ms); }
// onFire(): if (hasPending) { const a = pending as A; hasPending = false; pending = undefined; fn(a); open(); } else timer = null;
// call(a): if (timer === null) { fn(a); open(); } else { pending = a; hasPending = true; }
// flush(): if (!hasPending) return; scheduler.clearTimeout(timer); timer = null; const a = pending as A; hasPending = false; pending = undefined; fn(a);
```
`toasts.ts`: `Toast = { id: string; tier: Tier; at: Ms; gameNames: string[] }`; `ToastStore = { add(n: ReminderNotification): void; list(): Toast[]; dismiss(id): void; acknowledged(id): void; subscribe(l: () => void): () => void }`; `createToastStore()` takes no arguments.
`webProcessWatcher.ts`: `known: Set<string>` (ids from `setGames`), `running: Set<string>`, `listeners: Set`. `startGame(id)`: `if (!known.has(id) || running.has(id)) return; running.add(id); emit({type:'GameStarted', gameId:id, at: clock.now()})`. `stopGame(id)`: `if (!running.has(id)) return; running.delete(id); emit({type:'GameStopped', ...})`. `setGames(games)`: `known = new Set(games.map(g => g.id))`, touches nothing else.
`demoControls.ts`: `reset(): store.removeItem(keys.data); store.removeItem(keys.backup); store.removeItem(keys.offset); reload();`

Common test conventions: a small fake `KeyValueStore` is written inline in each test file (Map-backed, with a call log; no shared helper file). Fake scheduler inline in the throttle tests. Adapter tests may import `SimulatedClock`, `createEngine`, `createMemoryStorage`, `fixedOffsetLocalTime`, `SeededRng` from `src/core`. Run `npm run lint` at 4f to confirm. `it.each` rows count as one test each.

Mutation protocol for every sub-step (workflow.md): save the file under test with `cp` to `/tmp`, apply ONE exact edit, run only that test file with `npx vitest run <file>` and print passed, failed and skipped counts, restore with `cp`, confirm with `cmp`. Never in parallel with `npm run verify`. A mutation that passes where it should fail is reported, not fixed. `-t` patterns are regex: escape them or run the whole file. A run with any unexpected skip is invalid and is redone.

---

## C. FINAL SUB-STEPS

Running total: files / tests. Baseline 23 / 495.

### Task 4: Demo clock (R3.1-R3.4). Units: all values are ms; the saved value is a decimal string of ms; no conversion.

**4a `KeyValueStore` type.** R3.1, R4.4 (supports). Edit `keyValueStore.ts`. Export: type `KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }`.
- AC1: file typechecks and lints; no runtime test (types only, by decision OQ1, as in Task 3). Named test: none. Checked by `npm run verify` and, in 4b, by the line `const s: KeyValueStore = localStorage;` in DC.
- Mutations: none possible at runtime. An empty type would fail 4b's typecheck line.
- Count: 23 / 495 (no test file).

**4b `now()` and key read.** R3.1. Edit `demoClock.ts`; create `demoClock.test.ts` (DC). Exports: `createDemoClock`, `OFFSET_KEY`, `MAX_OFFSET_MS` (constants exported now; first used by name in 4c/4d).
Fixtures: `realNow` is a variable, starts 1_700_000_000_000.
- AC1: DC "now equals realNow when nothing saved": empty store, `now()` is 1_700_000_000_000.
- AC2: DC "now tracks realNow": set real to 5, `now()` is 5; set to 9, `now()` is 9.
- AC3: DC "reads the given key": store `{ k: '7' }`, key `'k'`, real 1_000: `now()` is 1_007, and the store's `getItem` log is exactly `['k']`.
- Also in DC (compile-time only): `const s: KeyValueStore = localStorage; void s;`.
- Mutations (exact): `now: () => realNow() + offsetMs` → `now: () => offsetMs` (AC1, AC2); → `realNow() * 2` (AC1, AC2); `store.getItem(key)` → `store.getItem(OFFSET_KEY)` (AC3); `store.getItem(key)` → `store.getItem(key + 'x')` (AC3); `now: () => 0` (AC1).
- Count: +3 → 24 / 498 (arithmetic 495 + 3).

**4c saved-offset parsing and the cap.** R3.3 (saved offset restored), R3.4. Edit `demoClock.ts`, DC. Fixtures: real fixed at 1_000_000, key `'k'`.
- AC1: DC "valid saved offset": saved `'5000'`, `now()` is 1_005_000.
- AC2: DC "invalid saved offset gives 0" (`it.each`, 6 rows): `'abc'`, `'NaN'`, `'-1'`, `'1.5'`, `'Infinity'`, `'315360000001'` (cap + 1). Each: `now()` is 1_000_000. (`''` is not a row: `Number('')` is 0, same result either way.)
- AC3: DC "boundary offsets accepted": saved `'315360000000'` (the cap), `now()` is 1_000_000 + 315_360_000_000 = 315_361_000_000; and saved `'0'` gives 1_000_000.
- Mutations (exact edits):
  - `n >= 0` → `n > 0`: EQUIVALENT MUTANT (offset 0 either way). Recorded, not fixed (change 6).
  - remove `&& n >= 0`: AC2 row `'-1'`.
  - `n <= MAX_OFFSET_MS` → `n < MAX_OFFSET_MS`: AC3 (cap accepted).
  - `n <= MAX_OFFSET_MS` → `n <= MAX_OFFSET_MS + 1`: AC2 row `'315360000001'`.
  - remove `&& n <= MAX_OFFSET_MS`: AC2 row `'315360000001'`.
  - `MAX_OFFSET_MS = 315_360_000_000` → `315_360_000_001`: AC2 row cap + 1.
  - `Number(raw)` → `parseInt(raw, 10)`: AC2 row `'1.5'` (parseInt gives 1, accepted).
  - `Number.isSafeInteger(n)` → `Number.isInteger(n)`: EQUIVALENT MUTANT (the cap rejects everything isInteger accepts beyond 2^53). Recorded, not fixed.
  - remove `Number.isSafeInteger(n) &&`: AC2 row `'1.5'`.
  - the fallback `: 0` → `: 1`: AC2 (every row).
  - `if (raw === null) return 0;` → `return 1`: 4b AC1.
- Count: +8 (1 + 6 + 1) → 24 / 506.

**4d `advance` positive.** R3.2. Edit `demoClock.ts`, DC. Fixtures: real fixed at 1_000_000.
- AC1: DC "advance adds to offset": `advance(1000)`, `now()` is 1_001_000.
- AC2: DC "advance persists cumulative offset": key `'k'`, `advance(1000)` then `advance(2500)`. `setItem` calls are exactly `[['k','1000'],['k','3500']]`; `now()` is 1_003_500.
- AC3: DC "advance of 1 ms uses the default key": no `key` given, `advance(1)`: `setItem` calls are exactly `[['gcc.offset','1']]`, `now()` is 1_000_001, and `OFFSET_KEY` equals `'gcc.offset'`.
- Mutations (exact): `offsetMs += ms` → `offsetMs = ms` (AC2: second value `'2500'`); → `offsetMs -= ms` (AC1); → `offsetMs += ms * 2` (AC1); → `offsetMs += 1` (AC1); `String(offsetMs)` → `String(ms)` (AC2); swap the two lines so `setItem` runs before `+=` (AC2: `'0'`, `'1000'`); `setItem(key, ...)` → `setItem(OFFSET_KEY, ...)` (AC2, key `'k'`); `key = OFFSET_KEY` → `key = 'gcc.offsetx'` (AC3); remove `store.setItem` (AC2, AC3); no-op `advance` (AC1).
- Count: +3 → 24 / 509.

**4e `advance` invalid, cap and throwing store.** R3.2, R3.4. Edit `demoClock.ts`, DC. Fixtures: real fixed at 1_000_000.
- AC1: DC "advance ignores invalid values" (`it.each`, 6 rows): `0`, `-5`, `1.5`, `NaN`, `Infinity`, `-Infinity`. Each: no throw, `now()` is 1_000_000, `setItem` calls are exactly 0.
- AC2: DC "advance respects the cap": store `{ gcc.offset: '315359999999' }` (cap - 1). `advance(1)`: `setItem` gets `['gcc.offset','315360000000']`, `now()` is 315_361_000_000. Then `advance(1)` again: no further `setItem`, `now()` unchanged. A fresh clock with empty store: `advance(315360000001)` and `advance(Number.MAX_SAFE_INTEGER)` leave `now()` at 1_000_000 with 0 `setItem` calls.
- AC3: DC "throwing setItem is swallowed": `setItem` throws. `advance(1000)` does not throw, `now()` is 1_001_000; `advance(500)` gives 1_001_500.
- Mutations (exact): `ms <= 0` → `ms < 0` (AC1 row `0`: `setItem` called once); remove `ms <= 0 ||` (AC1 row `-5`); remove `!Number.isInteger(ms) ||` (AC1 row `1.5`); `offsetMs + ms > MAX_OFFSET_MS` → `offsetMs + ms >= MAX_OFFSET_MS` (AC2: cap reached by `advance(1)` is refused); → `> MAX_OFFSET_MS + 1` (AC2: `advance(315360000001)` accepted); remove `|| offsetMs + ms > MAX_OFFSET_MS` (AC2); remove the `try`/`catch` (AC3 throws); move `offsetMs += ms` after `setItem` inside the `try` (AC3: `now()` stays 1_000_000); `advance` throws on invalid (AC1).
- Count: +8 (6 + 1 + 1) → 24 / 517.

**4f core `advance` works with the demo clock.** R3.4, R3.2. No source change. Edit DC only.
Fixtures: `realNow` constant 1_700_000_000_000; real `createEngine({ clock, rng: new SeededRng(1), storage: createMemoryStorage(), localTime: fixedOffsetLocalTime(0), ids: counter, knownPackIds: ['p-default'], defaultPackId: 'p-default' })`; the same clock object goes to `advance(engine, clock, ms)`. `engine.subscribe` counts ticks (one notification per valid tick).
- AC1: DC "core advance reaches target": `advance(engine, clock, 3_600_000)`, `clock.now()` is exactly 1_700_000_000_000 + 3_600_000.
- AC2: DC "tick count matches step size": fresh engine, `advance(..., 10_800_000)` gives 90 notifications (10_800_000 / 120_000); fresh engine, `advance(..., 130_000)` gives 2 (120_000 + 10_000).
- AC3: DC "persistence call per step": `advance(..., 130_000)` gives `setItem` calls exactly `[['gcc.offset','120000'],['gcc.offset','130000']]`.
- Mutations (source edits in `demoClock.ts`): `offsetMs += ms` → `offsetMs += 1` (AC1, AC3); `now: () => realNow() + offsetMs` → `now: () => realNow()` (AC1); remove `store.setItem` (AC3). Tick count is a core property (not mutable here); the wrong-clock case (a different clock object given to `advance` than to the engine) is covered by the fact that AC2's count comes from the same object that moved.
- Count: +3 → 24 / 520.

**4g unreadable store at startup (follow-up added after 4f).** R3.3, R4.3 (fail soft). Edit `demoClock.ts` and DC. The read of the saved offset (`store.getItem`) is wrapped in `try/catch`: if it throws, the offset is 0 and no error escapes `createDemoClock`.
- AC1: DC "throwing getItem gives offset 0": a store whose `getItem` throws. `createDemoClock` does not throw and `now()` equals `realNow()` (1_000_000).
- Mutation (exact): remove the `try/catch` around `parseOffset(store.getItem(key))` (AC1 fails with the thrown error).
- Count: +1 → 24 / 521. Task 4 total after 4g: 26 new tests. Plan total becomes 605. The per-step "Count" lines of 5a onward and the 5a-9f running totals below still show the old numbers (each is 1 lower than the real count).

### Task 5: Web storage adapter (R4.1-R4.4). Units: none (strings).

**5a skeleton and missing key.** R4.1. Edit `webStorage.ts`; create WS. Exports: `createWebStorage`, `STORAGE_KEYS`.
- AC1: WS "load returns null when nothing saved": empty store, `await load()` is `null`.
- AC2: WS "load reads gcc.data": store `{ 'gcc.data': 'd', 'gcc.backup': 'b' }`: `await load()` is `'d'`; `getItem` log is exactly `['gcc.data']`; `STORAGE_KEYS` is `{ data: 'gcc.data', backup: 'gcc.backup' }` (`toStrictEqual`).
- Mutations (exact): `read(keys.data)` → `read(keys.backup)` in `load` (AC2); `?? null` → `?? ''` (AC1); `'gcc.data'` → `'gcc.dat'` in `STORAGE_KEYS` (AC2); `load` always `null` (AC2).
- Count: +2 → 25 / 522.

**5b save round trip.** R4.1. Edit `webStorage.ts`, WS.
- AC1: WS "round trip": `save('x')` then `load()` is `'x'`.
- AC2: WS "save writes gcc.data": after `save('x')`, the fake store holds `'gcc.data' = 'x'` and `setItem` calls are exactly `[['gcc.data','x']]`.
- Mutations (exact): `write(keys.data, s)` → `write(keys.backup, s)` in `save` (AC1, AC2); `write(keys.data, s)` → `write(keys.data, '')` (AC1, AC2); `save` no-op (AC1, AC2).
- Count: +2 → 25 / 524.

**5c backup key.** R4.1, R4.2. Edit `webStorage.ts`, WS.
- AC1: WS "backup uses its own key": store `{ 'gcc.data': 'a' }`, `backup('b')`: `'gcc.backup'` is `'b'`, `'gcc.data'` is still `'a'`, `removeItem` was never called.
- AC2: WS "backup does not change load": `save('a')`, `backup('b')`, `load()` is `'a'`.
- AC3: WS "second backup overwrites the first" (OQ6): `backup('b1')`, `backup('b2')`: `'gcc.backup'` is `'b2'`, and only the two keys exist.
- Mutations (exact): `write(keys.backup, s)` → `write(keys.data, s)` in `backup` (AC1, AC2); add `store.removeItem(keys.data)` to `backup` (AC1); `write(keys.backup, s)` → `write(keys.backup + String(n++), s)` (AC3); backup keeps the first value (`if (!has) write`) (AC3).
- Count: +3 → 25 / 527.

**5d fallback on a throwing store.** R4.3. Edit `webStorage.ts`, WS.
- AC1: WS "throwing getItem falls back once": `getItem` throws. `await load()` resolves `null`; `onFallback` called exactly once, with no arguments (`toHaveBeenCalledWith()`).
- AC2: WS "throwing setItem keeps data in memory": `setItem` throws. `await save('v')` resolves, `await load()` is `'v'`, `onFallback` called exactly once.
- AC3: WS "onFallback only once": `getItem` and `setItem` both throw. `load()` then `save('v')` then `backup('b')`: `onFallback` called exactly once in total.
- Mutations (exact): remove `if (fellBack) return;` in `fall` (AC3); `catch { fall(); }` → `catch (e) { throw e; }` (AC1, AC2); `memory.get(k) ?? null` → `null` in `read` (AC2); `onFallback?.()` → `onFallback?.('x')` (AC1); `fall()` never called (AC1).
- Count: +3 → 25 / 530.
- EQUIVALENT MUTANT, recorded and not fixed: remove `if (fellBack) return;` in `fall`. The outer `if (!fellBack)` in `read` and `write` already prevents a second call, so no test can tell the difference.

**5e fallback lasts for the page load.** R4.3. Edit `webStorage.ts`, WS.
- AC1: WS "no store calls after fallback": after a fallback there are no further `setItem` or `removeItem` calls, and no further `getItem` call after a `getItem` failure. After a `setItem` failure, `load` reads memory first and, if memory has no value for that key, reads the store inside a try/catch (null on throw).
- AC2: WS "backup falls back": `setItem` throws on `backup('b')`: it resolves, `onFallback` called once; with `save('a')` done before, `load()` is `'a'` (the memory backup does not replace data).
- AC3: WS "missing onFallback does not crash": no `onFallback` given, throwing store: `load()` resolves `null`.
- Mutations (exact): `if (!fellBack)` → `if (true)` in `read` and `write` (AC1); `catch` in `backup` path rethrows (AC2); `memory.set(k, v)` always uses the data key in `backup` (AC2); `onFallback?.()` → `onFallback!()` (AC3 TypeError).
- Added after the 5e decision (option A) and follow-ups: 5e has 4 tests (the 4th, "load after a setItem failure returns null if the store read throws", kills the mutant where the fall-through read rethrows), plus 2 follow-up tests: "save after a getItem failure is served from memory" (kills: load returns null when the read is broken before checking memory) and "custom keys are used and default keys are never touched" (kills: ignore the `keys` parameter and use `STORAGE_KEYS`). Net: +3 over the original 5e count.
- EQUIVALENT MUTANT, recorded and not fixed: remove `if (fellBack) return;` in `fall` (same reason as 5d).
- Accepted limitation (R4.3, "for this page load"): after a partial fallback (for example only `backup` fails), later saves stay in memory, and a reload returns the older stored value.
- Count: +3 → 25 / 533.

**5f cross-check, read-only.** R4.1-R4.4. Table of R4.1-R4.3 to test names; run `grep -rn "localStorage\|getItem\|setItem\|removeItem" src --include=*.ts --include=*.tsx` and list every non-test hit (R4.4). Allowed hits: `webStorage.ts`, `demoClock.ts`, `demoControls.ts` (OQ3), `keyValueStore.ts`. Paste raw `npm run verify`. Count: 25 / 533.

### Task 6: Local time and ids (R2.1, R2.5, R4.4). Units: instants are ms since epoch; conversion to local time only inside the adapter.

**6a `dayStart`.** R2.1. Edit `webLocalTime.ts`; create LT. Export: `createWebLocalTime()` (no parameters). `weekStart` is a placeholder `(t) => dayStart(t)` until 6b.
The first lines of LT: `process.env.TZ = 'Europe/Helsinki';` (before any `Date` use). Hand-computed literals (Helsinki, EEST = UTC+3 in July): local midnight 2026-07-01 = 1_782_853_200_000; local midnight 2026-06-30 = 1_782_766_800_000.
- Guard (precondition, not a criterion): LT "TZ guard": `new Date(2026, 6, 1).getTimezoneOffset()` is `-180`. First test in the file.
- AC1: LT "dayStart midday": `dayStart(1_782_896_400_000)` (2026-07-01 12:00) is 1_782_853_200_000.
- AC2: LT "dayStart at midnight": `dayStart(1_782_853_200_000)` is 1_782_853_200_000.
- AC3: LT "dayStart 1 ms before midnight": `dayStart(1_782_853_199_999)` is 1_782_766_800_000.
- Mutations (exact): `d.setHours(0, 0, 0, 0)` → `d.setHours(0, 0, 0, 1)` (AC1, AC2, AC3); → `d.setUTCHours(0, 0, 0, 0)` (all three: the UTC midnight is 3 h off, observable because of the guard); `return d.getTime()` → `return t` (AC1, AC3); → `d.setHours(0, 0, 0, 0)` removed (AC1); `d.setHours(0, 0, 0, 0)` → `d.setMinutes(0, 0, 0)` (AC1: keeps 12:00); body → `return t - (t % 86_400_000)` (all three).
- Count: +4 (guard + 3) → 26 / 537.

**6b `weekStart`.** R2.1. Edit `webLocalTime.ts`, LT. Literals: Monday 2026-06-29 00:00 local = 1_782_680_400_000; Monday 2026-07-06 00:00 local = 1_783_285_200_000; Wednesday 2026-07-01 12:00 = 1_782_896_400_000.
- AC1: LT "weekStart Monday midnight": `weekStart(1_782_680_400_000)` is 1_782_680_400_000.
- AC2: LT "weekStart Sunday to Monday": `weekStart(1_783_285_199_999)` (Sunday 07-05 23:59:59.999) is 1_782_680_400_000, and `weekStart(1_783_285_200_000)` is 1_783_285_200_000.
- AC3: LT "weekStart midweek": `weekStart(1_782_896_400_000)` is 1_782_680_400_000.
- Mutations (exact): `(d.getDay() + 6) % 7` → `d.getDay()` (AC1: Monday goes back 1 day); → `(d.getDay() + 5) % 7` (AC1, AC3); → `(d.getDay() - 1) % 7` (AC2: Sunday goes forward); `d.getDate() - back` → `d.getDate() - back - 1` (AC1, AC2, AC3); the placeholder `return dayStart(t)` (AC2, AC3; passes AC1, as expected); `weekStart` uses `t` instead of `dayStart(t)` as the base (AC3).
- Count: +3 → 26 / 540.

**6c daylight-saving days (Helsinki).** R2.1. Edit LT only (no source change expected; a failing test here means a source fix and is reported first). Literals (all Europe/Helsinki, computed independently with Python `zoneinfo`):
  - spring forward 2026-03-29 (23 h day): midnight 1_774_735_200_000; next midnight 1_774_818_000_000; 12:00 local 1_774_774_800_000; Monday 2026-03-23 = 1_774_216_800_000.
  - fall back 2026-10-25 (25 h day): midnight 1_792_875_600_000; next midnight 1_792_965_600_000; Monday 2026-10-19 = 1_792_357_200_000.
- AC1: LT "dayStart spring forward day": `dayStart(1_774_774_800_000)` is 1_774_735_200_000; `dayStart(1_774_817_999_999)` is 1_774_735_200_000; `dayStart(1_774_818_000_000)` is 1_774_818_000_000.
- AC2: LT "dayStart fall back day": `dayStart(1_792_965_599_999)` is 1_792_875_600_000; `dayStart(1_792_965_600_000)` is 1_792_965_600_000.
- AC3: LT "weekStart across DST changes": `weekStart(1_774_774_800_000)` is 1_774_216_800_000; `weekStart(1_774_817_999_999)` is 1_774_216_800_000; `weekStart(1_774_818_000_000)` is 1_774_818_000_000; `weekStart(1_792_965_599_999)` is 1_792_357_200_000; `weekStart(1_792_965_600_000)` is 1_792_965_600_000.
- Mutations (exact): `dayStart` body → `return t - (t % 86_400_000)` (AC1, AC2); body → `return t - ((t - new Date(t).getTimezoneOffset() * 60_000) % 86_400_000)` (AC1: offset taken at `t`, off by 1 h on the spring day; and AC2); `d.setHours(0, 0, 0, 0)` → `d.setUTCHours(0, 0, 0, 0)` (AC1, AC2, AC3); `d.setDate(d.getDate() - back)` → `d.setHours(d.getHours() - back * 24)` (AC3 passes only if no DST between; reported if so).
  - EQUIVALENT MUTANT, recorded and not fixed: `d.setDate(d.getDate() - back)` → `d.setTime(d.getTime() - back * 86_400_000)` (in Helsinki the change happens on Sunday after the Sunday midnight, so the Monday 6 days back lies before the change; the two forms agree on all chosen dates).
- Count: +3 → 26 / 543.

**6d ids with `randomUUID`.** R2.5. Edit `webIds.ts`; create ID. Export `createWebIds`. (Depends on A1.)
- AC1: ID "uses randomUUID": `createWebIds({ randomUUID: () => 'u-1' })()` is `'u-1'`.
- AC2: ID "two calls differ": a stub returning `'u-1'`, `'u-2'`: two calls give `'u-1'` then `'u-2'`.
- Mutations (exact): `return randomUUID()` → `return 'id'` (AC1, AC2); `if (randomUUID !== undefined) return randomUUID()` → `if (false)` (AC1, AC2: the fallback id differs from `'u-1'`); `return randomUUID()` → `return randomUUID() + 'x'` (AC1); `return randomUUID()` → `return 'u-1'` (AC2).
- Count: +2 → 27 / 545.

**6e ids fallback.** R2.5. Edit `webIds.ts`, ID. Literals: base 36 of 0.5 * 2^32 = 2147483648 is `'zik0zk'`; of 0.25 * 2^32 = 1073741824 is `'hra0hs'`.
- AC1: ID "fallback id format": `createWebIds({ now: () => 1_700_000_000_000, random: () => 0.5 })()` is exactly `'1700000000000-zik0zk-1'`.
- AC2: ID "fallback differs across calls": same options, two calls give `'1700000000000-zik0zk-1'` then `'1700000000000-zik0zk-2'`.
- AC3: ID "fallback differs across loads": two separate `createWebIds` at the same `now`, with `random` returning 0.5 and 0.25: first ids are `'1700000000000-zik0zk-1'` and `'1700000000000-hra0hs-1'` (not equal).
- Mutations (exact): `++counter` → `counter++` (AC1: `-0`); remove `-${++counter}` (AC1, AC2); remove the random part (AC1, AC3); `Math.floor(random() * 0x100000000)` → `0` (AC1, AC3); `now()` → `0` (AC1); `.toString(36)` → `.toString(16)` (AC1, AC3).
- Count: +3 → 27 / 548.

**6f cross-check, read-only.** R2.1 (LocalTime part), R2.5 against test names; R2.5 cross-load collision is covered by 6e AC3 only for different random parts (state the limit). R4.4 by the grep from 5f. Paste raw `npm run verify`. Count: 27 / 548.

### Task 7: Throttle (R6.2, R6.3). Units: `ms` is the window in ms (250 in use). Only the `Scheduler` port. Fake scheduler inline: records `setTimeout(fn, ms)` as `{ handle, fn, ms, cleared }`, `fire(handle)` runs `fn` unless cleared, `clearTimeout(handle)` marks cleared. Uses `fn` calls as a log of delivered arguments.

**7a skeleton and first call.** R6.2. Edit `throttle.ts`; create TH. Export `createThrottle`; returns `{ call, flush }` (`flush` is a no-op stub until 7d).
- AC1: TH "first call delivers immediately": `call('a')`: deliveries are exactly `['a']`.
- AC2: TH "schedules window timer": after `call('a')`, `setTimeout` was called exactly once, with ms 250.
- Mutations (exact): `if (timer === null) { fn(a); open(); }` → `if (timer === null) { pending = a; hasPending = true; open(); }` (AC1); `scheduler.setTimeout(onFire, ms)` → `scheduler.setTimeout(onFire, ms * 2)` (AC2); → `ms + 1` (AC2); remove `open();` in `call` (AC2); `call` never delivers (AC1).
- Count: +2 → 28 / 550.

**7b burst and trailing.** R6.2. Edit `throttle.ts`, TH. Calls `'a'`, `'b'`, `'c'`, `'d'` in one window.
- AC1: TH "burst deferred": after `call('a'), call('b'), call('c'), call('d')`: deliveries are exactly `['a']` and `setTimeout` was called once.
- AC2: TH "trailing latest argument": then `fire(handle)`: deliveries are exactly `['a','d']`.
- AC3: TH "one trailing delivery": same burst plus one fire: exactly 2 deliveries in total.
- Mutations (exact): `pending = a;` → `if (!hasPending) pending = a;` (AC2: delivers `'b'`); `if (timer === null)` → `if (true)` in `call` (AC1); `if (hasPending)` → `if (false)` in `onFire` (AC2, AC3); add a second `fn(a);` after the first in `onFire` (AC3); `pending = a; hasPending = true;` → `hasPending = true;` only (AC2: delivers `undefined`).
- Count: +3 → 28 / 553.

**7c after the window.** R6.2, OQ12. Edit `throttle.ts`, TH.
- AC1: TH "no pending, no delivery": `call('a')`, `call('b')`, fire first timer (delivers `'b'`), fire the second timer: deliveries are exactly `['a','b']`.
- AC2: TH "call after window is immediate": `call('a')`, fire the timer (nothing pending), `call('b')`: deliveries are exactly `['a','b']`, and `setTimeout` was called twice.
- AC3: TH "trailing delivery starts a new window": `call('a')`, `call('b')`, fire (delivers `'b'`, `setTimeout` count 2, second ms 250), `call('c')` delivers nothing at once, firing the second timer delivers `'c'`: deliveries are exactly `['a','b','c']`.
- Mutations (exact): remove `open();` in the `hasPending` branch of `onFire` (AC3); `else timer = null;` → `else open();` (AC2: `'b'` deferred); remove `hasPending = false;` in `onFire` (AC1: `'b'` delivered twice); `timer = null` → `timer = undefined` equivalent only if the check uses `=== null`: not applicable, skip.
- Count: +3 → 28 / 556.

**7d `flush`.** R6.3. Edit `throttle.ts`, TH. (Depends on A2.)
- AC1: TH "flush delivers pending": `call('a'), call('b'), call('c')`, `flush()`: deliveries are exactly `['a','c']`.
- AC2: TH "flush cancels timer": same, then `clearTimeout` was called exactly once with the first timer's handle; firing that old timer afterwards adds no delivery; `call('d')` then delivers at once (deliveries `['a','c','d']`).
- AC3: TH "flush with nothing pending": `call('a')`, `flush()`: deliveries `['a']`, `clearTimeout` not called; on a fresh throttle `flush()` delivers nothing and does not throw.
- Mutations (exact): in `flush` `scheduler.clearTimeout(timer)` removed (AC2); `fn(a);` duplicated (AC1); `hasPending = false;` removed in `flush` (AC2: fire redelivers); `pending as A` taken from the first pending value (`if (!hasPending) pending = a` in `call`) (AC1); remove `if (!hasPending) return;` (AC3: `clearTimeout` called, `undefined` delivered); `timer = null` removed in `flush` (AC2: `'d'` deferred).
- Count: +3 → 28 / 559.

### Task 8: Toast model and notifier (R7.1, R7.3, R7.5). `at` is ms, carried unchanged.

**8a store skeleton and add.** R7.1. Edit `toasts.ts`; create TS. Exports: types `Toast`, `ToastStore`; `createToastStore()`.
- AC1: TS "empty store": `list()` is `[]`.
- AC2: TS "add keeps id tier gameNames at": `add({ reminderId: 'r1', tier: 2, at: 123_456, gameNames: ['G1','G2'] })`: `list()` is exactly `[{ id: 'r1', tier: 2, at: 123_456, gameNames: ['G1','G2'] }]`.
- AC3: TS "list returns copies": push onto the returned array, set a returned toast's `tier` to 0 and push to its `gameNames`: a second `list()` is unchanged; mutating the original notification's `gameNames` after `add` also leaves the store unchanged.
- Mutations (exact): `id: n.reminderId` → `id: String(toasts.length)` (AC2); drop `gameNames` (AC2); `at: n.at` → `at: 0` (AC2); `return toasts` instead of `return toasts.map(copy)` (AC3); `gameNames: n.gameNames` (shared array) → (AC3); always empty (AC2).
- Count: +3 → 29 / 562.

**8b ordering and duplicates.** R7.1, R7.5. Edit `toasts.ts`, TS.
- AC1: TS "issue order": add `r1`, `r2`, `r3`: ids are `['r1','r2','r3']`.
- AC2: TS "not sorted": add `r3` (at 300), `r1` (at 100), `r2` (at 200): ids are `['r3','r1','r2']`.
- AC3: TS "duplicate reminderId is ignored": add `r1` (tier 0), add `r1` (tier 2): `list()` has 1 toast and its tier is 0.
- Mutations (exact): `toasts.push(t)` → `toasts.unshift(t)` (AC1, AC2); `list()` reversed (AC1); `list()` sorted by id (AC2); sorted by `at` (AC2); remove the duplicate check (AC3: length 2); duplicate check replaces instead (AC3: tier 2).
- Count: +3 → 29 / 565.

**8c `dismiss`.** R7.3. Edit `toasts.ts`, TS.
- AC1: TS "dismiss removes one": add `r1`, `r2`, `r3`, `dismiss('r2')`: ids are `['r1','r3']`.
- AC2: TS "dismiss unknown id": `dismiss('zz')` does not throw and `list()` is unchanged.
- AC3: TS "store needs no dispatch dependency" (OQ15): `createToastStore.length` is 0, and `dismiss` works on a store built with no arguments. (The dismiss-sends-no-ack check is Task 10c.)
- Mutations (exact): `filter((t) => t.id !== id)` → `filter(() => false)` (AC1); → `filter(() => true)` (AC1); → `filter((t, i) => i !== 0)` (AC1); `dismiss` removes the last toast when the id is unknown (AC2); `createToastStore()` → `createToastStore(ack: (id: string) => void)` (AC3; also a typecheck failure at the call sites).
- Count: +3 → 29 / 568.

**8d `acknowledged`.** R7.5. Edit `toasts.ts`, TS.
- AC1: TS "acknowledged removes": add `r1`, `r2`, `acknowledged('r1')`: ids are `['r2']`.
- AC2: TS "acknowledged unknown id": `acknowledged('zz')` leaves 2 toasts and does not throw.
- Mutations (exact): `filter((t) => t.id !== id)` → `filter((t) => t.id === id)` (AC1); no-op (AC1); `acknowledged` removes the last toast (AC1: removes `r2`); unknown id removes the first (AC2).
- Count: +2 → 29 / 570.

**8e `subscribe` and notification rules.** R7.1. Edit `toasts.ts`, TS.
- AC1: TS "subscribe notified": one listener; `add` gives 1 call, `dismiss` of an existing id 2, `acknowledged` of an existing id 3 (exact counts after each).
- AC2: TS "unsubscribe stops": two listeners A and B; `unsubscribe` of A; `add`: A has no new call, B has 1.
- AC3: TS "no notify on no-op": `dismiss('zz')`, `acknowledged('zz')` and a duplicate `add` produce 0 calls.
- Mutations (exact): `notify()` removed from `add` (AC1); `notify(); notify();` (AC1); `unsubscribe` returns `() => {}` (AC2); `unsubscribe` clears all listeners (AC2: B); `notify()` moved before the unknown-id check in `dismiss` (AC3); `notify()` outside the duplicate check in `add` (AC3).
- Count: +3 → 29 / 573.

**8f `toastNotifier`.** R7.1. Edit `toastNotifier.ts`; create TN. Export `createToastNotifier(store: ToastStore): Notifier`. Imports the `ToastStore` type from `../../ui/toasts` (OQ16; lint is run here and must pass, otherwise STOP and report).
- AC1: TN "notify adds toast": real store; `notify({ reminderId: 'r1', tier: 1, at: 5, gameNames: ['G'] })`: `list()` is `[{ id: 'r1', tier: 1, at: 5, gameNames: ['G'] }]`.
- AC2: TN "notify keeps issue order": notify `r2` then `r1`: ids are `['r2','r1']`.
- AC3: TN "notifier uses only store.add": a fake `ToastStore` whose `list`, `dismiss`, `acknowledged`, `subscribe` throw: one `notify` calls `add` exactly once with the notification, and nothing else; `createToastNotifier.length` is 1.
- Mutations (exact): `notify` body → `{}` (AC1, AC2, AC3); `store.add(n); store.add(n);` (AC3: 2 calls); `store.add(n)` → `store.add({ ...n, reminderId: 'x' })` (AC1); `store.add(n)` → `store.list(); store.add(n)` (AC3 throws).
- Count: +3 → 30 / 576.

**8g cross-check, read-only.** R7.1 (data only; display is 12c), R7.3 (store has no ack path, the dismiss-no-dispatch test is 10c), R7.5. R7.2 and R7.4 are not covered here (10c, 12c). Paste raw `npm run verify`. Count: 30 / 576.

### Task 9: Web process watcher and demo controls (R3.5, R8.1, R8.2, R8.4). `at` is ms from `clock.now()`.

Fixtures: `SimulatedClock` from core at 1_000; `games = [{ id: 'g', name: 'G', source: 'manual', executable: 'g.exe' }, { id: 'h', ... }]` typed as `Game`; `setGames(games)` before every start; listener collects signals in an array.

**9a start emits (with minimal `setGames`).** R8.1, R3.5. Edit `webProcessWatcher.ts`; create PW. Export `createWebProcessWatcher({ clock })`. Includes `setGames` storing the ids (needed for `startGame`; its ignore rules are tested in 9e).
- AC1: PW "start emits GameStarted": `startGame('g')`: signals are exactly `[{ type: 'GameStarted', gameId: 'g', at: 1_000 }]`.
- AC2: PW "at is clock now": `startGame('g')` at 1_000, `clock.advance(5_000)`, `startGame('h')`: signals' `at` are 1_000 then 6_000.
- Mutations (exact): `type: 'GameStarted'` → `type: 'GameStopped'` (AC1); `at: clock.now()` → `at: 0` (AC1, AC2); `at` read once at creation (AC2); `gameId: id` → `gameId: 'g'` (AC2); `emit` never called (AC1).
- Count: +2 → 31 / 578.

**9b stop emits.** R8.1. Edit `webProcessWatcher.ts`, PW.
- AC1: PW "stop emits GameStopped": `startGame('g')` at 1_000, advance 2_000, `stopGame('g')`: second signal is `{ type: 'GameStopped', gameId: 'g', at: 3_000 }`.
- AC2: PW "start after stop emits again": start, stop, start: types are `['GameStarted','GameStopped','GameStarted']`.
- Mutations (exact): `type: 'GameStopped'` → `type: 'GameStarted'` in `stopGame` (AC1, AC2); remove `running.delete(id)` (AC2); stop `at` taken from the start (AC1: 1_000 not 3_000).
- Count: +2 → 31 / 580.

**9c idempotence.** R8.2. Edit `webProcessWatcher.ts`, PW.
- AC1: PW "double start emits once": `startGame('g')` twice: 1 signal.
- AC2: PW "stop when stopped emits nothing": `stopGame('g')` never started: 0 signals; start, stop, stop: 2 signals.
- AC3: PW "several games run at once": start `g`, start `h` (2 signals); `startGame('h')` again emits nothing; `stopGame('g')` emits 1; `stopGame('h')` emits 1 (4 signals total).
- Mutations (exact): remove `|| running.has(id)` in `startGame` (AC1, AC3); remove `if (!running.has(id)) return;` in `stopGame` (AC2); `running` as one boolean (AC3); `running.clear()` in `stopGame` instead of `delete(id)` (AC3: `h`'s stop would not emit).
- Count: +3 → 31 / 583.

**9d listeners.** R8.1. Edit `webProcessWatcher.ts`, PW.
- AC1: PW "unsubscribe works": subscribe, unsubscribe, `startGame('g')`: 0 signals received.
- AC2: PW "multiple listeners": two listeners each receive `GameStarted` and `GameStopped` (2 each).
- AC3: PW "unsubscribe is per listener": two listeners; unsubscribe A; start: A has 0, B has 1.
- Mutations (exact): unsubscribe `() => {}` (AC1, AC3); unsubscribe `listeners.clear()` (AC3); `emit` calls only the first listener (AC2); `listeners.delete` of a wrong function (AC1).
- Count: +3 → 31 / 586.

**9e `setGames` rules.** R8.2 (OQ18). Edit `webProcessWatcher.ts`, PW.
- AC1: PW "start for unknown id is ignored": `startGame('zz')`: 0 signals and `zz` is not marked running (then `setGames` including `zz`, `startGame('zz')` emits 1).
- AC2: PW "removing a running game does not stop it": start `g`; `setGames([])`: no `GameStopped`; `stopGame('g')` still emits `GameStopped`.
- AC3: PW "setGames replaces the list": `setGames([g])`, `setGames([h])`: `startGame('g')` emits nothing, `startGame('h')` emits.
- Mutations (exact): remove `!known.has(id) ||` in `startGame` (AC1); `known.add` of all ids instead of replacing (AC3); `running.add(id)` before the known check (AC1 second half); `setGames` also does `running.clear()` (AC2); `setGames` emits `GameStopped` for running ids not in the new list (AC2).
- Count: +3 → 31 / 589.

**9f demo controls.** R3.5, R8.2. Edit `demoControls.ts`; create DCT. Export `createDemoControls({ clock, watcher, store, keys, reload })`. Fixtures: keys `{ data: 'k-data', backup: 'k-backup', offset: 'k-offset' }` (not the real names, so a hard-coded key fails); store holds those three plus `'sentinel'`; a shared ordered call log records every `removeItem(key)` and `reload()`; a fake watcher with `startGame`/`stopGame` spies.
- AC1: DCT "reset removes three keys": after `reset()`, the store holds only `{ sentinel }` and `removeItem` was called exactly with `k-data`, `k-backup`, `k-offset`.
- AC2: DCT "reload once after removals": the ordered log is exactly `['remove k-data','remove k-backup','remove k-offset','reload']`.
- AC3: DCT "delegates and exposes clock": `controls.clock` is the injected clock (`toBe`); `startGame('g')` calls `watcher.startGame('g')` once and `stopGame('g')` calls `watcher.stopGame('g')` once.
- Mutations (exact): each of the three `store.removeItem(keys.X)` removed, one at a time (AC1, AC2 x3); `removeItem(keys.data)` → `removeItem('gcc.data')` (AC1); add `store.removeItem('sentinel')` (AC1); `reload();` twice (AC2); `reload()` moved to the start (AC2); `reload()` removed (AC2); `clock` → `{ ...clock }` (AC3); `startGame` calling `watcher.stopGame` (AC3).
- Count: +3 → 32 / 592.

**9g cross-check, read-only.** R3.5, R8.1, R8.2 against test names. R8.4: not testable here (the `ProcessWatcher` port has no `capabilities`); covered by Task 12a (`capabilities.realProcessDetection: false`, by grep, OQ19). The design line saying the watcher has `capabilities.realProcessDetection` is a doc mismatch with the port; report it. Paste raw `npm run verify`. Count: 32 / 592.

### Task 4.1: Property tests W1, W2 (last in the batch)

General property rules: no `numRuns` (fast-check default 100). Detection: each mutation run 20 times (the whole property test file executed 20 times, as in the log's earlier entries), the property test must fail in at least 18 of 20 runs; a weaker count means fix the generator first, never raise `numRuns`. Real-clock fixture: `realNow` is a variable the test moves; `store` is a Map-backed fake shared between clock instances (W2); `key` is the default `OFFSET_KEY`.
Generators: advance values `fc.oneof({weight:3, arbitrary: fc.integer({min:1,max:5})}, {weight:3, arbitrary: fc.constantFrom(120_000, 2**32, 2**32 + 1)}, {weight:2, arbitrary: fc.integer({min:1,max:MAX_OFFSET_MS})}, {weight:1, arbitrary: fc.constant(MAX_OFFSET_MS)})`; the sequence is trimmed by a `map` so that its running sum never exceeds `MAX_OFFSET_MS` (W1 only: sums at or below the cap, change 2). `realNow` steps: `fc.oneof(fc.constant(0), fc.integer({min:0,max:10_000}), fc.integer({min:0,max:2**40}))`, start `fc.integer({min:0,max:2**41})`.

**4.1a W1: never decreases and equals real plus sum.** R3.1, R3.2, R3.3. Edit nothing in source; create DCP.
- AC1: DCP "W1": for any start, any sequence of (real step, advance) pairs applied in order, after each pair `now()` is at least the previous `now()` and equals `realNow() + (sum of advances so far)`. Sum of advances at or below the cap in every run.
- AC2: DCP "W1 generator coverage": sample of 500 sequences (`fc.sample`) contains at least one of each: 0 advances; exactly 1 advance; 10 or more advances; two consecutive real steps of 0; a total above 2^32; a total exactly equal to `MAX_OFFSET_MS`.
- AC3: DCP "W1 liveness": a clock whose `advance` does nothing fails the same property (run with `fc.check`, `failed` is true), and a counter proves at least one run in the real property had a total above 0.
- Mutations, each run 20 times, at least 18 failing runs, source edits in `demoClock.ts`: `now: () => realNow() + offsetMs` → `now: () => realNow()`; `offsetMs += ms` → `offsetMs = ms`; → `offsetMs += ms * 2`; → `offsetMs += ms / 1000`; → `offsetMs -= ms`; add `const start = realNow();` and `now: () => start + offsetMs`.
- Count: +3 → 33 / 595.

**4.1b W2: a new clock from the same store has the same offset.** R3.3. Edit DCP.
Additional generator: advance values also include invalid ones (`0`, `-1`, `1.5`, `NaN`, `Infinity`, `MAX_OFFSET_MS + 1`) mixed in; no trimming here, so overshoot of the cap occurs and must be ignored.
- AC1: DCP "W2": for any advance sequence on clock A, a new clock B from the same store (same key) satisfies `B.now() === A.now()` for the same `realNow`, and the offset is at most the cap.
- AC2: DCP "W2 generator coverage": sample of 500 contains at least one of each: empty sequence; 10 or more advances; a total above 2^32; a sequence with an invalid value and at least one valid value; a sequence in which an advance would pass the cap; a sequence with at least 2 valid advances.
- AC3: DCP "W2 liveness": a clock that never persists fails the property, and a counter shows at least one run with a non-zero offset in clock A.
- Mutations (20 runs each, at least 18 failing), edits in `demoClock.ts`: `String(offsetMs)` → `String(ms)`; swap the two lines so `setItem` runs before `offsetMs += ms`; `store.setItem(key, ...)` → `store.setItem(key + 'x', ...)`; remove `store.setItem`; `String(offsetMs)` → `offsetMs.toString(16)`; remove `|| offsetMs + ms > MAX_OFFSET_MS`.
- Count: +3 → 33 / 598.

**4.1c cross-check, read-only.** Closes Task 4. Map R3.1-R3.4 to test names and list MISSING. R3.5 is 9g. Paste raw `npm run verify` and the per-mutation detection counts. Count: 33 / 598.

### Task 7.1: Property tests W3 (last in the batch)

Fake scheduler as in Task 7. Operations: `fc.array(fc.oneof({weight:3, arbitrary: fc.record({kind: fc.constant('call'), arg: fc.integer({min:0,max:4})})}, {weight:2, arbitrary: fc.constant({kind:'fire'})}), {minLength:0, maxLength:40})`. `flush` is not generated in the first property (change 5). The test keeps an independent model: `timerActive`, `pending`, `deliveries`.

**7.1a W3: at most one delivery per window.** R6.2. Create THP.
- AC1: THP "W3 at most one per window": for any operation sequence, after each operation: a `call` while a timer is active adds 0 deliveries and 0 timers; a `call` while no timer is active adds exactly 1 delivery and exactly 1 timer; a `fire` with a pending argument adds exactly 1 delivery and 1 timer; a `fire` with nothing pending adds 0 deliveries and 0 timers; and no window (between two timer creations) ever contains more than 1 delivery.
- AC2: THP "W3 generator coverage": sample of 500 contains at least one of each: 3 or more `call`s in one window; 2 or more windows (2 or more `fire`s with a timer active); two consecutive `call`s with equal `arg`; a `fire` with nothing pending followed by a `call`; a sequence ending with a timer still active.
- AC3: THP "W3 liveness": a throttle that never delivers fails the property, and a counter shows total deliveries above 0 in at least one run.
- Mutations (20 runs each, at least 18 failing), edits in `throttle.ts`: `if (timer === null)` → `if (true)` in `call`; add a second `fn(a);` in `onFire`; `else timer = null;` → `else { /* timer kept */ }`; remove `open();` in the `hasPending` branch of `onFire`.
- Count: +3 → 34 / 601.

**7.1b W3: the last argument is delivered.** R6.3. Edit THP.
- AC1: THP "W3 last argument delivered": for any sequence with at least one `call`, then drained by firing the active timer until none remain (variant A) or by `flush()` once (variant B), the last delivered argument equals the last `call`'s `arg`. `flush` appears here only as the final drain.
- AC2: THP "W3 last-arg coverage": sample of 500 contains at least one of each: a sequence ending in a `call` inside an active window; `flush()` with nothing pending; a last `arg` different from the first `arg`; a sequence with 3 or more calls in the final window.
- AC3: THP "W3 mutants detected": inline mutant throttles (drop trailing; deliver first pending; flush without delivery) each fail the property in at least 18 of 20 `fc.check` runs with seeds 1..20.
- Mutations (20 runs each, at least 18 failing), edits in `throttle.ts`: `if (hasPending)` → `if (false)` in `onFire`; `pending = a;` → `if (!hasPending) pending = a;`; remove `fn(a);` in `flush`.
- Count: +3 → 34 / 604.

**7.1c cross-check, read-only.** Closes Task 7. R6.2 and R6.3 against test names. R6.3's "tier updates immediately" is the hook (12b) and the manual check (Task 14). Paste raw `npm run verify` and the detection counts. Count: 34 / 604.

### Arithmetic check (running total)

495 -> 4b 498 -> 4c 506 -> 4d 509 -> 4e 517 -> 4f 520 -> 4g 521 -> 5a 523 -> 5b 525 -> 5c 528 -> 5d 531 -> 5e 537 -> 6a 541 -> 6b 544 -> 6c 547 -> 6d 549 -> 6e 552 -> 7a 554 -> 7b 557 -> 7c 560 -> 7d 563 -> 8a 566 -> 8b 569 -> 8c 572 -> 8d 574 -> 8e 577 -> 8f 580 -> 9a 582 -> 9b 584 -> 9c 587 -> 9d 590 -> 9e 593 -> 9f 596 -> 4.1a 599 -> 4.1b 602 -> 7.1a 605 -> 7.1b 608.
Files: 23 + 11 new test files (DC, WS, LT, ID, TH, TS, TN, PW, DCT, DCP, THP) = 34.
Increments per task: Task 4 = 3+8+3+8+3+1 = 26 (4a adds 0); Task 5 = 2+2+3+3+4+2 = 16 (5e has 4 tests, plus 2 follow-up tests); Task 6 = 4+3+3+2+3 = 15; Task 7 = 2+3+3+3 = 11; Task 8 = 3+3+3+2+3+3 = 17; Task 9 = 2+2+3+3+3+3 = 16; Tasks 4.1 and 7.1 = 3+3+3+3 = 12. Sum 26+16+15+11+17+16+12 = 113; 495 + 113 = 608. Matches the running total.

---

## D. REVIEW TABLE

| # | Required change | Where applied |
|---|---|---|
| 1 | Create files per sub-step | Section B table: one `touch` per test file, just before its sub-step. No empty test file exists at any `verify`. The ten empty source files already on disk are noted in the baseline and left alone. |
| 2 | `MAX_OFFSET_MS = 315360000000` | 4c AC3 (cap accepted), AC2 row cap + 1 (rejected, offset 0); 4e AC2 (advance past the cap ignored, no `setItem`); 4.1a keeps sums at or below the cap; 4.1b adds overshoot and checks it is ignored. |
| 3 | Export `STORAGE_KEYS` and `OFFSET_KEY` | `STORAGE_KEYS` from `webStorage.ts` in 5a (literal asserted); `OFFSET_KEY` from `demoClock.ts` in 4b, asserted in 4d AC3. `demoControls` (9f) takes `keys` from the caller; the composition root (12a) builds `keys` from both constants (decision note, Task 12). |
| 4 | Every mutation as an exact edit | Reference shapes section plus per-sub-step edit lists. The builder prints any translated edit. |
| 5 | W3's first property excludes flush | 7.1a generator has no flush. Flush has unit tests (7d) and the last-argument property (7.1b AC1, variant B). |
| 6 | 4c `>= 0` to `> 0` equivalent | 4c: recorded as EQUIVALENT MUTANT, not fixed. Also recorded: `isSafeInteger` to `isInteger` is equivalent because of the cap (found while planning); 6c `setDate` to `setTime` arithmetic is equivalent in Helsinki. |
| 7 | `webLocalTime` TZ pinned | 6a: `process.env.TZ = 'Europe/Helsinki'` at the top; first test is the guard `new Date(2026, 6, 1).getTimezoneOffset() === -180`. 6c uses 2026-03-29 and 2026-10-25. Risks R1 and R3 recorded. |
| 8 | Build order 4 to 9, then 4.1 and 7.1 | Labels line and the order of section C. |
| - | OQ1-OQ19 | Decision note A; each is applied in the sub-step named in A (OQ1 4a, OQ2 4b type, OQ3 9f, OQ4 4c, OQ5 4e AC3, OQ6 5c AC3, OQ7 5d/5e, OQ8 6a/6c, OQ9-OQ10 6d/6e, OQ11-OQ12 7a/7c, OQ13-OQ15 8a-8e, OQ16 8f, OQ17-OQ18 9a/9e/9f, OQ19 9g). |
| - | OPTIONAL IMPROVEMENTS | None were provided in the review. |
| - | Task-plan changes I made | 9a now includes a minimal `setGames` (needed because OQ18 ignores unknown ids); the ignore rules are 9e. 4f's 3-hour example is 90 ticks (10_800_000 ms), the 1-hour AC1 is 30 ticks (the old plan mixed the two). 8c AC3 became "no dispatch dependency" (OQ15). 8a AC3 became "list returns copies" (OQ13). |

OPTIONAL SUGGESTIONS (not built): a throwing `getItem` at `createDemoClock` is not in any requirement or decision and is untested; a shared in-memory `KeyValueStore` fake would need a new helper file.

---

## E. BUILDER PROMPT

```
Use the step-task skill for Tasks 4 to 9 of .kiro/specs/platform-and-web-shell, then Tasks 4.1 and 7.1.

Binding rules: the "Tasks 4-9 decisions" paragraph (OQ1-OQ19, ASSUMPTION A1 and A2) in docs/plans/task-4-9.md section A, and the "Reference shapes" section there. The full sub-step list is section C of docs/plans/task-4-9.md; read it from disk and follow it exactly. Order: 4a-4f, 5a-5f, 6a-6f, 7a-7d, 8a-8g, 9a-9g, then 4.1a-4.1c, then 7.1a-7.1c.

File constraints: edit only the files named in the current sub-step. Create nothing (no files, no folders). If a file you need does not exist, tell me its path and stop. The ten source files already exist, empty; fill them in per sub-step. Never commit. Never tick tasks.md.

Standing rules:
- Nothing runs in parallel with a mutation. `npm run verify` and mutation runs never overlap.
- Before every mutation: `cp <file> /tmp/<name>.orig`. After it: restore with `cp`, confirm with `cmp`, print the cmp output. Leave no mutation in the file.
- A mutation that passes where it should fail is reported, not fixed. Report equivalent mutants as planned.
- `-t` names are regex: escape them or run the whole file. Print the skipped count with every run; a run with an unexpected skip is invalid and redone.
- Property tests: no numRuns. For each property mutation, run the property file 20 times and report the failing-run count (need at least 18). Fix a weak generator, never raise numRuns.
- Stop on any conflict with the code or the spec. In particular stop and report if: `process` is not typed in the app tsconfig (6a, risk R1), the TZ guard test fails (risk R3), the engine tick count differs from the plan (4f, risk R2), lint rejects the adapter importing the ToastStore type from src/ui (8f).
- After each sub-step paste raw: `git status --short`, `git diff --stat`, `cat -n` of the new or changed source and test files, the exit lines and counts of `npm run verify`, the failing test names for each mutation, and the cmp output. State the expected count from the plan and compare it with the real one. List each acceptance criterion with the test that covers it.
- Never report from memory or from a subagent. Write code yourself in this session.

Do the first sub-step ONLY (4a), then stop and wait for my continue.
```

Final plan ready. Nothing started. One confirmation wanted before 6d (ASSUMPTION A1) and before 7d (A2); neither blocks 4a-6c.
