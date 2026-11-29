## Inspiration

I love how Kiroween leans into spooky and cute and a themed hackathon pushed me to make the theme the product instead of decoration. The idea started from a problem I have myself.

I sit down to game for a bit or get some work done and when I look up from my laptop, it's midnight. Between my thesis project and learning new things, a "quick session" can swallow a whole evening. I wanted a reminder that feels caring and a little spooky instead of a "stop now" alarm.

Some apps have a break reminder that interrupts you and tells you to drink water. For me it had two problems: it stops what you're doing and it's easy to dismiss. I wanted something that nudges you and leaves the choice with you.

It also had to be adjustable. If I'm about to submit an assignment, for example, I don't want something overly intense pulling my focus right then. So I can pick a gentler intensity for moments like that.


## What it does

Costume Companion is a ghost that wears the costume you pick. You choose its character, its sound, and how intense it's allowed to get, including a gentle setting for work and study that keeps the ghost mild.

As you near your goal, it escalates in character, from spooky to scary to nightmare and a real break calms it back down. You can start a session automatically when a game launches or by hand for anything else, like studying.

### The costume: three choices

### Escalation: spooky, scary, nightmare

There are three tiers. As you get closer to a limit, the reminders move from
spooky to scary to nightmare. I kept the tier logic in a pure function with no
I/O, so I could test it with generated inputs and not only hand-picked
examples.


### Sessions: automatic or by hand

### Goals and breaks

You set a daily limit, a longest continuous stretch and a break length. The
ghost's tier depends on whichever you are closer to exceeding: your continuous
stretch against your longest-stretch setting, or your total for the day
against your daily limit. A break of the set length starts a new continuous
stretch, so the
continuous part calms down. Your daily total does not reset until the next
day.


### Notifications you control

### No accounts, no network calls

There are no accounts and no network calls at runtime. Everything is stored locally in the browser.



## How I built it

### Overview: the stack and the Kiro apps I used

TypeScript, React, Vite and zod, tested with Vitest and fast-check, deployed on
Vercel.

From Kiro I used specs, steering files, skills, one hook and one custom agent,
in the Kiro IDE for building and Kiro Web for planning and review.


### Architecture

The engine is pure code. It takes events and a clock and returns a state and
reminders, with no I/O. The clock, storage, process watching and notifications
sit behind small interfaces called ports, and the web app supplies the
adapters. A lint rule stops the core from importing adapter code. That split
let me test the engine with generated inputs and run the same engine in a
browser demo with a fake clock.

### Deployment

The web app is deployed on Vercel. The first deploy, on Nov 20, went through
without problems, and I checked the live URL in a private window to confirm it
loads without a login.


### Spec-driven development

I split the project into specs: core-engine, platform-and-web-shell,
theme-engine and ghost-ui-and-glass. Each has requirements, a design and a task
list. The engine spec produced 495 tests before any UI existed. The shell spec
reached 689. Writing requirements first meant the verifier could trace each
requirement to a test, and it caught gaps in the plan before code existed.


### Steering docs

I keep six steering files in `.kiro/steering`.

`product.md`, `tech.md` and `structure.md` are the foundation: what the product
is, the stack and conventions, and the file layout. They encode the costume
model, the three tiers and the engine's tuning rules. `tech.md` needed one
correction (tier thresholds from 80% to 75%) because it contradicted the spec.

`scope.md` fixes what is in and out for the hackathon, with a fallback ladder
ordered by what to cut first if I fall behind. I wrote it on the night I
started late, so the scope decisions were made once, in writing, before
tiredness made them for me.

`workflow.md` is my working agreement with the agent: one step at a time,
code and tests together, `npm run verify` with raw output pasted every step,
never commit, never tick tasks, and never report "done" from memory or from a
sub-agent's summary. Each rule traces to a failure. A delegated sub-agent twice
reported a step done when the files didn't match, which produced three of the
rules. Weak property tests, vacuous tests and audits that ran `git checkout`
produced the mutation-testing and no-repo-changes rules.

`review.md` is a manual `/review`: a cheap same-session check right after each
step. It stays separate from `task-audit`, which is the more expensive check in
a fresh session at the end of a task.


### Skills

I wrote seven skills, and each one came from a specific failure. The three that mattered most:

`step-task` runs a numbered list of sub-steps one at a time: code and tests
together, verify, stop, wait for me to say "continue". It never commits and
never ticks a checkbox. I built it after the first Task 4 delivery of the engine spec made design
calls without pausing, and after a batch of work was reported done that was not
on disk.

`plan-review` reviews a plan before anything is built, in a fresh session, and
re-reads every quoted line from disk. On its first run it found a missed
requirement and several tests that a trivially wrong implementation would have
passed.

`task-audit` audits a finished task in a fresh session that has no memory of
building it. I built it because every "done" from the agent that did the work
needed a manual double-check. Three of these audits ran `git checkout` or
`git stash` despite a written rule not to, so the rule was moved into the
`verifier` agent as a tool limit.

