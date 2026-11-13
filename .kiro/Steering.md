## Steering  

| File | What it does | Why it exists |
|---|---|---|
| **`product.md`, `tech.md`, `structure.md`** | The three foundation steering docs — product intent, tech stack/conventions, file layout. Generated at project start, refined on Nov 6. | Standard Kiro foundation files; this project's version encodes the costume model, the three tiers, and the engine's tuning rules. `tech.md` later needed a correction (tier thresholds 80%→75%) to stop contradicting the spec. |
| **`scope.md`** | Locked IN/OUT scope for the hackathon: web demo + dev `.deb` target, cut list (Steam, LLM, Windows, CI, tray, auto-start), the three gates (Nov 15, Dec 1, Dec 2), and a fallback ladder ordered by what to cut first if behind. | Written the night of the late start, to stop scope creep before it happened rather than fight it mid-build. Doubles as write-up evidence of a deliberate strategy, and as the thing that settles "should I add Steam back" arguments with yourself at midnight. |
| **`workflow.md`** | The working agreement: one step at a time, code+tests together, verify and paste raw output every step, never commit, never tick tasks, no delegated code steps, never report "done" from memory or a sub-agent's summary, no file/folder creation by the agent. | Written directly in response to the two cases where a delegated sub-agent reported a step done and the files didn't match it. Each rule traces to a specific failure: rule 10 (verify on disk) came from that; rule 11 (no delegation) came from the same incident; rule 12 (no file creation) came from the file-creation conventions you wanted to control yourself. |
| **`review.md`** (manual, `/review`) | Per-step check, run in the *same* session that built the work, right after a step: diff scope, test-count delta, requirement-to-test table, property-test inspection, and reconciliation against any earlier report. | Built as the first formalized "don't just trust the report" check, before `task-audit` existed as a skill. Kept deliberately distinct from `task-audit` once both existed — `review` is the cheap, same-session, per-step gate; `task-audit` is the more expensive, independent, end-of-task audit. |

## The underlying thread
Nearly every one of these exists because of a specific, named failure, not as speculative tooling:
- **`step-task`** ← Task 4's unpaused design decisions, and soft-delete steps reported done when they weren't.
- **`task-audit`** / **`review.md`** ← the recurring need to verify a "done" claim against disk, split into a same-session cheap version and a fresh-session skeptical version once both proved useful enough to keep separately.
- **`kirolog`** ← log entries that stated things as fact that later turned out stale or never-applied.
- **`fresh-check`** ← the general pattern underneath all of the above, generalized once it showed up a third time outside any task context.
- **`workflow.md`** ← the single incident (delegated sub-agent reports not matching disk) that produced three of its rules at once.
- **`scope.md`** ← the late-start realization that scope decisions needed to be made once, in writing, before fatigue made them for you.