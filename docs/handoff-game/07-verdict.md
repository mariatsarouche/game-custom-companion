VERDICT: PASS

# Task 7 verdict (stretch-game, branch stretch-game)

Verifier: independent. Only this file was created. Mutations used a copy in `/projects/sandbox/.tools/v7.orig` (outside the repo) and each was restored and `cmp`-checked. The temporary `pumpkin.svg` was created and deleted.

## 1. Evidence (raw)

`git status --short` (start, and again at the end: identical, no `pumpkin.svg`):
```
 M src/app/buildWebApp.ts
 M src/ui/App.tsx
 M src/ui/cards/DemoCard.tsx
 M src/ui/game/browserAdapters.ts
?? src/app/gameWiring.test.tsx
?? src/ui/game/gameHost.test.ts
?? src/ui/game/gameHost.ts
?? src/ui/game/openGame.test.ts
?? src/ui/game/openGame.ts
```
`git diff --stat`:
```
 src/app/buildWebApp.ts         |  3 +++
 src/ui/App.tsx                 | 57 +++++++++++++++++++++++++++++++++++++++---
 src/ui/cards/DemoCard.tsx      | 12 +++++++--
 src/ui/game/browserAdapters.ts |  8 ++++++
 4 files changed, 74 insertions(+), 6 deletions(-)
```
`git diff --name-only | grep -E "src/(core|ports|adapters)|electron" | wc -l` = 0. No change under core, ports, adapters, electron or anywhere else.

`SPEC=stretch-game npm run verify` (kept lines):
```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  85 passed (85)
      Tests  1174 passed (1174)
exit=0
```
Matches the builder (85 / 1174); baseline 82 / 1147 (+3 files, +27 tests = 27 new tests in the three new test files). Ticks: Task 7 is still `[ ]` (not ticked, as required).

Final `npx vitest run src/ui/game src/app`: `Test Files 23 passed (23)`, `Tests 294 passed (294)`, no FAIL, no skipped.

Forbidden-name grep (`Date|Math.random|window|document|requestAnimationFrame|any`) on `gameHost.ts` and `openGame.ts`: no matches.

## 2. Criteria table

| Requirement / Task 7 bullet | Covering test | Status |
|---|---|---|
| G1.1 card with `demo` shows "Play a game" | gameWiring.test.tsx: "the web app shows "Play a game" in the Demo controls, enabled when there is a Demo game" | covered |
| G1.2 no demo: no button, no `Ghost jump`, no `role="dialog"` | gameWiring.test.tsx: "without a demo object (desktop) ..." | covered (markup). "Starts no game code" by the lazy import plus desktop build check (section 4) |
| G1.3 disabled with hint when no "Demo game" | gameWiring.test.tsx: "without a Demo game the button is disabled and one hint says what to add" | covered, **wording changed by user decision**: "Add a game named Demo game to run the demo or play." replaces "Add a game named Demo game to play." Flagged, not failed |
| G1.4 click opens overlay and starts session | gameHost.test.ts: "open starts the Demo game and tells the app it is playing". The glue `onPlay -> hostRef.current?.open()` is not run by any test | host logic covered; App glue NOT COVERED (browser only) |
| G2.4 focus returns to the button on close | `shouldReturnFocus` truth table in gameHost.test.ts; controller `returnTo` tests from task 4 | pure part covered; the App effect line that calls `.focus()` NOT COVERED (mutation k survives) |
| G2.7 page grid inert while open, ToastHost never | gameWiring.test.tsx: "only the page grid is inert while playing, and the toast host is outside it" (source scan) and "the overlay is closed at first ... not inert" (markup) | covered by text scan only; no render with `playing = true` |
| G3.1 start once when not running | gameHost.test.ts "open starts the Demo game..."; openGame.test.ts "with no open session: starts ... stops it on close" | covered |
| G3.2 close stops once (Close, Escape, unmount) | gameHost.test.ts "close ... stops the game it started", "a second close ... does nothing", "dispose (the app going away) stops a session ..." | covered at host level; App unmount = host `dispose` in effect cleanup, not run |
| G3.3 pagehide stops, hidden does not | gameHost.test.ts "the page going away stops a session the game started"; openGame.test.ts "pagehide leaves it running" (already-running case). `visibilitychange` is task 3's gameSession tests | covered |
| G3.4 game over does not call stopGame | gameWiring.test.tsx "GameOverlay never touches the session" (regex: GameOverlay.tsx has no startGame/stopGame/createGameSession/openGameSession) | covered by source scan only. The overlay gets no session at all, so this holds by construction |
| G3.5 fast-forward buttons unchanged on the card | gameWiring.test.tsx "the Demo card keeps its other controls: Run demo, 15 min, 1 h, 3 h, Reset demo and the log" | covered |
| G3.6 already running: no start, no stop (close, Escape, pagehide); read from the snapshot at click time | openGame.test.ts (isGameRunning table, already-running close, already-running pagehide, other-game session); gameHost.test.ts "already running ...", "reads the snapshot and the game id at the moment of each open", "dispose leaves a session that was already running alone" | covered, both ways (user decision: close stops only if the game started it) |
| G3.7 throw is swallowed | task 3 gameSession tests; not re-tested here | outside this task's new code |
| G6.2 components create no game rules | review: App.tsx/DemoCard.tsx only wire; rules stay in `jumpGame.ts` | covered by review |
| G7.3 best store on its own key, outside saved data | gameWiring.test.tsx "buildWebApp gives the app a best store on its own key..." (value 21 stored under `costume-companion.ghost-jump.best`) | covered |
| G7.2 / task: throwing store leaves the app building | gameWiring.test.tsx "a best store over a storage that throws never throws" | covered |
| Task: `App` reads `alreadyRunning` from the snapshot's `openSessions` | openGame.test.ts + gameHost.test.ts (real `createGameSession`, fake demo) | covered via the host; the `latest` ref that feeds `getSnapshot` is untested glue |
| Task: with and without demo markup; disabled + hint | see G1.1 to G1.3 | covered |
| Task: `build:web` with and without `pumpkin.svg`; desktop build lists no game code | section 4 | done |
| Task: file name `src/ui/game/wiring.test.tsx` | actual file is `src/app/gameWiring.test.tsx` | deviation in location only (it imports `buildWebApp`, so `src/app` is the correct layer) |

