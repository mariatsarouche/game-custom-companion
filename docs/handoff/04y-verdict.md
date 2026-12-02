# Verdict 04y: STOP

Work commit under test: e97ece9 (feat(desktop): task 4y mutation guard needs the copy marker, README corrected).
Report commit: e3250f0 (docs(handoff): report 04y). Both from `git log` (section 1). Branch electron, pulled ("Already up to date"), 04y-verdict.md did not exist before this file.

## Decision

**STOP** (VERIFIER.md rule 7: this would be the second REDO on Task 4, so it becomes STOP). Short version:

- **The hole I reported in 04x is closed.** Starting `mutate.cjs` from the real root, from `desktop/`, with `MUT_IN_COPY=1`, from a subfolder of a copy, from a folder with a `.git` parent, with a hand-made marker under a `.git` parent, with a dangling symlink marker, or with a `../` file path is refused with exit 4 before any file is touched (section 4). `run-all.sh` now returns a non-zero exit for a refusal (4) and for a failing baseline (3). Verify green (1218 tests), web dist byte-identical to a real build of 99d538c, desktop page uses relative paths, only `docs/handoff/mut/**` and the report changed, the full run gives 396 mutants, 8 survivors, exactly the README list, real tree unchanged.
- **What stops this round: the README (and the comment at the top of mutate.cjs) still state something that is not true.** They say the file is restored "on SIGINT between two mutants". I tested it (section 6): `SIGINT` and `SIGTERM` sent to the node process do nothing until the whole run ends, because the loop is synchronous (`spawnSync`) and a JS signal handler cannot run while it blocks. The process kept running all 6 mutants and exited normally; it did not stop. The file was restored only because the run finished. In a second test a signal that also killed the vitest child made that mutant count as `KILLED` with a `?` tests line (the code treats any non-zero status, including a killed child, as a kill). Your complaint in audit-03 item 1 was precisely a README promise about interruption that the code does not keep, so I do not wave this through as comment wording (rule 9).
- Smaller residual finding (not a stop by itself): the "target is inside the copy" check is lexical. A symlink inside the copy that points outside lets a spec edit a file outside the copy (section 5). In this repo there are 0 tracked symlinks, but the copy links `node_modules` and `desktop/node_modules` to the real ones, and those are ignored, so the fingerprint would not show an edit made through them. No committed spec does that.

Options (I do not decide):

- **A (recommended). One short builder turn, wording plus two small code lines.** Correct the README paragraph and the mutate.cjs comment: SIGINT/SIGTERM are deferred until the run ends; only a normal end and an uncaught error restore; a hard kill leaves the copy mutated (harmless). Optionally: compare `fs.realpathSync(target)` with the real path of the copy root, and treat a vitest child that ended by a signal (`run.status === null`) as an abort (exit non-zero), not as KILLED. No source or test change. Cost: one builder turn, one short verifier turn (re-run sections 4 to 6 on a scratch copy, plus `run-all.sh csp`).
- **B. Accept as is, correct only the wording** (README and comment, nothing in the code). Cost: no code risk; the signal behaviour and the symlink gap stay known and documented. A future Ctrl-C can produce a false `KILLED` line, which a reader of the output can see by the `?` in the Tests column.
- **C. A, plus the optional tests for the snapshot frozen at the first read** (from 04x). Cost: A plus two small tests and matching mutants, one more builder turn.

On option C of 04x (tests for the first-read freeze): still optional. It survives identically in `buildWebApp.test.ts`, so the desktop build equals the merged web baseline; I do not require it.

Manual steps 4d to 4f remain yours.

## 1. Anchor and branch (git log, this turn)

```
$ git branch --show-current
electron
$ git log --oneline -6
e3250f0 docs(handoff): report 04y
e97ece9 feat(desktop): task 4y mutation guard needs the copy marker, README corrected
df140d9 verdict 04x
4813973 docs(handoff): report 04x
c2e4c61 feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests
817f61c verdict 04b
$ ls docs/handoff/04y-verdict.md (before writing)
ls: cannot access 'docs/handoff/04y-verdict.md': No such file or directory
```

## 2. npm run verify (complete, colour codes removed; only the one progress-dots line is collapsed, as marked)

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

