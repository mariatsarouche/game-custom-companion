```
12.2a: tick skeleton   (Task 12.2, Part 2)

continue. 12.2a ONLY, then stop and wait for my continue.

STANDING RULES (apply to every block below)
- At the start of this batch, cp every file you will mutate (src/core/engine.ts and the test
  files you edit) to /tmp/<name>.orig.
- Nothing runs in parallel with a mutation: no npm run verify and no other vitest run while a
  mutation is applied.
- A mutation is a temporary edit. After each one, restore with cp from /tmp, confirm with cmp
  (no output means identical), and leave nothing behind.
- Run each mutation as: npx vitest --run <test file> --reporter=json --outputFile=/tmp/m.json
  and read the failing test names and the skipped count from /tmp/m.json. If you use -t, escape
  regex characters in the name. Print the skipped count with every run. A run with any
  unexpected skipped test is invalid and is redone.
- If a mutation passes where it should fail, report it and do not fix it.
- After each sub-step paste raw: git status, git diff --stat, cat -n of the new code and tests,
  the npm run verify exit lines with file and test counts, each mutation's failing test names,
  and the cmp output.
- Edit only the files named. Create nothing. Never commit. Never tick tasks.md.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R5.1, R11.1
CHANGE: the engine holds lastTickAt and calls applyTickToSessions(sessions, lastTickAt, now,
  config.maxTickGapSeconds) on every tick. An invalid clock value returns only
  [Warning INVALID_EVENT], skips the rest of the tick, and does not store lastTickAt.
FIXTURES: M = 60_000. T = 640_800_000. ids = one counter id-1, id-2, ... Game id-1 added and
  started at T (session id-2). Default goals {240,120,10}. localTime offset 0. Mutable clock = a
  plain object { now() } the test controls.
TESTS:
1. "a tick moves lastSeenAt of open sessions to now"
   Advance 60_000. Tick. The open session has lastSeenAt 640_860_000 and startedAt 640_800_000.
2. "the first tick is never a suspend"
   The first tick comes 10_800_000 ms (3 h) after the start. The session is still open and
   lastSeenAt is 651_600_000.
3. "an invalid clock value warns INVALID_EVENT and does not advance lastTickAt"
   Tick at 640_860_000. The clock then returns NaN and the tick returns exactly
   [one Warning INVALID_EVENT]. The clock then returns 640_981_000 (121 s after the last good
   tick). That tick is a suspend: openSessions [] and today 1.
MUTATIONS:
- lastTickAt never stored -> test 3
- lastTickAt stored on an invalid now -> test 3
VACUITY: a no-op tick fails test 1.
COUNT: 404 + 3 = 407 tests (19 files).
```

```
12.2b: suspend detection   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R5.2
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T.
  Goals {240,120,10}. Mutable clock object.
TESTS:
1. "a gap of exactly 120 seconds is not a suspend"
   Ticks at 640_860_000 and 640_980_000. The session is open and lastSeenAt is 640_980_000.
2. "a gap of 121 seconds closes open sessions at the previous heartbeat"
   Ticks at 640_860_000 and 640_981_000. openSessions [] and today 1.
3. "a configured maxTickGapSeconds overrides the default"
   Config {maxTickGapSeconds:30}. Ticks at 640_860_000 and 640_890_000 (30 s): the session is
   open. A second engine with ticks at 640_860_000 and 640_891_000 (31 s): closed, today 1.
MUTATIONS:
- ">" changed to ">=" in the gap check -> test 1
- default 120 changed to 121 -> test 2
- config ignored -> test 3
- pass config.maxTickGapSeconds * 1000 to applyTickToSessions (double conversion, threshold
  120_000 s) -> tests 2 and 3 fail; test 1 passes under it
VACUITY: a never-suspends engine fails test 2.
COUNT: 407 + 3 = 410 tests.
```

```
12.2c: suspend runs before totals   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R5.2, R5.4
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T
  (session id-2). Goals {240,120,10}. localTime offset 0. Mutable clock object.
TESTS:
1. "totals after a suspend tick exclude the gap"
   Tick at 640_860_000. Tick at 644_460_000 (T+61M). today is 1 (not 61) and openSessions [].
2. "a GameStarted after a suspend opens a new session from now"
   Continue from test 1. Dispatch GameStarted at 644_460_000: the new session is id-3 with
   startedAt 644_460_000. After a 60 s tick, today is 2.
3. "a clock that moves backwards is not a suspend and does not throw"
   Tick at 640_860_000. The clock goes to 640_830_000. The tick returns [], the session stays
   open and lastSeenAt stays 640_860_000.
MUTATIONS:
- record the heartbeat before the suspend check (today 61) -> test 1
- throw on a negative gap -> test 3
- drop the session close -> tests 1 and 2
VACUITY: an engine that counts the gap fails test 1.
COUNT: 410 + 3 = 413 tests.
```