### What only a browser can show (NOT covered by any test)
1. Real focus return to "Play a game" after close (Escape, Close). The line is `if (shouldReturnFocus(...)) playRef.current?.focus();` in App.tsx.
2. React Strict Mode double effects (mount, cleanup, mount) for the host effect and the overlay effects.
3. `inert` actually blocking focus and clicks on the grid, and the ToastHost staying clickable.
4. The lazy chunk actually loading on first open (Suspense with `fallback={null}`: a brief empty frame, and a failed chunk load would show nothing).
5. That App's `hostRef` effect wiring works end to end (button -> `hostRef.current.open()` -> `playing` true -> overlay mounts -> Close -> `hostRef.current.close()`).

### Untested glue in App.tsx (risk judgement)
- `latest` ref effect (`snapshot`, `gameId`): low risk. It runs after every commit, so a click always sees the committed snapshot.
- Host effect (create, `hostRef`, dispose): low to medium. Logic is tested in `gameHost.ts`; only the wiring is not.
- `onPlay={() => hostRef.current?.open()}` and `onClose={() => hostRef.current?.close()}`: low risk, one-liners, but a wrong method would pass every test.
- Focus effect: medium for accessibility (G2.4) and unprotected (mutation k).
- `inert={playing}`, `{demo !== undefined && playing && (` and the `GameOverlay` props: protected only by source-text scans.

## 3. App.tsx review

(a) **Strict Mode safe: yes.** The effect keyed on `[demo]` creates `host`, stores it in `hostRef`, and the cleanup calls `host.dispose()` and nulls the ref. Strict Mode runs mount, cleanup, mount: the first host is disposed with no session open (no `stopGame`), and a second host replaces it. No start or stop happens in render or in an effect; `startGame` is only called from `open()`, which is only called from the click handler. `platform.demo` is created once in `buildWebApp` (`createDemoControls` at line 90 there), so `demo` is stable and the effect does not rerun and silently dispose a live session on re-render. Caveat: if `demo` ever changed identity while the game was open, `dispose` would stop the session without telling the app, leaving `playing` true. Not reachable today.

(b) **Click before the host exists: not reachable in practice.** `hostRef` is null only before the first commit's effects. The user cannot click before that; and if it did happen, `hostRef.current?.open()` is a no-op, not a crash. When `demo` is undefined the card (and the button) is not rendered at all.

(c) **`inert`: correct.** `<div className="page-grid" inert={playing}>` is the only `inert` in the file (the test asserts `inert=` appears once). `<ToastHost ...>` and the `GameOverlay` block are siblings after the grid's closing `</div>`, inside `<main>`. The h1 stays outside the grid, not inert (design says the grid only).

