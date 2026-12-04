# Kiro Log

## Status at a glance (Nov 10)
- Done: Tasks 1, 2, 4, 6. In progress: Task 3 (soft delete, steps 3-6). Next: Task 5 (play totals).
- Open: Task 1's check against imports from outside src/core is not in eslint.config.js yet.
- 154 tests passing, including property tests P7 and P11. Lint clean; build passed (tsc -b); the typecheck script checked 0 files until the fix.
- Typecheck script fixed (checks 17 files); strict explicit.
- Gate: core-v1 by Nov 15.
- Lessons: see Lessons learned.

## Authorship key
This project uses two Kiro surfaces, and each log entry is tagged with the one that wrote it.
- **[Kiro Web]**: planning, scope, schedule, rules review, prompts and review of IDE output.
  It never touched the repo directly. I applied its snippets by hand.
- **[Kiro IDE]**: specs, steering docs, all source code in `src/core`, all tests, and task tracking.
  It paused at design decisions and at review before every commit.

What Kiro Web contributed:
- Re-planned the timeline after the late start (capacity ~37 effective hrs/week, ~104h of work
  vs ~126h available) and set the gates: Nov 15 core-v1, Dec 1 `.deb`, Dec 2 freeze (planning estimate by Kiro Web, not in the repo).
- Wrote `.kiro/steering/scope.md` (in/out of scope, theme model, fallback ladder).
- Read the official hackathon rules and pulled out the submission-critical items.
- Chose the Costume Contest category.
- Gave the file-level snippets for the scaffold: `package.json` scripts, `vite.config.ts`
  multi-entry config, `index.web.html`/`index.desktop.html`, `main.web.tsx`/`main.desktop.tsx`.
- Helped recover from the nested-folder and broken `package.json` mistakes.
- Drafted the prompts for the IDE (clocks, RNG, wave 3) and reviewed its tests and
  investigation reports. It flagged gaps (integer guards, seed coercion, empty test file),
  and I decided which to act on.

## Tooling
Checks that run on this project, and why each exists.
- **Agent hook** (`.kiro/hooks/core-tests-on-save.json`, commit c6eb0d6): runs the core tests after
  the agent edits a file under `src/core`, so a regression reaches the agent straight away. A
  command-hook version was tried and reverted, because its output did not reach the agent.
- **`npm run verify`** (`scripts/verify.sh`): prints git status, diffs, typecheck, lint, test
  summary, task checkboxes and the last commits. Read-only, costs no credits. Added after reports
  that did not match the disk (Lesson 1) and a typecheck script that checked nothing (Lesson 4).
- **`npm run log:stub`** (`scripts/log-stub.sh`): prints a log-entry skeleton from git (commits
  since midnight, test count).

## Usage and efficiency

| Date | Surface | Work | Output |
|---|---|---|---|
| 2026-11-06 | Kiro IDE | Steering docs + core-engine spec | Validated spec at `.kiro/specs/core-engine/`; commit 65c1880 |
| 2026-11-08 | Kiro Web | Planning + Task 1 (scaffolding) | Build passed (tsc -b); the typecheck script checked 0 files until the fix; commit b1b9167 |
| 2026-11-09 | Kiro IDE | Task 1 finish + Task 2 (core types and ports) | Task 2: 24 tests green; commits b73d99d, 1a7cdcf, 6e181be, 04edaff, 6c7ab2d |
| 2026-11-09 | Kiro IDE | Tasks 6 (Goals) and 3 (Game library) | 66 then 96 tests passing; commits 0b4fdda (Task 6), 307662e (Task 3) |
| 2026-11-09 | Kiro Web | Scaffold snippets (entry points), prompts for clocks, RNG and wave 3, review of clock and RNG tests | No repo changes. Decisions the IDE implemented: integer guards on the clock, permissive RNG seed |
| 2026-11-10 | Kiro IDE | Task 4 (Sessions) + review | 137 tests passing; commit 8f2b1ef |
| 2026-11-10 | Kiro IDE | Soft delete steps 1-2 | 154 tests passing; commits 96ab746 (spec), 156fc0b (step 2) |
| 2026-11-10 | Kiro Web | Review prompts (requirement-to-test table, P7 generator check, spec-vs-code check), soft delete assessment, step prompts | Found four behaviors with no code and one helper under a different name in Task 4, and two reports that did not match the disk |
| 2026-11-10 | Both | Log and process work | Working agreement commits 665ed8e, b92d38b |

### How to record a session
- At the end: note the test count and the commit hash.
- Add a row to the table the same day.

### Web vs IDE
**Kiro Web was used for:**
- Planning, scope, schedule, rules review, prompts, and review of IDE output. It never touched the
  repo; its snippets were applied by hand.
- Example: re-planned the timeline after the late start and set the gates (Nov 15 core-v1,
  Dec 1 `.deb`, Dec 2 freeze).

**Kiro IDE was used for:**
- Specs, steering docs, all source code in `src/core`, all tests, and task tracking.
- Example: Task 4 sessions with the P7 property tests, 137 tests passing (commit 8f2b1ef).


## Lessons learned

Evidence for Lessons 1-3 is session history (chats and terminal output), not commits. Lesson 4 is
backed by commit 5f9cd3e.

**Lesson 1 (Nov 10): Verify on disk, never trust a "done" report**
- What happened: twice a delegated sub-agent reported a step as done (soft delete Step 1 spec
  edits, then Step 2 code) with test counts and diffs, and the files did not match. Kiro Web also
  reviewed the Step 2 report without seeing the files.
- How I caught it: a read-only check against `git status`, `git diff --stat` and grep.
- What I changed: added `.kiro/steering/workflow.md` (665ed8e), rule 10 (b92d38b: a step counts as
  done only with pasted raw `git status`, `git diff --stat`, a grep for the new names and the test
  summary) and rule 11 (eacd9fc: no delegated code steps). Steps 1 and 2 were redone and verified
  this way.

**Lesson 2 (Nov 10): A green test run is not coverage**
- What happened: the first Task 4 report said 10 new tests (96 to 106) and "done".
- How I caught it: a requirement-to-test table before committing. It showed four behaviors with no
  code (orphan close, bad timestamps, id collisions, same-reference returns), one helper under a
  different name `findOpenSession` instead of `openSessionFor`), and a generator that never
  produced bad timestamps.
- What I changed: I approved the fixes. The committed Task 4 (8f2b1ef) has 137 passing tests,
  including a second P7 test and an invariants test over hostile timestamps.

**Lesson 3 (Nov 10): A steering rule is advice, not enforcement**
- What happened: Task 3's checkbox flipped to `[x]` while soft delete Steps 3-6 were still open.
  Rule 8 (never tick tasks) was already in the working agreement. I had not asked for the tick, and
  the IDE could not say what caused it (the task tool is a possible cause).
- How I caught it: `git diff` on `tasks.md` showed the changed line.
- What I changed: set it back to `[-]` by hand, and I now check `tasks.md` in every diff before I
  commit.

**Lesson 4 (Nov 11): A green script can check nothing**
- What happened: `npm run typecheck` passed for days while checking 0 files, because
  `tsc --noEmit` does not follow project references. Vitest does not type-check either; only
  `tsc -b` in `npm run build` did.
- How I caught it: a fact-check pass over my own log, then `tsc --listFilesOnly` (0 files with the
  old script, 17 with `-p tsconfig.app.json`).
- What I changed: the script now names both projects (5f9cd3e), strict is set explicitly, and I
  proved it can fail by adding a deliberate type error and reverting it.


## 2026-11-06 [Kiro IDE] — Planning and the core-engine spec

### Steering docs finalized
Refined the three steering docs (product.md, tech.md, structure.md) and settled the big decisions:
- **The "costume" is three dials:** character pack (flavor, e.g. thriller/fantasy), modifier pack
  (user-facing name; acts as the intensity ceiling), and a time-driven tier.
- **Three tiers:** 0 spooky, 1 scary, 2 nightmare (was 0-3, now 0-2).
- A notification = a character fragment wrapped in a per-tier severity template, with no-repeat.
- Message generation: curated line packs first (offline), optional LLM top-up later that widens the
  pool using the same rules. Never required.
- Standardized on the word **notification**; added configurable frequency plus independent mute
  (sound) and disable-notifications switches.
- Escalation must still read with sound muted / motion reduced (static cues).
- Games: manual + Steam coexist; build manual first, Steam later.
- Desktop auto-starts at login + tray, with a toggle.
- Tech rules: added `typecheck` (tsc --noEmit) in CI, seedable `Rng` in src/core/rng.ts, saved-data
  `version` field with fail-soft fallback. Windows/.deb packaging parked.

### core-engine spec created
Turned the old drafts in docs/drafts/core-engine into a live, validated spec at
`.kiro/specs/core-engine/` (requirements.md, design.md, tasks.md). Reconciled them to the decisions
above and refined:
- Escalation mapping: r<0.75 = spooky, 0.75-1 = scary, >=1 = nightmare; ignored-reminder bump caps at 2.
- Steam games now validated (positive appId required).
- Week starts Monday; engine tuning knobs live in a separate EngineConfig (not Goals).
- Monotonicity property scoped to "no break"; P5 weakened to the safe lower bound.
- Tier can stay at nightmare after a short break if the daily limit is already blown (intentional).
- Steam left out of core scope entirely.

### Decisions parked for later
- Exact escalation formula and modifier->ceiling table (placeholders in place).
- Severity-template wording per tier and the no-repeat window size.
- Steam duplicate-handling and the local-files-vs-Web-API split.
- Severity-template wording per tier and the no-repeat window size. (Resolved Nov 14 in scope.md: no-repeat window N=4, minimum 5 lines per tier Severity-template wording per tier is still open.)


### Next
Start building: scaffold the project, then core types + Clock/Rng, library, sessions (spec tasks 1-4).

### 2026-11-08 [Kiro Web] — Planning + Task 1 (scaffolding)