```
12.2d: tier input wiring   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R8.2, R8.5 (wiring only; the 75 percent boundary is tested in escalation.test.ts)
CHANGE: tier input = { continuousMinutes: running ? computeContinuousMinutes(...) : 0,
  todayMinutes, ignoredReminders }, passed to computeTier with the current goals.
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T.
  G = {240,120,10}. localTime offset 0. "N x s ticks" = N times (clock.advance(s*1000), tick()).
TESTS:
1. "75 percent of maxContinuousMinutes while running gives tier 1"
   G. After 44 x 120 s ticks (88 min, ratio 0.733) tier is 0. After the 45th (90 min) tier is 1.
2. "an idle state passes continuous 0 to the tier even when continuousMinutes is above 0"
   G. 50 x 120 s ticks (clock T+100M = 646_800_000), then GameStopped at 646_800_000. One more
   120 s tick (T+102M = 646_920_000): tier 0, and snapshot.continuousMinutes is 102.
3. "an idle state with today at or above the daily limit stays tier 2"
   Goals {60,120,10}. 30 x 120 s ticks (today 60, tier 2), GameStopped at T+60M, then a tick at
   T+62M: tier 2, and that tick returns no TierChanged.
MUTATIONS:
- pass continuousMinutes through when idle -> test 2
- drop todayMinutes from the input -> test 3
- use the wrong goals object -> test 1
VACUITY: an always-0 tier fails test 1.
COUNT: 413 + 3 = 416 tests.
```

```
12.2e: TierChanged   (Task 12.2, Part 2)   [stop group with 12.2f]

Same standing rules. You may run 12.2e and 12.2f in one stop; each still gets its own full
report, mutations and count.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R11.3
CHANGE: the engine stores the previous tier (initial 0). A tick whose computed tier differs
  returns TierChanged {from, to, at: now}.
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T.
  G = {240,120,10}. localTime offset 0.
TESTS:
1. "a rise emits TierChanged with from, to and at"
   G. The 45th 120 s tick returns a TierChanged {from:0, to:1, at:646_200_000}. Ticks 1 to 44
   return none.
2. "a drop after a break emits TierChanged"
   Scenario of 12.2d test 2: after GameStopped at 646_800_000, the tick at 646_920_000 (T+102M)
   returns TierChanged {from:1, to:0, at:646_920_000}.
3. "the same tier on consecutive ticks emits nothing"
   The 46th tick (T+92M) returns no TierChanged.
MUTATIONS:
- swap from and to -> tests 1 and 2
- emit on every tick -> test 3
- initial previous tier not 0 -> test 1
VACUITY: a never-emits engine fails test 1.
COUNT: 416 + 3 = 419 tests.
```

```
12.2f: ReminderIssued   (Task 12.2, Part 2)   [stop group with 12.2e]

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R9.1, R9.5
CHANGE: after computeTier, call issueReminder(reminderState, {tier, running, now}, config, ids);
  its events follow TierChanged in the returned list. The engine always emits ReminderIssued,
  whatever notificationSettings say (adapters honour them).
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 (session id-2).
  The first reminder id is id-3. G = {240,120,10}. localTime offset 0.
TESTS:
1. "a tier rise while running issues one reminder with an injected id and at = now"
   Case 1: G, game started at T. The 45th 120 s tick returns ReminderIssued
   {reminderId:'id-3', tier:1, at:646_200_000}.
   Case 2: a fresh engine, NotificationSettingsChanged {settings:{enabled:false, muted:true}}
   dispatched first. The same 45th tick returns the same ReminderIssued
   {reminderId:'id-3', tier:1, at:646_200_000}.
2. "tier 0 and an idle state issue no reminder"
   Ticks 1 to 44 return no ReminderIssued. Separately: 20 x 120 s ticks (40 min), GameStopped
   at T+40M, GoalsChanged {50,120,10}, then one 120 s tick. It returns TierChanged {0 to 1}
   and no ReminderIssued.
3. "a second tick at the same tier issues nothing"
   The 46th tick returns no ReminderIssued.
MUTATIONS:
- drop the running check -> test 2
- reset lastReminderTier on each tick -> test 3
- issue with the previous tier -> test 1
- suppress ReminderIssued when notificationSettings.enabled is false -> test 1 (case 2)
VACUITY: a never-issues engine fails test 1.
COUNT: 419 + 3 = 422 tests.
```

