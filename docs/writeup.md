**At a glance:** a ghost that reminds you to take breaks and gets scarier the longer you go, in three places (web demo, Linux desktop app, Kiro extension). Built spec-first with Kiro: 8 specs, 7 steering files, 7 skills, 1 hook, 2 custom agents, parallel cloud builders, about 1,780 tests. 

**[Try the live demo](https://game-custom-companion.vercel.app/)** (sound on, Coven, Run demo).


## Inspiration

I love how Kiroween leans into spooky and cute, and a themed hackathon pushed me to make the theme the product instead of decoration. The idea started from a problem I have myself.

I sit down to game for a bit or get some work done, and when I look up from my laptop, it's midnight. Between my thesis project and learning new things, a "quick session" can swallow a whole evening. I wanted a reminder that feels caring and a little spooky instead of a "stop now" alarm.

Some apps have a break reminder that interrupts you and tells you to drink water. For me it had two problems: it stops what you're doing, and after a few days I ignore it because it always says the same thing. I wanted something that nudges you, gets more insistent the longer you go, and has enough character that you actually read it, while the choice stays with you.

It also had to be adjustable. If I'm about to submit an assignment, I don't want something overly intense pulling my focus right then. So I can pick a gentler intensity for moments like that.

Near the end, I noticed I'd been vibe coding past midnight myself. So the ghost moved into my editor too, as a Kiro extension that watches my coding time. I built something I would have wanted to exist.

## What it does

Costume Companion is a ghost that wears the costume you pick. Each costume brings its own look, sounds and lines, and you choose how far it may go: **Mild** stops it at scary (tier 1), **Intense** lets it reach nightmare (tier 2).

As you near your goal, it escalates in character, from spooky to scary to nightmare, and a real break calms it back down. It lives where you lose track of time: in a **Kiro extension** that counts your vibe-coding time in the status bar, in a **Linux desktop app** that notices when a game starts, and in a **web demo** you can try in a minute.

### Who it's for

Anyone whose "quick session" turns into a lost evening: gamers, students, and developers vibe coding with an agent at midnight. It's for people who ignore stern break alarms but would listen to a ghost that has a personality, and who want to choose how pushy it gets.

### Try it in 60 seconds

1. Open the web demo and pick the **Coven** costume.
2. Set the scare level to **Intense**. On Mild you'll never reach tier 2.
3. Turn your sound on and press **Run demo**. It walks the ghost from spooky to nightmare in about ten seconds.
4. Listen: a ghostly sound at tier 1, then an evil witch cackle at tier 2.
5. Press **Reset demo** before running it again, then try Xmas or Prism to hear how different they are.

![Coven on Intense, from spooky to nightmare](screenshots/coven-tier2.gif)

### Costumes

- **Coven:** a witch's hat, candlelight and a gold rim. Dry, spooky lines. Tier 1 arrives with a ghostly sound, and tier 2 with an evil witch cackle.
- **Prism:** no hat, just calm, iridescent and gently caring. This is the mode I use for study.
- **Xmas:** a Santa hat, a wreath and sleigh bells, with carols and elves in the lines.

Each costume has its own backdrop, rim colour, sounds and lines. Switching makes the ghost fly off and come back dressed. Each tier has its own sound, so you know at once how far the ghost has gone, and ten lines, so it doesn't say the same thing twice in a row.

![The ghost flies off and comes back in a new costume](screenshots/costume-swap.gif)

### Escalation: spooky, scary, nightmare

There are three tiers, and you can see and hear each one:

- **Tier 0, spooky:** the calm default.
- **Tier 1, scary:** the eyes narrow, the glow grows, and a reminder arrives as a toast with a sound and a line in the costume's voice.
- **Tier 2, nightmare:** the ghost shakes, its eyes go wide, the card rims shift toward red and the edges darken, and the reminder gets louder and nastier. Only on Intense.

I kept the tier logic in a pure function with no I/O, so I could test it with generated inputs and not only hand-picked examples.

![The ghost at spooky, scary and nightmare](screenshots/ghost-tiers-strip.png)

### Sessions: automatic or by hand

The Linux desktop app notices when a game starts and stops by watching running processes. The Kiro extension counts focused coding time and pauses after five idle minutes. In the web demo you start and stop a session by hand, or fast-forward time to see the tiers. There's also a small mini-game, **Ghost jump**, to play while you wait, and a Library where you can edit games, undo a removal and restore a removed game with its history.

![Ghost jump, the mini-game](screenshots/ghost-jump.gif)

### Goals and breaks

You set a daily limit, a longest continuous stretch and a break length. The ghost's tier depends on whichever you're closer to exceeding: your continuous stretch against your longest-stretch setting, or your total for the day against your daily limit. A break of the set length starts a new continuous stretch, so that part calms down. Your daily total doesn't reset until the next day.

### Notifications you control

Reminders appear as in-page toasts in the Whispers column (on wide screens), with a sound, and as system notifications on the desktop when the window isn't in focus. You can mute the sound, turn reminders off, and choose Mild or Intense. Each reminder offers "I'm taking a break" or Dismiss, and the ghost never blocks what you're doing. The ghost reminds you once per tier, on purpose: it nudges, it doesn't nag. It stays in its nightmare look until you take a real break.


### No accounts, no network calls

There are no accounts and no network calls at runtime. Everything stays on your device: in the browser, in the desktop app's settings folder, or in the editor's extension storage.

## How I built it

**Kiro at a glance:** 8 specs, 7 steering files, 7 skills, 1 hook, 2 custom agents, and parallel cloud builders in Kiro Web, with about 1,780 tests.

**Stack:** TypeScript, React, Vite and zod, tested with Vitest and fast-check, deployed on Vercel. The desktop app uses Electron and ships as a `.deb`. The extension uses the VS Code extension API, bundled with esbuild. I built in the Kiro IDE and planned and reviewed in Kiro Web. In the last days, Kiro Web also ran cloud builders, each on its own branch.

### Architecture

The engine is pure code. It takes events and a clock and returns a state and reminders, with no I/O. The clock, storage, process watching and notifications sit behind small interfaces called ports, and each platform supplies its own adapters. A lint rule stops the core from importing adapter code. That split let me test the engine with generated inputs and run the same engine in a browser demo with a fake clock, in an Electron window and inside the editor.

The web app is deployed on Vercel. I checked the live URL in a private window to confirm it loads without a login.

### Spec-driven development

I split the project into eight specs, each with requirements, a design and a task list in `.kiro/specs/`:

- **core-engine:** the pure engine: sessions, totals, tiers, reminders. 495 tests before any UI existed.
- **platform-and-web-shell:** ports, adapters, the web demo and its fast-forward clock. The suite reached 689 tests.
- **theme-engine:** costume packs: accents, sounds, lines, validation.
- **ghost-ui-and-glass:** the glass cards, the ghost, toasts, motion and accessibility.
- **pack-worlds:** the Prism and Xmas costumes, backdrops, rims, welcome notes and the costume swap.
- **desktop-electron:** the Linux desktop app that watches real game processes, built by a cloud builder on its own branch.
- **kiro-extension:** the ghost in the editor, counting coding time.
- **stretch-game:** Ghost jump, the mini-game in the web demo.

The final suite has about 1,780 tests.

### Steering docs

Seven files live in `.kiro/steering`:

- `product.md`, `tech.md` and `structure.md` are the foundation: what the product is, the stack and conventions, and the file layout. They encode the costume model, the three tiers and the engine's tuning rules. `tech.md` needed one correction (tier thresholds from 80% to 75%) because it contradicted the spec.
- `scope.md` fixes what's in and out, with a fallback ladder ordered by what to cut first if I fall behind. I wrote it on the night I started late, so the scope decisions were made once, in writing, before tiredness made them for me.
- `workflow.md` is my working agreement with the agent: one step at a time, code and tests together, `npm run verify` with raw output pasted every step, never commit, never tick tasks, and never report "done" from memory or from a sub-agent's summary. Each rule traces to a failure. A delegated sub-agent twice reported a step done when the files didn't match, which produced three of the rules. Weak property tests, vacuous tests and audits that ran `git checkout` produced the mutation-testing and no-repo-changes rules.
- `review.md` is a manual `/review`: a cheap same-session check right after each step. It stays separate from `task-audit`, the more expensive check in a fresh session at the end of a task.
- `electron-branch.md` held the rules for the cloud builders on the Electron branch: they commit, a verifier sub-agent writes a verdict per task, and two rejections stop the work. It was switched to manual before the merge, so those rules never applied on main.

### Skills

I wrote seven skills, and each one came from a specific failure. The three that mattered most:

- `step-task` runs a numbered list of sub-steps one at a time: code and tests together, verify, stop, wait for me to say "continue". It never commits and never ticks a checkbox. I built it after the first Task 4 delivery of the engine spec made design calls without pausing, and after a batch of work was reported done that wasn't on disk.
- `plan-review` reviews a plan before anything is built, in a fresh session, and re-reads every quoted line from disk. On its first run it found a missed requirement and several tests that a trivially wrong implementation would have passed.
- `task-audit` audits a finished task in a fresh session that has no memory of building it. I built it because every "done" from the agent that did the work needed a manual double-check. Three of these audits ran `git checkout` or `git stash` despite a written rule not to, so the rule was moved into the `verifier` agent as a tool limit.

The others are `task-plan`, `plan-finalize`, `kirolog` and `fresh-check`, all in `.kiro/skills`.

### Agent hook

I have one hook, `core-tests-on-save`. When the agent saves a TypeScript file under `src/core`, it tells the agent to run `npx vitest run src/core --reporter=dot`, report the pass and fail counts, and not call the step done if anything fails.

My first version was a command hook, but its output never reached the agent. I switched to an agent hook, which works: in a live check it ran the suite by itself and correctly reported a deliberately broken test (1 failed, 153 passed). The cost is one agent turn per firing. I confirmed it fires on agent edits; whether it fires on a manual save in the editor is untested.

### Custom agents

- **`verifier`** (`.kiro/agents/verifier.md`) audits finished work and reviews plans, following the `task-audit` skill. Its tools are limited to reading files and running shell commands. The shell rules allow `git status`, `git diff`, `git log`, `git show`, `npm run verify` and `npx vitest --run`, and deny `git checkout`, `git switch`, `git stash`, `git reset`, `git clean`, `git restore`, `git commit`, `git push` and `rm`. A rule in a prompt can be ignored, but a tool limit stops the command from running at all. I checked that the limit holds in the Kiro IDE. What it caught: the spec 3 review found 3 errors and 11 gaps before any code existed, and it traced the fast-forward bug to one line (`sessions.ts:161`).
- **`electron-verifier`** was meant for the cloud builders, but custom agents aren't available in Kiro Web. There the builders used a general sub-agent with the same read-only rules written into the prompt, and an independent audit checked each branch before I merged it.

### MCP

**Left out on purpose.** Costume Companion runs entirely on your device (browser, desktop app, editor) with no network calls at runtime. That's a privacy decision, and it also meant there was no outside service for an agent to connect to. Everything I needed was covered by Kiro's built-in tools, so I put the setup time into skills and a verifier agent, which fixed problems I actually hit.

### Property-based testing

Fourteen test files use fast-check. The harder lesson was that a property test can pass while checking nothing. I ran mutation checks on every sub-step: break the code on purpose, run the whole test file, and confirm a test fails. One property generator caught a seeded mutation in only 20 to 40% of runs until I changed it to draw ordered pairs. My bar became 18 of 20 runs.

### Manual checks

After the shell spec passed its automated tests, I ran ten manual checks on a local build and then on the live site. They found the fast-forward bug that the tests missed. I added a manual-check task to each later spec.

### Vibe coding vs. specs

I started with vibe planning in Kiro. Its quiz-style questions helped me settle decisions, and a quick spec pinned down what the app needed. When I built, I mostly vibe-prompted at first, and on Task 4 of the engine spec I rushed: I started without breaking the task down, and the IDE skipped parts. After that I split every task into small steps before building and added a workflow steering file. Since then, a structured plan has run better for me than a default agent. The cost was time: planning and checking each task slowed me down for a few days, and building the skills and agents took time before they started paying off.

### Cloud builders in parallel

In the last week I used Kiro Web's cloud sessions as builders. The desktop app, the extension, the new themes, the mini-game and soft delete were each built in their own session on their own branch. Each task was checked by a verifier sub-agent that wrote a verdict file. An integration session merged the branches, and an independent reviewer drove the built app in a headless browser and listed what a judge would notice first. That let me test on my laptop while several builders worked, and it's why the last days produced more than the first weeks.

### Kiro apps compared

I built in the **Kiro IDE**, with autopilot off so I could review each change and run commands myself. **Kiro Web** was my planning and review partner, and in the last week it ran the cloud builders on their own branches. I used the **Kiro Android app** to check sessions and answer questions when I was away from my laptop. I didn't use the CLI or Kiro Crew.

### Kiro powers

I didn't use powers for this build. My workflow already covered what they bundle: the builders worked with git directly, and my checks ran through my own skills and the verifier agent. For the final UI review, a cloud session needed a real browser; it couldn't keep a server running for the Playwright power in its sandbox, so it installed Playwright itself and drove the built app with a short script. That's the place a power would have saved setup time, and I'd try one there next time.



## Challenges I ran into

I started late and had less time than I wanted, so I cut the scope. I also fell into a rabbit hole building a hook before I decided what I actually needed.

At that point the suite had 680 tests, and the hardest bug passed all of them. In a manual check of the demo's fast-forward button, the session closed instead of advancing. The demo clock is real time plus an offset, and real drift pushed the first step past the engine's 120-second suspend limit. The tests froze real time, so they could never see it. A verifier traced it to one line, and the fix holds real time during an advance.

Two bugs only showed up outside the tests. In the desktop app the reminder sound stayed silent until I clicked the window, because the audio only unlocked on a click. And on the live site the cards had lost their glass blur: the CSS minifier kept only the last of two `backdrop-filter` lines, and the dev server never minified, so only the production build showed it.

## Accomplishments I'm proud of

One engine running in three places (web, desktop, editor), with about 1,780 tests. My own drawings: the ghost and both hats. The ghost noticing a real program on my laptop and reminding me with a desktop notification. Finishing a desktop app, an extension and a mini-game in the last days because the specs and verifiers let several builders work in parallel.

The best moment was on Dec 1: I was watching a movie, the desktop app noticed the browser running, and a system notification from my own ghost appeared. A day later the `.deb` installed on my laptop like any other app. Even with an agent doing most of the typing, that excitement didn't go away.

## What I learned

- The agent that built something tends to agree with itself, so I check in a fresh session.
- A written rule gets forgotten. A tool limit doesn't.
- 680 passing tests did not mean the fast-forward button worked. Only a manual check found it.
- Building my own skills and agents made me slower for a few days and faster after that.
- The log skill catches mistakes I make when tired, mostly in docs.
- With a month I couldn't build everything, so I cut scope in writing early.
- I don't like coding as much as I like solving problems. Something working always shows the next problem to solve.
- It's ironic to build a break reminder while not taking breaks. The ghost was right more often than I was.

## Known limits

- The desktop app is Linux only (it reads `/proc`). On Linux Mint, press Show on the notification to bring the window back.
- One reminder per tier per stretch is deliberate, but some people will want it to repeat while they keep playing; that's the first thing on the list below.
- The extension can't see you reading Kiro's chat panel, so long reading pauses count as idle.
- In the web demo, a fast-forward jump plays only the last sound, and the reminder text uses the end of the jump.

## What's next for Costume Companion

Repeating reminders while you keep playing, a reminder frequency setting, a Windows build, publishing the extension on Open VSX, and an authoring kit for making your own costume.