**Scope / planning (via Kiro Web):**
- Reconciled the project timeline against a late start (coding began Nov 8; the repo was created Nov 1 and the spec on Nov 6; not the hackathon's Oct 30).
- Set capacity assumption: ~37 effective focused hrs/week (most days 8h, two days/week 4–6h).
- Confirmed deadlines: dev/polish freeze Dec 2; submit Dec 4 ~20:00 EET (hard wall Dec 4 14:00 PT).
- Locked scope: web demo + dev `.deb` Electron build. Cut Steam, LLM, discounts, Windows
  packaging, CI, tray/auto-start. Sized remaining work at ~104 focused hrs vs ~126 available (~22h buffer (planning estimate by Kiro Web, not in the repo)).
- Set gates: Nov 15 core-v1 (or cut 2nd theme pack), Dec 1 `.deb` runs (or screen-record web demo),
  Dec 2 hard freeze.
- Created `.kiro/steering/scope.md` as the locked scope + fallback ladder (steers Kiro IDE, doubles
  as write-up evidence).

**Task 1 — project scaffolding (DONE, except the src/core import check; see Nov 9):**
- Scaffolded Vite + React 19 + TypeScript (strict) with ESLint.
- Recovered from a nested-folder + broken-`package.json` mess (hoisted the good scaffold to repo
  root, deleted the damaged duplicate). Lesson: commit after every working step.
- Added deps: zod (runtime), vitest + fast-check (dev).
- Added npm scripts: dev:web, build:web, test, typecheck.
- Created folders: src/core; src/adapters/web planned; the folder is empty and untracked.
- Verified: build passed (tsc -b); the typecheck script checked 0 files until the fix.
- Confirmed `.kiro/` is tracked (not gitignored).
- Committed scaffold.

**Next (Nov 9):** Task 2 — ESLint rule forbidding Date.now/new Date/Math.random in src/core;
implement SystemClock, SimulatedClock, and seedable Rng (src/core/rng.ts) with unit tests.


### 2026-11-09 [Kiro Web] — Finished Task 1, set up Task 2 scaffolding

**Completed Task 1 (project scaffolding):**
- Added `src/core/types.ts` with all core types (Ms, Clock, Game, Session, Goals,
  EngineConfig, Tier, EngineEvent, OutgoingEvent, Snapshot). Build passed (tsc -b); the typecheck script checked 0 files until the fix.
- Split into two Vite entry points: index.web.html → main.web.tsx, index.desktop.html →
  main.desktop.tsx, with a shared App. Updated vite.config.ts (multi-entry rollup input).
- Verified: `npm run build` produces both web + desktop bundles; build passed (tsc -b); the typecheck script checked 0 files until the fix.
- Committed in two steps (core types; web/desktop entry split).

**Set up (empty placeholders) for Task 2:** clock.ts, clock.test.ts, rng.ts, rng.test.ts.

**Still open from Task 1:** ESLint purity rule for src/core (no Date.now/new Date/Math.random,
no imports outside src/core).
  Update: the ban on Date.now, new Date and Math.random in src/core is done (clock.ts and rng.ts
  exempted by path). The check against imports from outside src/core is NOT in eslint.config.js yet.
  Open item.

Web reviewed the IDE's clock tests with an investigation prompt. Result: the exact error string
matched, a negative advance did not mutate state, and fractional or negative inputs were
unguarded. I chose to add integer guards, and the IDE implemented them.

**Next session (Task 2):** add the ESLint purity rule, then implement SystemClock +
SimulatedClock and seedable Rng, generating each module's tests from the spec right after
the code. Commit after each module.


### 2026-11-09 [Kiro IDE] — Task 2 wrap-up, Wave 3: Goals and Game library

**Completed Task 2 (core types and ports):**
- SimulatedClock + SystemClock with integer/non-negative guards, and SeededRng (mulberry32)
  with unit tests and the P11 determinism property test. 24 tests green at that point.

**Task 6 — Goals (DONE, R6):**
- `src/core/goals.ts`: `DEFAULT_GOALS` (240/120/10), `validateGoals(unknown)` returning a
  discriminated union (`ok: true | false`), and `updateGoals(previous, candidate)` which keeps the
  previous goals on any invalid input.
- Design calls (mine, before any code): plain validation guards instead of zod to match
  clock/rng; pure functions instead of a stateful holder; all-three-or-reject (no partial merge).
- 42 unit tests. Suite: 66 passing, lint clean; build passed (tsc -b); the typecheck script checked 0 files until the fix.
- Deliberately left out: the `INVALID_GOALS` warning. That is engine wiring (Task 12).
- Known gap: R6.2 (defaults when missing) is only half-met here. The constant exists, but applying
  it on load belongs to Tasks 11 and 12.

**Task 3 — Game library (DONE, R1):**
- Reopened on Nov 10 for soft delete (see below).
- `src/core/library.ts`: `addGame`, `editGame`, `removeGame` as pure functions returning a
  result union. IDs come from an injected `IdGenerator`; a colliding id is rejected.
- Normalizes input (trims fields, drops fields that don't apply to the source).
- Shared executables are still added, and the other games with that executable come back in
  `conflicts` (trimmed, case-insensitive). On edit, the game being edited is excluded from the check.
- Past sessions are kept on removal: the library never touches sessions, and a doc comment tells
  callers not to delete them.
- 30 unit tests. Suite: 96 passing, lint clean; build passed (tsc -b); the typecheck script checked 0 files until the fix.
- Decision: `steamAppId` stays required for steam games only. Manual games drop it. Steam is out
  of scope for v1, so no steam entries are created yet. The type and validation are ready for it.

**Process notes (for the write-up):**
- Working loop per task: read requirement + design, surface design decisions, wait for my call,
  implement code and tests together, verify against each acceptance criterion, then I commit.
  Kiro paused at the design step and at review every time.
- I checked `tasks.md` against the work. Checkboxes match. Task text lags slightly behind decisions
  made (see below).
- `tasks.meta.json` is the task tool's execution history. Not needed by the app, committed anyway
  since `.kiro/` is always committed.

**Open items:**
- Add a line to Task 4 about orphaned open sessions (stop for a removed game still closes its session).
- A `dailyTotals` map is mentioned in design.md, not in tasks.md, and no earlier task defines it. Settle it at Tasks 5 and 11.

**Next:** Task 4 (Sessions, R3) plus 4.1, the P7 idempotence property test. Design decisions are
drafted and waiting on my call (function shape, warnings, stop-before-start clamp, bad timestamps,
id reuse).

**Commits:** 0b4fdda goals (R6), 307662e game library (R1).
**Gate:** Nov 15 core-v1 is 6 days out. Done: tasks 1, 2, 3, 6. Left: 4, 5, 7 to 14.



### 2026-11-10 [Kiro IDE + Kiro Web] — Task 4 (Sessions), soft delete for games, and a new working agreement

**[Kiro Web] contributions today:**
- Reviewed Task 4 before I committed it. Flagged that the new tests looked low (the first report claimed 10 new tests (96 to 106);
  that state was never committed) and that P7 might be weak, and drafted a read-only prompt for a requirement-to-test table. The table showed four
  behaviors with no code and one helper under a different name (orphan close, bad timestamps, id
  collisions, same-reference returns; helper name).
- Recommended the fixes and I approved them: close orphaned sessions, validate timestamps and ids
  in `sessions.ts`, return the same array when nothing changes, keep the name `findOpenSession`.
- Assessed soft delete against hard delete when I asked, and recommended archive with restore on
  re-add. Reviewed the IDE's eight design decisions and I approved the defaults.
- Reviewed the spec diff and listed eight gaps (removed games in R3.5, R4, R10.5, the glossary,
  and others). They went into the Step 1 spec edits.
- Prompted a read-only spec-vs-code check. It showed the Step 1 spec edits, and later the Step 2
  code, were not on disk although a subagent had reported them done.
- Drafted the working agreement rules 10 and 11 (verify on disk and paste raw output; no delegated
  code steps).
- Advice on the Costume Contest category, tracking this log in the repo, the blog and social post
  plan (publish on Dec 3), and the usage table.
- Misses: Web relayed two reports without checking the files, and once told me to commit on an
  unverified claim. It also overestimated my lead on the schedule (said two days ahead, then
  corrected to one).

**Task 4 — Sessions (DONE, R3.1-R3.10, with 4.1) [Kiro IDE]. Commit 8f2b1ef (R3.8-R3.10 text was added to the spec in 96ab746).**
- `src/core/sessions.ts`: `applyGameSignal(sessions, games, event, newId)` returns
  `{ sessions, warnings }`, plus `findOpenSession`, `openSessions` and `closeSessionsForGame`.
  Pure and non-mutating.
- Behavior: start opens, stop closes, duplicate start/stop ignored, one open session per game,
  several games at once. Unknown game on start: ignored with `UNKNOWN_GAME`.
- Hardening after review (all approved by me before code):
  - Invalid timestamps (NaN, Infinity, negatives, floats) are ignored with `INVALID_EVENT`.
  - A generated session id that already exists is rejected with `ID_COLLISION`.
  - Every ignored path returns the same array reference, so the engine can detect "no change".
  - A stop earlier than the start is clamped to the start; `lastSeenAt` keeps the later value.
  - Orphans: `closeSessionsForGame(sessions, gameId, at)` closes all open sessions of a game,
    and a stop for a game no longer in the library still closes its open session.
- Property tests: P7 (same event twice = once), a second P7 where the duplicate arrives later,
  and an invariants test over hostile timestamps (no NaN or non-integer times, one open session
  per game, `endedAt >= startedAt`, unique ids).
- Suite after Task 4: 137 passing. Lint clean; build passed (tsc -b); the typecheck script checked 0 files until the fix.

**Review loop (for the write-up):**
- I asked for a requirement-to-test table before committing. It exposed four behaviors with no
  code and one helper under a different name (orphans, bad timestamps, id collisions, same
  reference; helper name) and a
  generator that never produced bad timestamps. The table was the useful part, not the green run.
- First delivery: the task agent made design calls (clamp, warning style) without pausing. Noted.

**Decision: soft delete for games instead of hard delete [I proposed it, Kiro Web assessed it, I decided; the IDE had recommended close-on-removal].**
- Hard delete would shrink today's totals and could drop the tier mid-evening. A warning alone
  leaves a session open forever. Chosen: archive the game (`removedAt`), keep it and its sessions.
- Eight design decisions surfaced with defaults; I approved all defaults:
  `removeGame(library, id, at)` returns a result union; a start for a removed game warns
  `UNKNOWN_GAME`, a stop still closes an open session; re-adding a removed game returns
  `MATCHES_REMOVED` (no id used, active match wins, most recently removed match wins);
  `restoreGame` keeps the id so history reattaches; conflict checks use active games only;
  compaction drops removed games with no sessions.
- Planned as six steps, one at a time, stop after each.

**Step 1 — spec text (DONE). Commit 96ab746.**
- requirements.md: glossary "Removed game"; R1.3 reworded (removal archives); R1.5 trimmed and
  case-insensitive, active games only; new R1.6 (MATCHES_REMOVED) and R1.7 (restore); R3.5
  rewritten for removed games; new R3.8 (INVALID_EVENT), R3.9 (ID_COLLISION), R3.10 (clamp);
  new R4.7 (removed games still count in totals); R10.5 compaction note.
- design.md: `removedAt` on Game, `GameRemoved` wiring sentence, persistence notes, five new
  error-table rows. tasks.md: notes under Tasks 3, 5, 11, 12; Task 3 = R1.1-R1.7, Task 4 = R3.1-R3.10.

**Step 2 — removedAt, activeGames, removeGame (DONE). Commit 156fc0b.**
- `Game.removedAt?: Ms`. `activeGames(library)` excludes removed games.
- `removeGame(library, id, at)` returns `{ ok: true, library, game } | { ok: false, errors }`.
  Checks in order: invalid `at`, unknown id, already removed (original `removedAt` kept).
  Doc comment: callers must also call `closeSessionsForGame` in the same dispatch (Task 12).
- The two old "game disappears" tests rewritten; 17 new tests, including two that pin the
  check order. Suite: 154 passing. Lint clean; build passed (tsc -b); the typecheck script checked 0 files until the fix.

**What went wrong today (important for the write-up):**
- Twice a delegated sub-agent reported a step as done (Step 1 spec edits, then Step 2 code) with
  test counts and diffs, and the files on disk did not match. I caught it with a read-only
  check against `git status`, `git diff --stat` and grep. Kiro had relayed the reports without
  checking.
- Fix: added `.kiro/steering/workflow.md` (commit 665ed8e), a working agreement: one step at a
  time, code + tests together, report test count and diff stat, verify each criterion, stop and
  wait, never commit, never tick tasks, no extras. Added rule 10 (commit b92d38b): never report a
  step as done from memory or a sub-agent's summary; paste raw `git status`, `git diff --stat`,
  a grep for new names, and the test summary. Steps 1 and 2 were then redone directly by Kiro IDE
  and verified with raw output.
- Also seen: Task 3's checkbox got ticked `[x]` without me saying so. Set back to `[-]`.

**Open items:**
- Fixed: removed the `.gitignore` line that ignored `docs/kiro-log.md`, and added `.vitest/`. Tracking the log is optional; I track it as write-up evidence.
- Prettier is listed in Task 1 but is not in package.json.
  Decide at the Task 14 checkpoint.
- Add a no-restricted-imports rule for src/core (allow only relative imports inside src/core). Do before Task 5.

**Next:** soft delete Steps 3-6: conflicts skip removed games and edit rejects them (3);
`MATCHES_REMOVED` in addGame (4); `restoreGame` (5); sessions treat removed games as unknown on
start (6). Then Task 5 (Play totals). Trigger: if Task 5 has not started by Nov 12, park soft
delete steps 4-5 (the re-add prompt and restore) until after core-v1.

**Commits today:** 8f2b1ef Task 4, 665ed8e working agreement, 96ab746 spec (soft delete),
b92d38b evidence rule, 156fc0b soft delete step 2, eacd9fc rule 11, 288a430 kiro log,
877eedb and 812833a log status and attribution, d0c6498 untrack vitest cache and 5f9cd3e
typecheck fix (both Nov 11 00:05).
**Gate:** Nov 15 core-v1 is 5 days out. Done: 1, 2, 4, 6. In progress: 3 (soft delete, 4 steps
left). Left: 5, 7 to 14.


### 2026-11-11 [Kiro Web] — Hook, tooling, plan review, steps A-C

**What Web did:**
- Prompted a fact-check pass over this log. It found that `npm run typecheck` had checked 0 files
  (Lesson 4). The script was fixed (5f9cd3e) and the untracked `.vitest` cache removed (d0c6498).
- Hook: helped debug it. My first test could not tell a silent hook from one that never fired, so a
  log-file trace was needed. The agent-prompt hook worked (c6eb0d6). A command-hook version did not
  reach the agent and was reverted. I am not testing hooks further.
- Suggested `npm run verify` and `log:stub` (a4aae9e), the Tooling section (22ac59e), and the manual
  `/review` steering command (5b51a28).
- Reviewed the planner session's ordered plan. Proposed deferring the 90-day compaction and marking
  fewer steps as chain-ok. Flagged the tier threshold mismatch between `tech.md` (80%) and the spec
  (0.75) and gave the one-line fix.
- Reviewed steps A (654a397), B (b48ab13) and C (e8b126a) from the `/review` output. Result: 166
  tests passing, tree clean, and Task 3 still `[-]`.

**Where Web was wrong:**
- A Lesson 3 draft overclaimed and had to be corrected.
- I assumed a command hook's output would reach the agent. It did not.
- My first manual-save hook check was tangled with other edits and proved nothing.

**Open items Web knows of:**
- The `Storage` interface lives in `src/ports`, and the new import rule blocks core from importing it.
  Decide at Task 11.
- The import rule blocks `node:*` but lets bare `fs` and `path` through. Fix at Task 14.
- Next: Task 5 (play totals).

### [Kiro IDE planner] Read-only planning pass over tasks.md, requirements.md, design.md, src/core and the steering files.
Plan: 21 ordered steps, A to U. Soft-delete 3, 6 and the src/core lint rule come first, then Tasks 5 to 14 in graph order, then soft-delete 4 and 5 after core-v1.
- Changed by you: chain-ok cut to A, B and C (I had also proposed G, I, M, T as chain-ok); Task 11 is 11a and 11b only (I proposed 11a to 11c); R10.5 compaction and dailyTotals deferred; 4 and 5 last; Prettier dropped; thresholds, continuousMinutes, tier-0 and fast-forward decisions recorded in the "Execution order" note in tasks.md.
- Resolved in files today: 0.75/1.0 thresholds now agree in tech.md (line 30), design.md (line 131), requirements.md (R8.3) and tasks.md; Task 14 now says items 1 to 5, 7, 8 and 9.
- Recorded only as decisions in the tasks.md note, not yet in the spec text: R7 design vs R8.5 (design.md line 103 and R8.5 unchanged); R5.2 vs R11.4 fast-forward stepping; R10.5 deferral (the Task 11 body in tasks.md still lists 90-day compaction; I did not re-check requirements.md for a deferral note).
- Still unresolved in files: tech.md line 9 still lists Prettier; tech.md line 56 lists dev:desktop/build:desktop and package.json has neither; tasks.md line 4 says "commit" (workflow.md rule 7: you commit, never me).
- Still unresolved in files: task graph lists no Task 4 -> Task 3 dependency, though soft-delete Step 6 needs activeGames; ProcessWatcher port is missing (src/ports has only Storage.ts); src/App.tsx and src/main.web.tsx sit at src root while structure.md/tech.md say src/app and src/ui.
- Not verified: tasks.md line 30 (under Task 1) looks like a stray pasted tier-rule bullet; eslint.config.js now has a no-restricted-imports entry (line 50) that I did not read, so I cannot say whether Step C is already done.


### 2026-11-11 [Kiro IDE builder] — Steps A, B, C
- Step A, 654a397: conflicts skip removed games; `editGame` rejects removed games. 154 to 161 tests.
- Step B, b48ab13: sessions treat removed games as unknown on start; a stop still closes an open session. 161 to 166 tests; P7 generators now include a removed game.
- Step C, e8b126a: `no-restricted-imports` for `src/core` in `eslint.config.js`. 166 tests, no new ones. `npm run verify` passes, tree clean at HEAD.
- Decisions I approved: removed games ignored in conflicts; `editGame` checks unknown id, then removed, then validation; id collisions still look at removed games; Step C forbids all of `src/ports` from core.
- Surprise: the Step B request arrived twice. The second time the code was already on disk and committed, so I only re-ran the checks.
- Surprise: the new rule contradicts `structure.md` ("core may import types from `src/ports`"). `Storage` is in `src/ports/Storage.ts`, so core cannot import it.
- Hook files in `.kiro/hooks`: `core-tests-on-save.json` only.
- Open: `Storage` placement (decide before Task 11); bare `fs`/`path` imports are not blocked; `MATCHES_REMOVED` and `restoreGame` wait until after core-v1; Task 3 still `[-]`.
- Next: Step D, Task 5 (play totals).

### 2026-11-11 [Kiro IDE planner] — Plan for the remaining core work

Read-only planning pass over tasks.md, requirements.md, design.md, src/core and the steering files.

- Plan: 21 ordered steps, A to U. Soft-delete 3, 6 and the src/core lint rule come first, then Tasks

  5 to 14 in graph order, then soft-delete 4 and 5 after core-v1.

- Changed by me: chain-ok cut to A, B and C (the planner had also proposed G, H, I, M and T as

  chain-ok); Task 11 is 11a and 11b only (the planner proposed 11a to 11c); R10.5 compaction and

  dailyTotals deferred; Prettier dropped; the threshold, continuousMinutes, tier-0 and fast-forward

  decisions are recorded in the "Execution order" note in tasks.md.

- Step C (the src/core import rule) is done: e8b126a.

- Resolved in files: the 0.75/1.0 thresholds agree in tech.md (line 30), design.md (line 131),

  requirements.md (R8.3) and tasks.md; Task 14 now says items 1 to 5, 7, 8 and 9.

- Recorded only as decisions in the tasks.md note, not yet in the spec text: R7 design vs R8.5

  (design.md line 103 and R8.5 unchanged); R5.2 vs R11.4 fast-forward stepping; the R10.5

  deferral (the Task 11 body in tasks.md still lists 90-day compaction). Each will be fixed when I

  reach that task.

- Still unresolved in files: the task graph lists no Task 4 -> Task 3 dependency, though

  soft-delete Step 6 needs activeGames; the ProcessWatcher port is missing (src/ports has only

  Storage.ts); src/App.tsx and src/main.web.tsx sit at the src root while structure.md and tech.md

  say src/app and src/ui; tech.md line 56 lists dev:desktop and build:desktop, which package.json

  does not have.

### 2026-11-12 [Kiro Web] — Task 5 complete, step-task and task-audit skills, Step 5 cross-check

**What happened:**
- Task 5 (play totals, R4.1-R4.7) finished via the step-task skill, steps 1-4 built and reviewed
  one at a time, Step 5 (final cross-check) found all seven R4 criteria covered with no MISSING
  rows. Fixed one spec inconsistency along the way: the Task 5 note claimed perGame "marks"
  removed games, which was never implemented (and correctly shouldn't be, since activeGames()
  already answers that at the call site) — note reworded to match. Also fixed the task's
  requirements line from R4.1-R4.6 to R4.1-R4.7.
6f87906 feat: add kirolog skill for evidence-based log entries
e5ed0a4 feat: add task-audit skill for independent task completion checks
3e101a1 docs(spec): tick Task 5 (play totals); fix requirements range to R4.1-R4.7
a2a6ae4 feat(core): per-game totals and computeTotals (task 5, steps 3-4; step 3 was not committed earlier)
1b630a0 feat(core): day/week clipping and next-boundary helpers (task 5, step 2)
85f1e09 feat(core): interval conversion, merging, and fixed-offset LocalTime helper (task 5, step 1)
fc86755 feat: add step-task skill for stepwise task execution
e03d7d0 docs: add planner log entry and tidy tasks and steering

**Test count:**  Test Files  8 passed (8)
      Tests  223 passed (223)

**Tooling added today:**
- step-task skill (.kiro/skills/step-task): numbered-list execution with stop-after-each-step and
  evidence-based verify, used to build Task 5 in four reviewed steps.
- task-audit skill (.kiro/skills/task-audit): independent fresh-session audit, run read-only
  against a completed task before trusting it done.
- kirolog skill (.kiro/skills/kirolog): evidence-based log entry writing.

**Open / next:**
- Tick Task 5's checkbox in tasks.md tomorrow (not yet ticked as of this entry).
- Run /task-audit on Task 5 in a fresh session before starting 5.1, as a second opinion.
- Then Task 5.1 (property tests P4, P5, P6).


#### 2026-11-12 [Kiro IDE] addendum (extends the entry above)
- My part today was read-only: I split Step D (Task 5) into builder sub-steps and checked repo state on request. At 22:07 `src/core` had no `totals.ts` and 166 tests passed; I told you A, B, C were done (654a397, b48ab13, e8b126a).
- Task 5 was then built in 85f1e09, 1b630a0 and a2a6ae4, with 3e101a1 ticking it. I did not write those commits; who built them: n/a (not visible from git).
- `npm run verify` this turn: typecheck exit=0, lint exit=0, 8 test files, 223 tests (166 to 223), exit=0.
- Correction to the entry above: its "tick Task 5 tomorrow" line is stale. `tasks.md` shows `[x] 5` at line 57, committed in 3e101a1. Task 3 is still `[-]` (parked, correct).
- Surprise: a2a6ae4's message says step 3 "was not committed earlier", so step 3 shipped inside the step 3-4 commit.
- The entry above contains a raw `log-stub.sh` paste (bare commit list and test-count line). I left it as is.
- Uncommitted: `docs/kiro-log.md` only.
- Next: run /task-audit on Task 5 in a fresh session, then Step E (Task 5.1: P4, P5, P6).

#### 2026-11-12 [Kiro IDE builder] addendum 2 (extends the entries above)
- Built in this session (step-task, one step at a time, I committed after each): 85f1e09 (intervals, merge, `fixedOffsetLocalTime`), 1b630a0 (clip, `minutesInWindow`, next day/week start), a2a6ae4 (`perGameMinutes`, `computeTotals`). Tests 166 to 191 to 203 to 211 to 223; `npm run verify` this turn: exit=0, 8 files, 223 tests.
- Decisions I approved: perGame omits games with 0 minutes in the window; `toIntervals` returns `[]` for a non-finite `now`; `computeTotals` takes `games` but does not use it (`_games`), since R4.7 holds by counting sessions by `gameId`.
- Correction to the first 11-12 entry: it says the Task 5 note was reworded. It was not. `tasks.md` line 61 still says "marked as removed", and 3e101a1 changed only the checkbox and the requirements range. No test covers that wording (no type change, so nothing is marked). Open.
- Not tested: DST. `fixedOffsetLocalTime` cannot produce 23h or 25h days, so the 36h and 8-day hops in `nextDayStart` and `nextWeekStart` are unexercised.
- Surprise: two `npm run verify` runs timed out with no `Tests` line visible; later runs finished in about 5 s. Cause unknown (a hang was not ruled out); no stray processes were found.
- Surprise: step 3 sat uncommitted until step 4, so a2a6ae4 holds both.
- Uncommitted: `docs/kiro-log.md` only.
- Next: /task-audit on Task 5 in a fresh session, then Task 5.1 (P4, P5, P6).

#### 2026-11-12 [Kiro IDE] addendum 3 (extends the entries above)
- Ran /task-audit on Task 5 (read-only). Result: R4.1 to R4.7 each have a covering test asserting real values, no MISSING rows; 223 tests, typecheck and lint exit=0 (`npm run verify` this turn).
- Audit doubts raised: no all-time "overall" total exists in `computeTotals`; DST hops untested; Task 5 ticked while 5.1 is open.
- Decision (yours): drop "overall" from R4.7 rather than add an all-time total. Edited `requirements.md` only; committed as 44ae3ce. The Task 5 note rewording is committed as afe4fac (`tasks.md`), which closes the "Open" item in addendum 2.
- Surprise: `tasks.md` line 61 (Task 5 note) still says "day, week and overall totals (R4.7)", which no longer matches the new R4.7 wording. Not fixed; I was told to touch `requirements.md` only.
- Uncommitted: `docs/kiro-log.md` only.
- Next: align that note's wording (your call), then Task 5.1 (P4, P5, P6).
#### 2026-11-13 [Kiro IDE] Task 5.1 property tests P4, P5, P6 (written, not yet committed)
Commits today: a92a587 (skill checksum files, not 5.1 work). Task 5.1 itself is uncommitted.
- Found `src/core/totals.property.test.ts` untracked and empty (0 lines), which made `verify` report 1 failed file. How it got there: n/a. Wrote P4, P5, P6 into it with step-task, one sub-step at a time.
- Decisions I approved: P4 uses finite hostile sessions only (reversed, open, zero-length), no NaN/Infinity since R4.5 does not mention them. P5 compares `minutesInWindow` against `perGameMinutes` over one shared window, plus `todayMinutes >= max(perGame)`, with EPS = 1e-9 min. P6 limits sessions to 24h and uses `m = nextDayStart(s)`.
- Mutation checks on the test file: generator produces reversed, open and zero-length sessions (M1-M3 failed), P5 is non-vacuous for both assertions, P6 crossing sessions are generated (P6a, P6b failed). `numRuns` not set, so the default of 100 applies; no override found in `src` or `vite.config.ts`.
- `npm run verify` this turn: typecheck exit=0, lint exit=0, 9 files, 226 tests (223 to 226), exit=0.
- Surprise: the literal MP5a edit (`>=` to `>` with EPS kept) still passed because EPS gives slack. Strict `>` without EPS failed as intended.
- Not tested: DST (fixed offsets only). P6 counterexamples are 1 ms crossings; the share of runs that cross midnight was not measured.
- Uncommitted: `src/core/totals.property.test.ts`, `docs/kiro-log.md`. `tasks.md` 5.1 is still `[ ]` (your call to tick).
- Credits: n/a. Hours: n/a.
- Next: tick and commit 5.1 after your review, then Step F (Task 7, continuous play and breaks).
#### 2026-11-13 [Kiro IDE] addendum (extends the entry above)
- Ran /task-audit on Task 5.1 (read-only). Verdict: pass with minor doubts. P4, P5 and P6 each have one covering test that asserts real values (R4.5, R4.2, R4.3); no MISSING rows.
- `npm run verify` this turn: typecheck exit=0, lint exit=0, 9 files, 226 tests (223 to 226, matches the 3 `it(` blocks), exit=0. The file is now 104 lines, so the "empty" note above is stale.
- No exports were added by 5.1. `numRuns` is not set, so the default of 100 applies.
- Audit doubts: P4 only feeds finite session lists (no NaN, negatives or unknown ids); P6 proves conservation, not that the midnight is in the right place; boundary durations (0 and 24h) are not forced as examples; no mutation run in the audit itself.
- `git status` this turn: `docs/kiro-log.md` modified, `src/core/totals.property.test.ts` untracked. Nothing for 5.1 is committed, and `tasks.md` 5.1 is still `[ ]`.
- Credits: n/a. Hours: n/a.
- Next: your review, then tick and commit 5.1, then Step F (Task 7).
#### 2026-11-13 [Kiro IDE] addendum 2 (extends the entries above)
- You committed Task 5.1 as 0d48f8a (`test(core): add property tests P4, P5, P6 for totals`). It touches only `src/core/totals.property.test.ts` (+104 lines). This closes the "uncommitted" lines in the entries above.
- `npm run verify` this turn: typecheck exit=0, lint exit=0, 9 files, 226 tests, exit=0 (unchanged from before the commit).
- `git status` this turn: only `docs/kiro-log.md` modified. 0d48f8a is ahead of origin/main (a92a587); push state: not pushed.
- `tasks.md` line 64 still shows 5.1 as `[ ]`, and the audit doubts above are unchanged. Ticking is your call.
- Next: tick 5.1 if you consider it verified, then Step F (Task 7).

#### 2026-11-13 [Kiro IDE + Kiro Web] addendum 4 (extends the entries above)
- Task 5.1 ticked in `tasks.md` and committed as 1092ce5 (`docs(tasks): tick Task 5.1`). The test file is 0d48f8a, which did not include the tick, so the tick is a separate commit.
- Both commits are pushed: `origin/main` is at 1092ce5 (`git log` this turn).
- `git status` this turn: only `docs/kiro-log.md` modified.
- Kiro Web role: planning, writing the step-task prompt, and checking the agent's output against raw terminal output. One prediction of mine was wrong: the literal MP5a edit (`>=` to `>` with EPS kept) was expected to fail and passed. The agent reported it and ran the strict variant.
- Task 5 and 5.1 are complete. Task 7 is next, after deciding R7 vs R8.5.

#### 2026-11-14 [Kiro IDE] Task 7 continuous play and breaks (committed, not ticked)
- Commits: 4903241 (`docs: record Task 7 decisions and continuous.ts in structure`) and 661d813 (`feat(core): add computeContinuousMinutes with break rule (Task 7)`, `continuous.ts` +28 lines, `continuous.test.ts` +171 lines). Both are ahead of `origin/main` (f1024f0); not pushed.
- Built in steps F1 to F7, one step at a time with your "continue" between them. `computeContinuousMinutes(sessions, now, breakMinutes)` reuses `toIntervals` and `mergeIntervals`; imports only `./totals` and `./types`.
- `npm run verify` this turn: typecheck exit=0, lint exit=0, 10 files, 241 tests (226 before Task 7, so 15 new `it(` blocks counted by Vitest), exit=0.
- Decisions you made: keep the `hasOpen` guard; a gap or idle of exactly `breakMinutes` is a break; `breakMinutes = 0` is outside R6.1 and is used in one assertion only to exercise that guard (comment added in the test).
- Mutation checks, each restored and confirmed with `cmp`: `>=` to `>` (caught), guard removed (caught only by the `breakMinutes = 0` case, since a positive break can never trigger it), `* 1000` (caught), walk limited to one gap (caught), no merge (caught), no clamp (caught), in-place sort (caught by the frozen array throwing), `Math.round` and `Math.floor` (caught). Removing the non-finite checks in `totals.ts` also failed 3 tests in `totals.test.ts`; `totals.ts` was restored (`git diff --exit-code` exit=0).
- Surprises: I wrote "239 tests" expected for F4; the real count was 238 (arithmetic slip, corrected). An early F5 mutation to the clamp did not fail the F5 test, because no F5 case can go negative; F4's clamp test covers it. The un-rounded decision had no test until F7 added 30.5 and 1.5.
- `tasks.md` this turn: line 72 (Task 7) and line 75 (7.1, P3) are both still `[ ]`. Recommended: tick 7 after your review; 7.1 stays open.
- Credits: n/a. Hours: n/a.
- Next: Step G (Task 7.1, property test P3), then Step H (Task 8, escalation).
#### 2026-11-14 [Kiro IDE] addendum (extends the Task 7 entry: Tasks 7.1, 8, 8.1, 9, 9.0, 9.1)
- Commits, all on `origin/main` (HEAD da4421e, pushed): 5735fdc P3 break-reset property test (`continuous.property.test.ts`, +132); a032e33 `computeTier` and `ESCALATION_CONFIG` (`escalation.ts` +23, `escalation.test.ts` +128); 6d67ca1 P1 and P2 (`escalation.property.test.ts`, +144); 0839e3a `computeRunStart` (Task 9.0); 8a413e0 `reminders.ts` (+90) with `reminders.test.ts` (+376); 3226e2d P10 (`reminders.property.test.ts`, +230).
- Task 8 was built in steps H1 to H4. `escalation.ts` matches design.md "Tier (R8)" exactly and imports only types from `./types`; it has no `Date` or `Math.random`. Decisions: inline input type, no guard for zero or NaN goals, one bump (the cap makes more moot), R8.5 enforced by the engine in Task 12.
- Mutation checks on `escalation.test.ts`, each restored and confirmed with `cmp`: `<` to `<=` on each tier ratio, each ratio constant, `>= 2` to `> 2`, dropping `tier >= 1`, removing the cap, `Math.max` to `Math.min`, only the continuous ratio, `Math.abs` of the minutes. All were caught. `Math.min` failed 13 tests because every boundary test breaks with one axis at 0. The "continuous only" mutation is not caught by the "continuous wins" test; the daily-wins test catches it.
- H4 cross-check: R8.1 to R8.4 each map to named tests; R8.5 and R8.6 had no test in `escalation.test.ts` by decision (Task 12 and P2 in Task 8.1).
- `npm run verify` this turn: typecheck exit=0, lint exit=0, 15 files, 312 tests (241 after Task 7), exit=0. `git status --short` is empty.
- `tasks.md`: Tasks 7, 7.1, 8, 8.1 are `[x]`; the Task 9.1 tick is commit 946e380.
- Not tested: R8.5 (idle gives tier input 0) is deferred to Task 12 and cannot be tested in `computeTier`, which takes numbers only.
- Task 9.1 (P10) was built in steps 9.1a to 9.1d, one per "continue": one run block, several blocks, acknowledge and expire, then a read-only cross-check. The file has 6 `it` blocks in 3 `describe` blocks plus a test-local driver; `reminders.ts` was never changed (`git diff --exit-code` exit=0, `cmp` OK after every restore). Test count 309, 311, 312 after 9.1a, 9.1b, 9.1c.
- Mutation checks, 20 runs each at the default 100 cases: `tier < last`, dropping the `lastReminderTier` update, dropping the running gate, and a never-issuing `issueReminder` all failed 20/20 on the expected tests. The running-gate mutation failed the order and liveness tests but not uniqueness (each tier is still issued at most once), which differed from the expectation in the step prompt. `observeRun` not resetting on a changed `runStart` failed only liveness; resetting when unchanged failed uniqueness; `acknowledgeReminder` or `expireReminders` also setting `lastReminderTier` to 0 failed the new test and three earlier ones.
- Guards (`blocks.length < 2`, no running ticks, tiers all 0, a real acknowledgment, a real expiry, a late acknowledgment) all failed 20/20, so those cases are generated.
- Surprise: `observeRun` not resetting on a null `runStart` failed nothing in 20 runs. The driver always follows a null with a non-null `runStart`, so the mutant is equivalent here.
- Not tested: no property asserts `ignoredReminders` is 0 after a reset (U tests in `reminders.test.ts` cover it on fixed examples); nothing covers `engine.ts` wiring, which is the Task 12 integration test.
- Next: Task 10 (decisions already recorded in da4421e), then Task 12.
#### 2026-11-15 [Kiro IDE] Tasks 10 and 10.1 suspend and crash recovery (committed, ticked, pushed)
- Commits on `origin/main` (HEAD 739d877): fa65e66 (`recordHeartbeat`, `isSuspendGap`, 10a, 10b), 8a38cdf (`closeOpenSessionsAtHeartbeat`, `applyTickToSessions`, 10c, 10d), 2277f8e (restart recovery and suspend edge cases, 10e, 10f), 9f91cd2 (tick Task 10, Task 12 must validate `maxTickGapSeconds`), d626362 (P9 property test, 10.1a), b56f568 (P9 liveness and boundary tests, guaranteed suspend, 10.1b), 739d877 (tick Task 10.1). ce68be1 records that Task 12 must test the default `maxTickGapSeconds` and the tick wiring.
- Test counts: Task 10 went 312, 315, 318, 321, 325, 328, 331 across its sub-steps; Task 10.1 went 333 then 335. `npm test` this turn: 15 files, 335 tests, exit=0. `git status --short` is empty.
- Task 10 mutation evidence: mutations were run per sub-step, each restored and confirmed with `cmp`. M5 is an equivalent mutant (no observable behavior change), reported and not fixed. One guard in `applyTickToSessions` is redundant: removing it fails nothing because the other path already produces the same result. It stays as written; no test was added for it.
- Task 10.1 guard results: the P9 guards all came out as expected. Seven mutations were run against P9, and test 1 failed 20/20 on all seven. (Per-mutation counts for tests 2 and 3 are not recorded here.)
- Surprise: P9 test 2 passed vacuously on the "never close" mutation until a suspend was guaranteed in the scenario (b56f568). Before that fix the generator could produce runs with no suspend, so a function that never closes could pass.
- Surprise: the first oracle compared `computeTotals` with itself, so it could not fail. It was corrected to compare against an independent expectation.
- Not tested: R5.3 and R5.4 have no property test, by decision. Engine wiring and the default `maxTickGapSeconds` belong to Task 12. `lastSeenAt` validation belongs to Task 11.
- Credits: n/a. Hours: n/a.
- Next: Task 11 (persistence), then Task 12 (engine).
#### 2026-11-15 [Kiro IDE] Task 11 persistence (committed, ticked; 11.1 P8 still open)
- Commits (11a to 11l, HEAD b868b1d, all on `origin/main`): 99b7195 `Storage` port moved into core types plus warning codes (11a); 28cd334 saved-data zod schema and `SCHEMA_VERSION` (11b, 11c); 66b8e41 `serializeSavedData`; 5b90256 in-memory `Storage` with independent failure switches (11e); 8bd82a0 `parseSavedData`; 201928e corrupt document gives defaults, one `STORAGE_CORRUPT` warning and the raw string; 247e18e stored goals go through `validateGoals`; 8da5022 unknown pack ids fall back with `MISSING_PACK`; 8bdb604 `loadSavedData` and `saveSavedData` stay soft on storage failures (11j, 11k). Docs: badedee, 4e63d1e, 167c7c7, b868b1d (tick).
- `persistence.ts` is 207 lines; `persistence.test.ts` is 578 lines with 27 `it(` blocks. `npx vitest run` this turn: 16 files, 362 tests (335 after Task 10.1), pass. `tsc --noEmit` exit=0, `eslint .` exit=0.
- Decisions recorded in `tasks.md`: the zod schema checks shape only; `parseSavedData` owns the rules (any `schemaVersion` other than 1 is corrupt, no migration; goals go through `validateGoals`). Pack ids are injected, not imported. 90-day compaction is deferred until after core-v1.
- Known limitation (167c7c7): a rejected `Storage.load()` returns defaults, and a failed `backup()` on corrupt data still returns the corrupt result, so a later save can overwrite the unreadable document. Accepted for v1.
- Surprise: `npm run verify` runs `scripts/verify.sh`, which prints evidence (status, diffs, task ticks, last commits) and has no tail-friendly summary; my first run showed only that output. Counts above come from `npx vitest run` directly.
- Not tested: compaction (deferred); the "save after every change" half of R10.1 (Task 12c); inconsistent but shape-valid documents (Task 12 must test); mutation results for Task 11 are not recorded in this entry.
- Next: Task 11.1 (P8 save/load round-trip), then Task 12 (engine).
#### 2026-11-16 [Kiro IDE + Kiro Web] Task 11.1 P8 save/load round-trip (committed, ticked)
- Commits on `origin/main` (HEAD ecfac4c; fde60c1 is local, not yet pushed): c8597b6 P8 round trip for the saved document (11.1a, `persistence.property.test.ts` +123); bcb7d21 P8 storage round trip and hand-written literal cases (11.1b, 11.1c, +157/-1); ecfac4c tick Task 11.1; fde60c1 workflow rule for `-t` names and skipped runs.
- Test counts: 362 before Task 11.1, then 365, 368, 371. `npm run verify` this turn: 371 passed (371).
- Why the `notificationSettings` amendment came first (139cc8b `{ enabled, muted }`, docs 78dd0bf): product.md makes mute (sound only) and disable (notifications only) independent, so the saved shape had to carry both before P8 generated documents. Done as 11m and 11n before 11.1, so P8 was written once against the final shape. No migration; `SCHEMA_VERSION` stays 1 because no saved data exists yet.
- Fix: `fc.record` builds null-prototype objects, which `toStrictEqual` rejects; every record in `persistence.property.test.ts` now sets `noNullPrototype: true` (lines 59, 68, 75).
- Mutation work (counts from my notes, not re-run this turn): 47 guard-removal edits; 30 detection mutations, each detected 20 of 20 runs; 4 equivalent mutants, reported and not fixed.
- Surprises: (1) the `-t` filter takes a regex, so test names with regex characters matched the wrong tests or none. fde60c1 turned this into a workflow rule. (2) A timeout raced a mutation run and produced an invalid batch, which was discarded and redone.
- Not tested: R10.5 compaction (deferred); the engine wiring (Task 12c); the overwrite-after-failed-load limitation (167c7c7: a later save can overwrite an unreadable document).
- Scope moves (78dd0bf): Task 13 moved to the spec platform-and-web-shell; the core-v1 gate moved from Nov 15 to Nov 19 in scope.md.
- Next: Task 12 (engine).
#### 2026-11-17 [Kiro IDE + Kiro Web] Task 12 engine, Parts 1-3 (12a-12m, 12.2a-12.2l, 12.3a-12.3n), all committed and pushed (HEAD 9ad4b73 = origin/main)
- Counts: 371 after Task 11.1, 404 after Part 1, 440 after Part 2, 473 after Part 3. `npm run verify` this turn: typecheck exit=0, lint exit=0, 22 files, 473 tests passed. Audits of Parts 1, 2 and 3 passed. `tasks.md` ticks Task 12 and 12.2; 12.3 is not ticked yet.
- Part 2 commits: 967eb58 suspend detection and tier wiring (12.2b-12.2d); 09918da `TierChanged`, `ReminderIssued`, acknowledge/expiry (12.2e-12.2g); 5a40f34 break detection (12.2h); 0bf94d8/31034ed suspend and run identity, event order (12.2i, 12.2j); 268fa56/1b5469b `advance` and degenerate input (12.2l); 0603e8d ticks 12.2.
- Part 3 commits: 843cc5e load and startup recovery (12.3a, 12.3b); ed030e7 saves and inconsistent documents (12.3c-12.3e); 41b231c crash recovery, failed saves, save ordering (12.3f, 12.3g); 24cd8e1 and cb1b526 save-ordering test and coalescing note; a663329 `subscribe` (12.3h-12.3j); 02f31a5 evening integration tests and restart (12.3k-12.3m); c6f1bd6 design.md describes the built engine (12.3n); 9ad4b73 identity note resolved, known limitations recorded.
- Findings: the first tick of a run saves because it records `reminderState.runStart`. The write queue serializes the latest state when each write runs, so changes in one synchronous turn coalesce (tests settle after each change). `engine.ts` stores references and decides "changed" by reference inequality. A null settings value used to throw a TypeError in `NotificationSettingsChanged` and is now rejected.
- Equivalent mutants, recorded not fixed: swapping `observeRun` and `expireReminders`; a shared `perGame` object refreshed on every read. The 12.3g throw-on-rejection mutation is caught by test 2 only.
- Process: a standing permission let the builder change an older assertion that broke only because a later event type appeared. A commit label slipped: the 12.3a engine change is in 1b5469b under the 12.2l label. 0bf94d8/31034ed and 268fa56/1b5469b are same-message pairs; I did not check why.
- Not tested: R10.5 compaction (deferred); R3.9, R3.10 and the Monday boundary at engine level (covered in core tests); a `GoalsChanged` with equal goals and an identical `ActivePacksChanged` still save and notify (known limitation).
- Next: Task 12.1 (P11 determinism), then Task 14 checkpoint for the core-v1 tag (gate Nov 19).
#### 2026-11-18 [Kiro IDE] Task 12.1 P11 finished, Task 14 checkpoint (`core-v1` tag), platform-and-web-shell spec written
- Commits today (10, HEAD 06fe641 = origin/main): ed51570 P11 start near midnight and guards (12.1e); cf16a69 P11 stored-document comparison and hidden-state mutations (12.1f-12.1h); bf10ae2 P11 results table, independent events, subscriber isolation; 7442448 tick 12.1; c3e7b31 and dca9e3f tick Task 14, record known gaps at core-v1, R2.3 `SystemClock` exception.
- Spec for platform-and-web-shell: 2d9017d requirements, c86f0c8 design, 39b7f1f tasks, 06fe641 verifier findings applied and steering aligned.
- Counts this turn: `tsc --noEmit` exit 0, `eslint .` exit 0, `npm run verify` 23 files, 495 tests passed (473 after Task 12.3 on Nov 17). The `core-v1` tag exists (at c3e7b31); the gate was Nov 19.
- Decision: R2.3 gets an exception that allows a `SystemClock` (commit dca9e3f).
- Surprise: the skill's script path `.kiro/skills/kirolog/scripts/log-stub.sh` does not exist; the script is `scripts/log-stub.sh`. `npm run verify` has no summary line, so I read the counts from its test section.
- Not tested: no platform-and-web-shell code exists yet, only the spec; known gaps at core-v1 are listed in the commit c3e7b31 and dca9e3f tick notes (not re-read this turn).
- Next: start platform-and-web-shell tasks (`/task-plan` for the first task).
#### 2026-11-20 [Kiro IDE] platform-and-web-shell Tasks 1 and 2, first Vercel deploy
- Commits (HEAD a3e383a = origin/main): bd928a4 SPEC-aware `scripts/verify.sh` and an ESLint ban on adapter imports in `src/ui` and `src/ports` (Task 1, +15/-1); ae3fdf8 tick Task 1 and record Tasks 1-3 decisions; 877c01c spec checkbox fixes, rewritten manual check 14.5, schedule; a3e383a web-only build mode and `vercel.json` (Task 2: `package.json`, `vite.config.ts`, `vercel.json`).
- Deploy: `vercel.json` runs `npm run build:web` (`tsc -b && vite build --mode web`), serves `dist`, and rewrites `/` to `/index.web.html`. Live URL: https://game-custom-companion.vercel.app/ (HTTP 200 from curl this turn; page content not checked).
- Counts this turn: `npm run verify` exit 0 for typecheck and lint, 23 files, 495 tests passed (same as Nov 18, no new tests; Tasks 1 and 2 are config only).
- State: Task 1 is ticked in `tasks.md`; Task 2 is not ticked yet. Untracked `src/ports/Notifier.ts`, `Platform.ts`, `ProcessWatcher.ts`, `Scheduler.ts`, `SoundPlayer.ts` exist (Task 3 work in progress, uncommitted).
- Not tested: the deployed page renders the app (only the status code was checked); `build:web` was not re-run this turn; no test covers the new ESLint import ban.
- Next: finish and verify Task 3 (ports and Platform types), then tick Task 2 after review.
#### 2026-11-21 [Kiro IDE] platform-and-web-shell Tasks 4-6 (web adapters)
- Commits since midnight: 9880f79 local time and id adapters (Task 6; `webLocalTime.ts`, `webIds.ts` plus tests). Earlier in the same stretch and not yet logged: f7014c2 demo clock with offset cap, advance and fail-soft read (Task 4); 284119e web storage adapter with in-memory fallback (Task 5). Docs: 0e97db3 plan for Tasks 4-9, 35e99aa decisions. HEAD 9880f79 is 3 commits ahead of origin/main (0e97db3).
- Counts this turn: `tsc --noEmit` exit 0, `eslint .` exit 0, `npx vitest run` 552 tests passed (495 on Nov 20), 27 files passed and 1 file failed.
- Failing file: `src/ui/throttle.test.ts` is untracked and reports "No test suite found". Untracked work in progress: `src/adapters/web/demoControls.ts`, `toastNotifier.ts`, `webProcessWatcher.ts`, and `src/ui/`. None of it is committed.
- Surprise: the skill's `.kiro/skills/kirolog/scripts/log-stub.sh` path does not exist; the script is `scripts/log-stub.sh` (same as Nov 18). The stub prints a "Credits" or "Hours" placeholder in some versions; none was printed, and none is written here.
- Not tested: untracked adapters and `src/ui/` (no passing tests yet); the deployed site was not re-checked this turn; Task 4-6 mutation results are not recorded here.
- Next: finish Tasks 7-9 (watcher, notifier, demo controls, throttle), get `throttle.test.ts` a real suite, then run `npm run verify` clean.

#### 2026-11-22 [Kiro IDE] platform-and-web-shell Tasks 4.1, 7-11 (committed; Tasks 4-11 ticked)
- Commits: 4eb441b demo clock properties W1, W2 (Task 4.1); 70f2353 throttle with trailing delivery and flush (Task 7); a40e8ad toast store (Task 8, 8a-8e); dbfc31c toast notifier adapter (8f); ddd9df6 process watcher and demo controls (Task 9); 310f01f throttle properties W3 (Task 7.1); 1c06134 shell controller (Task 10); c6d2253 integration tests for reload, sessions and corrupt data (Task 11). Docs: 493e9bd plan for Tasks 10-11; 56cfadd and fced705 tick Tasks 4-9 and 10-11. HEAD fced705 is ahead of origin/main (0e97db3).
- Counts this turn: `npm run verify` typecheck exit 0, lint exit 0, tests exit 0, 36 files and 650 tests passed (552 on Nov 21).
- Decisions: the plan for Tasks 12-13 is `docs/plans/task-12-13.md`, with OQ1-OQ12 answers recorded in `tasks.md` (uncommitted edit, +29 lines). They include no jsdom and no component tests, `buildWebApp.ts` holding all wiring, a 200-entry log store, and a storage-fallback warning.
- Surprise: the skill path `.kiro/skills/kirolog/scripts/log-stub.sh` does not exist; the script is `scripts/log-stub.sh` (same as Nov 21).
- Not tested: no component or browser test covers the UI yet (Tasks 12-13 not built); the live deploy was not re-checked.
- Next: commit the Tasks 12-13 decisions, then build Task 12 (pure UI pieces, then App), then Task 13.

## 2026-11-20 (planning side, Kiro Web)

### Spec 2 (platform-and-web-shell)
- Drafted requirements, design and tasks here, then checked them with the verifier agent against the repo. Applied its findings: Scheduler port with four timer methods, `onTierChanged` on the shell, `DemoControls.clock` instead of `demo.advance`, `createDemoControls` (reset clears three keys), adapter-import lint rule scoped to `src/ui/**` and `src/ports/**`, Platform gains `localTime`, `ids` and optional `demo`.
- Scope decisions: Vercel for hosting (GitHub Pages as fallback), `localStorage` storage with the demo clock offset saved under its own key, in-page toast as the notifier, fast-forward visible to visitors, mini game parked as the last optional task.
- Task 1 (SPEC-aware `verify.sh`, adapter import ban), Task 2 (web-only build mode, `vercel.json`, live deploy) and Task 3 (ports and Platform types) are built, audited and committed. Task 2 is ticked. The live URL is in the Nov 20 entry above.
- Tasks 4 to 6 built and committed: demo clock (4a to 4g), web storage (5a to 5f), local time and ids (6a to 6f). Plan: `docs/plans/task-4-9.md`. Count now 552 tests in 27 files (baseline 495).

### Decisions made while building
- Demo clock: saved offset capped at 10 years (`MAX_OFFSET_MS = 315360000000`), so `new Date(now + offset)` stays valid. A throwing `getItem` gives offset 0.
- Web storage fallback: after a write failure the adapter keeps writing to memory, and `load()` reads memory first, then the store inside a try/catch (option A). `onFallback` is optional and fires once.
- Time zone for `webLocalTime` tests: set in the test file through a typed `globalThis` cast, because `tsconfig.app.json` has no Node types. A guard test asserts the Helsinki offset.
- Equivalent mutants recorded: `>= 0` to `> 0` and `isSafeInteger` to `isInteger` (demo clock), `if (fellBack) return` in `fall` (web storage), `setDate` to `setTime` and `setHours` variants (week start in Helsinki).
- Plan arithmetic literal corrected: cap offset plus 1,000,000 ms is 315,361,000,000.

### Process lessons
- Empty test files fail `vitest run`. Create each test file right before its sub-step.
- `/plan-finalize` runs in a fresh session and needs the `/task-plan` output pasted in.
- A builder session wrote a decisions note into core-engine's `tasks.md`. Reverted, and the note moved to this spec's `tasks.md`. Prompts now say to write decisions only into the spec given.
- `verify.sh` always exits 0. Read the three `exit=` lines.

### Open
- One unexplained failing test in one of about eight full runs, name not captured. A six-run loop to a file is queued.
- Task 4.1 and Task 7.1 (property tests) are planned last in the batch. Ticks for Tasks 4 to 9 wait for one audit after Task 9.
- Vercel Node version should be set to 22.x to match the local machine, and the live URL checked in a private window.
- Spec 3 (theme-engine) not drafted yet. Fallback-ladder order in `scope.md` still undecided.

## 2026-11-22 (planning side, Kiro Web)
- Tasks 4 to 9 of platform-and-web-shell built, audited and ticked (608 tests).
- Task 10 (shell) and Task 11 (integration tests) built, audited and ticked (650 tests).
- Task 10.1 (W4) parked. Known limits recorded in tasks.md (tier listener throw, advance snapshot).
- Tasks 12 and 13 planned and finalized: docs/plans/task-12-13.md, 29 sub-steps.
- Decisions: tested buildWebApp factory, one shared demo clock, no jsdom, lazy localStorage.
- Process: long pasted lines lose characters; heredoc lines are kept under 100 characters.
- Next: build Tasks 12 and 13, audit, then the Task 14 manual checks.

## 2026-11-24 [Kiro IDE] — Tasks 12-13: composition root, UI shell, dev panel
- Built and committed: def07fc (web composition root `buildWebApp`, `webScheduler`, `useSnapshot`, toasts, App, DevPanel, form/format helpers; removed Vite template files). Ticks and known limits: 361c759.
- Verify now: typecheck, lint and tests all exit=0. 680 tests in 43 files (650 before, per the Nov 22 entry).
- Decided (from the 12-13 plan, docs/plans/task-12-13.md): tested `buildWebApp` factory, one shared demo clock, no jsdom, lazy localStorage.
- Known limits recorded in tasks.md: the R1.4 capabilities gate in App has no test; dev panel inputs do not resync from the snapshot; log rows keyed by index; `useSnapshot` subscribes in an effect, so a change before it shows within one second.
- Also committed: theme-engine requirements, design and tasks (bdd938c, 571942b, 1c5e6a0), asset license skeleton (690088c), notification frequency moved to future scope (21ed370).
- Not tested: React components (App, DevPanel, ToastHost) have no render tests. Only hooks, helpers and the factory are covered.
- Next: Task 14 manual checks, then theme-engine.
- Bug found by manual check 14.2: with a game running, dev panel fast-forward closed the session after the first step. Cause: the demo clock is real time plus an offset, so the first 120 s step also carried the real time since the last tick, and the engine's strict "more than 120 s" gap rule read it as a suspend.
- Fixed and committed: 6fda97a (`hold()` on the demo clock freezes the real-time part; `shell.advance` holds, runs one extra tick, runs the core steps, releases in a `finally`). Log and notes: 18d6517. `src/core` untouched.
- Regression test written first and seen failing (session count 0 instead of 1). The existing tests missed the bug because they freeze real time.
- Decided: the 1 h case asserts game minutes rounded down (60.008 raw, from the 500 ms of real time before the hold).
- Verify now: typecheck, lint and tests all exit=0. 689 tests in 43 files (680 before: +2 buildWebApp, +5 demoClock, +2 shell).
- Mutations (5, whole test files restored and checked with cmp): each failed at least one named test, none equivalent.
- Not tested: a real browser run of the fast-forward after the fix.

## 2026-11-24 (planning side, Kiro Web)

### Spec 2 (platform-and-web-shell)
- Tasks 12 and 13 built, audited and committed (680 tests). Plan: docs/plans/task-12-13.md.
- Live URL checked in a private window: the app loads, no Vercel login.
- Task 14 started. 14.1 passed (add, empty-name error, EXECUTABLE_CONFLICT, trim, remove).
- Bug found at 14.2: fast-forward closed the open session at the first step.
- Cause: demo clock is real time plus an offset, core advance steps by exactly the 120 s
  suspend limit, so real drift made the first step look like a suspend. All tests froze time.
- A verifier session traced it to one line and confirmed it before any fix was written.
- Fix: hold real time during an advance, one tick first. Regression test with a moving
  clock failed before and passes after. Five mutations, all caught. 689 tests.
- Known limit: after a real suspend the web watcher keeps the game "running"; press Stop, Start.

### Spec 3 (theme-engine) and spec 4
- Spec 3 requirements, design and tasks drafted. Pack = setting, tone, lines, per-tier look.
- Decisions: tier0 and welcomeBack pools dropped (no engine event). Edit still to apply.
- Notification frequency moved to future scope. One sound per tier, variety parked.
- Spec 4 plan: one page, glass cards over dark gradients, tier 2 moment, demo flow.

### Rules and plan
- Read the rules: the .deb is not required. Undecided until the Nov 27 checkpoint.
- Project must stay available until Jan 29, 2027. Redeemed credits expire Dec 31.
- Credits: 1,335 of 4,000 used on Nov 22. Update tomorrow.

### Open
- Task 14.2 to 14.10, Tasks 15 and 16, tag shell-v1.
- Spec 3 doc cleanup, then build. Spec 4 draft needs the character answers.
- Assets: two sounds, 20 lines, the ghost SVG. Repo goes public after the Dec 2 freeze.
## 2026-11-27 [Kiro IDE] — ghost-ui-and-glass
- Committed today: 7eb0fc8 (pin HEAD_BOX and transition wording in tests, tick Tasks 1-5, spec doc updates), 44b99e5 (titles renamed to Costume Companion in index.web.html, index.desktop.html, product.md; Task 1).
- Earlier, on Nov 26 (no log entry then): dbbd84a tokens, atmosphere, contrast and css scans (Task 2); 4896e7b coven accents pass 3:1 on the toast fill; a977fd2 glass card, ghost, favicon, stage and room card (Tasks 3-5).
- Uncommitted in the working tree: Tasks 6-9 code and tests (companionView, costumeView, runDemo, staleToasts, useTheme, six cards in src/ui/cards) and plans docs/plans/task-ghost-1-5.md and task-ghost-6-9.md. These are not reviewed or ticked.
- Decided (recorded in ghost-ui-and-glass/tasks.md, uncommitted): Q1-Q14 for Tasks 6-9, for example the stale-toast effect is wired in Task 8, the manual parts of Tasks 6-9 move to Task 13, and Task 11 must test that ToastHost applies no second cap.
- Verify now: typecheck exit=0, lint exit=0, tests exit=0. 896 passed, 5 todo, in 64 files (5 files skipped).
- Surprise: .kiro/skills/kirolog/scripts/log-stub.sh does not exist, so the commit and test counts come from git log and scripts/verify.sh instead.
- Not tested: a real browser run of the new cards. No mutation results are recorded for Tasks 6-9 yet.
- Next: review and commit Tasks 6-9, then the following ghost-ui-and-glass tasks.
- Update (evening, from git log): Tasks 6-9 committed (139f1cc cards, 57ec1fa demo game and stale toast, 7b7b365 theme wiring and costume card; ticked in 5dd0cf6). Task 10 (8159f6c, ticked d7b1840), Task 11 (d4ab84b, ticked b4b4d05), Task 12 (a4ca488, ticked c327c11). Tasks 10-13 decisions and plan: c3863e8, 731d8d6, 7c7c843 (hat-only costume, transparent room).
- b58de87 fix(ui): wider gaps, smaller centred room, text-only costume chips (D-2).
- pack-worlds spec written: b4d75f9 requirements, 60d55be design, 2e4eabe tasks.
- Verify at 18:50: typecheck exit=0, lint exit=0, tests exit=0. 951 passed in 71 files (896 this morning).
- Uncommitted: Task 13 manual checklist (A1-A12, B, C) added to ghost-ui-and-glass/tasks.md, 51 lines. Not ticked; the author ticks it by hand.
- Not tested: Task 13 manual checks (1366, 390, 360 px, keyboard, reduced motion) are not done. No mutation results are recorded here for Tasks 10-12.
- Next: run the Task 13 checklist, then start pack-worlds.

## Nov 26 (Web: planning and review)
- theme-engine finished and tagged theme-v1 (Tasks 1-13, Task 11 cut).
  Coven pack: 10+10 lines, two CC0 sounds. Live site checked, same behaviour.
- ghost-ui-and-glass: Tasks 1-5 built and audited. Tests 852 -> 896.
- Decision (option C): one static palette per pack. Only glow, ghost scale,
  the ghost and the toast change with the tier. Vignette, pattern and scrim
  are fixed tokens. Reason: users see the toast, not the app page.
- Contrast check found the shipped coven accents too dark on the toast fill.
  Accents changed to #8a63d2, #e0902e, #ff5c7a.
- Vitest blanks .css files, even with ?raw. Fixed with test.css.include in
  vite.config.ts (the builder found it by stopping on a conflict).
- Audit gaps: HEAD_BOX test now pins the literal; two licence rows corrected.
- Tasks 6-9 planned and finalized (28 sub-steps, +34 tests, target 930).
- Where Web was wrong: wrote the author name as Tsarouche (it is Tsarouchi);
  the first css include pattern missed the ?raw query; a spec note said the
  #b565a7 accent failed 3:1 (it passes at 4.44).
- Not tested: Tasks 6-9 not started. Manual checks (layout at 1366, 390,
  360 px, keyboard, reduced motion) wait for Task 13.

## Nov 27 (Web: planning and review)
- ghost-ui-and-glass: Tasks 6-9 audited and ticked; Tasks 10-12 built and accepted.
  Tests 930 -> 951 in 71 files. Task 13 checklist written (manual).
- Costume: one simple hat only (the lantern and arm were dropped after the first
  look). The Room card is now transparent glass. Hat art is a placeholder.
- collectPacks test fixed: Vite turns assets under 4 KB into data: URIs, so
  rawSvg keys are checked for membership in the assets map, not for ".svg".
- Defects from the first browser look: D-1 desktop layout became CSS multi-column
  masonry (no gaps when cards collapse); D-2 gap 24px, smaller centred room,
  text-only costume chips. Open: purple under narrowed eyes, clipped Intense edge.
- Decisions: packs differ by rim colour, backdrop and tier words, not by card CSS.
  Prism is the calm study pack. An eighth card, Wardrobe, holds the pack tiles
  (name and a rim-coloured dot, no preview). Coven loads first.
- New spec pack-worlds drafted: requirements (12), design, tasks (10).
- Where Web was wrong: said "Electron is dropped" (it is still open); a command
  with 
 broke when pasted; I guessed the purple-eyes cause (cream face holes)
  and have not confirmed it in the SVG.
- Not tested: Task 13 manual checks (A to E), Brave and Chrome, the live site
  (still the old dev panel until main is pushed). pack-worlds not yet reviewed.
## Nov 30 [Kiro IDE] — ghost-ui-and-glass: defect fixes D-6 to D-28
- Commits (8, ui and art fixes from the browser look):
  70e8fe6 (D-6, D-7 balanced columns, scroll boxes), f46f0de, 8486290, 6614446 (D-10b to D-15
  Wardrobe layout, glass controls, card finish), 608d598 (D-16 to D-19 bevel rim, switches,
  Mild first, short labels), 512e719 (hand-drawn Coven hat, Christmas hat stored, verify prints
  failures), 99d538c (D-20, D-21 Scare level card, demo footer), f7223bb (D-22 to D-28 bigger
  ghost, clearer fields and toggle, Demo game, toast space).
- Each fix commit also touched requirements.md, design.md and docs/writeup-notes.md, and added or
  changed tests in glassCss.test.ts and tierContrast.test.ts.
- Art: Coven hat redrawn as docs/art/coven-hat.svg; the old src/packs/character/coven/accessory.svg
  was removed in 512e719. Christmas hat SVGs are stored in docs/art only. asset-licenses.md updated.
- Verify today: 71 test files, 975 tests passed; typecheck and lint printed no errors.
- Went wrong: the Wardrobe/glass-control fix took three commits (f46f0de, 8486290, 6614446) with
  a near-duplicate message, so it was not right the first time.
- Not tested: manual layout checks (1366, 390, 360 px), keyboard, reduced motion, Brave and Chrome
  after these changes: n/a, no record in the repo.
- Next: Dec 1 gate (dev .deb on Linux Mint). Dec 2 night is the hard freeze.
## Dec 2 [Kiro IDE] — ghost-ui-and-glass defects, Prism sounds
- Commits since the Nov 30 entry: 2f38e1c (core: GameUpdated event and updateGame, D-29 step 1;
  engine, library and types, with unit and property tests), 07e258c (Wardrobe in column 3 only
  without the Demo card, D-32b; shell, LibraryCard, glass.css, glassCss and shell tests),
  1ba24fe (Prism tier 1 and 2 sounds stored in docs/art/sounds, CC0, pmiller),
  48b3746 (same sounds copied to src/packs/character/prism/snd, two rows in asset-licenses.md).
- Verify today (01:01): typecheck exit 0, lint exit 0, 71 test files, 1010 tests passed
  (975 in the Nov 30 entry).
- Uncommitted on disk: forms.ts, forms.test.ts, GoalsCard, LibraryCard, GlassCard, App.tsx, glass.css,
  glassCss.test.ts, rng.test.ts, ghost-ui-and-glass spec files, future-work.md, writeup-notes.md.
  Purpose of these edits: n/a, not recorded here.
- Surprise: .kiro/skills/kirolog/scripts/log-stub.sh does not exist, so the stub step was skipped.
  Facts come from git log and scripts/verify.sh instead.
- Not tested: Prism sounds played in a browser, manual layout checks (1366, 390, 360 px), keyboard,
  reduced motion, Brave and Chrome: n/a, no record in the repo.
- Next: Dec 1 gate (dev .deb on Linux Mint) has no record in git. Dec 2 night is the hard freeze.

- Later on Dec 2 (HEAD 668861e, main = origin/main): the electron branch was merged into main
  (32214fa, Linux .deb desktop app). Before it: Tasks 5 and 6 of the desktop work (6f754eb
  electron-builder config, ba45261 version 1.0.0 and README desktop section), backdrop images for
  coven, prism and xmas (d4ff92b), 25a61b7 Removed note and focus after Remove (D-35).
- UI fixes after the merge: d2f8dfd keep backdrop-filter in the production build, 7eb4d87 dark scroll
  bars, card names, mood pill (D-30, D-31), 4060590 Demo controls open by default (D-36),
  67e68f3 footer gap (D-37), 668861e Whispers heading in the toast column, footer centred (D-38).
  Each UI fix added tests in glassCss.test.ts. 6d88b45 set the freeze to Thu Dec 3 in workflow.md.
- Verify today (npm run verify, exit 0): 87 test files, 1311 tests passed (1010 in the entry above).
- Went wrong: the footer took two commits (67e68f3, then 668861e), and backdrop-filter was dropped
  by the production build until d2f8dfd.
- Not tested: n/a, no record in the repo of manual checks of the .deb on Mint after the merge,
  or of the D-36 to D-38 layouts at 1366, 390, 360 px.
- Next: .deb check on Linux Mint (Dec 1 gate, no git record), then video and write-up.
## Dec 3 [Kiro IDE] — freeze day: merges, UI polish, docs
- Commits (HEAD 166925b, main ahead of origin/main by 2): merges of stretch-game, pack-worlds,
  soft-delete and extension into integration (ac921d0, 3e0054b, 7b3a192, 029bc54); extension 0.0.6
  package (5152593); costume fly-out R19 (666a838); review fixes 1-5, 9, 10 (df45cc6); tier escalation
  rim and vignette (1e63d52); no shake on reload or resume A6 (aee5a3a); Task 13 screenshots
  (d4bd692, f59a938); game fixes (3610e07, 9350aa3, c2859d3, 2fca334); docs: README, write-up draft,
  tick tasks (166925b, e0cfa85); freeze set to Thu Dec 3 20:00 EET (d00e2df).
- Verify (20:5x EET, npm run verify): typecheck exit 0, lint exit 0, 118 test files, 1782 tests passed
  (1311 in the Dec 2 entry). Working tree clean.
- Surprise: scripts/log-stub.sh is at the repo root, not under .kiro/skills/kirolog, so it only ran
  from the root this time.
- Not tested: n/a, no record in the repo of manual checks of the .deb on Mint, or of the game and
  pack-worlds in a browser at 390 and 360 px.
- Next: bug fixes only after the freeze. Dec 4: video, write-up, submission.
## Dec 1 (Web: planning and review)
- Electron Task 4 tested on Mint: detection, sound (unlock at start),
  OS notification "Costume Companion" with the ghost icon, Show brings
  the window back, restart keeps data. zod jitless removed the eval issue.
- UI: D-29 edit a game by its name, Saved ✓ note; D-32b Wardrobe moves
  with the Demo card. syncGames bug found by the watcher test.
- Extension: built in a third Web session, tested in Kiro. Fixed silent
  reminders and wrong numbers after reload (run state restored badly).
- Prism tier sounds added (CC0, pmiller).
- Where Web was wrong: called our tier sound "Mint's ping"; proposed
  Demo in column 2 before the user's better per-target layout.
- Not tested: Saved ✓ in a browser, extension 0.0.5, the .deb.

## Dec 2 (Web: planning and review)
- Electron: Task 4 approved after real tests (detection, sound unlock,
  OS notification, Show, restart). Task 5 .deb built and installed;
  Task 6 version 1.0.0 and README. Final audit: FIX FIRST for one
  electron pointer in workflow.md; merged into main, steering fixed
  (electron-branch.md manual, freeze Thu Dec 3).
- Extension 0.0.3 to 0.0.5: silent reminders and wrong numbers after a
  reload came from run state restored badly; one status bar item with
  the user's ghost as a font glyph; "your code" in the lines.
- UI on main: Saved/Added/Removed notes with focus after Remove; names
  Companion and Playtime, mood pill; dark scroll bars; Wardrobe moves
  with the Demo card; Demo open by default; footer gap and bottom
  placement (dvh in @supports); Whispers heading in the toast column.
- Blur bug found by the game builder: the minifier keeps only the last
  backdrop-filter line, so live cards had no blur. Fixed on main.
- Assets: Prism chimes (pmiller), Xmas bells (Streetpoptunez,
  Cloud-10), all CC0; three Unsplash backdrops as WebP; Xmas hat in
  its pack. Lines for Prism, Xmas and welcome drafted by Web,
  approved by the user.
- Branches built in cloud sessions: pack-worlds (rim, backdrops,
  Prism, Xmas, welcome, swirl, glint, toasts clear on a costume
  change; main merged in), stretch-game (Ghost jump with wind
  streaks), soft-delete (started overnight). Reviewer and audits run
  overnight.
- Where Web was wrong: guessed a 1px card rim (it was 2px); gave the
  backdrop commit before the D-30/D-31 commit, so pack-worlds started
  without them; first sound copy left duplicates in docs/art/sounds;
  a pasted script broke on a "
"; feared a tooltip bug that was the
  midnight rollover.
- Not tested: the game and pack-worlds fully in a browser (Mild,
  welcome, 390 and 360 px), extension 0.0.5 in Kiro, soft-delete,
  a .deb built from main.