```
12.2g: acknowledge and expiry   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R9.2, R9.3
CHANGE: add the ReminderAcknowledged case: acknowledgeReminder(state, event.reminderId,
  event.at). An unknown or already-acknowledged id returns [] with no warning.
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T. G =
  {240,120,10}. 45 x 120 s ticks give ReminderIssued id-3 at 646_200_000 (T+90M) with deadline
  646_800_000 (issue + 600_000, default ackWindowMinutes 10). Then 4 more 120 s ticks: clock
  646_680_000 (T+98M).
TESTS:
1. "an ack at deadline minus 1 ms, dispatched before the expiring tick, leaves ignoredReminders at 0"
   Set the clock to 646_799_999. Dispatch ReminderAcknowledged {id-3, at:646_799_999}. Set the
   clock to 646_800_000 and tick. ignoredReminders is 0.
2. "an ack at exactly the deadline is late and the reminder counts as ignored"
   Clock stays 646_680_000. Dispatch ReminderAcknowledged {id-3, at:646_800_000}. Set the clock
   to 646_800_000 and tick. ignoredReminders is 1 (this also proves the 10 minute default).
3. "an ack for an unknown or repeated id changes nothing"
   Ack 'nope' returns []; the tick at 646_800_000 then gives ignoredReminders 1 (pending kept).
   In a second run: a valid ack at 646_799_999, then the same ack again: the second returns [],
   and ignoredReminders stays 0 at the tick.
MUTATIONS:
- drop acknowledgeReminder -> test 1
- use clock.now() instead of event.at -> test 2
- 9 minute window (deadline 646_740_000) -> tests 1 and 2
VACUITY: an always-ignored engine fails test 1.
COUNT: 422 + 3 = 425 tests.
```

```
12.2h: break reset   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R7.1, R9.4, R9.5
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T
  (session id-2). Goals G60 = {240,60,10}, 60 s ticks. The 45th tick (T+45M = 643_500_000)
  issues reminder id-3 (tier 1) with deadline 644_100_000 (T+55M). localTime offset 0.
TESTS:
1. "a gap shorter than breakMinutes keeps the run and does not re-issue the tier"
   45 ticks, GameStopped at T+45M, idle ticks at T+46M to T+54M, GameStarted at T+54M, ticks at
   T+55M and T+56M. Neither of those two ticks returns a ReminderIssued. At T+56M
   continuousMinutes is 56, ignoredReminders is 1 and tier is 1.
2. "a gap of exactly breakMinutes resets ignoredReminders and allows a new reminder"
   60 ticks: after the T+55M tick ignoredReminders is 1, and the T+60M tick issues tier 2
   reminder id-4 at 644_400_000. GameStopped at T+60M. Idle ticks to T+69M keep
   ignoredReminders 1. The tick at T+70M (645_000_000) gives 0. GameStarted at T+70M (session
   id-5), then 45 more 60 s ticks: the last returns ReminderIssued
   {reminderId:'id-6', tier:1, at:647_700_000}.
3. "one millisecond short of breakMinutes is not a break"
   Same fixture as test 2. A tick at clock 644_999_999 leaves ignoredReminders 1. A tick at
   645_000_000 gives 0.
MUTATIONS:
- skip observeRun -> tests 2 and 3
- hard-code breakMinutes 5 -> test 1
- break threshold minus 1 ms -> test 3
- Swapping observeRun and expireReminders is equivalent (same final state) and is excluded.
VACUITY: a never-resets engine fails test 2.
COUNT: 425 + 3 = 428 tests.
```

```
12.2i: suspend and runs   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R5.2, R7.1, R8.5
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T
  (session id-2). Goals G60 = {240,60,10}, 60 s ticks. After 45 ticks reminder id-3 (tier 1)
  exists. localTime offset 0.
TESTS:
1. "a short suspend keeps runStart and does not re-issue"
   Set the clock to T+50M (643_800_000) and tick (a suspend; the session closes at T+45M).
   Dispatch GameStarted at 643_800_000 (session id-4). Tick at T+51M. Neither tick returns a
   ReminderIssued; continuousMinutes is 51 and ignoredReminders is 0.
2. "a suspend of at least breakMinutes resets reminder state through observeRun"
   Set the clock to T+55M (644_100_000) and tick (suspend; idle exactly 10 min). Dispatch
   GameStarted at 644_100_000 (session id-4). 45 more 60 s ticks: the last returns
   ReminderIssued {reminderId:'id-5', tier:1, at:646_800_000}.
3. "after a suspend and before re-announce the idle tier input is 0"
   Set the clock to T+50M (643_800_000) and tick. Tier is 0, the tick returns TierChanged
   {from:1, to:0, at:643_800_000}, openSessions is [] and continuousMinutes is 50.
MUTATIONS:
- reset reminder state on every suspend -> test 1
- skip observeRun -> test 2
- pass continuousMinutes when idle -> test 3
VACUITY: a never-resets engine fails test 2.
COUNT: 428 + 3 = 431 tests.
```

```
12.2j: outgoing event order   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R11.3
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T. G =
  {240,120,10}, 120 s ticks. Mutable clock object.
TESTS:
1. "within a tick, TierChanged comes before ReminderIssued"
   The 45th tick returns exactly ['TierChanged','ReminderIssued'] (by type, in that order).
2. "each event is delivered once and never replayed on the next tick"
   The 46th tick returns [].
3. "an invalid-clock tick returns only its warning and no tier or reminder events"
   44 ticks (clock 646_080_000). The clock returns NaN: the result is [one Warning
   INVALID_EVENT] and tier stays 0. The clock then returns 646_200_000: that tick returns
   ['TierChanged','ReminderIssued'] in that order.
MUTATIONS:
- reverse the order -> test 1
- keep an event buffer that is never cleared -> test 2
- evaluate the tier on an invalid tick -> test 3
VACUITY: an engine returning an empty event list fails test 1.
COUNT: 431 + 3 = 434 tests.
```

