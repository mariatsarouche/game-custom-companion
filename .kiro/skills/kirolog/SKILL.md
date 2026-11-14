cp .kiro/skills/kirolog/SKILL.md /tmp/kirolog.bak
cat > .kiro/skills/kirolog/SKILL.md <<'EOF'
---
name: kirolog
description: Write or update today's entry in docs/kiro-log.md using only facts verified from git and the filesystem this turn. Use when asked to log progress, write a log entry, or update the kiro log.
---

## Rules

1. Before writing anything, run and base the entry ONLY on this turn's output:
   - `bash scripts/log-stub.sh` (commits since midnight, test count)
   - `git log --oneline -10`
   - `npm run verify` (for the current test count, typecheck/lint status)
2. Do not invent numbers. Never write credits or hours: no "Credits:" line, no "Hours:" line, not even
   as "n/a". If the stub prints a Credits/Hours placeholder, delete that line from the entry. If any
   other fact isn't visible from a command or a file, write "n/a" or ask me, never guess.
3. Tag the entry with its surface: [Kiro IDE], [Kiro Web], or both, per the authorship key at the
   top of docs/kiro-log.md. If unsure which surface did the work, ask.
4. Keep it short: what was built (with commit hashes), what was decided, anything that went wrong
   or surprised you (visible in files/git, not from memory), and what's next. No more than ~15 lines.
   Include a "Not tested" line when the work has known untested cases.
5. Edit docs/kiro-log.md only. Do not touch any other file. Do not commit — I commit after reviewing.
6. If an existing entry for today already exists, extend it rather than duplicating a new heading.
EOF
diff /tmp/kirolog.bak .kiro/skills/kirolog/SKILL.md
