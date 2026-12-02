'use strict';

// Whole-file mutation runner for the desktop-electron loop.
//
// It edits files, so it only runs at the root of a throw-away copy (a folder with a .mutation-copy marker, made by
// in-copy.sh) that has no .git entry in it or in any parent folder. Anything else is refused (exit 4).
// Usage, from the repository root:
//   bash docs/handoff/mut/run-all.sh [name filter]        (copies the repo, runs every spec in the copy)
//   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <vitest filter> <spec.json>
// Example for one spec:
//   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs desktop/lib/validate.cjs desktop/lib/validate.test.mjs docs/handoff/mut/specs/validate.json
//
// A spec is a JSON array of { "name", "from", "to" }. For each entry the runner
//   0. first runs the tests once on the unmutated file and aborts if they fail (exit 3),
//   1. restores the file from its backup,
//   2. replaces `from` with `to` once (`from` must occur exactly once, else the entry is reported
//      as PATTERN NOT UNIQUE OR MISSING and counted as a survivor),
//   3. runs `npx vitest run <filter>` and reads the exit code and the summary,
//   4. prints KILLED (tests failed) or SURVIVED (tests passed), the Tests line, and "skipped 0"
//      when vitest printed no "N skipped" summary.
// At the end it restores the file with cp and compares it with cmp. A normal end and an uncaught error restore
// the file (process 'exit' handler). Signals do NOT restore it mid-run: the mutant loop is synchronous (spawnSync),
// so the SIGINT and SIGTERM handlers cannot run until the whole loop has ended; and a hard kill (SIGKILL, SIGHUP)
// cannot be handled at all. That does not matter: the file is in a copy that is deleted, and the real tree is never
// touched. One effect to know: when Ctrl-C reaches the vitest child (same process group), that child ends with a
// signal, the run reads a non-zero exit, and the mutant is printed as KILLED with a "?" in the Tests column. Such a
// KILLED line is not evidence; run the spec again without interrupting it.
// Backups live in a fresh directory under the OS temp folder.
// It never touches git. It only writes the mutated file inside the copy it runs in.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const [file, filter, specFile] = process.argv.slice(2);
if (!file || !filter || !specFile) {
  console.error('usage: node docs/handoff/mut/mutate.cjs <file> <vitest filter> <spec.json>');
  process.exit(2);
}

const repo = process.cwd();
const MARKER = '.mutation-copy';

function refuse(reason) {
  console.error(
    `REFUSED: ${reason}\n` +
      'mutate.cjs edits files, so it only runs at the root of a throw-away copy made by in-copy.sh.\n' +
      'Use: bash docs/handoff/mut/run-all.sh [filter]   or   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <filter> <spec>',
  );
  process.exit(4);
}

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
const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mut-'));
const backup = path.join(backupDir, path.basename(file) + '.orig');
fs.copyFileSync(target, backup);
const original = fs.readFileSync(backup, 'utf8');
const mutants = JSON.parse(fs.readFileSync(path.resolve(repo, specFile), 'utf8'));

let restored = false;
function restore() {
  if (restored) return;
  restored = true;
  spawnSync('cp', [backup, target]);
}
process.on('exit', restore);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    restore();
    process.exit(130);
  });
}

// The unmutated file must pass first. Otherwise every mutant would count as killed.
const baseline = spawnSync('npx', ['vitest', 'run', filter], { cwd: repo, encoding: 'utf8' });
if (baseline.status !== 0) {
  console.log('BASELINE FAILS: the tests do not pass on the unmutated file; no mutant was run.');
  process.exit(3);
}
const baselineTests = ((baseline.stdout + baseline.stderr).replace(/\x1b\[[0-9;]*m/g, '').match(/Tests\s+(.*)/) || [, '?'])[1].trim();
console.log(`baseline (unmutated): ${baselineTests}`);

let survived = 0;
for (const [index, mutant] of mutants.entries()) {
  const label = `#${index + 1} ${mutant.name}`;
  const first = original.indexOf(mutant.from);
  if (first < 0 || original.indexOf(mutant.from, first + 1) >= 0) {
    console.log(`${label}: PATTERN NOT UNIQUE OR MISSING`);
    survived++;
    continue;
  }
  fs.writeFileSync(target, original.slice(0, first) + mutant.to + original.slice(first + mutant.from.length));
  const run = spawnSync('npx', ['vitest', 'run', filter], { cwd: repo, encoding: 'utf8' });
  const output = (run.stdout + run.stderr).replace(/\x1b\[[0-9;]*m/g, '');
  const tests = (output.match(/Tests\s+(.*)/) || [, '?'])[1].trim();
  const skipped = /\d+ skipped/.test(output) ? 'SKIPPED PRESENT' : 'skipped 0';
  const killed = run.status !== 0;
  if (!killed) survived++;
  console.log(`${label}: ${killed ? 'KILLED' : 'SURVIVED'} | ${tests} | ${skipped}`);
}

fs.copyFileSync(backup, target);
restored = true;
const same = spawnSync('cmp', [backup, target]);
console.log(`restore cmp exit=${same.status} (0 = identical)`);
console.log(`mutants=${mutants.length} survived=${survived}`);
process.exit(same.status === 0 ? 0 : 1);