```
12.2k: advance stepping   (Task 12.2, Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R2.2, R11.4
EXPORTS: advance(engine, clock, ms): OutgoingEvent[] and the AdvanceableClock type
  (Clock & { advance(ms: number): void }). Step = max(1, floor(maxTickGapSeconds * 1000)).
  Each step calls clock.advance(step) then engine.tick(); the last step is the remainder.
CLOCK RULE: advance must receive the same clock object that createEngine received. In these
  tests ONE recording wrapper (it records every advance argument and delegates now() and
  advance() to a SimulatedClock) is passed to both createEngine and advance.
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T. G =
  {240,120,10}. localTime offset 0.
TESTS:
1. "no step exceeds maxTickGapSeconds and the clock ends at the target time"
   ms 300_000, default config. Recorded steps [120_000, 120_000, 60_000]. The wrapper reads
   641_100_000 and engine.getSnapshot().now is 641_100_000 (same clock object).
2. "the tick count is the number of steps with a shorter final step"
   240_000 gives [120_000, 120_000]. 250_000 gives [120_000, 120_000, 10_000]. Config 30 s and
   ms 100_000 give [30_000, 30_000, 30_000, 10_000]. Config 0.0015 s and ms 3 give [1, 1, 1].
3. "a fast-forward never triggers a suspend"
   advance 10_800_000: 90 ticks. The session is open, lastSeenAt is 651_600_000, today is 180
   and continuousMinutes is 180.
MUTATIONS:
- step limit 121 s -> tests 1 and 3
- off-by-one in the loop -> test 2
- drop the remainder step -> test 1
- drop floor -> test 2 (non-integer step)
VACUITY: an advance that moves the clock once and never ticks fails tests 2 and 3.
COUNT: 434 + 3 = 437 tests.
```

```
12.2l: advance events and degenerate input   (Task 12.2, Part 2)   STOP FOR REVIEW (end of Part 2)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.tick.test.ts
REQUIREMENTS: R2.2, R11.4
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T
  (session id-2; reminders id-3, id-4). G = {240,120,10}. localTime offset 0. The same clock
  object (recording wrapper) goes to createEngine and to advance.
TESTS:
1. "reminders and tier changes fire during one fast-forward call"
   advance 7_200_000. Exactly 4 events, in this order:
   TierChanged {from:0, to:1, at:646_200_000}
   ReminderIssued {reminderId:'id-3', tier:1, at:646_200_000}
   TierChanged {from:1, to:2, at:648_000_000}
   ReminderIssued {reminderId:'id-4', tier:2, at:648_000_000}
2. "zero, negative, NaN and non-integer ms do nothing"
   Loop over 0, -1, NaN, 1.5. Each returns [], the clock stays at 640_800_000 and lastSeenAt
   stays 640_800_000.
3. "the returned events equal the events of two half-length calls in order"
   Two calls of 3_600_000 return the same 4 events concatenated in order.
MUTATIONS:
- swallow the events -> tests 1 and 3
- advance when ms <= 0 -> test 2
- skip the tick on the last step -> test 1 (the tier 2 events at exactly 2 h)
- reorder the events -> test 3
VACUITY: an advance that returns [] fails test 1.
COUNT: 437 + 3 = 440 tests. Then stop for review.
```

```
12.3a: load at startup   (Task 12.3, Part 3)

Same standing rules. Before this sub-step you create the file:
touch src/core/engine.persistence.test.ts

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R10.1, R10.2, R10.3, R10.6
CHANGE: createEngine awaits loadSavedData(storage, {knownPackIds, defaultPackId}) and starts
  from its state. engine.startupEvents = config warnings first, then load warnings.
FIXTURES: T = 640_800_000. ids counter id-1, id-2, ... knownPackIds ['p-default','p-two'],
  defaultPackId 'p-default'. storage = createMemoryStorage(doc). Saved document (schemaVersion
  1): games [{id:'g1', name:'Doom', source:'manual', executable:'doom.exe'}], goals
  {180,90,15}, activePackIds ['p-two'], notificationSettings {enabled:false, muted:true},
  sessions [], reminderState {runStart:null, lastReminderTier:0, ignoredReminders:0,
  pending:[]}. Clock at T.
TESTS:
1. "a saved document restores games, goals, packs and settings"
   The snapshot shows the games, goals {180,90,15}, activePackIds ['p-two'] and
   notificationSettings {enabled:false, muted:true} above.
2. "a corrupt document starts with defaults, reports STORAGE_CORRUPT and backs up once"
   Stored document 'not json{'. The snapshot holds the defaults, startupEvents is [one Warning
   STORAGE_CORRUPT] and storage.backups() is ['not json{'].
3. "an unknown saved pack id becomes defaultPackId and reports MISSING_PACK"
   Case 1: saved activePackIds ['ghost'] gives ['p-default'] and startupEvents is [one Warning
   MISSING_PACK].
   Case 2: config {maxTickGapSeconds:0} (invalid) AND a saved document with activePackIds
   ['ghost']: startupEvents is [Warning INVALID_CONFIG, Warning MISSING_PACK], in that order.
MUTATIONS:
- skip the load -> test 1
- drop the warning copy into startupEvents -> tests 2 and 3
- reverse the startup event order -> test 3 (case 2)
VACUITY: an engine that always starts with defaults fails test 1.
COUNT: 440 + 3 = 443 tests (20 files).
```