[ONE LONG PROGRESS-DOTS LINE COLLAPSED BY THE VERIFIER: 1218 characters of dots, nothing else on it ]

 Test Files  83 passed (83)
      Tests  1218 passed (1218)
   Start at  21:26:42
   Duration  32.05s (tests 87%, import 9%, transform 3%, worker 1%)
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
e3250f0 docs(handoff): report 04y
e97ece9 feat(desktop): task 4y mutation guard needs the copy marker, README corrected
df140d9 verdict 04x
4813973 docs(handoff): report 04x
c2e4c61 feat(desktop): task 4x audit-03 follow-ups, mutation in a copy, N9 tests
```

## 3. Builds

### 3.1 Web dist against a real build of 99d538c (rule 13)

`npm run build:web` in the repo gave dist/index.web.html, assets/web-D9bszat7.css, assets/web-Di37ycpB.js, tier1, tier2, accessory (output below). The old tree was made with `git archive 99d538c | tar -x -C /projects/sandbox/s04y/base`, node_modules linked, `npm run build:web` run there (same output sizes and hashes). No checkout, worktree or stash.

```
$ diff -r <repo>/dist <old>/dist && echo DIFF_R_IDENTICAL
DIFF_R_IDENTICAL
$ same file list: yes (diff of find output empty)
$ cmp on every file
cmp ok ./assets/accessory-DzW8Wsni.svg
cmp ok ./assets/tier1-Czy9piEz.mp3
cmp ok ./assets/tier2-CPcwRXXW.mp3
cmp ok ./assets/web-D9bszat7.css
cmp ok ./assets/web-Di37ycpB.js
cmp ok ./favicon.svg
cmp ok ./icons.svg
cmp ok ./index.web.html
```

### 3.2 Desktop page (rule 14), in desktop/: ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci, npm run build:page

```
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
✓ built in 143ms

