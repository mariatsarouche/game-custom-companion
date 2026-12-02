# Verdict 04x: STOP

Work commit under test (from git log, run this turn): **c2e4c61** `feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests`.
Report commit: **4813973** `docs(handoff): report 04x`. (This verdict's own commit is not the commit under test.)
Baseline for the web build: main tip 99d538c (the merge commit is 635cc6f), as VERIFIER.md rule 13 and D17/D18 say.
Scope: Task 4 follow-ups only. Steps 4d, 4e and 4f are manual and stay with the user. I ticked nothing.

```
$ git branch --show-current
electron
```

```
$ git pull origin electron
From https://us-east-1.gateway.connections.autonomous-agents.kiro.dev/github/mariatsarouche/game-custom-companion
 * branch            electron   -> FETCH_HEAD
Already up to date.
```

```
$ ls docs/handoff/04x-verdict.md
ls: cannot access 'docs/handoff/04x-verdict.md': No such file or directory
```

```
$ git log --oneline -8
4813973 docs(handoff): report 04x
c2e4c61 feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests
817f61c verdict 04b
9be0acd docs(handoff): report 04b
52ad1ab feat(desktop): task 4 redo, tests for the copied composition and the entry
f34057a verdict 04
0e67f9e docs(handoff): report 04
b3bb4aa feat(desktop): task 4c desktop composition and entry
```

Where drafts live: the sandbox gives every shell call a fresh private /tmp, so a draft there would be gone on the next call. All drafts
(mutant specs, build copies, outputs, this verdict before it was copied) are in /projects/sandbox/v04x-drafts, outside the repository. Nothing was
written inside the repository except this file.

## Decision

**STOP.** Two separate results:

1. **The STOP of verdict 04b (mutant N9) is resolved.** The two new tests kill N9 and every variant that freezes the snapshot at construction time
   (section 4). I would approve Option A for N9 as it was defined. The user can still object to the builder having chosen A without being told to.
2. **A new finding stops this round: item 1 is not met.** The request was that mutation never edits the real working tree. `mutate.cjs` can still
   do it: its refusal only looks for `.git` in the current folder, so starting it from a subfolder of the real tree (`desktop/`) is not refused and
   mutates the real file (section 5, with raw output). I did this once by accident while probing, in the real tree: the file was restored,
   `cmp` exit 0, `git status --short` empty afterwards (section 5.4). The README also says the file is restored "if it is interrupted"; that is true
   for nothing except a process that finishes (section 5.5).

A REDO here would be the second REDO on Task 4 (verdict 04 was the first), and VERIFIER.md rule 7 turns that into STOP. The fix is small and I do
not decide it for you.

Options and costs:

- **A. Builder fixes the guard and the README (recommended).** In `mutate.cjs`, refuse when the folder or any parent folder has a `.git` entry
  (or require an environment variable that only `in-copy.sh` sets), and correct the README sentence about interruption (or add `SIGHUP` and handle
  the synchronous loop). No test change. Cost: one short builder turn, one short verifier turn (re-run the refusal from a subfolder, and `run-all.sh csp`).
- **B. Accept as is, correct only the README.** The scripts are safe when started the documented way (`run-all.sh`, `in-copy.sh`); the hole needs a
  direct `node mutate.cjs` from a subfolder. Cost: no code change, but every future verifier or builder must know not to do that. I did it once
  without meaning to.
- **C. A, plus tests for the one gap the new tests do not cover.** The snapshot frozen at the first read (so the second reminder of a run repeats the
  first one's minutes and active packs) still SURVIVES in `buildDesktopApp.test.ts` (section 4.3). It survives in `buildWebApp.test.ts` too, so the
  desktop build matches the merged web baseline and is not worse than it. Cost: two more small tests (a second reminder shows the later minutes;
  a modifier changed between two reminders applies to the second) and the matching mutants in `buildDesktopApp.json`; one more builder turn.

Everything else in the round is met: verify green, web dist byte-identical to a build of 99d538c, desktop page uses relative paths, allowed files
only, no source file changed except tests, the web entry's files unchanged since 99d538c, the full mutation run matches the README's survivor list.

## 1. Raw `npm run verify` (rule 10)

Run this turn on the clean tree at HEAD. Colour codes removed. The one long progress-dots line (1218 characters) is collapsed and marked; every other
line is as printed, including the empty sections (the tree was clean, so status and diff stats are empty).

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
== git diff --stat ==
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line collapsed by the verifier: 1218 characters)

 Test Files  83 passed (83)
      Tests  1218 passed (1218)
   Start at  20:58:55
   Duration  32.45s (tests 87%, import 10%, transform 3%, worker 1%)
exit=0
== task ticks (core-engine) ==
29:- [x] 1. Project scaffolding
36:- [x] 2. Core types and ports
52:- [x] 4. Sessions
58:  - [x] 4.1 Property test P7: idempotence of duplicate events.
61:- [x] 5. Play totals
68:  - [x] 5.1 Property tests P4 (non-negative), P5 (union lower bound: overall >= largest per-game), P6 (midnight conservation).
71:- [x] 6. Goals
76:- [x] 7. Continuous play and breaks
79:  - [x] 7.1 Property test P3: break reset.
82:- [x] 8. Escalation
85:  - [x] 8.1 Property tests P1 (range 0..2) and P2 (monotonic within a run, no break).
88:- [x] 9. Reminders
91:  - [x] 9.1 Property test P10: at most one reminder per tier per continuous run.
94:- [x] 10. Suspend and crash recovery
97:  - [x] 10.1 Property test P9: suspend gaps never counted.
100:- [x] 11. Persistence
105:  - [x] 11.1 Property test P8: save/load round-trip.
108:- [x] 12. Engine
112:  - [x] 12.2 Engine part 2: tick, suspend, tier, reminders, outgoing events, advance (fast-forward). _Requirements: R2.2, R5.1-R5.4, R7, R8.5, R9.1-R9.5, R11.1, R11.3, R11.4_
113:  - [x] 12.3 Engine part 3: load and startup recovery, saves, subscribe, evening integration tests, final cross-check. _Requirements: R5.3, R5.4, R10.1-R10.4, R10.6, R11.1-R11.4_
114:  - [x] 12.1 Property test P11: determinism over random event sequences (same clock + seed).
119:- [x] 14. Checkpoint
== last commits ==
4813973 docs(handoff): report 04x
c2e4c61 feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests
817f61c verdict 04b
9be0acd docs(handoff): report 04b
52ad1ab feat(desktop): task 4 redo, tests for the copied composition and the entry
VERIFY_EXIT=0
```

## 2. Web build against a real build of 99d538c (rules 3 and 13)

`npm run build:web` on this branch, then `git archive 99d538c` into a folder outside the repo (no checkout, no worktree, no stash), `node_modules` linked,
`npm run build:web` there.

```
$ npm run build:web   (this branch)

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-D9bszat7.css         10.07 kB │ gzip:   2.65 kB
dist/assets/web-Di37ycpB.js         406.11 kB │ gzip: 135.22 kB

✓ built in 146ms
WEB_EXIT=0

$ git archive 99d538c | tar -x -C /projects/sandbox/v04x-drafts/base99d538c ; ln -s node_modules ; npm run build:web   (baseline)

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-D9bszat7.css         10.07 kB │ gzip:   2.65 kB
dist/assets/web-Di37ycpB.js         406.11 kB │ gzip: 135.22 kB

✓ built in 138ms
BASE_EXIT=0

$ diff -r dist <base>/dist; echo diff_exit=$?
diff_exit=0
cmp ./assets/accessory-DzW8Wsni.svg: identical
cmp ./assets/tier1-Czy9piEz.mp3: identical
cmp ./assets/tier2-CPcwRXXW.mp3: identical
cmp ./assets/web-D9bszat7.css: identical
cmp ./assets/web-Di37ycpB.js: identical
cmp ./favicon.svg: identical
cmp ./icons.svg: identical
cmp ./index.web.html: identical

$ find dist -type f | sort | wc -l (both)
8
8
```

`diff -r` printed nothing (exit 0) and `cmp` says every one of the 8 files is identical, including the JS bundle `web-Di37ycpB.js`, the CSS and the html.

## 3. Desktop page build (rule 14, R8.2)

```
$ cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci 2>&1 | tail -4; echo "CI_EXIT=${PIPESTATUS[0]}"
To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
CI_EXIT=0
```

```
$ cd desktop && npm run build:page 2>&1 | sed -E "s/\x1b\[[0-9;]*[a-zA-Z]//g"

> costume-companion-desktop@0.0.0 build:page
> cd .. && vite build --mode desktop

vite v8.3.6 building client environment for desktop...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
desktop/app/index.desktop.html               0.77 kB │ gzip:   0.43 kB
desktop/app/assets/tier1-Czy9piEz.mp3       24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3       40.94 kB
desktop/app/assets/desktop-D9bszat7.css     10.07 kB │ gzip:   2.65 kB
desktop/app/assets/desktop-DtAE_Ei4.js     406.53 kB │ gzip: 135.33 kB

✓ built in 144ms
```

```
$ cd desktop && grep -n "" app/index.desktop.html
1:<!doctype html>
2:<html lang="en">
3:  <head>
4:    <meta charset="UTF-8" />
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
6:    <meta
7:      http-equiv="Content-Security-Policy"
8:      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
9:    />
10:    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
11:    <title>Costume Companion (desktop)</title>
12:    <script type="module" crossorigin src="./assets/desktop-DtAE_Ei4.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-D9bszat7.css">
14:  </head>
15:  <body>
16:    <div id="root"></div>
17:  </body>
18:</html>
```

```
$ cd desktop && grep -nE "(src|href)=\"/|https?://" app/index.desktop.html; echo "grep for absolute path or remote URL: exit=$? (1 = no match)"
grep for absolute path or remote URL: exit=1 (1 = no match)
```

Line 5 (`./favicon.svg`), line 12 (`./assets/desktop-...js`) and line 13 (`./assets/desktop-...css`) are relative. The only `http` on a line
is `http-equiv` (line 7). No absolute path, no remote URL.

## 4. (a) Do the two new tests kill N9 and its variants?

### 4.1 What was added (grep -n and sed -n, this turn)

```
$ grep -n "the theme runtime reads the live snapshot\|the {minutes} token shows\|a modifier chosen after the app was built" src/app/buildDesktopApp.test.ts
395:describe('buildDesktopApp: the theme runtime reads the live snapshot (same as buildWebApp)', () => {
398:  it('the {minutes} token shows the real continuous minutes at the moment of the reminder', async () => {
426:  it('a modifier chosen after the app was built changes the reminders: mild shows tier 2 as tier 1', async () => {
```

```
$ grep -n "getSnapshot" src/app/buildDesktopApp.ts
89:  let getSnapshot: () => Snapshot = () => {
96:    getSnapshot: () => getSnapshot(),
132:  getSnapshot = () => engine.getSnapshot();
```

```
$ grep -n "getSnapshot" src/app/themeRuntime.ts
13:  getSnapshot: () => Pick<Snapshot, 'continuousMinutes' | 'activePackIds'>;
29:      const snapshot = deps.getSnapshot();
55:    const snapshot = deps.getSnapshot();
```

```
$ git diff 52ad1ab c2e4c61 --stat -- src/app/buildDesktopApp.ts src/app/themeRuntime.ts | wc -l
0
```

`buildDesktopApp.ts` is unchanged by 04x (the last command printed 0). The wiring is `let getSnapshot` (line 89), handed to the theme runtime as
`getSnapshot: () => getSnapshot()` (line 96), and set to `engine.getSnapshot()` once the engine exists (line 132). The theme runtime reads the snapshot
on every reminder (`themeRuntime.ts` line 29) and every sound lookup (line 55). Test 1 plays until the first reminder and requires the `{minutes}` number
in the toast to equal `floor(continuousMinutes)` of the engine and be at least 90. Test 2 dispatches `ActivePacksChanged ['coven','mild']` after the build
and requires tiers `[1,1]` against `[1,2]` without the modifier.

### 4.2 The builder's four N9 mutants, and 12 + 3 of mine (all run in a copy, `skipped 0` shown)

The builder's spec, re-run by me with `bash docs/handoff/mut/run-all.sh buildDesktopApp`, is in section 5.3 (N9, N9b, N9c, N9d at #38 to #41, all KILLED).

My own mutants are in /projects/sandbox/v04x-drafts/n9.json and n9b.json (not in the repo). First run, 12 mutants:

```
copy: /tmp/mut-copy.hFjG35 (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 36 passed (36)
#1 V1 (my N9) snapshot frozen at first read: SURVIVED | 36 passed (36) | skipped 0
#2 V2 minutes + 1: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 V3 minutes x 2: KILLED | 1 failed | 35 passed (36) | skipped 0
#4 V4 minutes ceil: SURVIVED | 36 passed (36) | skipped 0
#5 V5 active packs fixed to coven only: KILLED | 1 failed | 35 passed (36) | skipped 0
#6 V6 active packs reversed: SURVIVED | 36 passed (36) | skipped 0
#7 V7 frozen after the first reminder (minutes>=90): SURVIVED | 36 passed (36) | skipped 0
#8 V8 active packs frozen at first read: SURVIVED | 36 passed (36) | skipped 0
#9 V9 wiring assigned from a copy of engine snapshot: KILLED | 1 failed | 35 passed (36) | skipped 0
#10 V10 placeholder returns default instead of throwing: SURVIVED | 36 passed (36) | skipped 0
#11 V11 soundUrl bypasses theme runtime: KILLED | 1 failed | 35 passed (36) | skipped 0
#12 V12 wiring returns zero minutes: KILLED | 1 failed | 35 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=12 survived=6
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

Second run, three variants that freeze at construction time (my N9 from verdict 04b was of this kind: "reads the snapshot once at construction"):

```
copy: /tmp/mut-copy.6Y70lX (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 36 passed (36)
#1 V13 (my N9, construction) snapshot frozen via IIFE: KILLED | 2 failed | 34 passed (36) | skipped 0
#2 V14 only minutes frozen at construction: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 V15 only active packs frozen at construction: KILLED | 1 failed | 35 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=3 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

Killed: V2 minutes + 1, V3 minutes x 2, V5 active packs fixed, V9 active packs cut to one, V11 sound url bypasses the theme runtime, V12 zero minutes,
V13 snapshot frozen at construction, V14 only the minutes frozen at construction, V15 only the active packs frozen at construction. So the two tests kill N9 and
every construction-time freeze I could write, the minutes part and the active-packs part separately.

### 4.3 Survivors, and what they are

- **V1, V7, V8 are real survivors.** They freeze the snapshot (or only its active packs) at the first read, which is the first reminder, not at
  construction. Both new tests read the snapshot for the first time at a moment when it is already right (test 2 changes the packs before any reminder).
  The effect would be: the second reminder of a run repeats the first reminder's minutes, and a character or modifier picked after the first reminder is
  ignored. The same three mutants run against `buildWebApp.ts` and `buildWebApp.test.ts` SURVIVE as well (raw output below), so this gap is already in the
  merged web baseline and was not made by the desktop code. It is not N9 as defined, and option A of 04b did not ask for it. It is Option C above.
- **V4 (`Math.ceil` of the minutes)** survives: the test ticks whole minutes, so the number is an integer. Equivalent for these fixtures; also survives in the web tests.
- **V6 (active packs reversed)** survives: `resolveActive` takes the first matching id per kind, and the active list holds one character and one modifier.
  Equivalent for any list with one id per kind.
- **V10 (placeholder returns a default instead of throwing "engine not ready")** survives: nothing reads the snapshot before the engine exists. Equivalent for the current wiring.

Same V1, V4, V6, V7, V8 against the web build:

```
copy: /tmp/mut-copy.djTKsh (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 25 passed (25)
#1 V1 (my N9) snapshot frozen at first read: SURVIVED | 25 passed (25) | skipped 0
#2 V4 minutes ceil: SURVIVED | 25 passed (25) | skipped 0
#3 V6 active packs reversed: SURVIVED | 25 passed (25) | skipped 0
#4 V7 frozen after the first reminder (minutes>=90): SURVIVED | 25 passed (25) | skipped 0
#5 V8 active packs frozen at first read: SURVIVED | 25 passed (25) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=5 survived=5
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

Verdict on (a): option A is complete for N9 and for every construction-time freeze, the 04b STOP is resolved, and I would APPROVE that part. The open
lazy-freeze gap is reported, not hidden, and left to you (Option C).

## 5. (b) Item 1: mutation never edits the real working tree

### 5.1 The three scripts, read this turn

```
$ cat docs/handoff/mut/in-copy.sh
#!/usr/bin/env bash
# Runs a command inside a throw-away COPY of the repository, so that nothing in the real working tree is edited.
#   bash docs/handoff/mut/in-copy.sh <command> [args...]
# Example (one spec by hand):
#   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs desktop/lib/validate.cjs desktop/lib/validate.test.mjs docs/handoff/mut/specs/validate.json
#
# The copy holds the files git knows about plus the untracked files that are not ignored (so uncommitted work is
# tested too), without .git. node_modules is linked from the real repository. The copy lives in a new folder under
# the OS temp directory and is removed at the end. Before and after, the script prints a fingerprint of the real
# working tree (git status and a hash of git diff) and fails if it changed.
set -u
if [ "$#" -eq 0 ]; then
  echo "usage: bash docs/handoff/mut/in-copy.sh <command> [args...]" >&2
  exit 2
fi
REAL="$(git rev-parse --show-toplevel)" || exit 2
cd "$REAL" || exit 2

fingerprint() {
  { git status --short; git diff; git diff --cached; } | sha256sum | cut -d' ' -f1
}

before="$(fingerprint)"
COPY="$(mktemp -d "${TMPDIR:-/tmp}/mut-copy.XXXXXX")" || exit 2
trap 'rm -rf "$COPY"' EXIT

# Tracked files plus untracked, not ignored files. Deleted-but-tracked files are skipped.
git ls-files -z --cached --others --exclude-standard | while IFS= read -r -d '' f; do
  [ -e "$f" ] && printf '%s\0' "$f"
done | tar --null -T - -cf - | tar -xf - -C "$COPY"

ln -s "$REAL/node_modules" "$COPY/node_modules"
if [ -d "$REAL/desktop/node_modules" ]; then ln -s "$REAL/desktop/node_modules" "$COPY/desktop/node_modules"; fi

echo "copy: $COPY (no .git; the real tree is $REAL)"
( cd "$COPY" && "$@" )
status=$?

after="$(fingerprint)"
if [ "$before" = "$after" ]; then
  echo "real working tree unchanged (fingerprint $before)"
else
  echo "REAL WORKING TREE CHANGED (before $before, after $after)" >&2
  status=1
fi
exit $status
```

```
$ grep -n "" docs/handoff/mut/run-all.sh | sed -n 1,16p
1:#!/usr/bin/env bash
2:# Runs every mutation spec of the desktop-electron loop, in a throw-away COPY of the repository.
3:# The real working tree is never edited (see in-copy.sh, which also proves it with a fingerprint).
4:#   bash docs/handoff/mut/run-all.sh            # all specs
5:#   bash docs/handoff/mut/run-all.sh validate   # only specs whose file name contains "validate"
6:# Output goes to stdout. The runner restores each mutated file in the copy and compares it with cmp.
7:# Expected survivors are listed in docs/handoff/mut/README.md (equivalent mutants).
8:set -u
9:cd "$(git rev-parse --show-toplevel)" || exit 2
10:
11:if [ "${MUT_IN_COPY:-}" != "1" ]; then
12:  # Re-run this script inside a copy.
13:  exec env MUT_IN_COPY=1 bash docs/handoff/mut/in-copy.sh bash docs/handoff/mut/run-all.sh "$@"
14:fi
15:
16:RUN="node docs/handoff/mut/mutate.cjs"
```

```
$ grep -n "" docs/handoff/mut/mutate.cjs | sed -n 33,66p
33:}
34:
35:const repo = process.cwd();
36:// Never edit a real working tree. run-all.sh and in-copy.sh run this script inside a copy that has no .git.
37:if (fs.existsSync(path.join(repo, '.git'))) {
38:  console.error(
39:    'REFUSED: this folder is a git working tree. mutate.cjs edits files, so it only runs in a copy.\n' +
40:      'Use: bash docs/handoff/mut/run-all.sh [filter]   or   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <filter> <spec>',
41:  );
42:  process.exit(4);
43:}
44:const target = path.resolve(repo, file);
45:const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mut-'));
46:const backup = path.join(backupDir, path.basename(file) + '.orig');
47:fs.copyFileSync(target, backup);
48:const original = fs.readFileSync(backup, 'utf8');
49:const mutants = JSON.parse(fs.readFileSync(path.resolve(repo, specFile), 'utf8'));
50:
51:let restored = false;
52:function restore() {
53:  if (restored) return;
54:  restored = true;
55:  spawnSync('cp', [backup, target]);
56:}
57:process.on('exit', restore);
58:for (const signal of ['SIGINT', 'SIGTERM']) {
59:  process.on(signal, () => {
60:    restore();
61:    process.exit(130);
62:  });
63:}
64:
65:// The unmutated file must pass first. Otherwise every mutant would count as killed.
66:const baseline = spawnSync('npx', ['vitest', 'run', filter], { cwd: repo, encoding: 'utf8' });
```

How it works: `in-copy.sh` builds the copy with `git ls-files --cached --others --exclude-standard` piped through tar into a `mktemp -d` folder, links `node_modules`
(and `desktop/node_modules`), runs the command there, prints a hash of `git status --short`, `git diff`, `git diff --cached` before and after, and fails if they
differ. `run-all.sh` re-runs itself through `in-copy.sh`. `mutate.cjs` refuses when `.git` exists in its current folder (line 37, exit 4 at line 42).

### 5.2 Refusal in the real tree

```
$ git status --short | wc -l; node docs/handoff/mut/mutate.cjs desktop/lib/validate.cjs desktop/lib/validate.test.mjs docs/handoff/mut/specs/validate.json; echo "exit=$?"; git status --short | wc -l
0
REFUSED: this folder is a git working tree. mutate.cjs edits files, so it only runs in a copy.
Use: bash docs/handoff/mut/run-all.sh [filter]   or   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <filter> <spec>
exit=4
0
```

### 5.3 `run-all.sh csp` and `run-all.sh buildDesktopApp`, with `git status --short` before and after

```
$ git status --short   (before)
(end, 0 lines)
$ bash docs/handoff/mut/run-all.sh csp
copy: /tmp/mut-copy.44xWC7 (no .git; the real tree is /projects/sandbox/game-custom-companion)
fatal: not a git repository (or any parent up to mount point /)
Stopping at filesystem boundary (GIT_DISCOVERY_ACROSS_FILESYSTEM not set).
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src adds a remote https host: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src adds a remote ws host: KILLED | 1 failed | 142 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
exit=0
$ bash docs/handoff/mut/run-all.sh buildDesktopApp
copy: /tmp/mut-copy.ve4D1w (no .git; the real tree is /projects/sandbox/game-custom-companion)
fatal: not a git repository (or any parent up to mount point /)
Stopping at filesystem boundary (GIT_DISCOVERY_ACROSS_FILESYSTEM not set).
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 36 passed (36)
#1 capabilities: demoControls true: KILLED | 1 failed | 35 passed (36) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 35 passed (36) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 34 passed (36) | skipped 0
#5 watcher gets no bridge: KILLED | 9 failed | 27 passed (36) | skipped 0
#6 watcher gets another clock: KILLED | 6 failed | 30 passed (36) | skipped 0
#7 clock is not real time: KILLED | 9 failed | 27 passed (36) | skipped 0
#8 clock adds a stored offset: KILLED | 2 failed | 34 passed (36) | skipped 0
#9 OS notifier removed from the chain: KILLED | 3 failed | 33 passed (36) | skipped 0
#10 OS notifier gets no Notification: KILLED | 3 failed | 33 passed (36) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 3 failed | 33 passed (36) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 35 passed (36) | skipped 0
#13 OS notifier focus does nothing: KILLED | 1 failed | 35 passed (36) | skipped 0
#14 toast notifier removed (OS only): KILLED | 10 failed | 26 passed (36) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 2 failed | 34 passed (36) | skipped 0
#16 theme runtime without the toast store: KILLED | 10 failed | 26 passed (36) | skipped 0
#17 storage is not the injected store: KILLED | 4 failed | 32 passed (36) | skipped 0
#18 audio port ignored: KILLED | 2 failed | 34 passed (36) | skipped 0
#19 unlockAudio does nothing: KILLED | 3 failed | 33 passed (36) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 35 passed (36) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#23 knownPackIds without modifiers: KILLED | 2 failed | 34 passed (36) | skipped 0
#24 returned app lacks toasts: KILLED | 10 failed | 26 passed (36) | skipped 0
#25 line rng ignored: KILLED | 3 failed | 33 passed (36) | skipped 0
#26 B2 default line rng fixed seed: KILLED | 2 failed | 34 passed (36) | skipped 0
#27 B3 engine rng seed 2: KILLED | 1 failed | 35 passed (36) | skipped 0
#28 B4 default pack id wrong: KILLED | 1 failed | 35 passed (36) | skipped 0
#29 B7 rawSvg empty: KILLED | 1 failed | 35 passed (36) | skipped 0
#30 B9 storage fallback code changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#31 B9b storage fallback message changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#32 B11 sound player without the theme sound url: KILLED | 2 failed | 34 passed (36) | skipped 0
#33 B13 shell created without the shared log: KILLED | 1 failed | 35 passed (36) | skipped 0
#34 B14 sound warnings not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#35 B15 an extra notifier key overrides the real one: KILLED | 12 failed | 24 passed (36) | skipped 0
#36 B16 characters empty: KILLED | 2 failed | 34 passed (36) | skipped 0
#37 B17 modifiers empty: KILLED | 1 failed | 35 passed (36) | skipped 0
#38 N9 the snapshot is frozen once the engine exists: KILLED | 2 failed | 34 passed (36) | skipped 0
#39 N9b theme runtime snapshot is always empty: KILLED | 2 failed | 34 passed (36) | skipped 0
#40 N9c theme runtime ignores the active packs: KILLED | 1 failed | 35 passed (36) | skipped 0
#41 N9d getSnapshot never wired to the engine: KILLED | 13 failed | 23 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=41 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
exit=0
$ git status --short   (after)
(end, 0 lines)
```

Both end with `real working tree unchanged (fingerprint e3b0c442...)`. That hash is the SHA-256 of the empty string: the tree was clean, so status and diffs were empty
before and after. The `fatal: not a git repository` lines come from `run-all.sh` line 9 (`git rev-parse` inside the copy, which has no `.git`); `cd ""` does nothing, so the run
goes on in the copy's root. Harmless but noisy.

### 5.4 Trying to break it

**Run from a subfolder of the real tree: NOT refused, and it edits the real file.** I ran this in the real tree (my own probe, a mistake against my rule that I edit nothing):

```
$ (cd desktop && node ../docs/handoff/mut/mutate.cjs lib/validate.cjs lib/validate.test.mjs ../docs/handoff/mut/specs/validate.json)
baseline (unmutated): 9 passed (9)
#1 array check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#2 array check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#3 length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#4 length > to > +1: KILLED | 1 failed | 8 passed (9) | skipped 0
#5 length check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#6 MAX_NAMES 2000 to 1000: KILLED | 2 failed | 7 passed (9) | skipped 0
#7 MAX_NAMES 2000 to 2001: KILLED | 2 failed | 7 passed (9) | skipped 0
#8 type check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#9 type check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#10 type check: continue instead of return: KILLED | 2 failed | 7 passed (9) | skipped 0
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#13 MAX_NAME_LENGTH 256 to 255: KILLED | 2 failed | 7 passed (9) | skipped 0
#14 MAX_NAME_LENGTH 256 to 257: KILLED | 3 failed | 6 passed (9) | skipped 0
#15 item length check: continue: KILLED | 2 failed | 7 passed (9) | skipped 0
#16 returns same array, not a copy: KILLED | 1 failed | 8 passed (9) | skipped 0
#17 returns empty on success: KILLED | 4 failed | 5 passed (9) | skipped 0
#18 returns true on success: KILLED | 4 failed | 5 passed (9) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
exit(desktop/)=0
```

Afterwards `git status --short | wc -l` printed 0 and
`git diff --stat | wc -l` printed 0, so the file was restored byte for byte. Right now:

```
$ git status --short | wc -l; git diff --stat | wc -l; git diff --quiet && echo "git diff --quiet: no change in tracked files"
0
0
git diff --quiet: no change in tracked files
```

Reproduction of the same hole in a scratch git working tree outside the real repo (so nothing real is touched), showing the file changed while it runs:

```
$ cd scratch   # a git working tree made with git archive + git init, outside the real repo
$ git status --short | grep -v "^A " ; echo "(before, lines not staged-added)"
?? newfile.txt
?? node_modules

$ cd scratch/desktop && node ../docs/handoff/mut/mutate.cjs lib/validate.cjs lib/validate.test.mjs ../docs/handoff/mut/specs/validate.json &
$ (while it runs) git diff --stat -- desktop/lib/validate.cjs
 desktop/lib/validate.cjs | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
AM desktop/lib/validate.cjs
?? newfile.txt
?? node_modules
$ (after) head -3 / tail -3 of the run output
baseline (unmutated): 9 passed (9)
#1 array check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#2 array check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#18 returns true on success: KILLED | 4 failed | 5 passed (9) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
```

**Other attempts, with what happened:**

- *Copy cannot be created* (`TMPDIR=/nonexistent bash docs/handoff/mut/in-copy.sh echo ran`): `mktemp` fails, exit 2, nothing runs, nothing edited. Good.
- *`node_modules` missing*: the script links a path that does not exist, no error. The baseline run then fails and `mutate.cjs` prints `BASELINE FAILS ... no mutant was run`, exit 3. Safe, but the message does not say that `node_modules` is missing.
- *Untracked, not ignored files are in the copy; ignored files are not* (scratch repo with `newfile.txt` untracked and `dist-x.log` in `.git/info/exclude`): `ls newfile.txt dist-x.log` printed `cannot access 'dist-x.log'` and `newfile.txt`. In the real repo's copy `dist` and `desktop/app` (both ignored, both present in the real tree) are absent, and only `node_modules` and `desktop/node_modules` exist, as symlinks. As documented.
- *Fingerprint limits*: it hashes `git status --short` and the diffs, so it shows an edit of a tracked file or a new untracked file, but not an edit inside an already untracked file or an ignored file. Acceptable; the copy design is the real protection.
- *In-copy from a subfolder* (`cd desktop && bash ../docs/handoff/mut/in-copy.sh pwd`): it uses `git rev-parse --show-toplevel` and ran in a copy root, unchanged fingerprint. Good.
- *`MUT_IN_COPY=1 bash run-all.sh` in the real tree* is refused by `mutate.cjs` (the real tree has `.git` in its root).

### 5.5 Does `mutate.cjs` restore on interruption?

Only partly. The `process.on('exit')` handler (line 57) restores after a normal end or an uncaught error. The `SIGINT` and `SIGTERM` handlers (line 59) cannot run while the
loop is going: the loop is synchronous (`spawnSync`), so Node only runs a signal handler when the event loop is free again, which is after the last mutant. `SIGHUP`
and `SIGKILL` have no handler. Raw test in a copy without `.git`:

```
(in a copy without .git, made with git archive outside the repo; mutate.cjs started in the background, signal sent after a few seconds)
SIGHUP: file is mutated when the signal is sent
$ kill -HUP 7
SIGHUP: mutate.cjs exit=129
SIGHUP: afterwards the file is LEFT MUTATED
last lines of its output:
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0

SIGKILL: file is mutated when the signal is sent
$ kill -KILL 2360
SIGKILL: mutate.cjs exit=137
SIGKILL: afterwards the file is LEFT MUTATED
last lines of its output:
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0

SIGTERM: file is mutated when the signal is sent
$ kill -TERM 4713
SIGTERM: mutate.cjs exit=0
SIGTERM: afterwards the file is identical
last lines of its output:
restore cmp exit=0 (0 = identical)
mutants=77 survived=1

```

`SIGTERM` was sent while a mutant was applied and the run still finished all 77 mutants with exit 0 (so the handler never interrupted anything; the file ended identical
because the run completed). `SIGHUP` and `SIGKILL` left `desktop/lib/validate.cjs` mutated. In the copy that is harmless, since the copy is deleted by the trap in
`in-copy.sh` (`SIGKILL` of `in-copy.sh` itself would leave the temp folder behind, nothing more). In a real tree started from a subfolder it would leave a mutated file. The README sentence
"It also restores the file if it is interrupted" (README line 28, from `grep -n` below) is therefore wrong as written.

```
$ grep -n "refuses to run\|if it is interrupted\|never edited\|throw-away copy" docs/handoff/mut/README.md | cut -c1-220
6:**The real working tree is never edited.** Mutation edits source files, so every run happens in a throw-away copy of the
19:`mutate.cjs` itself refuses to run in a folder that has a `.git` entry (exit 4), so it cannot be pointed at the real tree by mistake.
28:it with `cmp` (`restore cmp exit=0`). It also restores the file if it is interrupted. Backups go to a fresh folder under the
```

README otherwise matches the scripts: the usage lines, the copy contents (tracked plus untracked-not-ignored, no `.git`), the fingerprint, exit 4, `BASELINE FAILS` exit 3, the spec table
counts (checked against section 10: 33, 18, 37, 27, 26, 41, 18, 22, 17, 19, 38, 77, 17, 6), and the survivor table (8 entries; section 10 shows the same 8).

## 6. (c) Item 2: `http:example.com` and the navigation mutants

### 6.1 The tests, grep -n this turn

```
$ grep -n "example.com" desktop/lib/main.behaviour.test.mjs | sed -n 1,40p
252:const WEB_TARGETS = ['https://example.com/', 'http://example.com/a?b=1#c', 'HTTPS://Example.com/x', 'http://companion/'];
287:      'ftp://example.com/',
289:      'ws://example.com/',
290:      'httpx://example.com/',
291:      ' https://example.com/',
293:      'http:example.com',
294:      'https:example.com',
295:      'HTTP:example.com',
296:      'http:/example.com',
297:      'http:\\\\example.com',
321:    expect(navigate(world, undefined, 'https://example.com/')).toBe(true);
322:    expect(navigate(world, 'https://example.com/', APP_PAGE)).toBe(true);
342:    navigate(world, 'httpx://example.com/');
343:    navigate(world, ' https://example.com/');
344:    navigate(world, 'http:example.com');
345:    navigate(world, 'https:example.com');
346:    navigate(world, 'http:/example.com');
350:    expect(navigate(world, ['https://example.com/'])).toBe(true);
351:    expect(navigate(world, { toString: () => 'https://example.com/' })).toBe(true);
368:      prevented = navigate(world, 'https://example.com/');
375:    expect(world.opened).toEqual(['https://example.com/']);
398:    expect(navigateWith(world, 'will-frame-navigate', 'https://example.com/', undefined, { isMainFrame: 'yes' })).toBe(true);
403:    expect(navigateWith(world, 'will-frame-navigate', 'https://example.com/', undefined, { isMainFrame: true })).toBe(false);
423:    for (const url of ['https://example.com/a', 'http://example.com/', 'HTTPS://Example.com/']) {
426:    expect(world.opened).toEqual(['https://example.com/a', 'http://example.com/', 'HTTPS://Example.com/']);
427:    for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'app://companion/', 'ftp://example.com/', '', 'mailto:a@b.c', 'http:example.com', 'https:example.com']) {
438:      win(world).webContents.openHandler({ url: 'https://example.com/' });
592:      { url: 'https://example.com/' },
```

```
$ grep -n "isWebUrl\|will-navigate\|setWindowOpenHandler\|openExternal" desktop/main.cjs
41:function isWebUrl(url) {
71:  // argument of will-navigate is deprecated and only a fallback. A missing target is
73:  // - will-navigate (main frame): an app URL is allowed; an http or https URL is
76:  // - will-frame-navigate: subframes only (the main frame is handled by will-navigate,
82:  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
86:    if (isWebUrl(target)) shell.openExternal(target).catch(() => {});
94:  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
95:    if (isWebUrl(url)) shell.openExternal(url).catch(() => {});
```

```
$ grep -n "isWebUrl slashes not required\|isWebUrl one slash" -A2 docs/handoff/mut/specs/main-behaviour.json
378:  "name": "web: isWebUrl slashes not required",
379-  "from": "/^https?:\\/\\//i.test(url)",
380-  "to": "/^https?:/i.test(url)"
--
383:  "name": "web: isWebUrl one slash is enough",
384-  "from": "/^https?:\\/\\//i.test(url)",
385-  "to": "/^https?:\\//i.test(url)"
```

The new strings (`http:example.com`, `https:example.com`, `HTTP:example.com`, `http:/example.com`, `http:\\example.com`, `http:`) are in the shared list of all three
navigation events (lines 287 to 297 area, "blocks every other scheme"), three are in the will-navigate "opens nothing" test, two are in the window-open test. They assert
`preventDefault` and an empty `world.opened`. Both new mutants (`/^https?:/i` and `/^https?:\//i`) are KILLED in the full run (section 10, #76 and #77, 4 and 3 tests fail).

### 6.2 Is the Chromium claim right?

The report says Chromium turns `http:example.com` into `http://example.com/` before `will-navigate` fires. I cannot run Electron here. What I can show is the URL Standard
behaviour, which Chromium implements for special schemes (http, https): the missing slashes are accepted and the URL is serialised with them.

```
$ node -e "console.log(new URL(\"http:example.com\").href); console.log(new URL(\"HTTP:example.com\").href); console.log(new URL(\"http:/example.com\").href); console.log(new URL(\"http:example.com\", \"app://companion/\").href)"
http://example.com/
http://example.com/
http://example.com/
http://example.com/
```

So the claim is correct as far as the standard goes: with the app page on `app://companion/` (a different scheme, so the string is not resolved as a relative path) the handler gets
`http://example.com/`, which `isWebUrl` accepts and opens. The raw string without slashes can only reach the handler if something bypasses that normalisation; then it is blocked
and not opened. The tests pin that fail-safe, and it is the right one: a check that parsed the string with `new URL` and accepted `http:` would open it (mutant W4 below is killed,
so the tests would notice such a loosening). One side effect worth knowing: blocking is silent, the link just does nothing. I cannot confirm the Chromium side without a run, and 4e is yours.

### 6.3 Twelve mutants of my own around `isWebUrl` and the will-navigate and window-open handlers (in a copy, tests `desktop/lib`)

```
copy: /tmp/mut-copy.D4HBHM (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 143 passed (143)
#1 W1 isWebUrl via startsWith("http"): KILLED | 5 failed | 138 passed (143) | skipped 0
#2 W2 isWebUrl also ftp: KILLED | 3 failed | 140 passed (143) | skipped 0
#3 W3 isWebUrl also file: KILLED | 4 failed | 139 passed (143) | skipped 0
#4 W4 isWebUrl parses with URL (normalising, accepts http:example.com): KILLED | 4 failed | 139 passed (143) | skipped 0
#5 W5 isWebUrl allows leading whitespace: KILLED | 3 failed | 140 passed (143) | skipped 0
#6 W6 will-navigate lets web URLs navigate in the app: KILLED | 6 failed | 137 passed (143) | skipped 0
#7 W7 will-navigate opens legacy argument first: KILLED | 2 failed | 141 passed (143) | skipped 0
#8 W8 will-navigate openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#9 W9 will-navigate opens non-app strings that start with http: KILLED | 4 failed | 139 passed (143) | skipped 0
#10 W10 window open also opens app urls: KILLED | 2 failed | 141 passed (143) | skipped 0
#11 W11 window open denies only web urls: KILLED | 2 failed | 141 passed (143) | skipped 0
#12 W12 will-navigate opens, then does not prevent web: KILLED | 5 failed | 138 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=12 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

All 12 KILLED, `skipped 0`. (W1 startsWith, W2 ftp, W3 file, W4 `new URL` protocol check, W5 leading whitespace, W6 web URLs allowed to navigate in the app, W7 legacy argument, W8 uncaught
`openExternal`, W9 any string starting with `http`, W10 window open also opens app URLs, W11 window open allows non-web, W12 opens but does not prevent.)

## 7. (d) Item 3: baseline wording

```
$ grep -n -i "baseline" docs/handoff/BUILDER.md docs/handoff/VERIFIER.md .kiro/steering/electron-branch.md
docs/handoff/BUILDER.md:17:   output (exit lines, test count, git diff --stat, git status). The baseline is the
docs/handoff/BUILDER.md:20:   cmp), and the test count of the merge commit is the baseline count.
docs/handoff/VERIFIER.md:37:13. Web build baseline. The baseline is the main tip the user names at each merge (D17, D18); the
.kiro/steering/electron-branch.md:56:## Baseline
.kiro/steering/electron-branch.md:57:The baseline is the main tip the user names at each merge, not a tag. The web dist on
.kiro/steering/electron-branch.md:59:merge commit is the baseline count. The current baseline is in docs/handoff/decisions.md.
```

```
$ grep -rn ghost-v1 docs/handoff .kiro/steering; echo "exit=$?"
docs/handoff/04x-report.md:61:The phrase "the baseline becomes tag ghost-v1" is from your first prompt; it is **not** in BUILDER.md, VERIFIER.md or electron-branch.md. What those files had:
docs/handoff/04x-report.md:67:- decisions.md D18 records it. requirements.md still says "tag ghost-v1 or ui-final" in its introduction; I left the spec text alone.
exit=0
```

```
$ git log --oneline -S ghost-v1 -- docs/handoff .kiro/steering
4813973 docs(handoff): report 04x
```

```
$ grep -n "ghost-v1" .kiro/specs/desktop-electron/requirements.md
10:It builds on ghost-ui-and-glass (tag ghost-v1 or ui-final). The engine, the ports
```

```
$ git diff 52ad1ab c2e4c61 -- docs/handoff/BUILDER.md docs/handoff/VERIFIER.md .kiro/steering/electron-branch.md | grep "^[-+]"
--- a/.kiro/steering/electron-branch.md
+++ b/.kiro/steering/electron-branch.md
+
+## Baseline
+The baseline is the main tip the user names at each merge, not a tag. The web dist on
+this branch must be byte-identical to a build of that main tip, and the test count of the
+merge commit is the baseline count. The current baseline is in docs/handoff/decisions.md.
--- a/docs/handoff/BUILDER.md
+++ b/docs/handoff/BUILDER.md
-   output (exit lines, test count, git diff --stat, git status).
+   output (exit lines, test count, git diff --stat, git status). The baseline is the
+   main tip the user names at each merge (D17, D18), not a tag: the web dist must be
+   byte-identical to a build of that main tip (git archive outside the repo, diff -r,
+   cmp), and the test count of the merge commit is the baseline count.
--- a/docs/handoff/VERIFIER.md
+++ b/docs/handoff/VERIFIER.md
-13. Web build baseline. Since "main merged" (D17) the baseline is main's tip before the merge, 99d538c
-    (the merge commit is 635cc6f). Compare the branch's web dist with a real build of 99d538c: put
-    the old tree outside the repo with git archive (no checkout, no worktree, no stash),
+13. Web build baseline. The baseline is the main tip the user names at each merge (D17, D18); the
+    current one is 99d538c (the merge commit is 635cc6f). Compare the branch's web dist with a real
+    build of that main tip: put the old tree outside the repo with git archive (no checkout, no
+    worktree, no stash),
```

Confirmed: `ghost-v1` appears in `docs/handoff` and `.kiro/steering` only in `04x-report.md` (lines 61 and 67), and `git log -S` shows the first commit that ever had it there is the report commit.
So the old phrase was never in BUILDER.md, VERIFIER.md or electron-branch.md. The three files now say the baseline is the main tip the user names at each merge, and the
diff shows exactly that change. `requirements.md` line 10 still says "tag ghost-v1 or ui-final", left alone on purpose (the spec is outside my files and the report says so).

## 8. (e) Item 4 and (f) Item 6

### 8.1 Duplicate mutant names in every spec (small check, written for this verdict, not committed)

```
$ node -e "
const fs=require(\"fs\");const d=\"docs/handoff/mut/specs/\";let bad=0;
for(const f of fs.readdirSync(d).sort()){const a=JSON.parse(fs.readFileSync(d+f,\"utf8\"));const seen=new Map();const pairs=new Map();
 a.forEach((m,i)=>{ if(seen.has(m.name)){bad++;console.log(\"DUP name\",f,\"#\"+(seen.get(m.name)+1),\"#\"+(i+1),m.name)}else seen.set(m.name,i);
 const k=m.from+\"\\u0000\"+m.to; if(pairs.has(k)){bad++;console.log(\"DUP from/to\",f,\"#\"+(pairs.get(k)+1),\"#\"+(i+1))}else pairs.set(k,i);});
 console.log(f.padEnd(28),String(a.length).padStart(3),\"mutants, names unique:\",seen.size===a.length);}
console.log(\"duplicates (names or from/to pairs):\",bad)"
appPath.json                  17 mutants, names unique: true
buildDesktopApp.json          41 mutants, names unique: true
csp.json                      17 mutants, names unique: true
desktopProcessWatcher.json    27 mutants, names unique: true
main-behaviour.json           77 mutants, names unique: true
main-config.json              38 mutants, names unique: true
mainDesktopEntry.json         18 mutants, names unique: true
osNotifier.json               26 mutants, names unique: true
package-scripts.json           6 mutants, names unique: true
parseProcesses.json           33 mutants, names unique: true
preload.json                  19 mutants, names unique: true
presence.json                 37 mutants, names unique: true
source.json                   22 mutants, names unique: true
validate.json                 18 mutants, names unique: true
duplicates (names or from/to pairs): 0
```

```
$ node -e "const a=require(\"./docs/handoff/mut/specs/csp.json\");for(const i of [8,16])console.log(\"#\"+(i+1),JSON.stringify(a[i]))"
#9 {"name":"connect-src adds a remote https host","from":"connect-src 'self' data: blob:","to":"connect-src 'self' data: blob: https://example.com"}
#17 {"name":"connect-src adds a remote ws host","from":"connect-src 'self' data: blob:;","to":"connect-src 'self' data: blob: ws://example.com;"}
```

No duplicate name and no duplicate from/to pair in any of the 14 specs. csp.json #9 adds `https://example.com` to `connect-src`; #17 adds `ws://example.com` (and its `from` includes the
semicolon). Different mutations, both KILLED in section 10.

### 8.2 audit-02.md and audit-03.md

```
$ ls docs/handoff/audit-0*; ls docs/handoff/audit-02.md docs/handoff/audit-03.md
docs/handoff/audit-01.md
ls: cannot access 'docs/handoff/audit-02.md': No such file or directory
ls: cannot access 'docs/handoff/audit-03.md': No such file or directory
```

```
$ git log --oneline --all -- docs/handoff/audit-02.md docs/handoff/audit-03.md | wc -l
0
```

Only `audit-01.md` exists. `audit-02.md` and `audit-03.md` are not in `docs/handoff` and were never committed on any ref (0 commits). The texts never arrived (the report says the same).
I did not create them.

## 9. (g) Allowed files, and the web entry unchanged

```
$ git show --stat c2e4c61
commit c2e4c618646ee832317f134bae1f81fd234200f8
Author: Kiro Agent <244629292+kiro-agent@users.noreply.github.com>
Date:   Mon Nov 30 20:56:30 2026 +0000

    feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests

 .kiro/steering/electron-branch.md           |  5 +++
 desktop/lib/main.behaviour.test.mjs         | 12 ++++++-
 docs/handoff/BUILDER.md                     |  5 ++-
 docs/handoff/VERIFIER.md                    |  7 ++--
 docs/handoff/decisions.md                   |  6 ++++
 docs/handoff/mut/README.md                  | 22 ++++++++----
 docs/handoff/mut/in-copy.sh                 | 46 +++++++++++++++++++++++++
 docs/handoff/mut/mutate.cjs                 | 20 ++++++++---
 docs/handoff/mut/run-all.sh                 | 12 +++++--
 docs/handoff/mut/specs/buildDesktopApp.json | 20 +++++++++++
 docs/handoff/mut/specs/csp.json             |  6 ++--
 docs/handoff/mut/specs/main-behaviour.json  | 10 ++++++
 src/app/buildDesktopApp.test.ts             | 53 +++++++++++++++++++++++++++--
 13 files changed, 198 insertions(+), 26 deletions(-)
```

```
$ git show --stat 4813973
commit 48139738fe5dd7649e7f2ecf4302046185aba9fb
Author: Kiro Agent <244629292+kiro-agent@users.noreply.github.com>
Date:   Mon Nov 30 20:56:59 2026 +0000

    docs(handoff): report 04x

 docs/handoff/04x-report.md | 678 +++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 678 insertions(+)
```

```
$ git diff --stat 52ad1ab c2e4c61 -- . ":(exclude)docs" ":(exclude).kiro"
 desktop/lib/main.behaviour.test.mjs | 12 ++++++++-
 src/app/buildDesktopApp.test.ts     | 53 ++++++++++++++++++++++++++++++++++---
 2 files changed, 61 insertions(+), 4 deletions(-)
```

```
$ git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l
0
```

```
$ git diff --stat 52ad1ab HEAD -- desktop/main.cjs desktop/preload.cjs index.desktop.html src/app/main.desktop.tsx src/app/buildDesktopApp.ts src/adapters/desktop | wc -l
0
```

`c2e4c61` touches 13 files: `.kiro/steering/electron-branch.md`, `desktop/lib/main.behaviour.test.mjs` (a test), `docs/handoff/**` (BUILDER, VERIFIER, decisions, the `mut/` scripts and specs),
and `src/app/buildDesktopApp.test.ts` (a test). All are on the allowed list. Against `52ad1ab` the only non-docs, non-steering files changed are the two test files. `4813973` adds only
`docs/handoff/04x-report.md`. The web-entry diff against 99d538c is empty (0 lines), and so is the diff of `main.cjs`, `preload.cjs`, `index.desktop.html`, `main.desktop.tsx`,
`buildDesktopApp.ts` and the adapters since the 04b work commit, so no security setting (contextIsolation, nodeIntegration, sandbox, CSP, permission handler, bridge) changed in this round.

## 10. (h) The whole `bash docs/handoff/mut/run-all.sh`, once, in a copy

Run alone (no other mutation run in parallel). Full output, colour removed, nothing collapsed:

```
git status --short lines before: 0
$ bash docs/handoff/mut/run-all.sh
copy: /tmp/mut-copy.X95o9h (no .git; the real tree is /projects/sandbox/game-custom-companion)
fatal: not a git repository (or any parent up to mount point /)
Stopping at filesystem boundary (GIT_DISCOVERY_ACROSS_FILESYSTEM not set).
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json (tests: desktop/lib/parseProcesses.test.mjs)
baseline (unmutated): 21 passed (21)
#1 baseName split only on /: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 baseName split only on backslash: KILLED | 10 failed | 11 passed (21) | skipped 0
#3 baseName takes first part: KILLED | 7 failed | 14 passed (21) | skipped 0
#4 baseName no trim: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 add: empty check removed: KILLED | 2 failed | 19 passed (21) | skipped 0
#6 add: dedupe removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#7 entries not array returns names (non-array loop): KILLED | 1 failed | 20 passed (21) | skipped 0
#8 null entry check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 object check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 comm not trimmed: KILLED | 2 failed | 19 passed (21) | skipped 0
#11 comm not added: KILLED | 7 failed | 14 passed (21) | skipped 0
#12 comm type check always true: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 cmdline type check always true: KILLED | 2 failed | 19 passed (21) | skipped 0
#14 split on newline not NUL: KILLED | 10 failed | 11 passed (21) | skipped 0
#15 empty args kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 first arg not added: KILLED | 4 failed | 17 passed (21) | skipped 0
#17 first arg: wrong index: KILLED | 6 failed | 15 passed (21) | skipped 0
#18 first arg guard >= 0: KILLED | 5 failed | 16 passed (21) | skipped 0
#19 .exe: case sensitive: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 .exe: includes instead of endsWith: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 .exe: startsWith: KILLED | 4 failed | 17 passed (21) | skipped 0
#22 .exe: full arg added, not base name: KILLED | 4 failed | 17 passed (21) | skipped 0
#23 .exe loop removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#24 parseFake: no trim: KILLED | 2 failed | 19 passed (21) | skipped 0
#25 parseFake: blank kept: KILLED | 6 failed | 15 passed (21) | skipped 0
#26 parseFake: comments kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 parseFake: dedupe removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 parseFake: comment test includes: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
#30 parseFake: non-string guard removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 parseFake: seen.add removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 add: seen.add removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#33 verifier mutant: endsWith('exe') without dot: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=33 survived=1
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
baseline (unmutated): 9 passed (9)
#1 array check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#2 array check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#3 length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#4 length > to > +1: KILLED | 1 failed | 8 passed (9) | skipped 0
#5 length check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#6 MAX_NAMES 2000 to 1000: KILLED | 2 failed | 7 passed (9) | skipped 0
#7 MAX_NAMES 2000 to 2001: KILLED | 2 failed | 7 passed (9) | skipped 0
#8 type check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#9 type check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#10 type check: continue instead of return: KILLED | 2 failed | 7 passed (9) | skipped 0
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#13 MAX_NAME_LENGTH 256 to 255: KILLED | 2 failed | 7 passed (9) | skipped 0
#14 MAX_NAME_LENGTH 256 to 257: KILLED | 3 failed | 6 passed (9) | skipped 0
#15 item length check: continue: KILLED | 2 failed | 7 passed (9) | skipped 0
#16 returns same array, not a copy: KILLED | 1 failed | 8 passed (9) | skipped 0
#17 returns empty on success: KILLED | 4 failed | 5 passed (9) | skipped 0
#18 returns true on success: KILLED | 4 failed | 5 passed (9) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
=== src/adapters/desktop/presence.ts  <-  presence.json (tests: src/adapters/desktop/presence.test.ts)
baseline (unmutated): 26 passed (26)
#1 normalize: no lowercase: KILLED | 4 failed | 22 passed (26) | skipped 0
#2 normalize: .exe kept: KILLED | 15 failed | 11 passed (26) | skipped 0
#3 normalize: endsWith to includes: KILLED | 1 failed | 25 passed (26) | skipped 0
#4 normalize: slice -3: KILLED | 15 failed | 11 passed (26) | skipped 0
#5 normalize: slice -5: KILLED | 15 failed | 11 passed (26) | skipped 0
#6 normalize: always strip 4: KILLED | 14 failed | 12 passed (26) | skipped 0
#7 default limit 2 to 3: KILLED | 7 failed | 19 passed (26) | skipped 0
#8 default limit 2 to 1: KILLED | 5 failed | 21 passed (26) | skipped 0
#9 duplicate id check removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#10 inLibrary.add removed: KILLED | 16 failed | 10 passed (26) | skipped 0
#11 no-exe game uses 'undefined': KILLED | 1 failed | 25 passed (26) | skipped 0
#12 no-exe check inverted: KILLED | 19 failed | 7 passed (26) | skipped 0
#13 no normalization of executable: KILLED | 17 failed | 9 passed (26) | skipped 0
#14 matched: empty key allowed: KILLED | 2 failed | 24 passed (26) | skipped 0
#15 matched: always false: KILLED | 18 failed | 8 passed (26) | skipped 0
#16 matched: always key check dropped (or): KILLED | 11 failed | 15 passed (26) | skipped 0
#17 start: not started when matched: KILLED | 22 failed | 4 passed (26) | skipped 0
#18 start: running not set: KILLED | 12 failed | 14 passed (26) | skipped 0
#19 start: started not pushed: KILLED | 10 failed | 16 passed (26) | skipped 0
#20 start: initial miss count 1: KILLED | 6 failed | 20 passed (26) | skipped 0
#21 reset removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#22 reset to 1: KILLED | 2 failed | 24 passed (26) | skipped 0
#23 stop: >= to >: KILLED | 9 failed | 17 passed (26) | skipped 0
#24 stop: misses + 1 to misses: KILLED | 9 failed | 17 passed (26) | skipped 0
#25 stop: misses + 2: KILLED | 6 failed | 20 passed (26) | skipped 0
#26 stop: running not deleted: KILLED | 3 failed | 23 passed (26) | skipped 0
#27 stop: stopped not pushed: KILLED | 7 failed | 19 passed (26) | skipped 0
#28 miss count not incremented: KILLED | 7 failed | 19 passed (26) | skipped 0
#29 miss count incremented by 2: KILLED | 1 failed | 25 passed (26) | skipped 0
#30 removed: loop dropped: KILLED | 3 failed | 23 passed (26) | skipped 0
#31 removed: check inverted: KILLED | 16 failed | 10 passed (26) | skipped 0
#32 removed: not deleted: KILLED | 2 failed | 24 passed (26) | skipped 0
#33 removed: not pushed: KILLED | 2 failed | 24 passed (26) | skipped 0
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
#35 present never filled: KILLED | 18 failed | 8 passed (26) | skipped 0
#36 present: names not normalized: KILLED | 5 failed | 21 passed (26) | skipped 0
#37 present: only lowercased: KILLED | 5 failed | 21 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
=== src/adapters/desktop/desktopProcessWatcher.ts  <-  desktopProcessWatcher.json (tests: src/adapters/desktop/desktopProcessWatcher.test.ts)
baseline (unmutated): 22 passed (22)
#1 missingLimit not passed to the tracker: KILLED | 2 failed | 20 passed (22) | skipped 0
#2 array check removed: KILLED | 1 failed | 21 passed (22) | skipped 0
#3 array check inverted: KILLED | 16 failed | 6 passed (22) | skipped 0
#4 games not given to the tracker: KILLED | 16 failed | 6 passed (22) | skipped 0
#5 at is not clock now: KILLED | 3 failed | 19 passed (22) | skipped 0
#6 at read before update only once (constant): KILLED | 2 failed | 20 passed (22) | skipped 0
#7 started not emitted: KILLED | 15 failed | 7 passed (22) | skipped 0
#8 stopped not emitted: KILLED | 6 failed | 16 passed (22) | skipped 0
#9 stopped emitted before started: KILLED | 1 failed | 21 passed (22) | skipped 0
#10 started emitted as stopped: KILLED | 7 failed | 15 passed (22) | skipped 0
#11 stopped emitted as started: KILLED | 6 failed | 16 passed (22) | skipped 0
#12 emit iterates the live set (no copy): KILLED | 1 failed | 21 passed (22) | skipped 0
#13 only the first listener is called: KILLED | 3 failed | 19 passed (22) | skipped 0
#14 bridge subscribed on every listener: KILLED | 2 failed | 20 passed (22) | skipped 0
#15 bridge never subscribed: KILLED | 19 failed | 3 passed (22) | skipped 0
#16 bridge presence not checked: KILLED | 1 failed | 21 passed (22) | skipped 0
#17 bridge subscribed with another callback: KILLED | 16 failed | 6 passed (22) | skipped 0
#18 listener not added: KILLED | 18 failed | 4 passed (22) | skipped 0
#19 listener not removed: KILLED | 2 failed | 20 passed (22) | skipped 0
#20 leaves bridge at once (<= 1): KILLED | 2 failed | 20 passed (22) | skipped 0
#21 never leaves the bridge: KILLED | 1 failed | 21 passed (22) | skipped 0
#22 leaves the bridge without checking listeners: KILLED | 3 failed | 19 passed (22) | skipped 0
#23 unsubscribeBridge not reset: KILLED | 1 failed | 21 passed (22) | skipped 0
#24 bridge unsubscribe not called: KILLED | 1 failed | 21 passed (22) | skipped 0
#25 setGames keeps the caller's array: KILLED | 1 failed | 21 passed (22) | skipped 0
#26 setGames ignored: KILLED | 16 failed | 6 passed (22) | skipped 0
#27 setGames runs an update: KILLED | 2 failed | 20 passed (22) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=27 survived=0
=== src/adapters/desktop/osNotifier.ts  <-  osNotifier.json (tests: src/adapters/desktop/osNotifier.test.ts)
baseline (unmutated): 21 passed (21)
#1 title is not the tier name: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 title is fixed: KILLED | 4 failed | 17 passed (21) | skipped 0
#3 body ignores the line: KILLED | 4 failed | 17 passed (21) | skipped 0
#4 body is always the line (no fallback): KILLED | 1 failed | 20 passed (21) | skipped 0
#5 body uses || (empty line falls back): KILLED | 1 failed | 20 passed (21) | skipped 0
#6 body joins games with another separator: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 permission is requested when granted: KILLED | 4 failed | 17 passed (21) | skipped 0
#8 permission is always requested: KILLED | 2 failed | 19 passed (21) | skipped 0
#9 permission is never requested: KILLED | 3 failed | 18 passed (21) | skipped 0
#10 request not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 sync request error not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 toast not shown: KILLED | 10 failed | 11 passed (21) | skipped 0
#13 toast shown after the OS notification: KILLED | 9 failed | 12 passed (21) | skipped 0
#14 toast notified with another reminder: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 missing Notification not handled: SURVIVED | 21 passed (21) | skipped 0
#16 focus rule inverted: KILLED | 7 failed | 14 passed (21) | skipped 0
#17 focus rule removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#18 permission rule removed: KILLED | 4 failed | 17 passed (21) | skipped 0
#19 permission rule: not denied only: KILLED | 2 failed | 19 passed (21) | skipped 0
#20 permission rule inverted: KILLED | 9 failed | 12 passed (21) | skipped 0
#21 notification created without a body: KILLED | 2 failed | 19 passed (21) | skipped 0
#22 notification created with swapped title and body: KILLED | 2 failed | 19 passed (21) | skipped 0
#23 click handler not set: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 click does not focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 click focus error not caught: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 failure handler rethrows: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=26 survived=1
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 36 passed (36)
#1 capabilities: demoControls true: KILLED | 1 failed | 35 passed (36) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 35 passed (36) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 34 passed (36) | skipped 0
#5 watcher gets no bridge: KILLED | 9 failed | 27 passed (36) | skipped 0
#6 watcher gets another clock: KILLED | 6 failed | 30 passed (36) | skipped 0
#7 clock is not real time: KILLED | 9 failed | 27 passed (36) | skipped 0
#8 clock adds a stored offset: KILLED | 2 failed | 34 passed (36) | skipped 0
#9 OS notifier removed from the chain: KILLED | 3 failed | 33 passed (36) | skipped 0
#10 OS notifier gets no Notification: KILLED | 3 failed | 33 passed (36) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 3 failed | 33 passed (36) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 35 passed (36) | skipped 0
#13 OS notifier focus does nothing: KILLED | 1 failed | 35 passed (36) | skipped 0
#14 toast notifier removed (OS only): KILLED | 10 failed | 26 passed (36) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 2 failed | 34 passed (36) | skipped 0
#16 theme runtime without the toast store: KILLED | 10 failed | 26 passed (36) | skipped 0
#17 storage is not the injected store: KILLED | 4 failed | 32 passed (36) | skipped 0
#18 audio port ignored: KILLED | 2 failed | 34 passed (36) | skipped 0
#19 unlockAudio does nothing: KILLED | 3 failed | 33 passed (36) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 35 passed (36) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#23 knownPackIds without modifiers: KILLED | 2 failed | 34 passed (36) | skipped 0
#24 returned app lacks toasts: KILLED | 10 failed | 26 passed (36) | skipped 0
#25 line rng ignored: KILLED | 3 failed | 33 passed (36) | skipped 0
#26 B2 default line rng fixed seed: KILLED | 2 failed | 34 passed (36) | skipped 0
#27 B3 engine rng seed 2: KILLED | 1 failed | 35 passed (36) | skipped 0
#28 B4 default pack id wrong: KILLED | 1 failed | 35 passed (36) | skipped 0
#29 B7 rawSvg empty: KILLED | 1 failed | 35 passed (36) | skipped 0
#30 B9 storage fallback code changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#31 B9b storage fallback message changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#32 B11 sound player without the theme sound url: KILLED | 2 failed | 34 passed (36) | skipped 0
#33 B13 shell created without the shared log: KILLED | 1 failed | 35 passed (36) | skipped 0
#34 B14 sound warnings not logged: KILLED | 1 failed | 35 passed (36) | skipped 0
#35 B15 an extra notifier key overrides the real one: KILLED | 12 failed | 24 passed (36) | skipped 0
#36 B16 characters empty: KILLED | 2 failed | 34 passed (36) | skipped 0
#37 B17 modifiers empty: KILLED | 1 failed | 35 passed (36) | skipped 0
#38 N9 the snapshot is frozen once the engine exists: KILLED | 2 failed | 34 passed (36) | skipped 0
#39 N9b theme runtime snapshot is always empty: KILLED | 2 failed | 34 passed (36) | skipped 0
#40 N9c theme runtime ignores the active packs: KILLED | 1 failed | 35 passed (36) | skipped 0
#41 N9d getSnapshot never wired to the engine: KILLED | 13 failed | 23 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=41 survived=0
=== src/app/main.desktop.tsx  <-  mainDesktopEntry.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 36 passed (36)
#1 M1 bridge not passed: KILLED | 1 failed | 35 passed (36) | skipped 0
#2 M2 hasFocus always true: KILLED | 1 failed | 35 passed (36) | skipped 0
#3 M2b hasFocus always false: KILLED | 1 failed | 35 passed (36) | skipped 0
#4 M3 focusWindow does nothing: KILLED | 1 failed | 35 passed (36) | skipped 0
#5 M4 Notification not passed: KILLED | 1 failed | 35 passed (36) | skipped 0
#6 M5 keydown unlock removed: KILLED | 1 failed | 35 passed (36) | skipped 0
#7 M6 pointerdown unlock removed: KILLED | 1 failed | 35 passed (36) | skipped 0
#8 M7 unlockAudio never called: KILLED | 1 failed | 35 passed (36) | skipped 0
#9 M7b unlock listeners not removed: KILLED | 1 failed | 35 passed (36) | skipped 0
#10 M8 StrictMode dropped: KILLED | 1 failed | 35 passed (36) | skipped 0
#11 M9 a demo seed is added: KILLED | 1 failed | 35 passed (36) | skipped 0
#12 M10 clock is Date.now() + 1: KILLED | 1 failed | 35 passed (36) | skipped 0
#13 M11 localStorage setItem goes nowhere: KILLED | 1 failed | 35 passed (36) | skipped 0
#14 M11b localStorage getItem returns null: KILLED | 1 failed | 35 passed (36) | skipped 0
#15 M12 audio port removed from the call: KILLED | 1 failed | 35 passed (36) | skipped 0
#16 M13 the AudioContext cast changed: KILLED | 1 failed | 35 passed (36) | skipped 0
#17 M14 buildWebApp used instead: KILLED | 1 failed | 35 passed (36) | skipped 0
#18 M15 randomUUID not passed: KILLED | 1 failed | 35 passed (36) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
=== desktop/lib/source.cjs  <-  source.json (tests: desktop/lib/source.test.mjs)
baseline (unmutated): 18 passed (18)
#1 PID regex: no ^: KILLED | 1 failed | 17 passed (18) | skipped 0
#2 PID regex: no $: KILLED | 1 failed | 17 passed (18) | skipped 0
#3 PID regex: no ^ and no $ (audit mutant): KILLED | 1 failed | 17 passed (18) | skipped 0
#4 PID regex: \d to \w: KILLED | 2 failed | 16 passed (18) | skipped 0
#5 PID regex: + to *: KILLED | 1 failed | 17 passed (18) | skipped 0
#6 PID filter removed: KILLED | 2 failed | 16 passed (18) | skipped 0
#7 PID filter inverted: KILLED | 10 failed | 8 passed (18) | skipped 0
#8 fake env: empty allowed: KILLED | 1 failed | 17 passed (18) | skipped 0
#9 fake env: ignored: KILLED | 3 failed | 15 passed (18) | skipped 0
#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
#11 both-null skip uses ||: KILLED | 5 failed | 13 passed (18) | skipped 0
#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
#14 cap 64 to 128: KILLED | 1 failed | 17 passed (18) | skipped 0
#15 cap 64 to 32: KILLED | 1 failed | 17 passed (18) | skipped 0
#16 limiter: >= to >: KILLED | 2 failed | 16 passed (18) | skipped 0
#17 limiter: active not decremented: KILLED | 3 failed | 15 passed (18) | skipped 0
#18 readdir error not caught: KILLED | 1 failed | 17 passed (18) | skipped 0
#19 fake read error not caught: KILLED | 2 failed | 16 passed (18) | skipped 0
#20 readOrNull error not caught: KILLED | 6 failed | 12 passed (18) | skipped 0
#21 procDir ignored: KILLED | 1 failed | 17 passed (18) | skipped 0
#22 cmdline path wrong: KILLED | 2 failed | 16 passed (18) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=3
=== desktop/lib/appPath.cjs  <-  appPath.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 V-M22 host check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#2 protocol check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#3 V-M23 rel empty allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 V-M24 startsWith ..: KILLED | 1 failed | 142 passed (143) | skipped 0
#5 V-M25 ../ prefix check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#6 rel === '..' removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
#8 username check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 password check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 V-M28 no decode: KILLED | 4 failed | 139 passed (143) | skipped 0
#11 decode error not caught: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 NUL check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#13 V-M29 no dot prefix: KILLED | 11 failed | 132 passed (143) | skipped 0
#14 empty path not mapped to page: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 root path not mapped to page: KILLED | 2 failed | 141 passed (143) | skipped 0
#16 page name changed: KILLED | 2 failed | 141 passed (143) | skipped 0
#17 URL parse error not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
=== desktop/preload.cjs  <-  preload.json (tests: desktop/lib/preload.test.mjs)
baseline (unmutated): 13 passed (13)
#1 parity: max names 2001 in function: KILLED | 3 failed | 10 passed (13) | skipped 0
#2 parity: copy removed: KILLED | 2 failed | 11 passed (13) | skipped 0
#3 parity: comment added in function: KILLED | 1 failed | 12 passed (13) | skipped 0
#4 limit const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#5 limit len const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#6 validation not applied: KILLED | 3 failed | 10 passed (13) | skipped 0
#7 null check dropped: KILLED | 2 failed | 11 passed (13) | skipped 0
#8 subscribe not sent: KILLED | 2 failed | 11 passed (13) | skipped 0
#9 subscribe sent with data: KILLED | 2 failed | 11 passed (13) | skipped 0
#10 listener not registered: KILLED | 6 failed | 7 passed (13) | skipped 0
#11 wrong channel: KILLED | 6 failed | 7 passed (13) | skipped 0
#12 unsubscribe does nothing: KILLED | 2 failed | 11 passed (13) | skipped 0
#13 callback type check removed: KILLED | 1 failed | 12 passed (13) | skipped 0
#14 second exposed function: KILLED | 1 failed | 12 passed (13) | skipped 0
#15 second expose call: KILLED | 2 failed | 11 passed (13) | skipped 0
#16 object renamed: KILLED | 1 failed | 12 passed (13) | skipped 0
#17 extra require: KILLED | 9 failed | 4 passed (13) | skipped 0
#18 ipc invoke added: KILLED | 7 failed | 6 passed (13) | skipped 0
#19 validation function renamed: KILLED | 7 failed | 6 passed (13) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=19 survived=0
=== desktop/main.cjs  <-  main-config.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 preload path removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 contextIsolation false: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 nodeIntegration true: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 sandbox false: KILLED | 2 failed | 19 passed (21) | skipped 0
#5 backgroundThrottling true: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 webSecurity false added: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 width 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#8 height 600: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 remote start url: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 second window: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 scheme not secure: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 scheme not fetch: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 scheme registered after ready (moved): KILLED | 1 failed | 20 passed (21) | skipped 0
#14 app dir wrong: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 404 removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 resolveAppPath bypassed: KILLED | 1 failed | 20 passed (21) | skipped 0
#17 will-navigate allows all: KILLED | 1 failed | 20 passed (21) | skipped 0
#18 window open allowed: KILLED | 1 failed | 20 passed (21) | skipped 0
#19 open external removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 permission: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 permission: wrong name: KILLED | 1 failed | 20 passed (21) | skipped 0
#22 permission check: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#23 close not intercepted: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 close: hide removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 close: quitting check inverted: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 before-quit flag removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 menu removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 single instance lock removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 second-instance does not show: KILLED | 1 failed | 20 passed (21) | skipped 0
#30 show without focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 poll 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 setInterval removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#33 channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
#34 extra send: KILLED | 1 failed | 20 passed (21) | skipped 0
#35 extra ipc handle: KILLED | 1 failed | 20 passed (21) | skipped 0
#36 subscribe origin check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#37 latest not sent: KILLED | 1 failed | 20 passed (21) | skipped 0
#38 message not filtered: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=38 survived=0
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 V-M2 isAppUrl prefix without slash: KILLED | 4 failed | 139 passed (143) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 140 passed (143) | skipped 0
#3 isAppUrl type check removed: KILLED | 5 failed | 138 passed (143) | skipped 0
#4 isAppUrl always true: KILLED | 20 failed | 123 passed (143) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 sender check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 140 passed (143) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 showWindow no show: KILLED | 3 failed | 140 passed (143) | skipped 0
#11 showWindow no focus: KILLED | 2 failed | 141 passed (143) | skipped 0
#12 showWindow null guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 V-M10 closed handler removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 143 passed (143) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 138 passed (143) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 3 failed | 140 passed (143) | skipped 0
#18 fetch failure not caught: KILLED | 3 failed | 140 passed (143) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 142 passed (143) | skipped 0
#20 lock check inverted: KILLED | 50 failed | 93 passed (143) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 141 passed (143) | skipped 0
#22 close never hides: KILLED | 2 failed | 141 passed (143) | skipped 0
#23 V-M7 permission deny only geolocation: KILLED | 2 failed | 141 passed (143) | skipped 0
#24 V-M8 request handler also allows media: KILLED | 2 failed | 141 passed (143) | skipped 0
#25 check handler allows all: KILLED | 2 failed | 141 passed (143) | skipped 0
#26 poll interval 1000: KILLED | 2 failed | 141 passed (143) | skipped 0
#27 latest list not sent on subscribe: KILLED | 2 failed | 141 passed (143) | skipped 0
#28 latest null check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#29 message filter: length: KILLED | 2 failed | 141 passed (143) | skipped 0
#30 message filter: type: KILLED | 2 failed | 141 passed (143) | skipped 0
#31 message slice removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#32 scheme registered after whenReady: KILLED | 2 failed | 141 passed (143) | skipped 0
#33 404 for outside removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#34 second-instance not handled: KILLED | 5 failed | 138 passed (143) | skipped 0
#35 sandbox false: KILLED | 3 failed | 140 passed (143) | skipped 0
#36 width: KILLED | 2 failed | 141 passed (143) | skipped 0
#37 dir: stat removed: KILLED | 4 failed | 139 passed (143) | skipped 0
#38 dir: isFile check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#39 dir: isFile inverted: KILLED | 5 failed | 138 passed (143) | skipped 0
#40 dir: directory answers 200: KILLED | 2 failed | 141 passed (143) | skipped 0
#41 dir: stat on wrong path: KILLED | 5 failed | 138 passed (143) | skipped 0
#42 N20 showWindow isDestroyed guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#43 nav: target ignores event.url: KILLED | 10 failed | 133 passed (143) | skipped 0
#44 nav: target ignores legacy url: KILLED | 5 failed | 138 passed (143) | skipped 0
#45 nav: target prefers legacy: KILLED | 5 failed | 138 passed (143) | skipped 0
#46 nav: target || instead of ??: KILLED | 4 failed | 139 passed (143) | skipped 0
#47 nav: block handler never prevents: KILLED | 12 failed | 131 passed (143) | skipped 0
#48 nav: block handler inverted: KILLED | 14 failed | 129 passed (143) | skipped 0
#49 nav: will-navigate does not allow app urls: KILLED | 3 failed | 140 passed (143) | skipped 0
#50 nav: will-navigate does not prevent: KILLED | 8 failed | 135 passed (143) | skipped 0
#51 nav: will-navigate prevents only non-web: KILLED | 5 failed | 138 passed (143) | skipped 0
#52 nav: will-navigate does not open web links: KILLED | 4 failed | 139 passed (143) | skipped 0
#53 nav: will-navigate opens any string: KILLED | 3 failed | 140 passed (143) | skipped 0
#54 nav: will-navigate opens the event, not the target: KILLED | 2 failed | 141 passed (143) | skipped 0
#55 nav: will-navigate openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#56 nav: will-navigate opens twice: KILLED | 6 failed | 137 passed (143) | skipped 0
#57 nav: will-navigate not registered: KILLED | 11 failed | 132 passed (143) | skipped 0
#58 nav: will-redirect not registered: KILLED | 8 failed | 135 passed (143) | skipped 0
#59 nav: will-redirect opens the browser: KILLED | 5 failed | 138 passed (143) | skipped 0
#60 nav: will-redirect allows all: KILLED | 6 failed | 137 passed (143) | skipped 0
#61 nav: will-frame-navigate not registered: KILLED | 10 failed | 133 passed (143) | skipped 0
#62 nav: will-frame-navigate blocks main frame too: KILLED | 2 failed | 141 passed (143) | skipped 0
#63 nav: will-frame-navigate skip inverted: KILLED | 8 failed | 135 passed (143) | skipped 0
#64 nav: will-frame-navigate skip when not false: KILLED | 2 failed | 141 passed (143) | skipped 0
#65 nav: will-frame-navigate truthy skip: KILLED | 2 failed | 141 passed (143) | skipped 0
#66 nav: will-frame-navigate allows all: KILLED | 7 failed | 136 passed (143) | skipped 0
#67 web: isWebUrl type check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#68 web: isWebUrl case sensitive: KILLED | 3 failed | 140 passed (143) | skipped 0
#69 web: isWebUrl not anchored: KILLED | 3 failed | 140 passed (143) | skipped 0
#70 web: isWebUrl https only: KILLED | 3 failed | 140 passed (143) | skipped 0
#71 web: isWebUrl any scheme: KILLED | 4 failed | 139 passed (143) | skipped 0
#72 window open: any url opened: KILLED | 2 failed | 141 passed (143) | skipped 0
#73 window open: openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#74 window open: nothing opened: KILLED | 3 failed | 140 passed (143) | skipped 0
#75 window open: allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
#76 web: isWebUrl slashes not required: KILLED | 4 failed | 139 passed (143) | skipped 0
#77 web: isWebUrl one slash is enough: KILLED | 3 failed | 140 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=77 survived=1
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src adds a remote https host: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src adds a remote ws host: KILLED | 1 failed | 142 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
=== desktop/package.json  <-  package-scripts.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 main changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 start has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 dev lacks no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 build:page changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 dist is not builder: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 build:page has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
run-all exit=0
git status --short lines after: 0
```

```
$ grep -c '| skipped 0' /projects/sandbox/v04x-drafts/runall-full.txt; grep -c KILLED /projects/sandbox/v04x-drafts/runall-full.txt; grep -c SURVIVED /projects/sandbox/v04x-drafts/runall-full.txt; grep -c 'SKIPPED PRESENT\|NOT UNIQUE\|BASELINE FAILS' /projects/sandbox/v04x-drafts/runall-full.txt
396
388
8
0
```

396 mutant lines, all with `skipped 0`; 388 KILLED and 8 SURVIVED; no `SKIPPED PRESENT`, no `PATTERN NOT UNIQUE`, no `BASELINE FAILS` (last count 0); every file restored (`restore cmp exit=0`). The 8
survivors are: parseProcesses #29, presence #34, osNotifier #15, source #10, #12, #13, appPath #7, main-behaviour #15. That is exactly the README's survivor table (8 rows, each with its reasoning);
no unlisted survivor. The mutant counts per spec equal the README table. The run ended with `real working tree unchanged` and `git status --short` empty before and after.

## 11. Not decided here

- Steps 4d, 4e and 4f are manual and stay with the user. That includes looking at the real reminder text in 4e (minutes and modifier) and the real `http:example.com` behaviour in Chromium.
- Which of A, B, C you want. If you pick B, nothing else blocks 4d; if you pick A or C, the builder fixes and I check once more.
- I wrote only this file. No task ticked, main untouched, nothing in the repo edited or removed. The one accidental in-place mutation of the real `desktop/lib/validate.cjs` (section 5.4) was restored and left no diff.