```
12.3b: startup recovery   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R5.3, R5.4
CHANGE: inside createEngine, after the load and before returning, apply
  closeOpenSessionsAtHeartbeat to the loaded sessions.
FIXTURES: ids counter id-1, id-2, ... localTime offset 0. Clock 651_600_000. Saved document:
  games g1 {name:'A', source:'manual', executable:'a.exe'} and g2 {name:'B', source:'manual',
  executable:'b.exe'}; goals default {240,120,10}; sessions
  s1 {gameId:'g1', startedAt:640_800_000, endedAt:null, lastSeenAt:641_700_000} and
  s2 {gameId:'g2', startedAt:641_000_000, endedAt:null, lastSeenAt:641_000_000}.
TESTS:
1. "sessions left open are closed at their persisted lastSeenAt"
   openSessions [], today 15, perGame g1 is 15.
2. "recovery is complete when createEngine resolves"
   Right after the await, openSessions is []. A first GameStarted for g1 at 651_600_000 opens
   exactly one session, id-1, with startedAt 651_600_000.
3. "a re-announced game opens a new session from now and downtime is not counted"
   GameStarted for g1 at 651_600_000, then advance the clock 60_000 and tick: today is 16.
MUTATIONS:
- skip recovery -> tests 1, 2 and 3
- close at now instead of lastSeenAt -> test 1 (today above 15)
- recover lazily at the first dispatch -> test 2
- skip sessions whose lastSeenAt equals startedAt -> test 1
VACUITY: a no-recovery engine fails test 1.
COUNT: 443 + 3 = 446 tests.
```

```
12.3c: inconsistent documents   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R4.5, R4.7 (tasks.md Task 12 must-test on shape-valid inconsistent documents)
FIXTURES: T = 640_800_000. ids counter id-1, id-2, ... localTime offset 0. Hand-written saved
  documents (schemaVersion 1, default goals, one game g1 unless stated). Clock T+60M =
  644_400_000 unless stated.
TESTS:
1. "endedAt before startedAt, or lastSeenAt before startedAt: no throw and totals are not negative"
   Sessions {startedAt:641_000_000, endedAt:640_900_000} and {startedAt:642_000_000,
   endedAt:null, lastSeenAt:641_900_000}. createEngine does not throw. today is >= 0 and
   finite. openSessions is [].
2. "duplicate game or session ids: the engine ticks and dispatches without throwing"
   Games g1 and g1, sessions with ids s3 and s3. A GameStarted dispatch, a tick and a
   getSnapshot do not throw.
3. "a session for an unknown game still counts in totals"
   A closed session for gameId 'ghost-game' from 640_800_000 to 641_400_000. Clock 644_400_000:
   today is 10 and perGame is {'ghost-game':10}.
MUTATIONS:
- filter out sessions of unknown games at load -> test 3
- throw on duplicate ids -> test 2
- skip recovery -> test 1
VACUITY: a hand-built engine that returns zeros fails test 3.
COUNT: 446 + 3 = 449 tests.
```

```
12.3d: save after dispatch   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R10.1 (the "after every change" half)
CHANGE: after every state-changing dispatch, serialize the full state with saveSavedData
  (document = games, goals, activePackIds, notificationSettings, sessions, reminderState).
  Identity rule (tasks.md "Task 12 note (identity)"): dispatch stores the arrays returned by
  the core functions by reference (replace the [...result.sessions] copies from 12g and 12h),
  and "changed" is decided by reference inequality of games, sessions, goals and reminderState
  before and after. Accepted pack and settings events count as changes; ignored events save
  nothing.
FIXTURES: T = 640_800_000. ids counter id-1, id-2, ... knownPackIds ['p-default','p-two'].
  storage = a wrapper around createMemoryStorage() that counts and records every save() call.
  Tests await settle() (await new Promise(r => setTimeout(r, 0))) after each dispatch.
TESTS:
1. "each state-changing event saves the full state once"
   In one engine, in order: GameAdded (Doom, doom.exe), GameStarted at T, GameStopped at T+1M,
   GameRemoved, GoalsChanged {180,90,5}, ActivePacksChanged ['p-two'],
   NotificationSettingsChanged {settings:{muted:true}}. Each dispatch adds exactly 1 save, and
   that saved document shows the effect. Separately, a document with pending reminder
   {reminderId:'r1', tier:1, issuedAt:640_800_000, deadline:641_400_000}: ReminderAcknowledged
   {r1, at:641_000_000} adds 1 save and the saved reminderState.pending is [].
2. "ignored events do not save"
   Invalid goals; GameStarted for an unknown game; a duplicate GameStarted; an unknown ack id;
   an unknown pack id; invalid notification settings; an invalid GameAdded; GameRemoved for an
   unknown id: 0 saves in total.
3. "the saved document reloads to the same snapshot"
   A second createEngine on storage.stored() with the same clock returns a snapshot equal to
   the first engine's.
MUTATIONS:
- skip the save after GameRemoved -> test 1
- save on every dispatch, ignored ones too -> test 2
- save the state from before the change -> test 3
- leave activePackIds out of the saved document -> test 3
VACUITY: a never-saves engine fails test 1.
COUNT: 449 + 3 = 452 tests.
```