(d) **GameOverlay props.** `best` = `gameBest` and `rng` = `gameRng ?? platform.rng`: both come from `buildWebApp` props, stable between renders. `onClose` and `returnTo` are new arrows each render, but in `GameOverlay.tsx` they are copied into `onCloseRef` / `returnToRef` by an effect keyed `[onClose, returnTo]`. The controller effect depends only on `[jumpInput]` (a `useCallback` with `[publish]`, itself `[]`), so it is created once per mount. The round effect depends on `[round, rng, best, publish]`, none of which change. Changing `onClose` / `returnTo` therefore does not restart the controller or the round. Confirmed by reading the file this turn.

Other observations:
- After `pagehide` the host still holds the session (`isPlaying()` stays true) because the session unsubscribes itself but the host is not told. The page is going away, so this is harmless.
- `GameOverlay` is passed `shell`, so the fast-forward buttons in the panel go through the same shell as the card.
- Desktop: `dist/index.desktop.html` has 0 mentions of `GameOverlay`. `App` statically imports small modules (`gameHost`, `openGame`, `browserPage`, `demoGameId`) so they are in the shared bundle, but the game code is in the lazy chunk.

## 4. Builds (raw, colour stripped)

`npm run build:web`:
```
✓ 193 modules transformed.
dist/index.web.html                    0.46 kB │ gzip:   0.31 kB
dist/assets/web-B34MD3AZ.css          13.11 kB │ gzip:   3.27 kB
dist/assets/GameOverlay-D_HSFqrG.js    7.47 kB │ gzip:   3.08 kB
dist/assets/web-CepOP5S9.js          494.36 kB │ gzip: 172.10 kB
✓ built in 186ms
```
`npx vite build` (both entries):
```
✓ 195 modules transformed.
dist/index.desktop.html                           0.42 kB │ gzip:   0.29 kB
dist/index.web.html                               0.56 kB │ gzip:   0.34 kB
dist/assets/modulepreload-polyfill-P2Xu9kJm.js    0.67 kB │ gzip:   0.38 kB
dist/assets/GameOverlay-CaZXW37r.js               7.47 kB │ gzip:   3.08 kB
dist/assets/web-CGl_nMUD.js                      493.73 kB │ gzip: 171.84 kB
✓ built in 182ms
```
`grep -c "GameOverlay" dist/index.desktop.html` = 0. The desktop html only has the favicon link and the modulepreload polyfill script tag; nothing refers to the game chunk. A separate `GameOverlay-*.js` chunk (7.47 kB) exists in both builds.

Temporary `src/ui/game/pumpkin.svg` (the given circle): `npm run build:web` succeeded again (`✓ built in 178ms`, `dist/assets/GameOverlay-Bfx-i3ZM.js 7.47 kB`). Deleted afterwards: `ls src/ui/game/pumpkin.svg` -> `ls: cannot access 'src/ui/game/pumpkin.svg': No such file or directory`; `git status --short` shows no such file (same 9 lines as above). `dist/` left in place (git-ignored).

## 5. Mutations

Command: `npx vitest run src/app/gameWiring.test.tsx src/ui/game/gameHost.test.ts src/ui/game/openGame.test.ts` (27 tests). Skipped count was 0 on every run. Each file was restored and `cmp` reported identical.

| # | Mutation | Result | Failed | Failing test(s) |
|---|---|---|---|---|
| a | openGame.ts: `return snapshot.openSessions.some(...)` -> `return false;` | FAILED-AS-EXPECTED | 6 of 27 (21 passed, 0 skipped) | isGameRunning table; openGame already-running close and pagehide; gameHost "already running", "reads the snapshot...", "dispose leaves a session ..." |
| b | openGame.ts: drop `session.gameId === gameId &&` | FAILED-AS-EXPECTED | 2 of 27 (25 passed, 0 skipped) | "is true only for an open session of that game"; "a session of another game does not count as running" |
| c | App.tsx: remove `inert={playing}` | FAILED-AS-EXPECTED | 1 of 27 (0 skipped) | "only the page grid is inert while playing, and the toast host is outside it" (source scan) |
| d | App.tsx: `{demo !== undefined && playing && (` -> `{playing && (` | FAILED-AS-EXPECTED | 1 of 27 (0 skipped) | "the overlay is rendered only with a demo object, and lazily" (source scan) |
| e | DemoCard.tsx: remove `disabled={gameId === null} ` | FAILED-AS-EXPECTED | 1 of 27 (0 skipped) | "without a Demo game the button is disabled and one hint says what to add" |
| f | buildWebApp.ts: `gameRng: new SeededRng(realNow()),` -> `gameRng: rng,` | FAILED-AS-EXPECTED | 1 of 27 (0 skipped) | "buildWebApp gives the game its own rng, not the engine one" |
| g | gameHost.ts: remove `session.close();` from `close()` | FAILED-AS-EXPECTED | 3 of 27 (0 skipped) | "close ... stops the game it started", "a second close ...", "reads the snapshot and the game id ..." |
| h | gameHost.ts: `open()` passes `{ openSessions: [] }` | FAILED-AS-EXPECTED | 3 of 27 (0 skipped) | "already running" open/close, "reads the snapshot ...", "dispose leaves a session that was already running alone" |
| i | gameHost.ts: remove `session?.close();` from `dispose()` | FAILED-AS-EXPECTED | 1 of 27 (0 skipped) | "dispose (the app going away) stops a session the game started ..." |
| j | gameHost.ts: `return wasPlaying && !playing;` -> `return wasPlaying;` | FAILED-AS-EXPECTED | 1 of 27 (0 skipped) | "shouldReturnFocus ... is true only when the game was open and now is not" |
| k | App.tsx: remove the `if (shouldReturnFocus(...)) playRef.current?.focus();` line | **PASSED-UNEXPECTEDLY** (as the builder predicted) | 0 of 27 (27 passed, 0 skipped) | none |

