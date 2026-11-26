C. FINAL SUB-STEPS
Labels: 6a 6b 6c 6d 6e 6f 6g 6h | 7a 7b 7c 7d 7e 7f 7g 7h 7i 7j | 8a 8b 8c 8d 8e | 9a 9b 9c 9d 9e

These match ^[0-9]+(\.[0-9]+)?[a-z]$. Each task starts at a, the letters are consecutive, and the last in each task is the read-only cross-check. Task 7 gains one letter (7f) for the Q5 error rule, so the draft's 7f to 7i become 7g to 7j.

Standing conventions are unchanged from the draft. One criterion is one it(). There is no it.each and no regex characters in names. Mutation runs use the whole test file with no -t, and the skipped count must be 0. Mutation sub-steps are 6b, 7a, 7c to 7h, 8a, 8b and 9b. CSS tests get one deliberate failure each, and TSX sub-steps use grep evidence only. Run everything with SPEC=ghost-ui-and-glass npm run verify. Use the lighter process, and the builder reports once per task unless a sub-step turns verify red.

Task 6 (start 896)
6a glass.css and glassCss.test.ts. R2.1, R6.1, R7.x, R9.x. Tests 2. Count 898 (896+2).

C1 card content classes exist in glass.css. Needs at least 7 selectors found, with a liveness check on the list length.
C2 card content classes take colour, gap and border from tokens.
Deliberate failure: rename .stat-today to .stat-todayx and C1 fails. Add color: #fff and C2 and the hexScan test fail.
6b companionView.ts and test. R6.1 to R6.3, R3.3. Export companionView(snapshot, tier). Tests 3. Count 901 (898+3).

C1 companionView floors today, week and continuous through floorMinutes. Inputs 59.9, 0.99, 90.5 and 119.99 give 59, 0, 90 and 119.
C2 companionView is idle exactly when there is no open session. No session with continuousMinutes 30 gives null. An open session with 0 gives 0.
C3 companionView names the tier and badge from the argument, not from the snapshot. Snapshot tier 2 with arg 1 gives scary and "Tier 1". Cover all three tiers.
Mutations (each caught by the named test):
round instead of floor: C1.
no floor on continuous: C1.
idle as continuousMinutes === 0: C2.
idle returns 0: C2.
snapshot.tier instead of the arg: C3.
swap today and week: C1.
badge Tier ${tier + 1}: C3.
swap the names of tiers 1 and 2: C3.
6c CompanionCard.tsx and App.tsx. R6.1 to R6.3. Tests 0. Count 901.

Evidence by grep:
companionView|floorMinutes is present in the card.
snapshot.tier has 0 hits in the card.
presentationTier = effectiveTier(...) and <CompanionCard are in App.tsx.
Every card gets presentationTier. Only DemoCard gets snapshot.tier.
6d LibraryCard.tsx and App.tsx. R7.1 to R7.4. Tests 0. Count 901.