```
12.3e: save after tick   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R10.1, R5.1
CHANGE: after a valid tick, save when sessions or reminderState changed (reference
  inequality); a tick that changes neither saves nothing.
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T. The
  same counting storage wrapper and settle() as 12.3d. Count saves from after the last
  dispatch has settled.
TESTS:
1. "a tick that moves lastSeenAt saves it"
   Tick at 640_860_000: exactly 1 save, and the saved open session has lastSeenAt 640_860_000.
2. "a tick that changes nothing does not save"
   An engine with no open session and a tick; and a tick at the same instant as the start
   (clock 640_800_000): 0 saves.
3. "a tick that changes only the reminder state saves"
   Goals G60 = {240,60,10}, 45 x 60 s ticks (reminder id-3, deadline 644_100_000), the clock is
   set to T+50M (643_800_000) and GameStopped is dispatched at 643_800_000; count from here.
   Idle ticks at T+51M, T+52M, T+53M, T+54M: 0 saves. The tick at T+55M (644_100_000) expires
   the reminder: exactly 1 save, with saved reminderState.ignoredReminders 1.
MUTATIONS:
- skip the save after a tick -> test 1
- save on every tick -> test 2
- compare only sessions when deciding to save -> test 3
- save the state from before the tick -> test 1
VACUITY: a never-saves engine fails test 1.
COUNT: 452 + 3 = 455 tests.
```

```
12.3f: crash recovery after ticks   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R5.3, R10.1
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... localTime offset 0. Shared
  memory storage between two engines. Same settle() as 12.3d.
TEST:
1. "a crash after N ticks recovers to the last heartbeat"
   Engine A: add a game, GameStarted at T, 5 x 60 s ticks (last heartbeat 641_100_000), settle,
   then drop engine A without stopping the game. Engine B on the same storage with the clock at
   644_400_000: openSessions is [] and today is 5.
MUTATIONS:
- save a stale state after the last tick (today 4) -> test 1
- skip the save after a tick (today 0) -> test 1
VACUITY: an engine that never saves ticks fails test 1.
COUNT: 455 + 1 = 456 tests.
```

```
12.3g: save failure and ordering   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.persistence.test.ts
REQUIREMENTS: R10.4
CHANGE: saves go through one serialized write queue. A rejected save never throws and never
  stalls the queue; the next change saves the latest full state.
FIXTURES: T = 640_800_000. ids counter id-1, id-2, ... storage = createMemoryStorage() wrapped
  to count started saves, with its failures.save switch. Same settle() as 12.3d.
TESTS:
1. "a rejected save does not throw and the engine keeps running"
   failures.save = true. Dispatch GoalsChanged {180,90,5}: no throw, the dispatch returns [],
   the snapshot shows dailyLimitMinutes 180, and a following tick works.
2. "the next change saves the latest full state"
   Continue from test 1: set failures.save = false and dispatch NotificationSettingsChanged
   {settings:{muted:true}}. The stored document has dailyLimitMinutes 180 and muted true.
3. "a slow earlier save cannot overwrite a later one"
   The first save() call returns a promise the test resolves by hand. Dispatch GoalsChanged
   {180,90,5} (change A), then NotificationSettingsChanged {muted:true} (change B), with no
   await in between. Before resolving, exactly 1 save has started. After resolving and
   settling, 2 have started and the stored document is B's (goals 180 and muted true).
MUTATIONS:
- no queue (saves run concurrently) -> test 3
- retry from a stale cached state -> test 2
- throw on a rejected save -> test 1
- the queue stalls after a rejection -> test 2
VACUITY: a never-saves engine fails test 2.
COUNT: 456 + 3 = 459 tests.
```

