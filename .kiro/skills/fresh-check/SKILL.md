---
name: fresh-check
description: Before answering any question about the current state of the project, task progress, or what has or hasn't been done, verify against git and the filesystem in this turn rather than relying on earlier context in the session. Use whenever asked "what's done", "is X finished", "where are we", or similar status questions, and before starting any new step.
---

## Rule

Never answer a question about current project state from memory, from earlier reasoning in this
session, or from a summary given to you. Before answering, run and base the answer only on this
turn's output:
- `git status --short`
- `git log --oneline -5`
- `npm run verify` (or the relevant test/lint command, if a specific module is in question)
- read the actual file(s) in question if the claim is about their content

If what you find contradicts something said earlier in this session (by you, by me, or by another
agent), say so explicitly rather than quietly going with the newer or older claim. State both and
let me decide which is right.

This applies even to quick questions, not just task execution. A wrong "yes it's done" is worse
than a short delay to check.