The others are `task-plan`, `plan-finalize`, `kirolog` and `fresh-check`. They
are in `.kiro/skills`.


### Agent hooks

I have one hook, `core-tests-on-save` (`.kiro/hooks/core-tests-on-save.json`).
When the agent saves a TypeScript file under `src/core`, the hook tells it to
run `npx vitest run src/core --reporter=dot` before finishing, report the pass
and fail counts, and not call the step done if anything fails.

I wanted the tests to run without my asking each time. My first version was a
command hook that ran the suite in the background and wrote to a log file. A
trace file showed it ran, but its output never reached the agent, which
reported seeing nothing. I switched to an agent hook, which does work. In a live
check it ran the suite by itself and correctly reported a deliberately broken
test (1 failed, 153 passed).

The cost is one agent turn per firing, where a command hook would be free. I
confirmed it fires on agent edits to `src/core`. I never cleanly confirmed
whether it fires on a manual save in the editor, so I treat that as untested.


### Custom agents

I have one custom agent, `verifier` (`.kiro/agents/verifier.md`). It audits
finished work and reviews plans, and it follows the `task-audit` skill. Its
tools are limited to reading files and running shell commands. The shell rules
allow `git status`, `git diff`, `git log`, `git show`, `npm run verify` and
`npx vitest --run`. They deny `git checkout`, `git switch`, `git stash`,
`git reset`, `git clean`, `git restore`, `git commit`, `git push` and `rm`.

I built it because three audits ran `git checkout` or `git stash` even though
a written rule forbade it. A rule in a prompt can be ignored. A tool limit
stops the command from running at all. I checked that the limit holds in the
Kiro IDE.

What it caught: the spec 3 review found 3 errors and 11 gaps before any code
existed, and it traced the fast-forward bug to one line
(`sessions.ts:161`).


### MCP

**Left out on purpose.** Costume Companion runs entirely in the browser with no network calls at runtime. That's a privacy decision, and it also meant there was no outside service for an agent to connect to. Everything I needed from Kiro (reading files, editing code, running `git`, `npm run verify` and Vitest) was covered by its built-in tools. With a month to build, I put the setup time into skills and a verifier agent, which fixed problems I actually hit.


### Property-based testing

Twelve test files use fast-check. The harder lesson was that a property test
can pass while checking nothing. I ran mutation checks on every sub-step: break
the code on purpose, run the whole test file, and confirm a test fails. One
property generator caught a seeded mutation in only 20 to 40% of runs until I
changed it to draw ordered pairs. My bar became 18 of 20 runs.


### Manual checks

After the shell spec passed its automated tests, I ran ten manual checks on a
local build and then on the live site. They found the fast-forward bug that
the tests missed. I added a manual-check task to each later spec.


### Vibe coding vs. specs

I started with vibe planning in Kiro. Its quiz-style questions helped me settle
decisions, and a quick spec pinned down what the app needed. When I built I
mostly vibe-prompted at first, and on Task 4 of the engine spec I rushed: I
started without breaking the task down, and the IDE skipped parts. After that I
split every task into small steps before building and added a workflow steering
file. Since then, a structured plan has run better for me than a default agent.
The cost was time: planning and checking each task slowed me down for a few
days, and building the skills and agents took time before they started paying
off.



## Challenges I ran into

I started late and had less time than I wanted, so I cut the scope. I also fell into a rabbit hole building a hook before I decided what I actually needed.

At that point the suite had 680 tests, and the hardest bug passed all of
them. In a manual check of the demo's fast-forward
button, the session closed instead of advancing. The demo clock is real time
plus an offset, and real drift pushed the first step past the engine's 120
second suspend limit. The tests froze real time, so they could never see it. A
verifier traced it to one line, and the fix holds real time during an advance.


## Accomplishments I'm proud of



## What I learned

- The agent that built something tends to agree with itself, so I check in a
  fresh session.
- A written rule gets forgotten. A tool limit doesn't.
- 680 passing tests did not mean the fast-forward button worked. Only a manual
  check found it.
- Building my own skills and agents made me slower for a few days and faster
  after that.
- The log skill catches mistakes I make when tired, mostly in docs.
- With a month I couldn't build everything, so I cut scope in writing early.


## Known limits

- Automatic start when a game launches is simulated in the web demo. The web
  app cannot see your real processes. A desktop app that does is not built yet.
- One costume pack ships, with two intensity settings.
- After a long real-world suspend, the web demo can keep a game marked as
  running until you press Stop, then Start.
- In a fast-forward jump in the demo, only the last sound plays, and the
  reminder text uses the end of the jump.


## What's next for Costume Companion

A desktop app that watches real game processes, a second costume pack, a
notification frequency setting, and a small mini game for the web demo.








