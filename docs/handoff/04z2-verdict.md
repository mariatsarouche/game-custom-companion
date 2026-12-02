# Verdict 04z2: APPROVE

Work commit under test: 75f8833 feat(desktop): task 4z2 sound unlocked at start, autoplay pinned, warnings to console, notification title and ghost icon
Report commit: a0a53da docs(handoff): report 04z2
(both taken from `git log -1 --format='%h %s' <sha>` this turn; HEAD at the start of the check was a0a53da on branch electron, `git pull origin electron` said "Already up to date", and docs/handoff/04z2-verdict.md did not exist before this file, rule 15.)
Baseline: merge fa261fd, main tip f7223bb (D19, rule 13).

Verdict: **APPROVE** for 04z2 (items 6, 8, 8b, the console logger, the autoplay pin). 4e (manual, including your retest of check C) is next.
One non-blocking test gap is listed in section 7 (my own mutant O6 survived).

## Summary of the judgement, point by point

| User instruction | Judged against the real code |
|---|---|
| (a) unlock sound at start, listeners as fallback, desktop side only, web dist identical | Met. `sound.unlock()` is called once in buildDesktopApp after the shell (section 3). Listeners stay in main.desktop.tsx. No file under src/adapters/web or src/ui changed (section 1). Web dist is byte-identical to a build of f7223bb (section 8). |
| (b) autoplayPolicy pinned | Met. One line added inside webPreferences; no other webPreferences entry changed (section 4). |
| (c) warnings to devtools console, desktop-side logger only | Met. New src/adapters/desktop/consoleWarnings.ts, wired in buildDesktopApp, passed from the entry as console.warn (section 5). |
| (8) title "Costume Companion", body unchanged, test pins title | Met for every tier (section 6). |
| (8b) ghost icon PNGs, tool via npx, only PNGs committed, osNotifier passes { body, icon }, licence row | Met. My own fresh render is byte-identical to both committed PNGs (section 2). |

Two judgement calls the rules ask me to make:

- **docs/asset-licenses.md is not on the allowed list in electron-branch.md.** You wrote "a licence row: own work, derived from ghost.svg" in the instruction for this round, so I treat that as your explicit approval for that one file. The change is two table rows and nothing else (section 1).
- **Is autoplayPolicy a security setting under electron-branch.md?** The file's list of security settings is contextIsolation, nodeIntegration, sandbox, CSP, permissions and the bridge. autoplayPolicy is not on it, and it is a Chromium media policy, not an isolation or permission setting. It also came from your instruction and is recorded in D21. The six settings on that list are unchanged (section 4). I do not treat it as a security change and no STOP is needed. It does relax a browser protection (sound without a gesture), which only matters for the app's own pages, since navigation is already restricted by the CSP and the app:// handler.

## 1. Files changed (check 1)

```
$ git show --stat=200 75f8833 | cat
commit 75f8833976af815b7da7a332f83343ad108ec466
Author: Kiro Agent <244629292+kiro-agent@users.noreply.github.com>
Date:   Tue Dec 1 16:31:56 2026 +0000

    feat(desktop): task 4z2 sound unlocked at start, autoplay pinned, warnings to console, notification title and ghost icon

 .kiro/specs/desktop-electron/design.md       |   5 +++--
 .kiro/specs/desktop-electron/requirements.md |   5 +++--
 desktop/build/icon.png                       | Bin 0 -> 22046 bytes
 desktop/lib/main.behaviour.test.mjs          |   1 +
 desktop/lib/window.config.test.mjs           |   1 +
 desktop/main.cjs                             |   2 ++
 docs/asset-licenses.md                       |   2 ++
 docs/handoff/decisions.md                    |  13 +++++++++++++
 docs/handoff/mut/README.md                   |  11 ++++++-----
 docs/handoff/mut/run-all.sh                  |   1 +
 docs/handoff/mut/specs/buildDesktopApp.json  |  30 ++++++++++++++++++++++++++++++
 docs/handoff/mut/specs/consoleWarnings.json  |  37 +++++++++++++++++++++++++++++++++++++
 docs/handoff/mut/specs/main-behaviour.json   |  10 ++++++++++
 docs/handoff/mut/specs/main-config.json      |  10 ++++++++++
 docs/handoff/mut/specs/mainDesktopEntry.json |  15 +++++++++++++++
 docs/handoff/mut/specs/osNotifier.json       |  35 +++++++++++++++++++++++++----------
 src/adapters/desktop/consoleWarnings.test.ts |  57 +++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 src/adapters/desktop/consoleWarnings.ts      |  26 ++++++++++++++++++++++++++
 src/adapters/desktop/ghost-icon-256.png      | Bin 0 -> 10465 bytes
 src/adapters/desktop/osNotifier.test.ts      |  40 +++++++++++++++++++++++++++-------------
 src/adapters/desktop/osNotifier.ts           |  18 ++++++++++++------
 src/app/buildDesktopApp.test.ts              |  97 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++-----------
 src/app/buildDesktopApp.ts                   |  13 ++++++++++++-
 src/app/main.desktop.tsx                     |   4 +++-
 24 files changed, 382 insertions(+), 51 deletions(-)

$ git show --stat=200 a0a53da | cat
commit a0a53da5b042a98f5be184e31d7f886643d6caca
Author: Kiro Agent <244629292+kiro-agent@users.noreply.github.com>
Date:   Tue Dec 1 16:32:44 2026 +0000

    docs(handoff): report 04z2

 docs/handoff/04z2-report.md | 722 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
 1 file changed, 722 insertions(+)

$ git diff a0a53da~2 a0a53da -- '**/package.json' '**/package-lock.json' | wc -l
0

$ git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | cat; echo '(end of output; empty above means no change)'
(end of output; empty above means no change)

$ git diff --name-status f7223bb HEAD | grep -i 'public/'; echo '(grep exit '$?'; 1 means no public/ file added or changed)'
(grep exit 1; 1 means no public/ file added or changed)

$ git diff --name-only f7223bb HEAD | grep -v '^desktop/\|^src/adapters/desktop/\|^docs/handoff/\|^.kiro/specs/desktop-electron/'
.gitignore
.kiro/agents/electron-verifier.md
.kiro/steering/electron-branch.md
.kiro/steering/structure.md
.kiro/steering/workflow.md
docs/asset-licenses.md
eslint.config.js
index.desktop.html
src/app/buildDesktopApp.test.ts
src/app/buildDesktopApp.ts
src/app/main.desktop.tsx
vite.config.ts

$ git diff --name-only 8690692 75f8833 | grep -v '^desktop/\|^src/adapters/desktop/\|^docs/handoff/\|^.kiro/specs/desktop-electron/'
docs/asset-licenses.md
src/app/buildDesktopApp.test.ts
src/app/buildDesktopApp.ts
src/app/main.desktop.tsx

```

Reading of the output above:

- Files in 75f8833 outside the allowed list: docs/asset-licenses.md (approved by the user's instruction, see above) and src/app/buildDesktopApp.test.ts (the test of the allowed file src/app/buildDesktopApp.ts, the same pattern as every earlier desktop task). The second listing (f7223bb to HEAD) also shows .gitignore, eslint.config.js, index.desktop.html, vite.config.ts, steering and the verifier agent file: they come from earlier approved tasks and none of them is in 75f8833 or a0a53da.
- a0a53da changes only docs/handoff/04z2-report.md.
- No package.json or package-lock.json changed in 75f8833 or a0a53da (the wc line prints 0). The diff from f7223bb to HEAD over package.json, package-lock.json, vercel.json, src/core, src/ports, src/ui, src/packs, buildWebApp.ts, main.web.tsx and src/adapters/web is empty. No public/ file added.
- The spec files changed (requirements.md, design.md) are inside .kiro/specs/desktop-electron/**, which is allowed. tasks.md is untouched.

## 2. The PNGs (check 2)

I wrote a small PNG decoder in Python (/projects/sandbox/vf04z2/pngdec.py, outside the repo: reads IHDR, inflates IDAT, undoes the five PNG filters, needs colour type 6, 8 bit). Output on the committed files:

```
$ python3 /projects/sandbox/vf04z2/pngdec.py src/adapters/desktop/ghost-icon-256.png desktop/build/icon.png
src/adapters/desktop/ghost-icon-256.png size 256x256 colour type 6 (6=RGBA) bytes 10465 sha256 2c853389c8a413f1a0cb2a7dad986dcc92184cfce3a2f905176bc798b5fb31ae
 corner alpha TL,TR,BL,BR: 0 0 0 0
 opaque (alpha>0) bbox x 11..243 y 32..223  margins L 11 R 12 T 32 B 32
 alpha==255 pixels: 25663  alpha>0 pixels: 27598
 top opaque colours: [('#f4f1ea', 15440), ('#000000', 10223)]
desktop/build/icon.png size 512x512 colour type 6 (6=RGBA) bytes 22046 sha256 4ce54315a8e40706e04797f50d659e07beadfadede6c456053eaaf20675d3910
 corner alpha TL,TR,BL,BR: 0 0 0 0
 opaque (alpha>0) bbox x 23..487 y 63..447  margins L 23 R 24 T 63 B 64
 alpha==255 pixels: 105079  alpha>0 pixels: 109677
 top opaque colours: [('#f4f1ea', 62602), ('#000000', 42477)]

$ file src/adapters/desktop/ghost-icon-256.png desktop/build/icon.png
src/adapters/desktop/ghost-icon-256.png: PNG image data, 256 x 256, 8-bit/color RGBA, non-interlaced
desktop/build/icon.png:                  PNG image data, 512 x 512, 8-bit/color RGBA, non-interlaced

```

Result: 256 x 256 and 512 x 512, both RGBA (colour type 6), all four corners alpha 0. The opaque bounding box of the 256 file is x 11..243, y 32..223 (margins left 11, right 12, top 32, bottom 32), so it is centred to within one pixel horizontally and exactly vertically on the square transparent canvas. The 512 file has x 23..487, y 63..447 (margins 23, 24, 63, 64). Only two opaque colours exist: #f4f1ea (the body) and #000000 (outline and eyes), which are the ghost.svg colours (grep below). I viewed the 256 file as an image: the plain ghost, black outline, cream body, two black eyes, no hat.

Fresh render. The SVG is src/ui/ghost/ghost.svg with only the width, height and viewBox attributes changed (square 203.5, viewBox "2.8 60.7 203.5 203.5", the viewBox of the report). The report names only the viewBox; to get a square canvas the width and height attributes must change too, and the diff below shows nothing else changed. Tool: npx --yes @resvg/resvg-js-cli 2.6.2-beta.1, run in /projects/sandbox/vf04z2/render (outside the repo), flags --fit-width 256 and --fit-width 512.

```
$ diff src/ui/ghost/ghost.svg /projects/sandbox/vf04z2/render/ghost-sq.svg
5,7c5,7
<    width="200"
<    height="260"
<    viewBox="0 0 200 260"
---
>    width="203.5"
>    height="203.5"
>    viewBox="2.8 60.7 203.5 203.5"

$ cd /projects/sandbox/vf04z2/render && npx --yes @resvg/resvg-js-cli --version 2>&1 | tail -1
2.6.2-beta.1

$ cd /projects/sandbox/vf04z2/render && npx --yes @resvg/resvg-js-cli --fit-width 256 ghost-sq.svg r256.png && npx --yes @resvg/resvg-js-cli --fit-width 512 ghost-sq.svg r512.png
- I|resvg-js: /projects/sandbox/vf04z2/render/r256.png
- I|resvg-js: /projects/sandbox/vf04z2/render/r512.png

$ cd /projects/sandbox/vf04z2/render && cmp r256.png /projects/sandbox/game-custom-companion/src/adapters/desktop/ghost-icon-256.png && echo 'cmp 256: IDENTICAL (exit 0)'
cmp 256: IDENTICAL (exit 0)

$ cd /projects/sandbox/vf04z2/render && cmp r512.png /projects/sandbox/game-custom-companion/desktop/build/icon.png && echo 'cmp 512: IDENTICAL (exit 0)'
cmp 512: IDENTICAL (exit 0)

$ sha256sum /projects/sandbox/vf04z2/render/r256.png /projects/sandbox/vf04z2/render/r512.png src/adapters/desktop/ghost-icon-256.png desktop/build/icon.png
2c853389c8a413f1a0cb2a7dad986dcc92184cfce3a2f905176bc798b5fb31ae  /projects/sandbox/vf04z2/render/r256.png
4ce54315a8e40706e04797f50d659e07beadfadede6c456053eaaf20675d3910  /projects/sandbox/vf04z2/render/r512.png
2c853389c8a413f1a0cb2a7dad986dcc92184cfce3a2f905176bc798b5fb31ae  src/adapters/desktop/ghost-icon-256.png
4ce54315a8e40706e04797f50d659e07beadfadede6c456053eaaf20675d3910  desktop/build/icon.png

$ grep -n 'fill:#[0-9a-f]*' -o src/ui/ghost/ghost.svg | sort -t: -k2 -u
18:fill:#000000
37:fill:#f4f1ea

$ grep -c 'hat\|accessory' src/ui/ghost/ghost.svg; git ls-files '*.png'
0
desktop/build/icon.png
src/adapters/desktop/ghost-icon-256.png

```

Both committed PNGs are byte-identical to my fresh render (so no pixel comparison was needed). ghost.svg has only the two fills #000000 and #f4f1ea, no hat or accessory text (count 0). Only two PNGs are tracked; none is under public/.

## 3. The sound (check 3)

Commands: `sed -n` of the two source files with line numbers (cat -n), then grep -n for the call sites.

```
$ sed -n 138,162p src/app/buildDesktopApp.ts | cat -n | sed 's/^ *\([0-9]*\)/\1+137/' | awk -F'\t' '{split($1,a,"+"); printf "%d\t%s\n", a[1]+137, $2}'
138	    log.append(event);
139	  }
140	  const shell = createShell({ engine, platform, scheduler, log });
141	  // The desktop has no Demo card, so the log is not visible in the page: send each warning to the logger.
142	  if (deps.warn !== undefined) forwardWarnings(log, deps.warn);
143	  // The desktop app runs in the background and often gets no click or key press before the first
144	  // reminder (4d check C). Electron allows sound without a gesture (autoplayPolicy is pinned in
145	  // desktop/main.cjs), so unlock the sound now. The entry keeps the first-gesture listeners as a fallback;
146	  // they call the same unlock, which resumes the audio context if it started suspended.
147	  sound.unlock();
148	  return {
149	    platform,
150	    shell,
151	    engine,
152	    scheduler,
153	    toasts,
154	    log,
155	    characters: loaded.characters,
156	    modifiers: loaded.modifiers,
157	    rawSvg: packs.rawSvg,
158	    unlockAudio: () => {
159	      sound.unlock();
160	    },
161	  };
162	}

$ sed -n 29,61p src/app/main.desktop.tsx | awk '{printf "%d\t%s\n", NR+28, $0}'
29	  const { unlockAudio, ...app } = await buildDesktopApp({
30	    store,
31	    realNow: () => Date.now(),
32	    randomUUID: globalThis.crypto?.randomUUID?.bind(globalThis.crypto),
33	    scheduler,
34	    bridge: window.desktopBridge,
35	    notification: typeof Notification === 'undefined' ? undefined : Notification,
36	    hasFocus: () => document.hasFocus(),
37	    focusWindow: () => window.focus(),
38	    warn: (message) => console.warn(message),
39	    audio: createBrowserAudio({
40	      // Cast: the DOM onended receives an Event and the AudioCtx type does not declare it.
41	      AudioContext: window.AudioContext as unknown as new () => AudioCtx,
42	      fetch: window.fetch.bind(window),
43	    }),
44	  });
45	  // buildDesktopApp already unlocked the sound at start. These listeners are the fallback: the first click or
46	  // key press calls the same unlock again, which resumes the audio context if it started suspended.
47	  const unlock = (): void => {
48	    window.removeEventListener('pointerdown', unlock);
49	    window.removeEventListener('keydown', unlock);
50	    unlockAudio();
51	  };
52	  window.addEventListener('pointerdown', unlock, { once: true });
53	  window.addEventListener('keydown', unlock, { once: true });
54	  createRoot(container).render(
55	    <StrictMode>
56	      <App {...app} />
57	    </StrictMode>,
58	  );
59	}
60	
61	void main();

$ grep -n 'sound.unlock\|forwardWarnings\|createShell(\|unlockAudio' src/app/buildDesktopApp.ts
1:import { forwardWarnings } from '../adapters/desktop/consoleWarnings';
50:export type DesktopApp = AppProps & { unlockAudio: () => void };
140:  const shell = createShell({ engine, platform, scheduler, log });
142:  if (deps.warn !== undefined) forwardWarnings(log, deps.warn);
147:  sound.unlock();
158:    unlockAudio: () => {
159:      sound.unlock();

$ grep -n 'sound.unlock\|unlock(' src/adapters/web/webSoundPlayer.ts
38:export type WebSoundPlayer = SoundPlayer & { unlock(): void };
91:    unlock() {

$ git diff --stat 8690692 75f8833 -- src/adapters/web src/ui | cat; echo '(empty = webSoundPlayer.ts and src/ui untouched)'
(empty = webSoundPlayer.ts and src/ui untouched)

$ grep -n 'unlockFirst\|app.unlockAudio\|playedApp(99, { audio: sound.audio })\|with no click or key press\|with no gesture' src/app/buildDesktopApp.test.ts
275:    expect(typeof app.unlockAudio).toBe('function');
276:    expect(() => app.unlockAudio()).not.toThrow();
283:    app.unlockAudio();
297:    app.unlockAudio();
389:  unlockFirst = false,
408:  if (unlockFirst) app.unlockAudio();
538:    app.unlockAudio();
561:  it('with no click or key press at all (4d check C), the tier 1 reminder plays its sound', async () => {
563:    const { app } = await playedApp(99, { audio: sound.audio });
569:  it('with no gesture, tier 1 and tier 2 reminders play their sounds in order', async () => {
571:    const { app, nowRef, tickers } = await playedApp(99, { audio: sound.audio });

```

What the code does (lines from the sed and grep output above):

- buildDesktopApp.ts line 140 creates the shell, line 142 wires the warnings, line 147 calls `sound.unlock()` once, after the shell. The unlock is the existing one from createWebSoundPlayer (webSoundPlayer.ts line 91, unchanged: the diff stat of src/adapters/web and src/ui between 8690692 and 75f8833 is empty). Lines 158 to 160 keep `unlockAudio`, which calls the same `sound.unlock()`.
- main.desktop.tsx lines 47 to 53 keep the pointerdown and keydown listeners (once, removed after the first use, calling `unlockAudio()`). Line 38 passes `warn: (message) => console.warn(message)`. The change to the entry is that one line and a comment.
- Because the second `unlock()` finds an existing context, it only calls `resume()` again (the `unlock()` at webSoundPlayer.ts line 91, shown in the grep above; I read the whole file with sed this turn: the method creates the context only while `ctx === null`, then calls `resume()`). So the fallback is safe to call after the start unlock.

The new and replaced tests:

- Test "with no click or key press at all (4d check C), the tier 1 reminder plays its sound" (buildDesktopApp.test.ts line 561). It calls `playedApp(99, { audio: sound.audio })` (line 563). `playedApp` has `unlockFirst = false` as default (line 389) and calls `app.unlockAudio()` only if that flag is true (line 408). So no `unlockAudio` call happens in this test. The run is end to end: real buildDesktopApp, real shell, a GameAdded dispatched to the shell, fake process list pushed, 99 one-minute ticks through the recording scheduler into the engine, then the fake AudioPort records `/s/t1.mp3`. That is a real run through the shell, not a unit call on the sound player.
- The second test (line 569) does the same with tier 1 then tier 2, in order.
- "the sound is unlocked at start" and "the fallback unlock after a gesture reuses the context created at start and resumes it" pin: one context at build, one `resume()` at start, a second `resume()` and no new context after a gesture.
- Entry text assertions in buildDesktopApp.test.ts pin the listeners and `warn: (message) => console.warn(message),` (grep -n in section 10).

### My own mutants (6 or more per area, copy only, specs in /projects/sandbox/vf04z2/specs, outside the repo)

I wrote five spec files (bda, entry, os, cw, mc) and ran each with `bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs <file> <test filter> <spec>`, one after the other, in the foreground. 28 mutants: 27 killed, 1 survived (O6, section 7). Raw output:

```
### bda
copy: /tmp/mut-copy.mhyO5S (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 42 passed (42)
#1 V1 no unlock at start: KILLED | 5 failed | 37 passed (42) | skipped 0
#2 V2 unlock twice at start: KILLED | 2 failed | 40 passed (42) | skipped 0
#3 V3 unlock not called (property read): KILLED | 5 failed | 37 passed (42) | skipped 0
#4 V4 fallback unlockAudio does nothing: KILLED | 2 failed | 40 passed (42) | skipped 0
#5 V5 warn text altered: KILLED | 2 failed | 40 passed (42) | skipped 0
#6 V6 warn guard inverted: KILLED | 9 failed | 33 passed (42) | skipped 0
#7 V7 unlock only when a pack is themed: KILLED | 5 failed | 37 passed (42) | skipped 0
#8 V8 unlock before the shell is built: KILLED | 2 failed | 40 passed (42) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=8 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

### entry
copy: /tmp/mut-copy.xI8gfh (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 42 passed (42)
#1 W1 warn to console.info: KILLED | 1 failed | 41 passed (42) | skipped 0
#2 W2 warn removed: KILLED | 1 failed | 41 passed (42) | skipped 0
#3 W3 fallback calls nothing: KILLED | 1 failed | 41 passed (42) | skipped 0
#4 W4 only pointerdown listener: KILLED | 1 failed | 41 passed (42) | skipped 0
#5 W5 click instead of pointerdown: KILLED | 1 failed | 41 passed (42) | skipped 0
#6 W6 listeners not once: KILLED | 1 failed | 41 passed (42) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

### os
copy: /tmp/mut-copy.UHlDFf (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 23 passed (23)
#1 O1 title is tier-like: KILLED | 5 failed | 18 passed (23) | skipped 0
#2 O2 title text changed: KILLED | 5 failed | 18 passed (23) | skipped 0
#3 O3 icon not passed: KILLED | 2 failed | 21 passed (23) | skipped 0
#4 O4 icon empty string: KILLED | 2 failed | 21 passed (23) | skipped 0
#5 O5 body replaced by title: KILLED | 4 failed | 19 passed (23) | skipped 0
#6 O6 icon url not the imported png: SURVIVED | 23 passed (23) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=1
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

### cw
copy: /tmp/mut-copy.PL9eix (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 5 passed (5)
#1 C1 no dedupe: KILLED | 3 failed | 2 passed (5) | skipped 0
#2 C2 no initial flush: KILLED | 1 failed | 4 passed (5) | skipped 0
#3 C3 not subscribed: KILLED | 3 failed | 2 passed (5) | skipped 0
#4 C4 all entries forwarded: KILLED | 2 failed | 3 passed (5) | skipped 0
#5 C5 prefix changed: KILLED | 2 failed | 3 passed (5) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=5 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

### mc
copy: /tmp/mut-copy.OIYVhb (no .git; the real tree is /projects/sandbox/game-custom-companion)
baseline (unmutated): 21 passed (21)
#1 A1 autoplay removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 A2 autoplay user-activation: KILLED | 1 failed | 20 passed (21) | skipped 0
#3 A3 autoplay outside webPreferences: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=3 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)

```

The buildDesktopApp mutants include V1 (unlock removed), V2 (unlock twice), V3 (property read instead of a call), V4 (the fallback unlockAudio does nothing), V7 (unlock only under a condition) and V8 (unlock before the shell is created: killed, so the order "after the shell" is pinned). The entry mutants include removing either listener, changing pointerdown to click, dropping `once`, calling console.info instead of console.warn and removing the warn line.

## 4. autoplayPolicy (check 4)

```
$ git diff 8690692 75f8833 -- desktop/main.cjs | cat
diff --git a/desktop/main.cjs b/desktop/main.cjs
index 910fde4..1567083 100644
--- a/desktop/main.cjs
+++ b/desktop/main.cjs
@@ -53,6 +53,8 @@ function createWindow() {
       nodeIntegration: false,
       sandbox: true,
       backgroundThrottling: false,
+      // Sound without a click or key press: the app plays reminders while it runs in the background (D21).
+      autoplayPolicy: 'no-user-gesture-required',
     },
   });
 

$ grep -n 'webPreferences' -A 10 desktop/main.cjs
50:    webPreferences: {
51-      preload: path.join(__dirname, 'preload.cjs'),
52-      contextIsolation: true,
53-      nodeIntegration: false,
54-      sandbox: true,
55-      backgroundThrottling: false,
56-      // Sound without a click or key press: the app plays reminders while it runs in the background (D21).
57-      autoplayPolicy: 'no-user-gesture-required',
58-    },
59-  });
60-

$ grep -n 'autoplayPolicy' desktop/lib/main.behaviour.test.mjs desktop/lib/window.config.test.mjs desktop/main.cjs
desktop/lib/main.behaviour.test.mjs:246:      autoplayPolicy: 'no-user-gesture-required',
desktop/lib/window.config.test.mjs:30:    expect(prefs).toMatch(/autoplayPolicy:\s*'no-user-gesture-required'/);
desktop/main.cjs:57:      autoplayPolicy: 'no-user-gesture-required',

$ git diff --stat 8690692 75f8833 -- desktop/preload.cjs index.desktop.html | cat; echo '(empty = preload and CSP unchanged)'
(empty = preload and CSP unchanged)

$ grep -rn "from 'electron'\|require('electron')" src | grep -v 'noElectronImport.test.ts'; echo '(exit '$?': no electron import under src/ outside the guard test strings)'
(exit 1: no electron import under src/ outside the guard test strings)

```

The diff adds one comment and one line inside webPreferences (main.cjs lines 56 and 57). contextIsolation (52), nodeIntegration (53), sandbox (54), backgroundThrottling (55) and preload (51) are unchanged. The permission handler, the CSP (index.desktop.html) and the preload bridge are not in the diff. Both test files pin the value (main.behaviour.test.mjs with `toEqual` on the whole webPreferences object, window.config.test.mjs with a regex). My mutants A1 (removed), A2 (changed to 'document-user-activation-required') and A3 (moved outside webPreferences) were all killed (section 3). Security classification: see the judgement at the top; autoplayPolicy is not on the list of security settings in electron-branch.md.

## 5. The console logger (check 5)

```
$ grep -n '' src/adapters/desktop/consoleWarnings.ts
1:import type { OutgoingEvent } from '../../core/types';
2:
3:/** The part of the log store this helper reads. */
4:export interface WarningSource {
5:  list(): OutgoingEvent[];
6:  subscribe(listener: () => void): () => void;
7:}
8:
9:/**
10: * Writes every Warning of the log to `warn` (console.warn in the desktop entry), once each: the ones
11: * already in the log, then each new one. The desktop page has no Demo card, so without this a warning
12: * such as SOUND_FAILED or STORAGE_FALLBACK would not be visible anywhere; with it, it shows in the
13: * devtools console. Returns the unsubscribe function.
14: */
15:export function forwardWarnings(log: WarningSource, warn: (message: string) => void): () => void {
16:  const seen = new WeakSet<object>();
17:  const flush = (): void => {
18:    for (const entry of log.list()) {
19:      if (seen.has(entry)) continue;
20:      seen.add(entry);
21:      if (entry.type === 'Warning') warn(`[Costume Companion] ${entry.code}: ${entry.message}`);
22:    }
23:  };
24:  flush();
25:  return log.subscribe(flush);
26:}

$ grep -n 'it(\|describe(' src/adapters/desktop/consoleWarnings.test.ts
7:describe('forwardWarnings', () => {
8:  it('writes the warnings already in the log, then each new one, once each', () => {
21:  it('ignores entries that are not warnings', () => {
30:  it('does not repeat a warning when other entries arrive later', () => {
40:  it('two identical warnings are two lines', () => {
49:  it('stops after unsubscribe', () => {

$ git diff --stat 8690692 75f8833 -- src/ui/logStore.ts src/core src/ports | cat; echo '(empty = the log path itself is untouched)'
(empty = the log path itself is untouched)

```

`forwardWarnings` reads the log through `list()` and `subscribe()` only (it does not write to the log), tracks entries in a WeakSet so each entry is forwarded once, forwards only `type === 'Warning'`, and formats `[Costume Companion] CODE: message`. It is called once, from buildDesktopApp (line 142 above), and `deps.warn` is `console.warn` in the entry (line 38). The only change in the log path is that one subscriber; logStore.ts is not in the diff. Mutants C1 (no dedupe), C2 (no initial flush), C3 (no subscription), C4 (non-warnings forwarded) and C5 (prefix changed) were all killed; the builder's own consoleWarnings.json spec (7 mutants) is in the full run below and has no survivor. The buildDesktopApp tests check the exact text for a STORAGE_FALLBACK at start and a SOUND_FAILED during play, once each, and a clean start warns nothing.

## 6. Title and icon (check 6)

```
$ grep -n 'icon\|OS_NOTIFICATION\|Costume Companion' src/adapters/desktop/osNotifier.test.ts
3:import { buildOsNotification, createOsNotifier, OS_NOTIFICATION_ICON, OS_NOTIFICATION_TITLE } from './osNotifier';
17:  const created: { title: string; options: { body?: string; icon?: string } | undefined; handle: OsNotificationHandle }[] = [];
33:    constructor(title: string, opts?: { body?: string; icon?: string }) {
57:  it('the title is always "Costume Companion", whatever the tier', () => {
58:    expect(OS_NOTIFICATION_TITLE).toBe('Costume Companion');
60:      expect(buildOsNotification(reminder({ tier, message: 'x' })).title).toBe('Costume Companion');
65:    expect(buildOsNotification(reminder({ tier: 0, message: 'Boo.' }))).toEqual({ title: 'Costume Companion', body: 'Boo.' });
66:    expect(buildOsNotification(reminder({ tier: 2, message: 'Line two' }))).toEqual({ title: 'Costume Companion', body: 'Line two' });
72:    expect(buildOsNotification(n)).toEqual({ title: 'Costume Companion', body: 'One, Two' });
75:    expect(buildOsNotification(none)).toEqual({ title: 'Costume Companion', body: '' });
83:describe('the notification icon (D21)', () => {
85:    expect(typeof OS_NOTIFICATION_ICON).toBe('string');
86:    expect(OS_NOTIFICATION_ICON).toMatch(/ghost-icon-256(-[\w-]+)?\.png$/);
99:    expect(fake?.created[0].title).toBe('Costume Companion');
100:    expect(fake?.created[0].options).toEqual({ body: 'Take a break, mortal.', icon: OS_NOTIFICATION_ICON });
107:    expect(fake?.created.map((c) => c.title)).toEqual(['Costume Companion', 'Costume Companion']);
109:    expect(fake?.created.map((c) => c.options?.icon)).toEqual([OS_NOTIFICATION_ICON, OS_NOTIFICATION_ICON]);

$ grep -n 'ghostIconUrl\|OS_NOTIFICATION\|icon?: string\|new notification' src/adapters/desktop/osNotifier.ts
3:import ghostIconUrl from './ghost-icon-256.png';
6:export const OS_NOTIFICATION_TITLE = 'Costume Companion';
8:export const OS_NOTIFICATION_ICON: string = ghostIconUrl;
23:  new (title: string, options?: { body?: string; icon?: string }): OsNotificationHandle;
44:  return { title: OS_NOTIFICATION_TITLE, body: n.message ?? n.gameNames.join(', ') };
74:        const shown = new notification(title, { body, icon: OS_NOTIFICATION_ICON });

$ grep -n 'tierName' src/ui/toastView.ts src/ui/ToastHost.tsx
src/ui/toastView.ts:2:import { tierName } from './format';
src/ui/toastView.ts:7:  tierName: string;
src/ui/toastView.ts:18:    tierName: tierName(toast.tier),
src/ui/ToastHost.tsx:41:              <h2 className="toast-title">{view.tierName}</h2>

$ grep -rn 'tierName' src/adapters/desktop src/app | grep -v 'test\.'; echo '(exit '$?': no tierName in the desktop adapter or app code)'
(exit 1: no tierName in the desktop adapter or app code)

$ grep -n 'title is\|Costume Companion\|tier name\|tierName' .kiro/specs/desktop-electron/requirements.md .kiro/specs/desktop-electron/design.md .kiro/specs/desktop-electron/tasks.md
.kiro/specs/desktop-electron/requirements.md:5:This spec adds a thin desktop app to Costume Companion. An Electron window loads the
.kiro/specs/desktop-electron/requirements.md:118:   title is the app name, "Costume Companion" (D21; the toast keeps the tier name),
.kiro/specs/desktop-electron/design.md:22:- Game has an optional executable field. tierName(tier) is in src/ui/format.ts.
.kiro/specs/desktop-electron/design.md:130:permission is granted, it creates a Notification with the title "Costume Companion",
.kiro/specs/desktop-electron/tasks.md:106:  - b. src/adapters/desktop/osNotifier.ts: the title and body builder (tierName),

$ grep -no 'ru=new URL([^)]*)[^;,]\{0,40\}' desktop/app/assets/desktop-*.js
104:ru=new URL(`ghost-icon-256-DCccydEl.png`,import.meta.url).href

$ grep -no 'iu=`Costume Companion`,au=ru;function ou(e){return{title:iu,body:e.message??e.gameNames' desktop/app/assets/desktop-*.js
104:iu=`Costume Companion`,au=ru;function ou(e){return{title:iu,body:e.message??e.gameNames

$ grep -no 'icon:au' desktop/app/assets/desktop-*.js
104:icon:au

$ ls -la desktop/app/assets
total 532
drwxr-xr-x. 2 root 64321    178 Dec  1 16:34 .
drwxr-xr-x. 3 root 64321     82 Dec  1 16:34 ..
-rw-r--r--. 1 root 64321  36923 Dec  1 16:34 accessory-DzW8Wsni.svg
-rw-r--r--. 1 root 64321  10667 Dec  1 16:34 desktop-B_NBT_ux.css
-rw-r--r--. 1 root 64321 406927 Dec  1 16:34 desktop-CKUzSkrB.js
-rw-r--r--. 1 root 64321  10465 Dec  1 16:34 ghost-icon-256-DCccydEl.png
-rw-r--r--. 1 root 64321  24638 Dec  1 16:34 tier1-Czy9piEz.mp3
-rw-r--r--. 1 root 64321  40941 Dec  1 16:34 tier2-CPcwRXXW.mp3

$ cmp desktop/app/assets/ghost-icon-256-DCccydEl.png src/adapters/desktop/ghost-icon-256.png && echo 'built asset == committed PNG (cmp exit 0)'
built asset == committed PNG (cmp exit 0)

$ grep -n 'img-src\|Content-Security' desktop/app/index.desktop.html
7:      http-equiv="Content-Security-Policy"
8:      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"

$ grep -n "app://\|protocol.handle" desktop/main.cjs desktop/lib/appPath.cjs
desktop/main.cjs:151:    protocol.handle('app', async (request) => {
desktop/lib/appPath.cjs:5:const APP_ORIGIN = 'app://companion';
desktop/lib/appPath.cjs:8: * Maps an app://companion/<path> URL to a file path inside appDir.

```

Findings:

- osNotifier.ts: the title is the constant `OS_NOTIFICATION_TITLE = 'Costume Companion'` (line 6) and `buildOsNotification` returns it with the body `n.message ?? n.gameNames.join(', ')` (line 44), so the body expression is the same as before. The notification is created with `{ body, icon: OS_NOTIFICATION_ICON }` (line 74); the icon is the Vite import of `./ghost-icon-256.png` (lines 3 and 8); `icon?: string` is in `OsNotificationCtor` (line 23).
- Tests: the title is pinned for tiers in a loop (osNotifier.test.ts lines 57 to 60), for the body forms (65 to 75), for created notifications (99, 107), and `{ body, icon }` is pinned with `toEqual` (100, 109). The icon test in the file (line 86) matches a file name regex only; see the gap in section 7.
- Toast: `toastView.ts` line 18 and `ToastHost.tsx` line 41 still use `tierName`, so the toast keeps the tier name. The desktop adapter and app code no longer import `tierName` (exit 1 above).
- Spec: requirements.md line 118 (R6.2) and design.md line 130 now say the title is "Costume Companion" (with the ghost icon in R6.2 and design.md). tasks.md line 106 still says "(tierName)" as the historical task text; I do not edit it and it is not a conflict (task 4b is done). The change follows your instruction (8), because R6.2 said the title was the tier name and your instruction contradicts that text; spec files are on the allowed list, and D21 records it. I judge it within your instruction. It touches nothing you did not ask for.
- Built desktop bundle (desktop/app/assets/desktop-CKUzSkrB.js, line 104 of the minified file): the icon is `new URL('ghost-icon-256-DCccydEl.png', import.meta.url).href`, passed as `icon:au` next to `title:iu` ("Costume Companion"). The asset exists as desktop/app/assets/ghost-icon-256-DCccydEl.png and is byte-identical to the committed PNG (cmp exit 0). The page is served from app://companion/assets/..., so the URL resolves to app://companion/assets/ghost-icon-256-DCccydEl.png, and the app:// protocol handler (main.cjs line 151) serves files from the app folder. The CSP in index.desktop.html (line 8) has `img-src 'self' data:`, which allows that URL for in-page use (for example an img tag). The OS notification is not an in-page load.
- **Cannot be verified here:** whether Electron's Notification code on Linux fetches an icon given as an app:// URL (it may need a file path or a data URL, and the notification daemon of Linux Mint may ignore or scale it), whether the sound really plays at start without a gesture in the packaged window (autoplayPolicy plus an AudioContext created before any gesture), and how Mint shows the title and icon. These need the manual check 4e.

## 7. The one gap found (non-blocking)

My mutant O6 replaced `ghostIconUrl` by the literal `'/ghost-icon-256.png'` and the osNotifier tests passed (see "O6 icon url not the imported png: SURVIVED" in section 3). The cause is the regex at osNotifier.test.ts line 86, which accepts any string ending in `ghost-icon-256.png`. This is not an equivalent mutant in the built app (a literal path would 404 under app://), but the built bundle I inspected in section 6 uses the Vite asset URL, so the shipped code is right. It is not in the builder's own spec, so it is not an "expected survivor" failure. I do not block on it. Suggested follow-up for the builder in any later desktop task: tighten that test (for example require the string to contain `src/adapters/desktop/` under vitest). It does not need a REDO.

## 8. Web build against a real build of f7223bb (rule 13, check 1)

```
$ cat /projects/sandbox/vf04z2/buildweb.raw

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-B_NBT_ux.css         10.66 kB │ gzip:   2.79 kB
dist/assets/web-NCNKVmGp.js         406.12 kB │ gzip: 135.24 kB

✓ built in 165ms
BUILD_EXIT=0

$ ls -la /projects/sandbox/vf04z2/base | head -5; git -C /projects/sandbox/game-custom-companion archive f7223bb | tar -t | head -3
total 160
drwxr-xr-x. 8 root 64321   4096 Dec  1 16:34 .
drwxr-xr-x. 5 root 64321   4096 Dec  1 16:42 ..
drwxr-xr-x. 3 root 64321     78 Dec  1 16:34 dist
drwxrwxr-x. 5 root root     152 Nov 30 20:11 docs
.gitignore
.kiro/
.kiro/Agents.md

$ cd /projects/sandbox/vf04z2/base && git -C /projects/sandbox/game-custom-companion archive f7223bb > /dev/null && ls dist dist/assets
dist:
assets
favicon.svg
icons.svg
index.web.html

dist/assets:
accessory-DzW8Wsni.svg
tier1-Czy9piEz.mp3
tier2-CPcwRXXW.mp3
web-B_NBT_ux.css
web-NCNKVmGp.js

$ B=/projects/sandbox/vf04z2/base/dist; diff -r dist $B && echo 'diff -r: identical'; (cd dist && find . -type f | sort | while read f; do cmp "$f" "$B/$f" && echo "cmp OK $f"; done); find dist -type f | wc -l; find $B -type f | wc -l
diff -r: identical
cmp OK ./assets/accessory-DzW8Wsni.svg
cmp OK ./assets/tier1-Czy9piEz.mp3
cmp OK ./assets/tier2-CPcwRXXW.mp3
cmp OK ./assets/web-B_NBT_ux.css
cmp OK ./assets/web-NCNKVmGp.js
cmp OK ./favicon.svg
cmp OK ./icons.svg
cmp OK ./index.web.html
8
8

```

The old tree was extracted with `git archive f7223bb | tar -x -C /projects/sandbox/vf04z2/base` (no checkout, no worktree, no stash), node_modules was linked, and `npm run build:web` was run there (output in section 8b; the branch's own build output is the first block of section 8; both give web-NCNKVmGp.js, 406.12 kB). Both dist folders have 8 files, `diff -r` reports no difference and `cmp` is clean for the JS bundle, the CSS, the HTML and every other file.

## 9. Desktop build (rule 14)

```
$ cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci
npm warn deprecated inflight@1.0.6: This module is not supported, and leaks memory. Do not use it. Check out lru-cache if you want a good and tested way to coalesce async requests by a key value, which is much more comprehensive and powerful.
npm warn deprecated rimraf@2.6.3: Rimraf versions prior to v4 are no longer supported
npm warn deprecated glob@7.2.3: Old versions of glob are not supported, and contain widely publicized security vulnerabilities, which have been fixed in the current version. Please update. Support for old versions may be purchased (at exorbitant rates) by contacting i@izs.me
npm warn deprecated boolean@3.2.0: Package no longer supported. Contact Support at https://www.npmjs.com/support for more info.

added 283 packages, and audited 284 packages in 2s

47 packages are looking for funding
  run `npm fund` for details

6 moderate severity vulnerabilities

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
CI_EXIT=0

$ npm run build:page

> costume-companion-desktop@0.0.0 build:page
> cd .. && vite build --mode desktop

vite v8.3.6 building client environment for desktop...
transforming...
✓ 178 modules transformed.
rendering chunks...
computing gzip size...
desktop/app/index.desktop.html                    0.77 kB │ gzip:   0.43 kB
desktop/app/assets/ghost-icon-256-DCccydEl.png   10.46 kB
desktop/app/assets/tier1-Czy9piEz.mp3            24.63 kB
desktop/app/assets/accessory-DzW8Wsni.svg        36.92 kB │ gzip:  16.51 kB
desktop/app/assets/tier2-CPcwRXXW.mp3            40.94 kB
desktop/app/assets/desktop-B_NBT_ux.css          10.66 kB │ gzip:   2.79 kB
desktop/app/assets/desktop-CKUzSkrB.js          406.92 kB │ gzip: 135.50 kB

✓ built in 149ms
BUILD_EXIT=0

$ grep -n '' desktop/app/index.desktop.html
1:<!doctype html>
2:<html lang="en">
3:  <head>
4:    <meta charset="UTF-8" />
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
6:    <meta
7:      http-equiv="Content-Security-Policy"
8:      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; object-src 'none'"
9:    />
10:    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
11:    <title>Costume Companion (desktop)</title>
12:    <script type="module" crossorigin src="./assets/desktop-CKUzSkrB.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-B_NBT_ux.css">
14:  </head>
15:  <body>
16:    <div id="root"></div>
17:  </body>
18:</html>

$ grep -nE '(src|href)=' desktop/app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-CKUzSkrB.js"></script>
13:    <link rel="stylesheet" crossorigin href="./assets/desktop-B_NBT_ux.css">

$ grep -nE 'https?://|(src|href)="/' desktop/app/index.desktop.html; echo '(grep exit '$?': 1 = no absolute path and no remote URL)'
(grep exit 1: 1 = no absolute path and no remote URL)

```

## 8b. Build of f7223bb, commands and output (rule 13)

```
$ cd /projects/sandbox/vf04z2/base && git -C /projects/sandbox/game-custom-companion log -1 --format='%h %s' f7223bb && ls -la node_modules | head -2 && npm run build:web
f7223bb fix(ui): bigger ghost, clearer fields and toggle, Demo game, toast space everywhere (D-22 to D-28)
lrwxrwxrwx. 1 root 64321 52 Dec  1 16:34 node_modules -> /projects/sandbox/game-custom-companion/node_modules

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/web-B_NBT_ux.css         10.66 kB │ gzip:   2.79 kB
dist/assets/web-NCNKVmGp.js         406.12 kB │ gzip: 135.24 kB

✓ built in 151ms

$ cd /projects/sandbox/vf04z2/base && ls -la dist dist/assets
dist:
total 20
drwxr-xr-x. 3 root 64321   78 Dec  1 16:44 .
drwxr-xr-x. 8 root 64321 4096 Dec  1 16:34 ..
drwxr-xr-x. 2 root 64321  135 Dec  1 16:44 assets
-rw-rw-r--. 1 root root   357 Dec  1 16:44 favicon.svg
-rw-rw-r--. 1 root root  5031 Dec  1 16:44 icons.svg
-rw-r--r--. 1 root 64321  469 Dec  1 16:44 index.web.html

dist/assets:
total 520
drwxr-xr-x. 2 root 64321    135 Dec  1 16:44 .
drwxr-xr-x. 3 root 64321     78 Dec  1 16:44 ..
-rw-r--r--. 1 root 64321  36923 Dec  1 16:44 accessory-DzW8Wsni.svg
-rw-r--r--. 1 root 64321  24638 Dec  1 16:44 tier1-Czy9piEz.mp3
-rw-r--r--. 1 root 64321  40941 Dec  1 16:44 tier2-CPcwRXXW.mp3
-rw-r--r--. 1 root 64321  10667 Dec  1 16:44 web-B_NBT_ux.css
-rw-r--r--. 1 root 64321 406125 Dec  1 16:44 web-NCNKVmGp.js

$ grep -n 'ghost-icon\|png' vite.config.ts | head -3; echo '(no vite.config change needed for png: Vite handles the import)'
(no vite.config change needed for png: Vite handles the import)

```

## 10. Entry-text tests (grep -n, this turn)

```
$ grep -n "addEventListener('pointerdown'\|addEventListener('keydown'\|removeEventListener\|console.warn\|unlockAudio" src/app/buildDesktopApp.test.ts | head -20
121:    expect(entry).toContain('warn: (message) => console.warn(message),');
125:    expect(entry).toMatch(/const \{ unlockAudio, \.\.\.app \} = await buildDesktopApp\(/);
128:    expect(entry).toMatch(/window\.removeEventListener\('pointerdown', unlock\);\s*window\.removeEventListener\('keydown', unlock\);\s*unlockAudio\(\);/);
273:  it('has the same unlockAudio hook as the web page, and it does not throw', async () => {
275:    expect(typeof app.unlockAudio).toBe('function');
276:    expect(() => app.unlockAudio()).not.toThrow();
283:    app.unlockAudio();
297:    app.unlockAudio();
305:      ['characters', 'engine', 'log', 'modifiers', 'platform', 'rawSvg', 'scheduler', 'shell', 'toasts', 'unlockAudio'].sort(),
408:  if (unlockFirst) app.unlockAudio();
538:    app.unlockAudio();

```

## 11. npm run verify, complete raw output (rule 10)

Colour codes removed with `sed 's/\x1b\[[0-9;]*[A-Za-z]//g'`. The only change to the output: the one long progress-dots line of the test run (1241 characters, one dot per test) is collapsed to `[dots line collapsed: 1241 dots]`. Every other line is as printed. Exit code of verify: 0.

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
== git diff --stat ==
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 RUN  v5.1.0 /projects/sandbox/game-custom-companion

[dots line collapsed: 1241 dots]

 Test Files  86 passed (86)
      Tests  1241 passed (1241)
   Start at  16:33:47
   Duration  31.34s (tests 87%, import 9%, transform 2%, worker 1%)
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
a0a53da docs(handoff): report 04z2
75f8833 feat(desktop): task 4z2 sound unlocked at start, autoplay pinned, warnings to console, notification title and ghost icon
8690692 docs(handoff): report 04z, correction of the item 6 ranking after verdict 04z
347d48e verdict 04z
05ff378 docs(handoff): report 04z
VERIFY_EXIT=0
```

The status, diff stat and cached diff stat sections are empty because the working tree was clean (the builder committed everything; the work was committed before I ran verify). Tests: 86 files, 1241 tests, all passed. The baseline count at fa261fd is 1225 tests in 83 files (D19), so this branch has 16 more tests in 3 more files.

## 12. Full mutation run (check 7)

`git status --short | wc -l` before: 0. Command: `bash docs/handoff/mut/run-all.sh`, once, in the foreground, nothing else running. `git status --short | wc -l` after: 0. Raw output (colour codes removed, every line):

```
copy: /tmp/mut-copy.GTL4ex (no .git; the real tree is /projects/sandbox/game-custom-companion)
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json (tests: desktop/lib/parseProcesses.test.mjs)
baseline (unmutated): 21 passed (21)
#1 baseName split only on /: KILLED | 4 failed | 17 passed (21) | skipped 0
#2 baseName split only on backslash: KILLED | 10 failed | 11 passed (21) | skipped 0
#3 baseName takes first part: KILLED | 7 failed | 14 passed (21) | skipped 0
#4 baseName no trim: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 add: empty check removed: KILLED | 2 failed | 19 passed (21) | skipped 0
#6 add: dedupe removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#7 entries not array returns names (non-array loop): KILLED | 1 failed | 20 passed (21) | skipped 0
#8 null entry check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 object check dropped: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 comm not trimmed: KILLED | 2 failed | 19 passed (21) | skipped 0
#11 comm not added: KILLED | 7 failed | 14 passed (21) | skipped 0
#12 comm type check always true: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 cmdline type check always true: KILLED | 2 failed | 19 passed (21) | skipped 0
#14 split on newline not NUL: KILLED | 10 failed | 11 passed (21) | skipped 0
#15 empty args kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 first arg not added: KILLED | 4 failed | 17 passed (21) | skipped 0
#17 first arg: wrong index: KILLED | 6 failed | 15 passed (21) | skipped 0
#18 first arg guard >= 0: KILLED | 5 failed | 16 passed (21) | skipped 0
#19 .exe: case sensitive: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 .exe: includes instead of endsWith: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 .exe: startsWith: KILLED | 4 failed | 17 passed (21) | skipped 0
#22 .exe: full arg added, not base name: KILLED | 4 failed | 17 passed (21) | skipped 0
#23 .exe loop removed: KILLED | 3 failed | 18 passed (21) | skipped 0
#24 parseFake: no trim: KILLED | 2 failed | 19 passed (21) | skipped 0
#25 parseFake: blank kept: KILLED | 6 failed | 15 passed (21) | skipped 0
#26 parseFake: comments kept: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 parseFake: dedupe removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 parseFake: comment test includes: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 parseFake: LF only split: SURVIVED | 21 passed (21) | skipped 0
#30 parseFake: non-string guard removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 parseFake: seen.add removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 add: seen.add removed: KILLED | 6 failed | 15 passed (21) | skipped 0
#33 verifier mutant: endsWith('exe') without dot: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=33 survived=1
=== desktop/lib/validate.cjs  <-  validate.json (tests: desktop/lib/validate.test.mjs)
baseline (unmutated): 9 passed (9)
#1 array check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#2 array check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#3 length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#4 length > to > +1: KILLED | 1 failed | 8 passed (9) | skipped 0
#5 length check removed: KILLED | 1 failed | 8 passed (9) | skipped 0
#6 MAX_NAMES 2000 to 1000: KILLED | 2 failed | 7 passed (9) | skipped 0
#7 MAX_NAMES 2000 to 2001: KILLED | 2 failed | 7 passed (9) | skipped 0
#8 type check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#9 type check inverted: KILLED | 5 failed | 4 passed (9) | skipped 0
#10 type check: continue instead of return: KILLED | 2 failed | 7 passed (9) | skipped 0
#11 item length > to >=: KILLED | 1 failed | 8 passed (9) | skipped 0
#12 item length check removed: KILLED | 2 failed | 7 passed (9) | skipped 0
#13 MAX_NAME_LENGTH 256 to 255: KILLED | 2 failed | 7 passed (9) | skipped 0
#14 MAX_NAME_LENGTH 256 to 257: KILLED | 3 failed | 6 passed (9) | skipped 0
#15 item length check: continue: KILLED | 2 failed | 7 passed (9) | skipped 0
#16 returns same array, not a copy: KILLED | 1 failed | 8 passed (9) | skipped 0
#17 returns empty on success: KILLED | 4 failed | 5 passed (9) | skipped 0
#18 returns true on success: KILLED | 4 failed | 5 passed (9) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=18 survived=0
=== src/adapters/desktop/presence.ts  <-  presence.json (tests: src/adapters/desktop/presence.test.ts)
baseline (unmutated): 26 passed (26)
#1 normalize: no lowercase: KILLED | 4 failed | 22 passed (26) | skipped 0
#2 normalize: .exe kept: KILLED | 15 failed | 11 passed (26) | skipped 0
#3 normalize: endsWith to includes: KILLED | 1 failed | 25 passed (26) | skipped 0
#4 normalize: slice -3: KILLED | 15 failed | 11 passed (26) | skipped 0
#5 normalize: slice -5: KILLED | 15 failed | 11 passed (26) | skipped 0
#6 normalize: always strip 4: KILLED | 14 failed | 12 passed (26) | skipped 0
#7 default limit 2 to 3: KILLED | 7 failed | 19 passed (26) | skipped 0
#8 default limit 2 to 1: KILLED | 5 failed | 21 passed (26) | skipped 0
#9 duplicate id check removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#10 inLibrary.add removed: KILLED | 16 failed | 10 passed (26) | skipped 0
#11 no-exe game uses 'undefined': KILLED | 1 failed | 25 passed (26) | skipped 0
#12 no-exe check inverted: KILLED | 19 failed | 7 passed (26) | skipped 0
#13 no normalization of executable: KILLED | 17 failed | 9 passed (26) | skipped 0
#14 matched: empty key allowed: KILLED | 2 failed | 24 passed (26) | skipped 0
#15 matched: always false: KILLED | 18 failed | 8 passed (26) | skipped 0
#16 matched: always key check dropped (or): KILLED | 11 failed | 15 passed (26) | skipped 0
#17 start: not started when matched: KILLED | 22 failed | 4 passed (26) | skipped 0
#18 start: running not set: KILLED | 12 failed | 14 passed (26) | skipped 0
#19 start: started not pushed: KILLED | 10 failed | 16 passed (26) | skipped 0
#20 start: initial miss count 1: KILLED | 6 failed | 20 passed (26) | skipped 0
#21 reset removed: KILLED | 1 failed | 25 passed (26) | skipped 0
#22 reset to 1: KILLED | 2 failed | 24 passed (26) | skipped 0
#23 stop: >= to >: KILLED | 9 failed | 17 passed (26) | skipped 0
#24 stop: misses + 1 to misses: KILLED | 9 failed | 17 passed (26) | skipped 0
#25 stop: misses + 2: KILLED | 6 failed | 20 passed (26) | skipped 0
#26 stop: running not deleted: KILLED | 3 failed | 23 passed (26) | skipped 0
#27 stop: stopped not pushed: KILLED | 7 failed | 19 passed (26) | skipped 0
#28 miss count not incremented: KILLED | 7 failed | 19 passed (26) | skipped 0
#29 miss count incremented by 2: KILLED | 1 failed | 25 passed (26) | skipped 0
#30 removed: loop dropped: KILLED | 3 failed | 23 passed (26) | skipped 0
#31 removed: check inverted: KILLED | 16 failed | 10 passed (26) | skipped 0
#32 removed: not deleted: KILLED | 2 failed | 24 passed (26) | skipped 0
#33 removed: not pushed: KILLED | 2 failed | 24 passed (26) | skipped 0
#34 removed: iterates live keys (no copy): SURVIVED | 26 passed (26) | skipped 0
#35 present never filled: KILLED | 18 failed | 8 passed (26) | skipped 0
#36 present: names not normalized: KILLED | 5 failed | 21 passed (26) | skipped 0
#37 present: only lowercased: KILLED | 5 failed | 21 passed (26) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=37 survived=1
=== src/adapters/desktop/desktopProcessWatcher.ts  <-  desktopProcessWatcher.json (tests: src/adapters/desktop/desktopProcessWatcher.test.ts)
baseline (unmutated): 22 passed (22)
#1 missingLimit not passed to the tracker: KILLED | 2 failed | 20 passed (22) | skipped 0
#2 array check removed: KILLED | 1 failed | 21 passed (22) | skipped 0
#3 array check inverted: KILLED | 16 failed | 6 passed (22) | skipped 0
#4 games not given to the tracker: KILLED | 16 failed | 6 passed (22) | skipped 0
#5 at is not clock now: KILLED | 3 failed | 19 passed (22) | skipped 0
#6 at read before update only once (constant): KILLED | 2 failed | 20 passed (22) | skipped 0
#7 started not emitted: KILLED | 15 failed | 7 passed (22) | skipped 0
#8 stopped not emitted: KILLED | 6 failed | 16 passed (22) | skipped 0
#9 stopped emitted before started: KILLED | 1 failed | 21 passed (22) | skipped 0
#10 started emitted as stopped: KILLED | 7 failed | 15 passed (22) | skipped 0
#11 stopped emitted as started: KILLED | 6 failed | 16 passed (22) | skipped 0
#12 emit iterates the live set (no copy): KILLED | 1 failed | 21 passed (22) | skipped 0
#13 only the first listener is called: KILLED | 3 failed | 19 passed (22) | skipped 0
#14 bridge subscribed on every listener: KILLED | 2 failed | 20 passed (22) | skipped 0
#15 bridge never subscribed: KILLED | 19 failed | 3 passed (22) | skipped 0
#16 bridge presence not checked: KILLED | 1 failed | 21 passed (22) | skipped 0
#17 bridge subscribed with another callback: KILLED | 16 failed | 6 passed (22) | skipped 0
#18 listener not added: KILLED | 18 failed | 4 passed (22) | skipped 0
#19 listener not removed: KILLED | 2 failed | 20 passed (22) | skipped 0
#20 leaves bridge at once (<= 1): KILLED | 2 failed | 20 passed (22) | skipped 0
#21 never leaves the bridge: KILLED | 1 failed | 21 passed (22) | skipped 0
#22 leaves the bridge without checking listeners: KILLED | 3 failed | 19 passed (22) | skipped 0
#23 unsubscribeBridge not reset: KILLED | 1 failed | 21 passed (22) | skipped 0
#24 bridge unsubscribe not called: KILLED | 1 failed | 21 passed (22) | skipped 0
#25 setGames keeps the caller's array: KILLED | 1 failed | 21 passed (22) | skipped 0
#26 setGames ignored: KILLED | 16 failed | 6 passed (22) | skipped 0
#27 setGames runs an update: KILLED | 2 failed | 20 passed (22) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=27 survived=0
=== src/adapters/desktop/osNotifier.ts  <-  osNotifier.json (tests: src/adapters/desktop/osNotifier.test.ts)
baseline (unmutated): 23 passed (23)
#1 title is the tier name again (D21 undone): KILLED | 5 failed | 18 passed (23) | skipped 0
#2 title constant changed: KILLED | 5 failed | 18 passed (23) | skipped 0
#3 body ignores the line: KILLED | 4 failed | 19 passed (23) | skipped 0
#4 body is always the line (no fallback): KILLED | 1 failed | 22 passed (23) | skipped 0
#5 body uses || (empty line falls back): KILLED | 1 failed | 22 passed (23) | skipped 0
#6 body joins games with another separator: KILLED | 1 failed | 22 passed (23) | skipped 0
#7 permission is requested when granted: KILLED | 4 failed | 19 passed (23) | skipped 0
#8 permission is always requested: KILLED | 2 failed | 21 passed (23) | skipped 0
#9 permission is never requested: KILLED | 3 failed | 20 passed (23) | skipped 0
#10 request not caught: KILLED | 1 failed | 22 passed (23) | skipped 0
#11 sync request error not caught: KILLED | 1 failed | 22 passed (23) | skipped 0
#12 toast not shown: KILLED | 10 failed | 13 passed (23) | skipped 0
#13 toast shown after the OS notification: KILLED | 9 failed | 14 passed (23) | skipped 0
#14 toast notified with another reminder: KILLED | 1 failed | 22 passed (23) | skipped 0
#15 missing Notification not handled: SURVIVED | 23 passed (23) | skipped 0
#16 focus rule inverted: KILLED | 7 failed | 16 passed (23) | skipped 0
#17 focus rule removed: KILLED | 3 failed | 20 passed (23) | skipped 0
#18 permission rule removed: KILLED | 4 failed | 19 passed (23) | skipped 0
#19 permission rule: not denied only: KILLED | 2 failed | 21 passed (23) | skipped 0
#20 permission rule inverted: KILLED | 9 failed | 14 passed (23) | skipped 0
#21 notification created without a body: KILLED | 2 failed | 21 passed (23) | skipped 0
#22 notification created with swapped title and body: KILLED | 2 failed | 21 passed (23) | skipped 0
#23 click handler not set: KILLED | 1 failed | 22 passed (23) | skipped 0
#24 click does not focus: KILLED | 1 failed | 22 passed (23) | skipped 0
#25 click focus error not caught: KILLED | 1 failed | 22 passed (23) | skipped 0
#26 failure handler rethrows: KILLED | 2 failed | 21 passed (23) | skipped 0
#27 I1 icon not passed: KILLED | 2 failed | 21 passed (23) | skipped 0
#28 I2 icon is another url: KILLED | 1 failed | 22 passed (23) | skipped 0
#29 I3 icon passed as the title: KILLED | 2 failed | 21 passed (23) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=29 survived=1
=== src/app/buildDesktopApp.ts  <-  buildDesktopApp.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 42 passed (42)
#1 capabilities: demoControls true: KILLED | 1 failed | 41 passed (42) | skipped 0
#2 capabilities: realProcessDetection false: KILLED | 1 failed | 41 passed (42) | skipped 0
#3 a demo object is added: KILLED | 1 failed | 41 passed (42) | skipped 0
#4 a demo game is seeded: KILLED | 2 failed | 40 passed (42) | skipped 0
#5 watcher gets no bridge: KILLED | 11 failed | 31 passed (42) | skipped 0
#6 watcher gets another clock: KILLED | 8 failed | 34 passed (42) | skipped 0
#7 clock is not real time: KILLED | 11 failed | 31 passed (42) | skipped 0
#8 clock adds a stored offset: KILLED | 3 failed | 39 passed (42) | skipped 0
#9 OS notifier removed from the chain: KILLED | 3 failed | 39 passed (42) | skipped 0
#10 OS notifier gets no Notification: KILLED | 3 failed | 39 passed (42) | skipped 0
#11 OS notifier always thinks the window is focused: KILLED | 3 failed | 39 passed (42) | skipped 0
#12 OS notifier never thinks the window is focused: KILLED | 1 failed | 41 passed (42) | skipped 0
#13 OS notifier focus does nothing: KILLED | 1 failed | 41 passed (42) | skipped 0
#14 toast notifier removed (OS only): KILLED | 11 failed | 31 passed (42) | skipped 0
#15 OS notifier outside the theme runtime: KILLED | 2 failed | 40 passed (42) | skipped 0
#16 theme runtime without the toast store: KILLED | 11 failed | 31 passed (42) | skipped 0
#17 storage is not the injected store: KILLED | 5 failed | 37 passed (42) | skipped 0
#18 audio port ignored: KILLED | 6 failed | 36 passed (42) | skipped 0
#19 unlockAudio does nothing: KILLED | 2 failed | 40 passed (42) | skipped 0
#20 ids not from randomUUID: KILLED | 1 failed | 41 passed (42) | skipped 0
#21 startup events not logged: KILLED | 1 failed | 41 passed (42) | skipped 0
#22 pack warnings not logged: KILLED | 1 failed | 41 passed (42) | skipped 0
#23 knownPackIds without modifiers: KILLED | 2 failed | 40 passed (42) | skipped 0
#24 returned app lacks toasts: KILLED | 11 failed | 31 passed (42) | skipped 0
#25 line rng ignored: KILLED | 3 failed | 39 passed (42) | skipped 0
#26 B2 default line rng fixed seed: KILLED | 2 failed | 40 passed (42) | skipped 0
#27 B3 engine rng seed 2: KILLED | 1 failed | 41 passed (42) | skipped 0
#28 B4 default pack id wrong: KILLED | 1 failed | 41 passed (42) | skipped 0
#29 B7 rawSvg empty: KILLED | 1 failed | 41 passed (42) | skipped 0
#30 B9 storage fallback code changed: KILLED | 2 failed | 40 passed (42) | skipped 0
#31 B9b storage fallback message changed: KILLED | 2 failed | 40 passed (42) | skipped 0
#32 B11 sound player without the theme sound url: KILLED | 5 failed | 37 passed (42) | skipped 0
#33 B13 shell created without the shared log: KILLED | 1 failed | 41 passed (42) | skipped 0
#34 B14 sound warnings not logged: KILLED | 2 failed | 40 passed (42) | skipped 0
#35 B15 an extra notifier key overrides the real one: KILLED | 13 failed | 29 passed (42) | skipped 0
#36 B16 characters empty: KILLED | 2 failed | 40 passed (42) | skipped 0
#37 B17 modifiers empty: KILLED | 1 failed | 41 passed (42) | skipped 0
#38 N9 the snapshot is frozen once the engine exists: KILLED | 2 failed | 40 passed (42) | skipped 0
#39 N9b theme runtime snapshot is always empty: KILLED | 2 failed | 40 passed (42) | skipped 0
#40 N9c theme runtime ignores the active packs: KILLED | 1 failed | 41 passed (42) | skipped 0
#41 N9d getSnapshot never wired to the engine: KILLED | 15 failed | 27 passed (42) | skipped 0
#42 U1 no unlock at start: KILLED | 5 failed | 37 passed (42) | skipped 0
#43 U2 unlock at start only when a warn function is given: KILLED | 4 failed | 38 passed (42) | skipped 0
#44 W1 warnings not forwarded: KILLED | 2 failed | 40 passed (42) | skipped 0
#45 W2 warnings forwarded to a no-op: KILLED | 2 failed | 40 passed (42) | skipped 0
#46 W3 warnings forwarded from another log: KILLED | 2 failed | 40 passed (42) | skipped 0
#47 W4 warn presence not checked: KILLED | 7 failed | 35 passed (42) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=47 survived=0
=== src/app/main.desktop.tsx  <-  mainDesktopEntry.json (tests: src/app/buildDesktopApp.test.ts)
baseline (unmutated): 42 passed (42)
#1 M1 bridge not passed: KILLED | 1 failed | 41 passed (42) | skipped 0
#2 M2 hasFocus always true: KILLED | 1 failed | 41 passed (42) | skipped 0
#3 M2b hasFocus always false: KILLED | 1 failed | 41 passed (42) | skipped 0
#4 M3 focusWindow does nothing: KILLED | 1 failed | 41 passed (42) | skipped 0
#5 M4 Notification not passed: KILLED | 1 failed | 41 passed (42) | skipped 0
#6 M5 keydown unlock removed: KILLED | 1 failed | 41 passed (42) | skipped 0
#7 M6 pointerdown unlock removed: KILLED | 1 failed | 41 passed (42) | skipped 0
#8 M7 unlockAudio never called: KILLED | 1 failed | 41 passed (42) | skipped 0
#9 M7b unlock listeners not removed: KILLED | 1 failed | 41 passed (42) | skipped 0
#10 M8 StrictMode dropped: KILLED | 1 failed | 41 passed (42) | skipped 0
#11 M9 a demo seed is added: KILLED | 1 failed | 41 passed (42) | skipped 0
#12 M10 clock is Date.now() + 1: KILLED | 1 failed | 41 passed (42) | skipped 0
#13 M11 localStorage setItem goes nowhere: KILLED | 1 failed | 41 passed (42) | skipped 0
#14 M11b localStorage getItem returns null: KILLED | 1 failed | 41 passed (42) | skipped 0
#15 M12 audio port removed from the call: KILLED | 1 failed | 41 passed (42) | skipped 0
#16 M13 the AudioContext cast changed: KILLED | 1 failed | 41 passed (42) | skipped 0
#17 M14 buildWebApp used instead: KILLED | 1 failed | 41 passed (42) | skipped 0
#18 M15 randomUUID not passed: KILLED | 1 failed | 41 passed (42) | skipped 0
#19 Z1 jitless import removed: KILLED | 1 failed | 41 passed (42) | skipped 0
#20 Z2 jitless import after react: KILLED | 1 failed | 41 passed (42) | skipped 0
#21 Z3 jitless imported after buildDesktopApp: KILLED | 1 failed | 41 passed (42) | skipped 0
#22 E1 warn not passed: KILLED | 1 failed | 41 passed (42) | skipped 0
#23 E2 warn goes to console.log: KILLED | 1 failed | 41 passed (42) | skipped 0
#24 E3 warn is a no-op: KILLED | 1 failed | 41 passed (42) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=24 survived=0
=== src/adapters/desktop/zodJitless.ts  <-  zodJitless.json (tests: src/adapters/desktop/zodJitless.test.ts)
baseline (unmutated): 2 passed (2)
#1 J1 config call removed: KILLED | 2 failed (2) | skipped 0
#2 J2 jitless false: KILLED | 2 failed (2) | skipped 0
#3 J3 config without the option: KILLED | 2 failed (2) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=3 survived=0
=== src/adapters/desktop/consoleWarnings.ts  <-  consoleWarnings.json (tests: src/adapters/desktop/consoleWarnings.test.ts)
baseline (unmutated): 5 passed (5)
#1 C1 existing warnings not flushed at start: KILLED | 1 failed | 4 passed (5) | skipped 0
#2 C2 not subscribed: KILLED | 3 failed | 2 passed (5) | skipped 0
#3 C3 entries not marked as seen: KILLED | 3 failed | 2 passed (5) | skipped 0
#4 C4 seen check removed: KILLED | 3 failed | 2 passed (5) | skipped 0
#5 C5 every entry type forwarded: KILLED | 4 failed | 1 passed (5) | skipped 0
#6 C6 message format changed: KILLED | 2 failed | 3 passed (5) | skipped 0
#7 C7 message without the code: KILLED | 2 failed | 3 passed (5) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=7 survived=0
=== desktop/lib/source.cjs  <-  source.json (tests: desktop/lib/source.test.mjs)
baseline (unmutated): 18 passed (18)
#1 PID regex: no ^: KILLED | 1 failed | 17 passed (18) | skipped 0
#2 PID regex: no $: KILLED | 1 failed | 17 passed (18) | skipped 0
#3 PID regex: no ^ and no $ (audit mutant): KILLED | 1 failed | 17 passed (18) | skipped 0
#4 PID regex: \d to \w: KILLED | 2 failed | 16 passed (18) | skipped 0
#5 PID regex: + to *: KILLED | 1 failed | 17 passed (18) | skipped 0
#6 PID filter removed: KILLED | 2 failed | 16 passed (18) | skipped 0
#7 PID filter inverted: KILLED | 10 failed | 8 passed (18) | skipped 0
#8 fake env: empty allowed: KILLED | 1 failed | 17 passed (18) | skipped 0
#9 fake env: ignored: KILLED | 3 failed | 15 passed (18) | skipped 0
#10 both-null skip removed: SURVIVED | 18 passed (18) | skipped 0
#11 both-null skip uses ||: KILLED | 5 failed | 13 passed (18) | skipped 0
#12 comm fallback removed: SURVIVED | 18 passed (18) | skipped 0
#13 cmdline fallback removed: SURVIVED | 18 passed (18) | skipped 0
#14 cap 64 to 128: KILLED | 1 failed | 17 passed (18) | skipped 0
#15 cap 64 to 32: KILLED | 1 failed | 17 passed (18) | skipped 0
#16 limiter: >= to >: KILLED | 2 failed | 16 passed (18) | skipped 0
#17 limiter: active not decremented: KILLED | 3 failed | 15 passed (18) | skipped 0
#18 readdir error not caught: KILLED | 1 failed | 17 passed (18) | skipped 0
#19 fake read error not caught: KILLED | 2 failed | 16 passed (18) | skipped 0
#20 readOrNull error not caught: KILLED | 6 failed | 12 passed (18) | skipped 0
#21 procDir ignored: KILLED | 1 failed | 17 passed (18) | skipped 0
#22 cmdline path wrong: KILLED | 2 failed | 16 passed (18) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=22 survived=3
=== desktop/lib/appPath.cjs  <-  appPath.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 V-M22 host check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#2 protocol check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#3 V-M23 rel empty allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 V-M24 startsWith ..: KILLED | 1 failed | 142 passed (143) | skipped 0
#5 V-M25 ../ prefix check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#6 rel === '..' removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#7 V-M26 isAbsolute removed (equivalent on POSIX): SURVIVED | 143 passed (143) | skipped 0
#8 username check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 password check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 V-M28 no decode: KILLED | 4 failed | 139 passed (143) | skipped 0
#11 decode error not caught: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 NUL check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#13 V-M29 no dot prefix: KILLED | 11 failed | 132 passed (143) | skipped 0
#14 empty path not mapped to page: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 root path not mapped to page: KILLED | 2 failed | 141 passed (143) | skipped 0
#16 page name changed: KILLED | 2 failed | 141 passed (143) | skipped 0
#17 URL parse error not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=1
=== desktop/preload.cjs  <-  preload.json (tests: desktop/lib/preload.test.mjs)
baseline (unmutated): 13 passed (13)
#1 parity: max names 2001 in function: KILLED | 3 failed | 10 passed (13) | skipped 0
#2 parity: copy removed: KILLED | 2 failed | 11 passed (13) | skipped 0
#3 parity: comment added in function: KILLED | 1 failed | 12 passed (13) | skipped 0
#4 limit const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#5 limit len const changed: KILLED | 3 failed | 10 passed (13) | skipped 0
#6 validation not applied: KILLED | 3 failed | 10 passed (13) | skipped 0
#7 null check dropped: KILLED | 2 failed | 11 passed (13) | skipped 0
#8 subscribe not sent: KILLED | 2 failed | 11 passed (13) | skipped 0
#9 subscribe sent with data: KILLED | 2 failed | 11 passed (13) | skipped 0
#10 listener not registered: KILLED | 6 failed | 7 passed (13) | skipped 0
#11 wrong channel: KILLED | 6 failed | 7 passed (13) | skipped 0
#12 unsubscribe does nothing: KILLED | 2 failed | 11 passed (13) | skipped 0
#13 callback type check removed: KILLED | 1 failed | 12 passed (13) | skipped 0
#14 second exposed function: KILLED | 1 failed | 12 passed (13) | skipped 0
#15 second expose call: KILLED | 2 failed | 11 passed (13) | skipped 0
#16 object renamed: KILLED | 1 failed | 12 passed (13) | skipped 0
#17 extra require: KILLED | 9 failed | 4 passed (13) | skipped 0
#18 ipc invoke added: KILLED | 7 failed | 6 passed (13) | skipped 0
#19 validation function renamed: KILLED | 7 failed | 6 passed (13) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=19 survived=0
=== desktop/main.cjs  <-  main-config.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 preload path removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 contextIsolation false: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 nodeIntegration true: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 sandbox false: KILLED | 2 failed | 19 passed (21) | skipped 0
#5 backgroundThrottling true: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 webSecurity false added: KILLED | 1 failed | 20 passed (21) | skipped 0
#7 width 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#8 height 600: KILLED | 1 failed | 20 passed (21) | skipped 0
#9 remote start url: KILLED | 1 failed | 20 passed (21) | skipped 0
#10 second window: KILLED | 1 failed | 20 passed (21) | skipped 0
#11 scheme not secure: KILLED | 1 failed | 20 passed (21) | skipped 0
#12 scheme not fetch: KILLED | 1 failed | 20 passed (21) | skipped 0
#13 scheme registered after ready (moved): KILLED | 1 failed | 20 passed (21) | skipped 0
#14 app dir wrong: KILLED | 1 failed | 20 passed (21) | skipped 0
#15 404 removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#16 resolveAppPath bypassed: KILLED | 1 failed | 20 passed (21) | skipped 0
#17 will-navigate allows all: KILLED | 1 failed | 20 passed (21) | skipped 0
#18 window open allowed: KILLED | 1 failed | 20 passed (21) | skipped 0
#19 open external removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#20 permission: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#21 permission: wrong name: KILLED | 1 failed | 20 passed (21) | skipped 0
#22 permission check: allow all: KILLED | 1 failed | 20 passed (21) | skipped 0
#23 close not intercepted: KILLED | 1 failed | 20 passed (21) | skipped 0
#24 close: hide removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#25 close: quitting check inverted: KILLED | 1 failed | 20 passed (21) | skipped 0
#26 before-quit flag removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#27 menu removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#28 single instance lock removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#29 second-instance does not show: KILLED | 1 failed | 20 passed (21) | skipped 0
#30 show without focus: KILLED | 1 failed | 20 passed (21) | skipped 0
#31 poll 1000: KILLED | 1 failed | 20 passed (21) | skipped 0
#32 setInterval removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#33 channel renamed: KILLED | 1 failed | 20 passed (21) | skipped 0
#34 extra send: KILLED | 1 failed | 20 passed (21) | skipped 0
#35 extra ipc handle: KILLED | 1 failed | 20 passed (21) | skipped 0
#36 subscribe origin check removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#37 latest not sent: KILLED | 1 failed | 20 passed (21) | skipped 0
#38 message not filtered: KILLED | 1 failed | 20 passed (21) | skipped 0
#39 A1 autoplayPolicy removed: KILLED | 1 failed | 20 passed (21) | skipped 0
#40 A2 autoplayPolicy needs a gesture: KILLED | 1 failed | 20 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=40 survived=0
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 V-M2 isAppUrl prefix without slash: KILLED | 4 failed | 139 passed (143) | skipped 0
#2 V-M3 isAppUrl bare origin not accepted: KILLED | 3 failed | 140 passed (143) | skipped 0
#3 isAppUrl type check removed: KILLED | 5 failed | 138 passed (143) | skipped 0
#4 isAppUrl always true: KILLED | 20 failed | 123 passed (143) | skipped 0
#5 V-M4 sender check fails open on null senderFrame: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 sender check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 V-M5 overlap guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 polling flag never reset: KILLED | 3 failed | 140 passed (143) | skipped 0
#9 V-M6 showWindow no restore: KILLED | 1 failed | 142 passed (143) | skipped 0
#10 showWindow no show: KILLED | 3 failed | 140 passed (143) | skipped 0
#11 showWindow no focus: KILLED | 2 failed | 141 passed (143) | skipped 0
#12 showWindow null guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 V-M10 closed handler removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 V-M11 isDestroyed guard in sendProcesses removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 window destroyed guard in poll removed: SURVIVED | 143 passed (143) | skipped 0
#16 V-M12 no immediate first poll: KILLED | 5 failed | 138 passed (143) | skipped 0
#17 V-M13 404 on fetch failure answers 200: KILLED | 3 failed | 140 passed (143) | skipped 0
#18 fetch failure not caught: KILLED | 3 failed | 140 passed (143) | skipped 0
#19 V-M14 failed lock does not quit: KILLED | 1 failed | 142 passed (143) | skipped 0
#20 lock check inverted: KILLED | 50 failed | 93 passed (143) | skipped 0
#21 before-quit flag not set: KILLED | 2 failed | 141 passed (143) | skipped 0
#22 close never hides: KILLED | 2 failed | 141 passed (143) | skipped 0
#23 V-M7 permission deny only geolocation: KILLED | 2 failed | 141 passed (143) | skipped 0
#24 V-M8 request handler also allows media: KILLED | 2 failed | 141 passed (143) | skipped 0
#25 check handler allows all: KILLED | 2 failed | 141 passed (143) | skipped 0
#26 poll interval 1000: KILLED | 2 failed | 141 passed (143) | skipped 0
#27 latest list not sent on subscribe: KILLED | 2 failed | 141 passed (143) | skipped 0
#28 latest null check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#29 message filter: length: KILLED | 2 failed | 141 passed (143) | skipped 0
#30 message filter: type: KILLED | 2 failed | 141 passed (143) | skipped 0
#31 message slice removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#32 scheme registered after whenReady: KILLED | 2 failed | 141 passed (143) | skipped 0
#33 404 for outside removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#34 second-instance not handled: KILLED | 5 failed | 138 passed (143) | skipped 0
#35 sandbox false: KILLED | 3 failed | 140 passed (143) | skipped 0
#36 width: KILLED | 2 failed | 141 passed (143) | skipped 0
#37 dir: stat removed: KILLED | 4 failed | 139 passed (143) | skipped 0
#38 dir: isFile check removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#39 dir: isFile inverted: KILLED | 5 failed | 138 passed (143) | skipped 0
#40 dir: directory answers 200: KILLED | 2 failed | 141 passed (143) | skipped 0
#41 dir: stat on wrong path: KILLED | 5 failed | 138 passed (143) | skipped 0
#42 N20 showWindow isDestroyed guard removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#43 nav: target ignores event.url: KILLED | 10 failed | 133 passed (143) | skipped 0
#44 nav: target ignores legacy url: KILLED | 5 failed | 138 passed (143) | skipped 0
#45 nav: target prefers legacy: KILLED | 5 failed | 138 passed (143) | skipped 0
#46 nav: target || instead of ??: KILLED | 4 failed | 139 passed (143) | skipped 0
#47 nav: block handler never prevents: KILLED | 12 failed | 131 passed (143) | skipped 0
#48 nav: block handler inverted: KILLED | 14 failed | 129 passed (143) | skipped 0
#49 nav: will-navigate does not allow app urls: KILLED | 3 failed | 140 passed (143) | skipped 0
#50 nav: will-navigate does not prevent: KILLED | 8 failed | 135 passed (143) | skipped 0
#51 nav: will-navigate prevents only non-web: KILLED | 5 failed | 138 passed (143) | skipped 0
#52 nav: will-navigate does not open web links: KILLED | 4 failed | 139 passed (143) | skipped 0
#53 nav: will-navigate opens any string: KILLED | 3 failed | 140 passed (143) | skipped 0
#54 nav: will-navigate opens the event, not the target: KILLED | 2 failed | 141 passed (143) | skipped 0
#55 nav: will-navigate openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#56 nav: will-navigate opens twice: KILLED | 6 failed | 137 passed (143) | skipped 0
#57 nav: will-navigate not registered: KILLED | 11 failed | 132 passed (143) | skipped 0
#58 nav: will-redirect not registered: KILLED | 8 failed | 135 passed (143) | skipped 0
#59 nav: will-redirect opens the browser: KILLED | 5 failed | 138 passed (143) | skipped 0
#60 nav: will-redirect allows all: KILLED | 6 failed | 137 passed (143) | skipped 0
#61 nav: will-frame-navigate not registered: KILLED | 10 failed | 133 passed (143) | skipped 0
#62 nav: will-frame-navigate blocks main frame too: KILLED | 2 failed | 141 passed (143) | skipped 0
#63 nav: will-frame-navigate skip inverted: KILLED | 8 failed | 135 passed (143) | skipped 0
#64 nav: will-frame-navigate skip when not false: KILLED | 2 failed | 141 passed (143) | skipped 0
#65 nav: will-frame-navigate truthy skip: KILLED | 2 failed | 141 passed (143) | skipped 0
#66 nav: will-frame-navigate allows all: KILLED | 7 failed | 136 passed (143) | skipped 0
#67 web: isWebUrl type check removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#68 web: isWebUrl case sensitive: KILLED | 3 failed | 140 passed (143) | skipped 0
#69 web: isWebUrl not anchored: KILLED | 3 failed | 140 passed (143) | skipped 0
#70 web: isWebUrl https only: KILLED | 3 failed | 140 passed (143) | skipped 0
#71 web: isWebUrl any scheme: KILLED | 4 failed | 139 passed (143) | skipped 0
#72 window open: any url opened: KILLED | 2 failed | 141 passed (143) | skipped 0
#73 window open: openExternal not caught: KILLED | 2 failed | 141 passed (143) | skipped 0
#74 window open: nothing opened: KILLED | 3 failed | 140 passed (143) | skipped 0
#75 window open: allowed: KILLED | 2 failed | 141 passed (143) | skipped 0
#76 web: isWebUrl slashes not required: KILLED | 4 failed | 139 passed (143) | skipped 0
#77 web: isWebUrl one slash is enough: KILLED | 3 failed | 140 passed (143) | skipped 0
#78 A1 autoplayPolicy removed: KILLED | 2 failed | 141 passed (143) | skipped 0
#79 A2 autoplayPolicy needs a gesture: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=79 survived=1
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
baseline (unmutated): 143 passed (143)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src adds a remote https host: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src adds a remote ws host: KILLED | 1 failed | 142 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
=== desktop/package.json  <-  package-scripts.json (tests: desktop/lib/window.config.test.mjs)
baseline (unmutated): 21 passed (21)
#1 main changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 start has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 dev lacks no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 build:page changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 dist is not builder: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 build:page has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
real working tree unchanged (fingerprint e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855)
RUNALL_EXIT=0
```