Mutation k: the focus effect line is only glue and no test runs `App` with `playing` flipping, so it survives. Reported, not fixed. What would catch it: a real-browser check (Playwright or the Task 8 manual checklist: open, press Escape, `document.activeElement` is "Play a game"), or a jsdom/happy-dom `App` test that opens and closes and asserts `document.activeElement`. The repo's tests run without a DOM (static markup), so the browser check is the practical one.

Spec mutation list vs. coverage: button without `demo` (d, plus the desktop markup test), `startGame` from render (host tests assert no start before `open`), `stopGame` skipped on unmount (i), `alreadyRunning` hard-coded false (a, h), `stopGame` on game over (the overlay-has-no-session regex test; not mutated by me), `inert` on the toast host's parent (the source scan, see weakness 2), focus not returned (k, survives), `gameId` of another game (b at the `openGame` level; a wrong `getGameId` in App.tsx is not covered).

## 6. Test quality

Good: the logic is tested through real `createGameSession` with fake `demo` and `page`, in both ownership cases, for open/close/dispose/pagehide. Hostile-store and own-key tests for the best score are real assertions. Mutations a to j are all caught by specific tests, not by incidental ones.

Weaknesses (none fail the task):
1. **Focus glue is unprotected** (mutation k). The one line that implements G2.4 in the App can be deleted with all tests green. Only the pure `shouldReturnFocus` is tested.
2. **Source scans read App.tsx text.** The inert test finds the grid by the exact string `<div className="page-grid" inert={playing}>` and finds its closing tag by matching indentation. Prettier/reformatting or a new wrapper div breaks it with no behaviour change (brittle), and it cannot see the rendered tree. It also would not catch `inert` being moved to a parent that wraps the ToastHost under a differently formatted line. Same for the `{demo !== undefined && playing && (` regex. A render test with a stub for `playing = true` would be sturdier, but needs a DOM.
3. **G3.4 (game over does not stop) is a regex over GameOverlay.tsx.** It proves the overlay cannot touch the session, which is the right design, but nothing exercises a state flip to `over` through the host.
4. **App-level glue is not executed by any test** (`hostRef` effect, `onPlay`, `onClose`, `latest` ref). A swapped `open`/`close` or a wrong `getGameId` in App.tsx would pass.
5. The markup test "overlay closed at first" asserts `not.toContain('inert')` against the whole app HTML, which would break if any unrelated element ever gets `inert`; low risk.
6. The desktop "no game code" claim rests on `grep` of the html (0) and the lazy import; there is no automated test for it (the task asks for a build check only).
7. The new hint wording (user decision) means G1.3's text in requirements.md ("Add a game named Demo game to play.") no longer matches the product; the spec text should be updated at some point.

## 7. Verdict

All listed expected files changed; no changes outside them; `verify` green with 85 / 1174 as the builder reported; both builds pass with a separate lazy chunk and no game reference in the desktop html; with the temporary `pumpkin.svg` the build also passes. Ten of eleven mutations are caught. The eleventh (focus glue) is the known browser-only gap the builder disclosed. No REDO items.

Suggestions (not required): carry mutation k and the five browser-only items into the Task 8 manual checklist, and update requirements.md G1.3 to the combined hint wording.
