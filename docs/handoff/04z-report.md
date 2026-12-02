# Report 04z: 4d result, item 5 (zod eval probe) fixed, item 6 (no tier sound) investigated

Branch: electron. Work commit: 8888b80 (feat(desktop): task 4z zod jitless in the desktop entry). Baseline: merge fa261fd, main tip f7223bb (D19).
Earlier Task 4 work: 19c5196, b3bb4aa (4a to 4c), 52ad1ab (04b), c2e4c61 (04x), e97ece9 (04y), d80132c (wording, option B).
**4e is not started**: you asked me not to start it until item 6 is resolved or you say skip.

## 4d result (your run), recorded

| Check | Result |
|---|---|
| 1. Page renders; Demo card, footer and Start/Stop hidden; toast space on the right | Pass |
| 2. Fake source (fakegame) | Not reported in your message (the line still had the template text). Please tell me. |
| 3. Real processes, no fake env: "kiss" and "brave" detected, sessions counted, tier 1 and 2 toasts at Max continuous 2 min | Pass |
| 4. OS notifications: `Notification.permission` is 'granted'; a test `new Notification()` appeared | Pass |
| 5. Console no errors; Issues panel: "CSP blocks the use of 'eval'" | **Fixed in this round** (below) |
| 6. No tier sound; only Mint's own notification ping | **Investigated, not changed** (below). Your follow-up asked for investigation first. |
| 7. One reminder per tier per session is intended; repeating reminders are future work | Noted, no change |

## Item 5: the eval report comes from zod 4's probe; fixed with jitless, CSP unchanged

**Source.** zod 4.6.7 (`node_modules/zod/v4/core/util.js` line 218, `allowsEval`) runs `new Function("")` once, when it builds its first object schema
(`schemas.js` lines 1194 to 1196: `const jit = !core.globalConfig.jitless; ... const fastEnabled = jit && allowsEval.value`), and compiles fast parsers with
`new Function` (`doc.js` line 35). Our app builds object schemas at module load (src/core/persistence.ts, src/core/themes.ts). The CSP has no `'unsafe-eval'`,
so the call throws; zod catches it, but Chromium still reports the violation. The comment in zod itself (util.js line 219) says exactly this and that `jitless` skips the probe.

**Proof in a real Chromium** (the sandbox has no GTK, so Electron cannot start here; I used the remote headless Chromium 151 with our exact nine-directive CSP on a test page):
`try { Function('') } catch {}` produced one `securitypolicyviolation` event, `script-src | eval`. That is the Issues panel entry.

**Fix.** New `src/adapters/desktop/zodJitless.ts` runs `config({ jitless: true })`; `src/app/main.desktop.tsx` imports it as its **first** import, before anything that builds a
schema. The CSP stays strict. The web build does not import it (web dist byte-identical to f7223bb, below).
In the built desktop bundle the call `We({jitless:!0})` is at offset 86361, and the first app schema (`schemaVersion:` of persistence.ts) is built at offset 351011, so it runs first.