$ grep -n 'src=\|href=\|http' app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
7:      http-equiv="Content-Security-Policy"
12:    <script type="module" crossorigin src="./assets/desktop-DtAE_Ei4.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-D9bszat7.css">
```
(The `http` hit on line 7 is the attribute name http-equiv, not a URL. Only relative paths; no absolute path, no remote URL. `git status --short` after the builds was empty: dist and desktop/app are ignored.) (npm ci printed the usual audit notice, last lines omitted here; exit 0.)

## 4. (a) The guard, read and attacked

Read this turn (grep -n of docs/handoff/mut/mutate.cjs, in-copy.sh, run-all.sh, README.md):

```
$ grep -n 'MARKER\|\.git\|startsWith\|process.on\|spawnSync(.npx\|killed =\|process.exit' docs/handoff/mut/mutate.cjs
6:// in-copy.sh) that has no .git entry in it or in any parent folder. Anything else is refused (exit 4).
34:  process.exit(2);
38:const MARKER = '.mutation-copy';
46:  process.exit(4);
51:// 2. neither this folder nor any parent folder has a .git entry (so a subfolder of a real tree is refused too).
52:if (!fs.existsSync(path.join(repo, MARKER))) {
53:  refuse(`${repo} has no ${MARKER} marker file (it is not the root of a copy made by in-copy.sh).`);
56:  if (fs.existsSync(path.join(dir, '.git'))) refuse(`${dir} has a .git entry (a git working tree).`);
60:if (path.relative(repo, target).startsWith('..')) refuse(`${file} is outside the copy.`);
73:process.on('exit', restore);
75:  process.on(signal, () => {
77:    process.exit(130);
82:const baseline = spawnSync('npx', ['vitest', 'run', filter], { cwd: repo, encoding: 'utf8' });
85:  process.exit(3);
100:  const run = spawnSync('npx', ['vitest', 'run', filter], { cwd: repo, encoding: 'utf8' });
104:  const killed = run.status !== 0;
114:process.exit(same.status === 0 ? 0 : 1);
$ grep -n MUT_IN_COPY\|failed=\|exit $failed docs/handoff/mut/run-all.sh
13:if [ "${MUT_IN_COPY:-}" != "1" ]; then
15:  exec env MUT_IN_COPY=1 bash "$HERE/in-copy.sh" bash docs/handoff/mut/run-all.sh "$@"
23:failed=0
27:  $RUN "$1" "$2" "$S/$3" || failed=$?   # exit 3: baseline fails; 4: refused; 1: restore check failed
44:exit $failed
$ grep -n mutation-copy docs/handoff/mut/in-copy.sh
8:# tested too), without .git, plus a marker file .mutation-copy that mutate.cjs requires. node_modules is linked from
43:printf '%s\n' "$REAL" > "$COPY/.mutation-copy"
$ sed -n 49,60p docs/handoff/mut/mutate.cjs
// Never edit a real working tree. Two independent checks, both must pass:
// 1. the current folder is the root of a copy: in-copy.sh puts a marker file there (a real tree has none);
// 2. neither this folder nor any parent folder has a .git entry (so a subfolder of a real tree is refused too).
if (!fs.existsSync(path.join(repo, MARKER))) {
  refuse(`${repo} has no ${MARKER} marker file (it is not the root of a copy made by in-copy.sh).`);
}
for (let dir = repo; ; dir = path.dirname(dir)) {
  if (fs.existsSync(path.join(dir, '.git'))) refuse(`${dir} has a .git entry (a git working tree).`);
  if (path.dirname(dir) === dir) break;
}
const target = path.resolve(repo, file);
if (path.relative(repo, target).startsWith('..')) refuse(`${file} is outside the copy.`);
```

The guard (mutate.cjs lines 52 to 60 above) requires, in this order: the marker `.mutation-copy` in `process.cwd()` (line 52), no `.git` in the folder or any parent (loop at lines 55 to 58), and a target path that does not start with `..` after `path.relative` (line 60). The marker is only written by in-copy.sh (line 43 of in-copy.sh). The checks run before `mkdtemp`, the backup and any write. `run-all.sh` returns the worst exit code of its runs (line 44 `exit $failed`, assigned at line 27).

### 4.1 The one allowed run in the real tree (refusal, before any edit), and MUT_IN_COPY=1 by hand

```
$ git status --short            (before: empty)
$ node docs/handoff/mut/mutate.cjs desktop/lib/validate.cjs desktop/lib/validate.test.mjs docs/handoff/mut/specs/validate.json     (real root, run once)
REFUSED: /projects/sandbox/game-custom-companion has no .mutation-copy marker file (it is not the root of a copy made by in-copy.sh).
mutate.cjs edits files, so it only runs at the root of a throw-away copy made by in-copy.sh.
Use: bash docs/handoff/mut/run-all.sh [filter]   or   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <filter> <spec>
exit=4
$ git status --short            (after: empty)

$ MUT_IN_COPY=1 bash docs/handoff/mut/run-all.sh validate      (real tree, variable set by hand)
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
REFUSED: /projects/sandbox/game-custom-companion has no .mutation-copy marker file (it is not the root of a copy made by in-copy.sh).
mutate.cjs edits files, so it only runs at the root of a throw-away copy made by in-copy.sh.
Use: bash docs/handoff/mut/run-all.sh [filter]   or   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <filter> <spec>
exit=4
$ git status --short            (after: empty)
```

I did not run mutate.cjs from desktop/ or from any other folder of the real tree. Scratch folders are under /projects/sandbox/s04y (no .git above them: /projects/.git, /projects/sandbox/.git and /.git do not exist; I checked with ls).

### 4.2 Scratch probes (raw; script /projects/sandbox/s04y/probe.sh, outside the repo; `head -1` keeps the first line of each refusal text)

```
### P1 scratch A: no marker, no .git
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs
REFUSED: /projects/sandbox/s04y/P1 has no .mutation-copy marker file (it is not the root of a copy made by in-copy.sh).
exit=4
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs

### P2 scratch git repo with a subfolder that has a marker
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs
REFUSED: /projects/sandbox/s04y/P2 has a .git entry (a git working tree).
exit=4
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs

### P3 marker made by hand in the folder that itself has .git
REFUSED: /projects/sandbox/s04y/P2 has a .git entry (a git working tree).
exit=4

### P4 marker, no .git anywhere, baseline fails (no test matches): exit 3, file untouched
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs
BASELINE FAILS: the tests do not pass on the unmutated file; no mutant was run.
exit=3
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs

### P5 marker, no .git, baseline passes: guard passed, mutant killed, file restored
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=1 survived=0
exit=0
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs

### P6 file path ../outside
REFUSED: ../outside_x.txt is outside the copy.
exit=4
x

### P7 symlinked marker in a folder under a .git parent
REFUSED: /projects/sandbox/s04y/P7 has a .git entry (a git working tree).
exit=4

### P8 dangling symlink marker, no .git
REFUSED: /projects/sandbox/s04y/P8 has no .mutation-copy marker file (it is not the root of a copy made by in-copy.sh).
exit=4

### P9 start through a symlinked folder that points at a git scratch repo
REFUSED: /projects/sandbox/s04y/P7 has a .git entry (a git working tree).
exit=4

### P10 symlink escape: a.mjs in the copy is a symlink to a file outside it (marker, no .git)
baseline (unmutated): 1 passed (1)
OUTSIDE FILE WAS MUTATED (contains '=> 2')
#1 m1: KILLED | 1 failed (1) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=1 survived=0
exit=0
outside file afterwards:
export const f = () => 1;

### P11 scratch repo whose run-all.sh baseline fails, started from another folder
ln: failed to create symbolic link '/tmp/mut-copy.2qX4Di/node_modules/node_modules': File exists
copy: /tmp/mut-copy.2qX4Di (no .git; the real tree is /projects/sandbox/s04y/P11)
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
BASELINE FAILS: the tests do not pass on the unmutated file; no mutant was run.
real working tree unchanged (fingerprint 85fb509569719ed03aaf13718220ea8c453b86f9341dc5f3a8c1b5993a9f85fa)
exit=3

### P12 scratch repo without node_modules
in-copy.sh: /projects/sandbox/s04y/P12/node_modules is missing; run npm ci in the repository root first
exit=2

### P13 uncaught error between mutants (spec has a null entry second)
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
/projects/sandbox/s04y/P13/docs/handoff/mut/mutate.cjs:92
  const label = `#${index + 1} ${mutant.name}`;
                                        ^

exit=1
4b4ba9722090992b81b83163d6b3cb8c153200fcda323cd04e9d119cabb414b5  a.mjs

### P14 copy made by in-copy.sh, started from / (any folder)
copy: /tmp/mut-copy.lA8SjV (no .git; the real tree is /projects/sandbox/game-custom-companion)
desktop docs eslint.config.js .gitignore index.desktop.html index.web.html .kiro LICENSE .mutation-copy node_modules package.json package-lock.json public README.md scripts src tsconfig.app.json tsconfig.json tsconfig.node.json vercel.json vite.config.ts 
ls: cannot access 'dist': No such file or directory
ls: cannot access 'desktop/app': No such file or directory
/projects/sandbox/game-custom-companion
lrwxrwxrwx. 1 root 64321 60 Nov 30 21:36 desktop/node_modules -> /projects/sandbox/game-custom-companion/desktop/node_modules
lrwxrwxrwx. 1 root 64321 52 Nov 30 21:36 node_modules -> /projects/sandbox/game-custom-companion/node_modules
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

Reading of the probes:

- P1 no marker: refused (4), file hash unchanged. P2 marker in a subfolder of a git scratch repo: refused (4), message names the parent with .git. P3 marker made by hand in a folder that has .git: refused (4). P7 symlinked marker under a .git parent: refused (4). P8 dangling symlink marker: refused (4). P9 started through a symlink to a git folder: refused (4); `process.cwd()` resolves the link, so there is no way around the check by path. P6 `../` file: refused (4), outside file unchanged.
- P4 marker, no .git anywhere: the guard passes, the baseline step fails, exit 3, file hash identical before and after. P5 the same folder with a passing test: mutant KILLED, `restore cmp exit=0`, file hash identical.
- P11 `run-all.sh` in a scratch repo whose baseline fails, started from another folder: exit 3 (and the real scratch tree unchanged by the fingerprint). With the refusal of 4.1: exit 4. Both non-zero. (The `ln: failed to create symbolic link ... node_modules/node_modules` line in P11 comes from my scratch repo, where node_modules is an untracked symlink that git lists and tar copies; the real repo has no tracked or untracked-visible node_modules, so P14 shows no such line.)
- P12 no node_modules: `in-copy.sh: .../node_modules is missing; run npm ci in the repository root first`, exit 2. True as the README says.
- P13 an uncaught error after one mutant was written: the file is restored (hash identical), exit 1. True.
- P14 `in-copy.sh` started from `/`: copy has the marker, `dist` and `desktop/app` (ignored, present in the real tree) are not copied, node_modules and desktop/node_modules are links, real tree fingerprint unchanged (e3b0c442... is the hash of empty input: clean tree). True.
- **P10 finding.** A symlink inside the copy that points outside it passes the "inside the copy" check (line 60 is lexical, no realpath) and the write goes through the link: the outside file contained `=> 2` during the run and was restored by the end. The committed specs do not do this and the repo has 0 tracked symlinks (`git ls-files -s | grep -c '^120000'` printed 0 this turn). But the copy links `node_modules` and `desktop/node_modules` to the real ones (P14), so a spec path under them would edit the real, git-ignored folder and the fingerprint (git status and diffs) would not show it. Not the hole under test, not used by any committed spec; reported as a residual gap (option A).

## 5. (b) README claims, each tested in a scratch copy

README lines (grep -n this turn):

```
docs/handoff/mut/README.md:27:Interrupted runs: `mutate.cjs` restores the mutated file at a normal end, after an uncaught error and on SIGINT between two mutants.
docs/handoff/mut/README.md:28:A hard kill (SIGKILL, SIGHUP) cannot be handled and leaves the copy mutated; that is harmless, because the copy is a throw-away folder
docs/handoff/mut/mutate.cjs:21:// At the end it restores the file with cp and compares it with cmp. A normal end, an uncaught error and a
docs/handoff/mut/mutate.cjs:22:// SIGINT between two mutants restore the file; a hard kill (SIGKILL, SIGHUP) cannot, and that does not matter
docs/handoff/mut/mutate.cjs:74:for (const signal of ['SIGINT', 'SIGTERM']) {
```

Signal tests (script /projects/sandbox/s04y/sig.sh; six mutants, signal sent to the node pid after two were printed):

```
=== sending SIGINT to node pid 13 after 2 mutants were printed
node exit status: 0
--- output of the run:
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
#2 m2: KILLED | 1 failed (1) | skipped 0
#3 m3: KILLED | 1 failed (1) | skipped 0
#4 m4: KILLED | 1 failed (1) | skipped 0
#5 m5: KILLED | 1 failed (1) | skipped 0
#6 m6: KILLED | 1 failed (1) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
--- file afterwards: identical to the original
=== sending SIGTERM to node pid 1180 after 2 mutants were printed
node exit status: 0
--- output of the run:
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
#2 m2: KILLED | 1 failed (1) | skipped 0
#3 m3: KILLED | 1 failed (1) | skipped 0
#4 m4: KILLED | 1 failed (1) | skipped 0
#5 m5: KILLED | 1 failed (1) | skipped 0
#6 m6: KILLED | 1 failed (1) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
--- file afterwards: identical to the original
=== sending SIGKILL to node pid 2345 after 2 mutants were printed
node exit status: 137
--- output of the run:
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
#2 m2: KILLED | 1 failed (1) | skipped 0
--- file afterwards: STILL MUTATED
=== sending SIGHUP to node pid 3035 after 2 mutants were printed
node exit status: 129
--- output of the run:
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
#2 m2: KILLED | 1 failed (1) | skipped 0
--- file afterwards: STILL MUTATED
```

Second test: the vitest child (not node) interrupted while mutant 3 ran (`kill -INT` on the child of the node process):

```
baseline (unmutated): 1 passed (1)
#1 m1: KILLED | 1 failed (1) | skipped 0
#2 m2: KILLED | 1 failed (1) | skipped 0
#3 m3: KILLED | ? | skipped 0
#4 m4: KILLED | 1 failed (1) | skipped 0
#5 m5: KILLED | 1 failed (1) | skipped 0
#6 m6: KILLED | 1 failed (1) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
file: identical
```

Claim by claim:

| README claim | Result |
|---|---|
| restore at a normal end | True (P5, `restore cmp exit=0`). |
| restore after an uncaught error | True (P13). |
| restore on SIGINT between two mutants | **Not true as worded.** SIGINT and SIGTERM sent to node are not acted on during the run: the handler (mutate.cjs lines 74 to 78) cannot run while the synchronous loop is blocked in `spawnSync`. The run went on to the end (exit 0, all six mutants) and the file was identical only because the run finished. Nothing stops early. |
| a hard kill (SIGKILL, SIGHUP) leaves the copy mutated | True (SIGKILL exit 137, SIGHUP exit 129, file STILL MUTATED). Harmless: the copy is deleted by in-copy.sh and the real tree was never touched. |
| ignored files are not copied | True (P14). |
| node_modules missing gives a message | True (P12, exit 2). |
| works from any folder | True for in-copy.sh and run-all.sh (P11 and P14 started from other folders). `mutate.cjs` itself must run at the root of the copy, as the README says. |
| MUT_IN_COPY=1 by hand does not help | True (4.1, exit 4). |
| a subfolder of the copy / a path leaving the copy is refused | True (P2, P6). A path that leaves the copy through a symlink is not (P10). |

The interrupted child is counted as KILLED with a `?` Tests column (mutate.cjs line 104: `killed = run.status !== 0`, and a child ended by a signal has a null status), so a Ctrl-C during a mutant can add a false kill. This is what makes the SIGINT sentence matter beyond wording.

## 6. (c) run-all.sh csp, run-all.sh buildDesktopApp, then the whole run

`git status --short` before and after each: empty. Fingerprint line at the end of each run: `real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)` (sha256 of empty input, i.e. a clean tree).

```
$ bash docs/handoff/mut/run-all.sh csp                (exit 0)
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

$ bash docs/handoff/mut/run-all.sh buildDesktopApp    (exit 0)
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 36 passed (36)
mutants=41 survived=0   (all 41 lines KILLED, skipped 0; N9, N9b, N9c, N9d are #38 to #41: KILLED with 2, 2, 1 and 13 failed)
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
```

(The 41 individual lines of buildDesktopApp are in the full run below, lines 163 to 207 of that output.)

Whole run, `bash docs/handoff/mut/run-all.sh`, exit 0, complete raw output (454 lines, `git status --short` empty before and after):

```
copy: /tmp/mut-copy.7IVze6 (no .git; the real tree is /projects/sandbox/game-custom-companion)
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
```

Survivors, `grep -n SURVIVED\|NOT UNIQUE\|^mutants=` on that output (run this turn, line numbers are those of the output above):

```
32:#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
96:#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
149:#15 missing Notification not handled: SURVIVED | 21 passed (21) | skipped 0
241:#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
243:#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
244:#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
264:#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
358:#15 window destroyed guard in poll removed: SURVIVED | 143 passed (143) | skipped 0
```

388 KILLED, 8 SURVIVED, 396 mutants in 14 runs, no `SKIPPED PRESENT`, no `PATTERN NOT UNIQUE`. The 8 survivors are exactly the README list: parseProcesses #29, presence #34, osNotifier #15, source #10 #12 #13, appPath #7, main-behaviour #15. The report claims the same.

## 7. (d) What the commits changed

```
$ git show --stat --format="%h %s" e97ece9
e97ece9 feat(desktop): task 4y mutation guard needs the copy marker, README corrected

 docs/handoff/mut/README.md  | 20 +++++++++++++++-----
 docs/handoff/mut/in-copy.sh | 28 +++++++++++++++++++---------
 docs/handoff/mut/mutate.cjs | 28 ++++++++++++++++++++++------
 docs/handoff/mut/run-all.sh | 11 ++++++++---
 4 files changed, 64 insertions(+), 23 deletions(-)
$ git show --stat --format="%h %s" e3250f0
e3250f0 docs(handoff): report 04y

 docs/handoff/04y-report.md | 609 +++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 609 insertions(+)
$ git diff --stat 99d538c HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web
(empty)
$ git diff --name-only e97ece9~1 e3250f0 | grep -v "^docs/handoff/"
(empty)
$ git status --short
(empty)
```

Only docs/handoff/mut/** (4 files) and the report changed. No source or test file, no dependency or security-setting change, web entry files empty against 99d538c.

## 8. (e) Is the STOP of 04x resolved?

- **Item 1, the guard hole: resolved.** Every route I could build without touching the real tree is refused before an edit (section 4), the committed refusal in the real root leaves `git status --short` empty, run-all.sh returns non-zero for a refusal and for a failed baseline, the full run leaves the real tree unchanged.
- **Item 1, the README promise: not resolved.** The SIGINT sentence in the README (and the comment at the top of mutate.cjs) is still untrue (section 5). That is why this is STOP and not APPROVE. The fix is small (option A above).
- **The N9 part of 04x** stays resolved; nothing in e97ece9 touches tests or source.
- Option C of 04x (tests for the first-read freeze): still optional; I do not ask for it.
- I want nothing else from the builder besides option A, or your decision for B. Manual steps 4d to 4f remain yours.
