## Agents

| Agent | What it does | Why it exists |
|---|---|---|
| **`verifier`** | Read-only auditor. Follows `task-audit`. Tools are limited to read and shell, with shell rules that allow `git status`, `git diff`, `git log`, `git show`, `npm run verify` and `npx vitest --run`, and deny `git checkout`, `git switch`, `git stash`, `git reset`, `git clean`, `git restore`, `git commit`, `git push` and `rm`. | Three audits ran `git checkout` or `git stash` despite a written rule. A rule in a prompt can be forgotten, but a tool limit cannot. Defined in `.kiro/agents/verifier.md`. |