```
12.3h: subscribe   (Task 12.3, Part 3)   [stop group with 12.3i and 12.3j]

Same standing rules. You may run 12.3h, 12.3i and 12.3j in one stop; each still gets its own
full report, mutations and count. Before this sub-step you create the file:
touch src/core/engine.subscribe.test.ts

FILES: src/core/engine.ts, src/core/engine.subscribe.test.ts
REQUIREMENTS: R11.2
CHANGE: subscribe(listener) returns an unsubscribe function. Listeners get a snapshot after
  every effective dispatch and after every valid tick; never after an ignored dispatch or an
  invalid-clock tick (same reference-inequality rule as 12.3d).
FIXTURES: T = 640_800_000. ids counter id-1, id-2, ... Game id-1 added. A listener is a
  recording function. Mutable clock object.
TESTS:
1. "an effective dispatch notifies a subscriber once with the new snapshot"
   GoalsChanged {180,90,5}: the listener is called once, and the received snapshot has
   dailyLimitMinutes 180.
2. "an ignored dispatch does not notify"
   Invalid goals; a duplicate GameStarted (after one real start); an unknown ack id; an unknown
   pack id: 0 calls in total.
3. "every valid tick notifies once and an invalid-clock tick does not"
   3 valid ticks give 3 calls. A tick while the clock returns NaN still leaves 3.
MUTATIONS:
- notify on every dispatch, ignored ones too -> test 2
- notify twice per dispatch -> test 1
- never notify on a tick -> test 3
- notify on an invalid tick -> test 3
VACUITY: a never-notifies engine fails test 1.
COUNT: 459 + 3 = 462 tests (21 files).
```

```
12.3i: subscriber safety   (Task 12.3, Part 3)   [stop group with 12.3h and 12.3j]

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.subscribe.test.ts
REQUIREMENTS: R11.2
CHANGE: listener delivery iterates a copy of the listener set and wraps each call in
  try/catch.
FIXTURES: T = 640_800_000. ids counter id-1, id-2, ... Recording listeners L1 and L2.
TESTS:
1. "unsubscribe stops notifications"
   One GoalsChanged {180,90,5}: 1 call. Call the unsubscribe function, dispatch GoalsChanged
   {170,90,5}: still 1 call.
2. "a throwing listener does not stop other listeners or the engine"
   L1 throws, L2 records. The dispatch returns normally, L2 was called once and the goals
   changed. A later dispatch still reaches L2 (2 calls).
3. "unsubscribing inside a listener is safe"
   On its first call L1 unsubscribes itself and L2. For that dispatch L2 is still called once
   (copy of the set). On the next dispatch neither L1 nor L2 is called.
MUTATIONS:
- remove the try/catch -> test 2
- unsubscribe is a no-op -> test 1
- iterate the live listener set -> test 3
VACUITY: an engine that catches nothing fails test 2.
COUNT: 462 + 3 = 465 tests.
```

```
12.3j: delivered snapshots are copies   (Task 12.3, Part 3)   [stop group with 12.3h and 12.3i]

Same standing rules.

FILES: src/core/engine.ts, src/core/engine.subscribe.test.ts
REQUIREMENTS: R11.2
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T
  (session id-2). Goals G = {240,120,10}. The same clock object goes to createEngine and
  advance. Setup: advance 1_740_000 (29 min), THEN subscribe L1 and L2, then set the clock
  +60_000 and tick (clock 642_600_000, T+30M). Both listeners are called with that snapshot.
TEST:
1. "a delivered snapshot is a copy"
   The delivered snapshot shows openSessions with one session (startedAt 640_800_000),
   totals.perGame {'id-1':30} and notificationSettings {enabled:true, muted:false}. L1 mutates
   its received snapshot: goals.dailyLimitMinutes = 1; push to games and to activePackIds;
   notificationSettings.muted = true; openSessions[0].startedAt = 0;
   totals.perGame['id-1'] = 999. L2's snapshot and a fresh getSnapshot() still show goals
   dailyLimitMinutes 240, games and activePackIds as before, notificationSettings
   {true,false}, openSessions[0].startedAt 640_800_000 and perGame {'id-1':30}.
MUTATIONS:
- deliver the internal references -> test 1
- return the internal notificationSettings object -> test 1
- return the internal perGame object -> test 1
- return the internal openSessions elements -> test 1
VACUITY: the same snapshot object delivered to all listeners fails test 1.
COUNT: 465 + 1 = 466 tests.
```

```
12.3k: evening A (one game, tiers, reminders)   (Task 12.3, Part 3)

Same standing rules. Before this sub-step you create the file:
touch src/core/engine.integration.test.ts

FILES: src/core/engine.integration.test.ts (new), src/core/engine.ts only if a bug appears
REQUIREMENTS: R8, R9, tasks.md Task 9.1 note (no duplicate tier per run)
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... Game id-1 started at T
  (session id-2; reminders id-3 tier 1, id-4 tier 2). G = {240,120,10}. localTime offset 0.
  The same clock object goes to createEngine and advance (recording wrapper or SimulatedClock).
TESTS:
1. "tiers rise at 75 and 100 percent of maxContinuous with one reminder each over three hours"
   Three calls of advance 3_600_000. The TierChanged events are {0 to 1 at 646_200_000} and
   {1 to 2 at 648_000_000}. The ReminderIssued tiers are [1, 2]. Final tier 2, today 180,
   continuousMinutes 180.
2. "a full evening has no duplicate tier per run"
   The ReminderIssued tiers over the same evening are exactly [1, 2] (length 2).
3. "an unanswered reminder becomes ignored after the window, and an acknowledged one does not"
   advance 5_940_000 (clock T+99M): ignoredReminders 0. advance 60_000 (646_800_000, T+100M):
   ignoredReminders 1 (id-3 expired). advance 1_500_000 (clock 648_300_000, T+125M), dispatch
   ReminderAcknowledged {id-4, at:648_300_000} (deadline 648_600_000). advance 360_000 (T+131M):
   ignoredReminders is still 1.
MUTATIONS:
- skip issueReminder -> test 1
- reset lastReminderTier on every tick -> test 2
- skip expireReminders -> test 3
- skip the acknowledgement -> test 3
VACUITY: a never-escalates engine fails test 1.
COUNT: 466 + 3 = 469 tests (22 files).
```

