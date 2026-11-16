# Scripts

| Script | Run with | What it does | Why it exists |
|---|---|---|---|
| **`verify.sh`** | `npm run verify` | Prints git status (unstaged and staged), typecheck exit code, lint exit code, the test summary with exit code, every task checkbox in `tasks.md` (done `[x]`, in-progress `[-]`, and not-started `[ ]`), and the last 5 commits. Changes nothing, commits nothing. | Built after reports claimed a step was done when the files didn't match it, and after discovering the typecheck script had been checking 0 files for days. One command produces the raw evidence `workflow.md` and the `step-task`/`task-audit` skills require, at no credit cost. Fixed once: the task-ticks pattern originally missed unticked `[ ]` items, only showing done and in-progress tasks. |
| **`log-stub.sh`** | `npm run log:stub` | Prints a log-entry skeleton pulled from git: today's commits since midnight, and the current test count, with blank fields for decisions and what went wrong. | Built so manual log entries and the `kirolog` skill start from real facts instead of memory. Originally printed a credits/hours line; removed after the decision to stop tracking credits and hours per-session in the log. |