**Tests.**
- `zodJitless.test.ts`: replaces `globalThis.Function` with a recording proxy, then imports the module and zod dynamically (fresh process, so zod's probe has not run): a nested
  object schema parses three times and rejects bad input, the real packs load through `loadPacks` with no warning, saved data round-trips through `parseSavedData`;
  zod makes **no** `Function('')` probe and **no** compiled-parser call.
- `zodEvalProbe.test.ts` (control): without the module, the same detector does see `Function('')`. If a later zod drops the probe, this fails and we review.
- `buildDesktopApp.test.ts`: the first import line of main.desktop.tsx is `import '../adapters/desktop/zodJitless';`, once.
- Mutants (in a copy, `skipped 0`): zodJitless.json 3 of 3 killed (call removed, `jitless: false`, empty config); mainDesktopEntry.json +3 (import removed, moved after react,
  moved after buildDesktopApp), 21 of 21 killed.

I added the two spec files and one `run` line in run-all.sh for the new spec. That is a line in the list of specs, not a change to how the scripts work; say if you
want it reverted.

What you should see in 4e or the next run: the Issues panel no longer shows "CSP blocks the use of 'eval'".

## Item 6: no tier sound. Cause and proposed fix (nothing changed yet)

Your four questions, each answered from the code (line numbers from grep -n this turn) and, where I could, from a real Chromium:

1. **MIME type for .mp3 from the app:// handler.** The handler (desktop/main.cjs line 156) sets no type itself: it returns `net.fetch(pathToFileURL(file))`, so the type is whatever
   Chromium's file loader derives from the extension; for `.mp3` that is `audio/mpeg` in current Chromium. I could not confirm it in Electron here. **It does not matter for our path**:
   the sound is decoded with `decodeAudioData(ArrayBuffer)`, which takes bytes only and sniffs the format; no MIME type is involved. Check A below shows the real value.
2. **CSP for app:.** `media-src 'self' data: blob:` and `connect-src 'self' data: blob:` (index.desktop.html line 8). The request is same origin (`app://companion/assets/...` from
   the page `app://companion/index.desktop.html`), so `'self'` covers it; no `app:` scheme source is needed. The same `'self'` already lets `script-src` load
   `app://companion/assets/desktop-*.js`, which is why the page runs. In the real Chromium test, a same-origin `fetch` under our exact CSP returned 200, and no violation was reported
   except the eval probe. `media-src` does not apply at all (no `<audio>` element; Web Audio is not governed by `media-src`).
3. **How sounds load.** `fetch` + `decodeAudioData`, not `<audio>`: src/adapters/web/browserAudio.ts lines 27 to 30 (`fetch(url)`, `arrayBuffer()`), webSoundPlayer.ts line 58
   (`fetchBytes(url).then(bytes => c.decodeAudioData(bytes))`). There is no `<audio>` or `new Audio` in src. **A failed request would not show anywhere on the desktop**: a failure
   goes to `warn()` (webSoundPlayer.ts lines 47 and 48: once per run), which appends `SOUND_FAILED` to the log store, and the only place the log is shown is the Demo card (App.tsx line 95),
   which the desktop hides. So "no console errors" does not tell us whether the fetch failed.
4. **Audio unlock.** The desktop entry unlocks sound **only** on the first `pointerdown` or `keydown` in the window (main.desktop.tsx lines 44 to 51, copied from the web page).
   Until then the player is locked, and `playReminder` returns without doing anything and **without any warning** (webSoundPlayer.ts line 107: `if (!unlocked) return;`).
   Electron's default autoplay policy (`no-user-gesture-required`) would allow sound without a gesture, but the code never gets that far. desktop/main.cjs does not set `autoplayPolicy`
   (grep for `autoplay`: no match), so the Electron default applies.

**Most likely cause: the gesture-only unlock.** On the desktop the app is meant to run in the background: started, then left alone while you play. If a run has no click or key press
inside the window (for example the real-process run of check 3, if the games were already in the Library from the fake-source run), the AudioContext is never created and every reminder is
silent, with no message. Toasts and OS notifications do not depend on the unlock, so they work, which matches what you saw. The Mint ping is the desktop's sound for the OS notification, not ours.

**Second possible cause, not ruled out here: the fetch or the decode over app://** inside Electron. I could not run Electron in this sandbox (no GTK; read-only system). The CSP and
the Web Audio path work in plain Chromium; Electron's custom-scheme fetch (`supportFetchAPI: true`, same origin) is expected to work, and the page's own module script is fetched the same way.
Checks A and B below settle it.

**Proposed fix (needs your OK; I have not applied it):**

- a. In main.desktop.tsx call `unlockAudio()` once at start, after the app is built, and keep the first-gesture listeners as a fallback (they resume the context if it starts suspended).
  Reason: on the desktop there is often no gesture at all, and Electron allows sound without one.
- b. In desktop/main.cjs set `autoplayPolicy: 'no-user-gesture-required'` in webPreferences explicitly. It is Electron's default today, so nothing changes now; it pins the precondition of (a)
  and makes it testable. It is a window option, not one of the listed security settings, but it is a main.cjs change, so I ask.
- c. In main.desktop.tsx forward every `Warning` of the log to `console.warn` (a small helper `forwardWarnings`, tested), so that a `SOUND_FAILED` with its reason (for example
  `HTTP 404 for app://...` or a decode error) shows in the devtools console. Without it the desktop hides all warnings.
- Tests: entry text assertions for the start-up call and the forwarding; behaviour tests for `forwardWarnings`; the webPreferences test updated; mutants for each.
- If check A or B fails, the cause is the second one and the fix is different (I would then look at the protocol handler's response); (a) and (c) still apply.

## Checks for you (devtools console of the desktop window), to confirm the cause

Start the app the usual way (`cd desktop && npm run build:page && npm run dev`), open the devtools (Ctrl+Shift+I), **do not click inside the page yet**, and paste each line:

A. The request, the status and the MIME type:

```
fetch('app://companion/assets/tier1-Czy9piEz.mp3').then(r => console.log(r.status, r.headers.get('content-type'), r.headers.get('content-length')))
```

Expected: `200 audio/mpeg 24638` (the type may be empty; that is fine for our path).

B. Fetch, decode and play, without any page click (the console is not a page gesture):

```
(async () => { const c = new AudioContext(); console.log('state at create', c.state); const b = await (await fetch('app://companion/assets/tier1-Czy9piEz.mp3')).arrayBuffer(); const buf = await c.decodeAudioData(b); const s = c.createBufferSource(); s.buffer = buf; s.connect(c.destination); s.start(); console.log('playing', buf.duration.toFixed(2), 's, state', c.state); })()
```

Expected: `state at create running`, then `playing 1.xx s, state running`, and you hear the tier 1 sound.

How to read it: A and B pass and you hear it → fetch, decode, CSP and Electron's autoplay are fine, and the cause is the unlock (fix a). A fails (not 200) → the protocol handler. B throws at
`decodeAudioData` → the codec. B says `suspended` and you hear nothing → Electron's autoplay needs a gesture after all, and the fix needs the gesture path to work too (then tell me whether you
clicked in the page before the reminder in your 4d run).

The file names are those of the current desktop build: `npm run build:page` printed `tier1-Czy9piEz.mp3` and `tier2-CPcwRXXW.mp3`. If yours differ, look in `desktop/app/assets/`.

## Raw evidence for this round

`git show --stat 8888b80`: docs/handoff/mut/README.md, run-all.sh (one `run` line), specs/mainDesktopEntry.json, specs/zodJitless.json (new), src/adapters/desktop/zodEvalProbe.test.ts (new),
zodJitless.test.ts (new), zodJitless.ts (new), src/app/buildDesktopApp.test.ts, src/app/main.desktop.tsx (2 lines). Allowed files only; no security setting changed;
`git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0.

`npm run verify` (colour codes removed; the progress-dots line is collapsed, as marked). It ran before the commit, so the status section lists the uncommitted work. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M docs/handoff/mut/README.md
 M docs/handoff/mut/run-all.sh
 M docs/handoff/mut/specs/mainDesktopEntry.json
 M src/app/buildDesktopApp.test.ts
 M src/app/main.desktop.tsx
?? docs/handoff/mut/specs/zodJitless.json
?? src/adapters/desktop/zodEvalProbe.test.ts
?? src/adapters/desktop/zodJitless.test.ts
?? src/adapters/desktop/zodJitless.ts
== git diff --stat ==
 docs/handoff/mut/README.md                   |  3 ++-
 docs/handoff/mut/run-all.sh                  |  1 +
 docs/handoff/mut/specs/mainDesktopEntry.json | 15 +++++++++++++++
 src/app/buildDesktopApp.test.ts              |  7 +++++++
 src/app/main.desktop.tsx                     |  2 ++
 5 files changed, 27 insertions(+), 1 deletion(-)
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

(progress dots line omitted)

 Test Files  85 passed (85)
      Tests  1229 passed (1229)
   Start at  15:01:32
   Duration  31.13s (tests 86%, import 9%, transform 3%, worker 1%)
exit=0
== task ticks (core-engine) ==
29:- [x] 1. Project scaffolding
36:- [x] 2. Core types and ports
52:- [x] 4. Sessions
58:  - [x] 4.1 Property test P7: idempotence of duplicate events.
61:- [x] 5. Play totals
68:  - [x] 5.1 Property tests P4 (non-negative), P5 (union lower bound: overall >= largest per-game), P6 (midnight conservation).
71:- [x] 6. Goals
76:- [x] 7. Continuous play and breaks
79:  - [x] 7.1 Property test P3: break reset.
82:- [x] 8. Escalation
85:  - [x] 8.1 Property tests P1 (range 0..2) and P2 (monotonic within a run, no break).
88:- [x] 9. Reminders
91:  - [x] 9.1 Property test P10: at most one reminder per tier per continuous run.
94:- [x] 10. Suspend and crash recovery
97:  - [x] 10.1 Property test P9: suspend gaps never counted.
100:- [x] 11. Persistence
105:  - [x] 11.1 Property test P8: save/load round-trip.
108:- [x] 12. Engine
112:  - [x] 12.2 Engine part 2: tick, suspend, tier, reminders, outgoing events, advance (fast-forward). _Requirements: R2.2, R5.1-R5.4, R7, R8.5, R9.1-R9.5, R11.1, R11.3, R11.4_
113:  - [x] 12.3 Engine part 3: load and startup recovery, saves, subscribe, evening integration tests, final cross-check. _Requirements: R5.3, R5.4, R10.1-R10.4, R10.6, R11.1-R11.4_
114:  - [x] 12.1 Property test P11: determinism over random event sequences (same clock + seed).
119:- [x] 14. Checkpoint
== last commits ==
e3573c9 docs(handoff): baseline fa261fd, 4d commands updated
d80132c docs(handoff): mutation scripts, correct the signal and interruption wording (option B)
fa261fd Merge branch 'main' into electron
6cea429 verdict 04y
e3250f0 docs(handoff): report 04y
```

Test count: 1225 baseline (fa261fd), 1229 now (+4: zodJitless 2, zodEvalProbe 1, entry order 1).

`npm run build:web`: `WEB_EXIT=0`; `diff -r /projects/sandbox/.baseline-f7223bb/dist dist` printed nothing (`DIST_IDENTICAL`); `cmp` on every file printed nothing.
Desktop build: `npm run build:page` exit 0 (desktop-BugeKSVt.js).

Mutation runs in a copy: `run-all.sh zodJitless` 3 mutants 0 survived; `run-all.sh mainDesktopEntry` 21 mutants 0 survived; both end with `real working tree unchanged`.

## Open questions

1. Item 6: approve fix a, b, c (or a subset), after checks A and B if you prefer.
2. 4d check 2 (fake source): pass or not?

## Next

The verifier is called for 04z (4a to 4d plus item 5). Then I stop and wait for your checks A and B and your answer on the item 6 fix. 4e waits.

## Correction after verdict 04z (347d48e, APPROVE for 4a to 4c and item 5)

The verifier checked every code fact of the item 6 section and found them correct, but my ranking of the cause was too confident and I missed three things.
This section replaces "Most likely cause" and the checks above.

What I missed:

1. **The 4d run itself contained a gesture.** "Max continuous" is an input in the page (src/ui/cards/GoalsCard.tsx lines 40 and 41). If you set it to 2 in the same run, that keystroke unlocked the sound, and the cause is elsewhere.
   The unlock theory holds only if that run had no click or key press in the page before the first reminder.
2. **The Mute sound switch.** The Notifications card has "Mute sound" (NotificationsCard.tsx lines 28 to 33). The shell plays nothing when it is on (shell.ts line 76). It is saved, so a mute from an
   earlier run stays on. That gives exactly "toasts and OS notifications work, no sound".
3. **The devtools console counts as a user gesture by default.** Chrome DevTools has a Console setting, "Treat code evaluation as user action", that is on by default, so my check B could pass
   even when a gesture-less start would fail.

Also: the `warned` flag (webSoundPlayer.ts lines 44 to 48) reports only the first sound failure of a run. Electron's permission handlers are not involved, because Web Audio playback needs no permission.

The cause is **not determined**. These are the candidates, cheapest check first:

| Candidate | How to tell |
|---|---|
| Mute sound is on | Check D |
| No click or key in the page before the reminder, so the sound was never unlocked | Check C |
| The fetch or decode of the mp3 over app:// fails in Electron (the failure is hidden, because the desktop shows no log) | Checks A and B |
| The AudioContext stays suspended | Check B, with the setting cleared |

Revised checks, in this order:

- **D. Mute.** In the Notifications card, is "Mute sound" ticked? If yes, untick it and run a reminder again.
- **C. Gesture.** Start the app and do not touch the page. Let a reminder fire (Max continuous was saved earlier, so you do not need to type). Then quit, start again, click once anywhere in the
  page, and let a reminder fire. Sound only after the click confirms the unlock theory.
- **A. Request.** Same as above: `fetch('app://companion/assets/tier1-Czy9piEz.mp3').then(r => console.log(r.status, r.headers.get('content-type'), r.headers.get('content-length')))`.
  Expected `200 audio/mpeg 24638`.
- **B. Decode and play.** First, in the devtools Console settings (the gear in the Console tab), clear "Treat code evaluation as user action". Then run the same snippet as above. Expected:
  `state at create running`, then `playing ...`, and you hear the tier 1 sound. If it says `suspended`, Electron needs a gesture for audio.

The proposed fix is unchanged and still not applied. Per the verifier, (c), forwarding warnings to the console, is needed whatever the cause. I should apply (a), the startup unlock, only if C or D points
to it. (b) is your choice. Any change to webSoundPlayer.ts, for example reporting every failure instead of only the first, would change the web dist and needs your word.

The verifier also asks you to confirm or revert the one `run` line I added to run-all.sh. It falls under "no more code changes to the mutation scripts" if read literally.