C1: the list uses activeGames( and has no snapshot.games.map. The per-game minutes come from totals.perGame and carry the label "today" (Q12).
C2: the second field label is exactly "Executable or process name".
C3: parseGameForm runs, and setErrors([]) and the field resets sit only in the success branch.
Start and Stop render only when demo is defined.
6e GoalsCard.tsx and App.tsx. R9.1. Tests 0. Count 901.

C1: three fields validated through parseGoalsForm.
C2: setGoalErrors([]) comes before the dispatch, and a failed submit keeps the old goals.
C3: labels say minutes.
6f NotificationsCard.tsx and App.tsx. R9.2, R9.3. Tests 0. Count 901.

C1: each checkbox dispatches NotificationSettingsChanged with only its own key.
C2: the hints say "stops the toasts" and "stops the sound".
C3: grep -rni frequency src/ui prints 0 hits.
6g DemoCard.tsx and App.tsx. R11.1, R6.3. Tests 0. Count 901.

C1: defaultOpen={false}, with fast-forward buttons from FAST_FORWARD_STEPS calling shell.advance(step.ms), plus Reset demo, the log, the ignored count and the background-tab note.
C2: the engine tier is snapshot.tier, labelled as the engine tier. It is the only raw use apart from the presentationTier const.
C3: a private formatLogEntry with an exhaustive never switch, and no import from DevPanel.
App renders the card only when demo !== undefined.
6h cross-check, read-only. Verify should show 901 tests in 65 files.

Paste grep -rn "<GlassCard" src/ui --include=*.tsx. Expect 8 until 9d (Q7).
Map R6.1 to R6.3, R7.1 to R7.4, R9.1 to R9.3 and R11.1 to the tests and greps. List MISSING.
Task 7 (start 901)
7a buildWebApp.ts and its test. R11.2. New optional seedDemoGame?: boolean. Tests 3. Count 904 (901+3).

C1 seedDemoGame defaults to false and adds no game.
C2 seedDemoGame true seeds one demodemo game that demo controls can start. Name, source: 'manual' and executable are all demodemo. demo.startGame(id) opens one session.
C3 seedDemoGame does not re-add after a reboot, even when the game was removed.
Mutations:
default true: C1.
< to <= on games.length: C3.
seed on activeGames: C3.
name demo: C2.
executable demodemo.exe: C2.
source: 'steam': C2.
seed through engine.dispatch: C2.
seed twice: C2.
7b main.web.tsx. R11.2. Tests 0. Count 904. Evidence: grep -n seedDemoGame src/app/main.web.tsx.

7c runDemo.ts and test. R11.3. Export demoSteps(). Tests 2. Count 906 (904+2).

C1 demoSteps lists stopStart, advance 5400000, wait 3000, advance 1800000, wait 4000.
C2 demoSteps walks tiers 0, 1, 2 under the default goals. It uses computeTier with DEFAULT_GOALS at 0, 90 and 120 minutes. Expected literals are 0, 1 and 2.
Mutations:
5_400_000 to 5_340_000: C1 and C2.
1_800_000 to 1_740_000: C1 and C2.
swap the waits: C1.
wait 3000 to 300: C1.
drop stopStart: C1.
reorder the advances: C1.
minutes instead of ms: C1.
7d runDemo.ts and test. R11.3, R11.4. Export runDemo(steps, scheduler, actions, {onStep, onDone}), returning cancel. Tests 3. Count 909 (906+3).

Fake scheduler: setTimeout records {id, fn, ms}, clearTimeout records ids, setInterval and clearInterval throw, and fire() runs the earliest timer.
C1 runDemo runs actions in order and waits with setTimeout 3000 then 4000. The first actions run synchronously (Q5).
C2 runDemo reports step n of total and ignores waits in the count. onStep is called with (1,3), (2,3) and (3,3) before each action. A custom list of 2 actions and 1 wait gives total 2.
C3 runDemo with no steps calls onDone at once and sets no timer.
Mutations:
count waits: C2.
hardcode total 3: C2 custom list.
onStep after the action: C2.
swap the waits: C1.
no waiting: C1.
setInterval: C1 (the fake throws).
early onDone: C1.
double onDone: C1.
3000 to 3_000_000: C1.
7e runDemo.ts and test. R11.4. Tests 3. Count 912 (909+3).

C1 cancel during a wait clears the timer and skips the rest. Loop over two cases (first wait pending, second wait pending). It asserts one clearTimeout with the pending id, no further actions and no onDone. A stale fn runs nothing.
C2 cancel after completion does nothing.
C3 a second cancel does nothing.
Mutations:
flag without clear: C1.
clear without flag: C1 stale fn.
cancel calls onDone: C1.
cancel after done clears: C2.
double clear: C3.
clears only the first timer: C1.
7f runDemo.ts and test (new). R11.3, Q5. Tests 1. Count 913 (912+1).

C1 runDemo does not catch action errors. Loop over two cases.
A throwing first action propagates out of runDemo, with no timer set and no onDone.
A throwing action inside a timer callback propagates out of fire(), with no onDone and no later timer.
Mutations: wrap an action in try/catch (both cases), and call onDone in finally (both cases).
Vacuity: an actions object that never throws fails the "throws" assertion.
7g runDemo.ts and test. R11.2. Export demoGameId(games). Tests 3. Count 916 (913+3).

C1 demoGameId returns the id of the active game named demodemo.
C2 demoGameId returns null when there is no such game or it is removed.
C3 demoGameId skips a removed demodemo and finds an active one with the same name.
Mutations:
ignore removedAt: C2 and C3.
match by executable only: C1.
first match including removed: C3.
=== to .includes: C2 (the fixture has a name like "demodemo2").
case-insensitive: C2 (the fixture has "Demodemo").
'' instead of null: C2.
7h staleToasts.ts and test. R10.3. Export staleToastIds(toasts, tier). Tests 3. Count 919 (916+3).

C1 staleToastIds returns the ids of toasts above the tier, in order. Toasts at tiers 2, 0, 1, 2 with tier 1 give the two tier-2 ids. Tier 0 gives the tier 1 and tier 2 ids.
C2 staleToastIds keeps toasts at the tier and below. Tier 2 gives [].
C3 staleToastIds returns ids not toasts, and leaves the input untouched. Use a frozen input.
Mutations:
> to >=: C2.
> to <: C1.
swap the arguments: C1.
return all: C2.
return none: C1.
toasts instead of ids: C3.
sort: C1.
7i DemoCard.tsx and App.tsx. R11.3, R11.4. Tests 0. Count 919. The stale-toast effect is not here.

C1: Run demo shows "Step n of 3", cancels on a second press, and is disabled with a hint when demoGameId(...) === null.
C2: it cancels on unmount, and after a run the hint "Press Reset demo before running again." is shown (Q6, see risk 6).
C3: the actions use demo.stopGame then demo.startGame for stopStart and shell.advance for advance. grep -n "engine\.\(dispatch\|tick\)" prints 0 hits.
7j cross-check, read-only. Verify should show 919 tests in 67 files. Map R10.3, R11.2 to R11.4. R10.3 is covered only by the pure function until 8d.

Task 8 (start 919)
8a useTheme.ts and test. R5.2. Export resolveTheme(snapshot, themes). Tests 3. Count 922 (919+3).

It returns {tier, accent, roomUrl, patternUrl, accessoryUrl, characterName, modifierName, lookFor}.
C1 resolveTheme with no packs gives the token accent and no room, pattern or accessory. The accent is #8a63d2.
C2 resolveTheme tier is the engine tier capped by the modifier ceiling. Matrix of engine 0, 1, 2 against none, mild and intense.
C3 resolveTheme accent is the same at every tier. It equals tiers[0].accent. The fixture's three tier accents must differ.
Mutations:
accent from tiers[tier]: C3.
skip the ceiling: C2.
ceiling 1 for no modifier: C2.
ceiling from the other modifier: C2.
fallback #8a63d3: C1.
snapshot.tier for the capped value: C2.
8b useTheme.ts and test. R4.3, R5.1, R5.3. Tests 3. Count 925 (922+3).

C1 resolveTheme returns room, pattern, accessory and names from the active pack. A null pack field gives null.
C2 resolveTheme lookFor returns the pack accent for the raw tier without capping. With Mild, lookFor(2) returns tiers[2].accent (Q4).
C3 resolveTheme lookFor falls back to the token accent when no character is loaded. Check all three tiers.
Mutations:
lookFor ignores its argument: C2.
lookFor caps by the modifier: C2.
room for pattern: C1.
first pack instead of active: C1.
names swapped: C1.
no fallback: C3.
8c useTheme.ts and App.tsx. R5.1, R5.2. Export useTheme. Tests 0. Count 925.

C1: App passes theme.tier to Stage, Ghost, CompanionCard and RoomCard.
C2: the presentationTier const and the effectiveTier( import are gone (0 hits).
C3: snapshot.tier appears in App.tsx only for DemoCard.
8d App.tsx (and Stage.tsx or Ghost.tsx only if the precondition shows the behaviour missing). R4.3, R5.3, R10.3. Tests 0. Count 925.

C1: Stage sets only --accent, --glow and --ghost-scale. The pattern URL goes inline in a layer. The pack's per-tier background is unused (0 hits for 
.background
 in src/ui).
C2: the ghost gets rawSvg.get(theme.accessoryUrl) with toInlineSvg and a null branch (Q3).
C3: the stale-toast effect calls toasts.dismiss for each of staleToastIds(toasts.list(), theme.tier). Its dependencies are [theme.tier, toasts] and not the list. It never calls acknowledge. It removes toasts on any fall, including a switch to Mild (Q10).
The draft's separate "background unused" criterion is merged into C1 to keep 3 criteria.
8e cross-check, read-only. Verify should show 925 tests in 68 files. Map R4.3, R5.1 to R5.3, R10.3. The toast-accent check waits for Task 11.

Task 9 (start 925)
9a glass.css and glassCss.test.ts. R8.2, R8.4. Tests 2. Count 927 (925+2).

C1 costume classes exist and the chosen state is styled. The selectors include [aria-pressed='true'].
C2 chosen state uses border or box-shadow, not outline.
Deliberate failure: rename [aria-pressed='true'] and C1 fails. Add outline to the chosen rule and C2 fails.
9b costumeView.ts and test. R8.1, R8.4. Export costumeView(activePackIds, characters, modifiers). Tests 3. Count 930 (927+3).

C1 costumeView marks exactly one chosen character and one chosen modifier. The input order is preserved.
C2 costumeView falls back to the default pack when a saved id is missing.
C3 costumeView builds the title and survives no packs. Normal title "Coven · Intense", with no null or undefined text when no packs are loaded.
Mutations:
all chosen: C1.
none chosen: C1.
compare by name: C1.
no fallback: C2.
swap title order: C3.
' - ' separator: C3.
reverse the list: C1.
9c CostumeCard.tsx and App.tsx. R8.2 to R8.4. Tests 0. Count 930.

C1: buttons with aria-pressed and a two-segment control for modifiers.
C2: a click dispatches ActivePacksChanged via nextActiveIds, with no Save button.
C3: the preview ghost shows tier 0, each button's border is the pack's tier-0 accent set inline, and the title is costumeView(...).title.
9d App.tsx, then you run git rm. R8.5. Tests 0. Count 930.

C1: grep -rn DevPanel src prints 0 hits.
C2: <GlassCard appears exactly 7 times.
C3: verify shows 930 before and after the removal.
9e cross-check, read-only. Verify should show 930 tests in 69 files. Total is 896+34 (6: 5, 7: 18, 8: 6, 9: 5).