```
12.3l: evening B1 (overlap and midnight)   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.integration.test.ts
REQUIREMENTS: R4.2, R4.3
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... (games id-1 A and id-2 B,
  then sessions id-3 and id-4). Default goals. The same clock object goes to createEngine and
  advance.
TESTS:
1. "two overlapping games count once in the day total and fully per game"
   localTime offset 0. Add A and B. A starts at T. advance 1_800_000. B starts at T+30M. advance
   1_800_000. A stops at T+60M. advance 1_800_000. B stops at T+90M. Clock 646_200_000: today
   is 90, week is 90, perGame {'id-1':60, 'id-2':60}.
2. "a session across local midnight splits between the two days"
   localTime = fixedOffsetLocalTime(120). Clock starts at 680_400_000 (21:00 UTC, 23:00 local).
   Add a game, GameStarted at 680_400_000, advance 7_200_000 (clock 687_600_000 = 23:00 UTC =
   01:00 local next day; local midnight is 684_000_000). today is 60, week is 120, perGame
   {'id-1':60}.
MUTATIONS:
- sum the sessions instead of merging intervals (today 120) -> test 1
- ignore localTime (today 120) -> test 2
VACUITY: a "sum of games" engine fails test 1.
COUNT: 469 + 2 = 471 tests.
```

```
12.3m: evening B2 (suspend and restart)   (Task 12.3, Part 3)

Same standing rules.

FILES: src/core/engine.integration.test.ts
REQUIREMENTS: R5.2, R5.3, R5.4, R10.1
FIXTURES: M = 60_000. T = 640_800_000. ids counter id-1, id-2, ... localTime offset 0. Same
  clock object for createEngine and advance. Same settle() as 12.3d. Memory storage shared
  between engines in test 2; the second engine uses ids "b-1", "b-2", ... so its ids cannot
  collide with persisted ones.
TESTS:
1. "a mid-evening suspend is excluded from totals"
   Add a game, GameStarted at T, advance 3_600_000 (T+60M). Set the clock to 651_600_000
   (T+180M) without ticking, then tick (a suspend: the session closes at 644_400_000).
   GameStarted at 651_600_000, advance 1_800_000. today is 90.
2. "a restart restores the persisted state and continues"
   Engine A: dispatch GoalsChanged {180,90,5}, add a game, GameStarted at T, advance
   1_800_000, settle, drop A. Engine B on the same storage with the clock at 644_400_000:
   goals {180,90,5}, openSessions [], today 30. GameStarted at 644_400_000, advance 1_800_000:
   today is 60.
MUTATIONS:
- ignore suspend handling -> test 1
- skip startup recovery -> test 2
- skip the load -> test 2
VACUITY: an engine with no storage load fails test 2.
COUNT: 471 + 2 = 473 tests.
```

```
12.3n: final cross-check (read-only)   (Task 12.3, Part 3)   STOP FOR REVIEW

Same standing rules. Read-only: edit nothing, create nothing, mutate nothing.

FILES: none edited. Read src/core/engine*.test.ts, src/core/engine.ts, requirements.md and
  design.md with cat -n.
TASK: map every requirement in the Task 12, 12.2 and 12.3 ranges to the exact test names that
  cover it, or list it MISSING:
  R1.1, R1.2, R1.3, R1.5
  R2.2, R2.5
  R3.1 to R3.8 (R3.9 maps to sessions.test.ts; the removed-game stop that closes an open
    session maps to sessions.test.ts because the engine closes those sessions first)
  R4.1 to R4.7
  R5.1 to R5.4
  R6.3
  R7.1 to R7.3
  R8.5
  R9.1 to R9.5
  R10.1 to R10.4, R10.6 (R10.5 is MISSING by decision, deferred after core-v1)
  R11.1 to R11.4
  R12.1 and R12.2 map to Task 12.1 (P11) and are MISSING by design.
CHECK: design.md matches the built API: createEngine, dispatch, tick, getSnapshot, subscribe,
  startupEvents, config and advance. Report any difference; make no edits.
RUN: npm run verify, and paste the raw exit lines and counts.
COUNT: 473 tests expected (22 files). Then stop for review.
```