# Mutation scripts for the desktop-electron loop

These are the scripts (not the outputs) the builder uses for the mutation loops, so an audit can re-run them.
Run everything from the repository root, on branch electron, with `node_modules` installed.

**The real working tree is never edited.** Mutation edits source files, so every run happens in a throw-away copy of the
repository in a new folder under the OS temp directory:

```
bash docs/handoff/mut/run-all.sh            # every spec, about 10 minutes
bash docs/handoff/mut/run-all.sh validate   # only specs whose file name contains "validate"
bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <vitest filter> <spec.json>   # one spec by hand
```

`in-copy.sh` finds the real repository from its own location (so it works from any folder), builds the copy from
`git ls-files --cached --others --exclude-standard` (tracked files and untracked files that are not ignored, so uncommitted work
is tested too; ignored files such as `dist` and `desktop/app` are not copied; no `.git`), writes a marker file `.mutation-copy`
in the copy, links `node_modules` from the real repository (it stops with a message if `node_modules` is missing), runs the
command at the root of the copy, and removes the copy at the end. It prints a fingerprint of the real tree (a hash of `git status`,
`git diff` and `git diff --cached`) before and after, and fails if they differ. `run-all.sh` calls it for you.

`mutate.cjs` cannot be pointed at a real tree by mistake: it refuses (exit 4) unless the current folder holds the `.mutation-copy`
marker, and also refuses if the current folder or any parent folder has a `.git` entry. Starting it from a subfolder such as
`desktop/` is refused too, and so is a file path that leaves the copy. Setting `MUT_IN_COPY=1` by hand does not help: `mutate.cjs`
checks the marker, not the variable.

Interrupted runs: `mutate.cjs` restores the mutated file at a normal end and after an uncaught error (its `exit` handler). It does
**not** restore on a signal in the middle of a run: the mutant loop is synchronous, so the SIGINT and SIGTERM handlers cannot run until the
loop has ended, and a hard kill (SIGKILL, SIGHUP) cannot be handled at all. This is harmless for the files, because the mutated file is in
a throw-away copy and the real tree was never touched. It matters for the results: if Ctrl-C reaches the vitest child (same process
group), that child ends with a signal, the run sees a non-zero exit, and the mutant is printed as `KILLED` with a `?` in the Tests column.
A `KILLED` line like that is not evidence. Run the spec again without interrupting it.

## How a run works

`mutate.cjs` first runs the tests once on the unmutated file and stops with `BASELINE FAILS` (exit 3) if they do not pass, because a failing
suite would make every mutant look killed. Then it reads a spec (a JSON array of `{ name, from, to }`). For every entry it replaces `from` with `to` once in the
target file (`from` must occur exactly once, otherwise the entry is reported as `PATTERN NOT UNIQUE OR MISSING` and counted
as a survivor), runs `npx vitest run <filter>`, and prints `KILLED` (the tests failed) or `SURVIVED` (they passed), the
Tests line and `skipped 0` (no "N skipped" in the vitest output). At the end it restores the file in the copy with `cp` and compares
it with `cmp` (`restore cmp exit=0`). It restores the file at a normal end and after an uncaught error, not on a signal (see "Interrupted runs" above). Backups go to a fresh folder under the
OS temp directory. It does not use git.

If you change a source file, a pattern may stop matching. The runner then says so; update the spec.

## Specs

| Spec (docs/handoff/mut/specs/) | Mutated file | Tests it runs against | Mutants |
|---|---|---|---|
| parseProcesses.json | desktop/lib/parseProcesses.cjs | desktop/lib/parseProcesses.test.mjs | 33 |
| validate.json | desktop/lib/validate.cjs | desktop/lib/validate.test.mjs | 18 |
| presence.json | src/adapters/desktop/presence.ts | src/adapters/desktop/presence.test.ts | 37 |
| desktopProcessWatcher.json | src/adapters/desktop/desktopProcessWatcher.ts | src/adapters/desktop/desktopProcessWatcher.test.ts | 27 |
| osNotifier.json | src/adapters/desktop/osNotifier.ts | src/adapters/desktop/osNotifier.test.ts | 35 |
| buildDesktopApp.json | src/app/buildDesktopApp.ts | src/app/buildDesktopApp.test.ts | 50 |
| mainDesktopEntry.json | src/app/main.desktop.tsx | src/app/buildDesktopApp.test.ts (text assertions on the entry) | 24 |
| zodJitless.json | src/adapters/desktop/zodJitless.ts | src/adapters/desktop/zodJitless.test.ts | 3 |
| consoleWarnings.json | src/adapters/desktop/consoleWarnings.ts | src/adapters/desktop/consoleWarnings.test.ts | 7 |
| source.json | desktop/lib/source.cjs | desktop/lib/source.test.mjs | 22 |
| appPath.json | desktop/lib/appPath.cjs | all of desktop/lib | 17 |
| preload.json | desktop/preload.cjs | desktop/lib/preload.test.mjs | 24 |
| main-config.json | desktop/main.cjs | desktop/lib/window.config.test.mjs | 46 |
| main-behaviour.json | desktop/main.cjs | all of desktop/lib | 85 |
| csp.json | index.desktop.html | all of desktop/lib | 17 |
| package-scripts.json | desktop/package.json | desktop/lib/window.config.test.mjs | 6 |
| package-build.json | desktop/package.json | desktop/lib/package.config.test.mjs | 13 |

## Expected survivors (all equivalent mutants, with the reasoning accepted in the verdicts)

| Spec | Mutant | Why it cannot change behaviour |
|---|---|---|
| parseProcesses.json | #29 `parseFake: LF only split` | A leftover `\r` is removed by `line.trim()`. |
| presence.json | #34 `iterates live keys (no copy)` | Deleting the current entry of a Map during `for...of` is defined and skips nothing. |
| source.json | #10 `both-null skip removed` | The empty entry gives no name in parseProcesses (empty comm, empty cmdline). |
| source.json | #12 `comm fallback removed`, #13 `cmdline fallback removed` | parseProcesses treats a non-string field as empty. |
| osNotifier.json | #15 `missing Notification not handled` | Without the early return, reading `notification.permission` throws a TypeError, which the try block right after it swallows: only the toast shows either way. |
| appPath.json | #7 `isAbsolute removed (equivalent on POSIX)` | `path.relative` returns an absolute path only across Windows drives. The app is Linux only. |
| main-behaviour.json | #15 `window destroyed guard in poll removed` | The throw from reading `webContents` of a destroyed window is swallowed by the try block in `poll`; nothing observable changes. |

Any other survivor is a test gap and must be fixed or argued in the report (decision D10).

## Rules for drafts

Verifier and audit drafts go in the OS temp folder only, never in the repository. A verifier may use these scripts but must
not commit anything except its own verdict file.
