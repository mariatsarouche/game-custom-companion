# Report 03e: will-navigate opens web links, mutation scripts, 3d result

Branch: electron. Work commit: d9207e7 (feat(desktop): task 3e will-navigate opens web links, mutation scripts).
Previous verdict: 03d-verdict.md, APPROVE (3e79d2f).

## 3d result (your manual run, recorded)

| Check | Result |
|---|---|
| 1. The window opens, blank (expected) | Pass |
| 2. Console: no app errors, no CSP messages | Pass (one error was your own typo) |
| 3. `typeof window.desktopBridge.subscribeProcesses` is `"function"` | Pass |
| 4. Close hides the window; a second `npm run dev` brings it back and exits at once (single instance) | Pass |
| 5. Ctrl+Q quits | Pass: the app closes and the terminal returns |

The default menu shows File, Edit, View and Window. Check 5 passed, so the D14 menu fallback is **not** built. Check 2 passing means the
nine-directive CSP (base-uri, form-action, object-src) causes no violation on the built page. Recorded as D16 in decisions.md.

## What you asked, and what I did

| Item | Result |
|---|---|
| 1. Save the second independent audit as docs/handoff/audit-02.md | **Not done: the audit text did not arrive.** Your message says "I paste it next" but nothing between AUDIT START and AUDIT END is in it (the last message was the same). I will commit it unchanged as soon as you paste it; it is a documentation-only commit. |
| 2. Commit the mutation scripts (not outputs) under docs/handoff/mut/ | Done: mutate.cjs, run-all.sh, README.md, specs/*.json (10 specs, 282 mutants). Details below. Verifier and audit drafts belong in the OS temp folder only (written in the README). |
| 3. R2.3: will-navigate opens http and https with shell.openExternal and prevents; app origin allowed; anything else blocked. Test it | Done in main.cjs and tested (below). |
| 4. Note that 03c-verdict.md was edited after its commit | See "03c-verdict.md edit". |
| 5. Record the 3d result | Done above and as D16. |

### 03c-verdict.md edit

`git log` for the file shows two commits by the verifier sub-agent, both named "verdict 03c":

```
17ed99d  2026-11-29 19:48:43  verdict 03c
d546329  2026-11-29 19:48:37  verdict 03c
```

17ed99d changed one line of the file that d546329 had committed six seconds earlier (the sentence about the mutant counts: "25 of the
31 mutants are new code or reruns around it; 19 are new mutants of mine" became "6 are reruns from 03b (N20, N22, N23, N31, N32, N33) and
25 are new mutants of mine (V1 to V25) around the new code"). Your note says "edited after its commit (17ed99d)"; the precise record is:
first committed in d546329, edited in 17ed99d. Rule 15 (never overwrite or edit a verdict file) was added to VERIFIER.md later, in d7042f4,
so neither commit broke a rule that existed at the time. The file is unchanged since 17ed99d (`git diff 17ed99d -- docs/handoff/03c-verdict.md`
is empty). I did not touch it. The edit did not change the verdict (APPROVE) or the evidence.

## R2.3: will-navigate

Code (desktop/main.cjs, `git diff HEAD~1 -- desktop/main.cjs`):

- `will-navigate` (main frame): an app URL is allowed (nothing is prevented, nothing is opened); anything else is prevented; an `http` or `https`
  target (`isWebUrl`: a string that matches `/^https?:\/\//i`) is also opened with `shell.openExternal(target).catch(() => {})`.
- `will-redirect`: prevents everything that is not the app origin, opens nothing (a redirect must not launch the browser by itself).
- `will-frame-navigate`: subframes only: prevents everything that is not the app origin, opens nothing. For `isMainFrame === true` it returns
  without acting, because will-navigate fires for the main frame too and owns that case. A missing or non-true `isMainFrame` counts as a subframe
  (fail closed).
- `setWindowOpenHandler` now uses the same `isWebUrl` (same behaviour as before).

Why the main-frame skip in will-frame-navigate: the Electron docs say will-navigate fires only for the main frame and will-frame-navigate for any
frame. I could not find the order in which the two fire for a main-frame navigation. If will-frame-navigate prevented first and will-navigate then
did not fire, an external link would be blocked but never opened. With the skip, the result does not depend on the order. This relies on
will-navigate firing for main-frame navigations, as documented. **I cannot test that without a real window.** Optional manual check (30 seconds,
needs no new page): run the app, open devtools, run `location.href = 'https://example.com/'` in the console; the default browser should open
example.com and the app window should stay on its page. `window.open('https://example.com/')` should do the same (that is the window-open handler).

Tests (desktop/lib/main.behaviour.test.mjs, window.config.test.mjs):

- for all three events: app URLs (including the bare origin and query and hash) are allowed and open nothing; every other scheme and look-alike
  host (`app://companion.evil/`, `app://companion@evil.example/`, `APP://companion/`, `file:`, `javascript:`, `data:`, `ftp:`, `mailto:`, `ws:`,
  `httpx:`, a URL with a leading space, empty) is prevented and opens nothing; http and https targets are prevented; a missing or non-string target
  is prevented; the positional-url fallback.
- will-navigate: each of four web targets (`https`, `http` with query and hash, upper-case `HTTPS`, `http://companion/`) is prevented and opened exactly
  once with exactly that URL; nothing opens for an app URL or a non-web target; array and object targets whose string form looks like a web URL are
  prevented and not opened; the legacy positional url is opened when the event has no url, and event.url wins when both exist; a failing
  openExternal still prevents the navigation and raises no unhandled rejection.
- will-redirect and will-frame-navigate: web targets are prevented and never opened; the main-frame skip; the fail-closed cases.
- The grep tests pin the registration text for the three events.

## Mutation scripts (docs/handoff/mut/)

- `mutate.cjs <file> <vitest filter> <spec.json>`: portable (uses the current directory as the repo, backups in a fresh OS temp folder, restores the
  file even if interrupted, ends with `cp` and `cmp`). It never uses git.
- `run-all.sh [name filter]`: all ten specs.
- `specs/*.json`: parseProcesses (33 mutants), validate (18), presence (37), source (22), appPath (17), preload (19), main-config (38),
  main-behaviour (75), csp (17), package-scripts (6).
- `README.md`: usage, the spec table, and the list of the expected survivors with the reason each is equivalent.

I ran `bash docs/handoff/mut/run-all.sh` from the committed scripts. Raw output (every spec; "skipped 0" means no "N skipped" in the vitest output):

```
=== desktop/lib/parseProcesses.cjs  <-  parseProcesses.json (tests: desktop/lib/parseProcesses.test.mjs)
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
=== desktop/lib/source.cjs  <-  source.json (tests: desktop/lib/source.test.mjs)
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
restore cmp exit=0 (0 = identical)
mutants=38 survived=0
=== desktop/main.cjs  <-  main-behaviour.json (tests: desktop/lib)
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
restore cmp exit=0 (0 = identical)
mutants=75 survived=1
=== index.desktop.html  <-  csp.json (tests: desktop/lib)
#1 csp meta removed: KILLED | 3 failed | 140 passed (143) | skipped 0
#2 default-src any: KILLED | 2 failed | 141 passed (143) | skipped 0
#3 script-src unsafe-inline: KILLED | 2 failed | 141 passed (143) | skipped 0
#4 script-src unsafe-eval: KILLED | 2 failed | 141 passed (143) | skipped 0
#5 style-src without inline: KILLED | 1 failed | 142 passed (143) | skipped 0
#6 img-src https: KILLED | 2 failed | 141 passed (143) | skipped 0
#7 img-src data removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#8 media-src blob removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#9 connect-src remote: KILLED | 2 failed | 141 passed (143) | skipped 0
#10 base-uri removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#11 base-uri self: KILLED | 1 failed | 142 passed (143) | skipped 0
#12 form-action removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#13 form-action self: KILLED | 1 failed | 142 passed (143) | skipped 0
#14 object-src removed: KILLED | 1 failed | 142 passed (143) | skipped 0
#15 object-src self: KILLED | 1 failed | 142 passed (143) | skipped 0
#16 extra directive frame-src: KILLED | 1 failed | 142 passed (143) | skipped 0
#17 connect-src remote: KILLED | 2 failed | 141 passed (143) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=17 survived=0
=== desktop/package.json  <-  package-scripts.json (tests: desktop/lib/window.config.test.mjs)
#1 main changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#2 start has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#3 dev lacks no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
#4 build:page changed: KILLED | 1 failed | 20 passed (21) | skipped 0
#5 dist is not builder: KILLED | 1 failed | 20 passed (21) | skipped 0
#6 build:page has no-sandbox: KILLED | 2 failed | 19 passed (21) | skipped 0
restore cmp exit=0 (0 = identical)
mutants=6 survived=0
 M desktop/lib/main.behaviour.test.mjs
 M desktop/lib/window.config.test.mjs
 M desktop/main.cjs
?? docs/handoff/mut/
```

Result: 282 mutants, 7 survivors (the `mutants=N survived=M` lines above). All 7 are listed in the README as equivalent: parseProcesses #29, presence #34,
source #10 #12 #13, appPath #7 (isAbsolute), main-behaviour #15. Every spec ends `restore cmp exit=0` and `git status --short` at the end shows only
the intended changes. The one new survivor of this round (main-behaviour `isWebUrl` type check removed) was killed by adding the array and object
target tests.

## Raw evidence

`git show --stat d9207e7`: 18 files changed, 1748 insertions, 31 deletions: desktop/main.cjs, the two test files, design.md (one navigation paragraph),
decisions.md (D16), and docs/handoff/mut/** (new). All paths are on the allowed list. Root package.json and vercel.json unchanged.
No security setting was weakened: the change adds `shell.openExternal` for http and https targets of will-navigate (which you asked for) and
skips the main frame in will-frame-navigate (explained above); everything else that is not the app origin is still prevented.

`npm run verify` (complete output, colour codes removed; only the progress-dots line is collapsed, as marked). It ran before the commit, so the
status section lists the uncommitted work. `VERIFY_EXIT=0`:

```

> game-custom-companion@0.0.0 verify
> bash scripts/verify.sh

== git status --short ==
 M desktop/lib/main.behaviour.test.mjs
 M desktop/lib/window.config.test.mjs
 M desktop/main.cjs
?? docs/handoff/mut/
== git diff --stat ==
 desktop/lib/main.behaviour.test.mjs | 122 ++++++++++++++++++++++++++++++++----
 desktop/lib/window.config.test.mjs  |  17 ++---
 desktop/main.cjs                    |  35 ++++++++---
 3 files changed, 145 insertions(+), 29 deletions(-)
== git diff --cached --stat ==
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==

(progress dots line omitted)

 Test Files  80 passed (80)
      Tests  1122 passed (1122)
   Start at  10:33:17
   Duration  32.42s (tests 88%, import 9%, transform 2%, worker 1%)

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
3e79d2f verdict 03d
fcee57e docs(handoff): report 03d
d7042f4 feat(desktop): task 3d audit follow-ups (source test, design CSP, credits removed, verifier rules)
17ed99d verdict 03c
d546329 verdict 03c
```

`npm run build:web`, `WEB_EXIT=0`:

```

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 175 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html               0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3   24.63 kB
dist/assets/tier2-CPcwRXXW.mp3   40.94 kB
dist/assets/web-CStHyHbD.css      5.31 kB │ gzip:   1.80 kB
dist/assets/web-Dw7wzvZG.js     369.65 kB │ gzip: 117.86 kB

✓ built in 234ms
```

Web dist against a real build of 372d181 (the copy in /projects/sandbox/.baseline-372d181 made with `git archive` in report 03d):

```
diff -r baseline/dist dist  -> DIST_IDENTICAL (exit 0)
cmp js exit=0  (web-Dw7wzvZG.js)
```

Desktop build (R8.2): `cd desktop && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` exit 0, `npm run build:page` exit 0:

```
desktop/app/index.desktop.html          0.69 kB │ gzip: 0.40 kB
desktop/app/assets/desktop-P2Xu9kJm.js  0.67 kB │ gzip: 0.38 kB
$ grep -n 'href=\|src=' app/index.desktop.html
5:    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
12:    <script type="module" crossorigin src="./assets/desktop-P2Xu9kJm.js"></script>
$ grep -nE '(href|src)="(/|https?:)' app/index.desktop.html
(no output) exit=1
```

Test count: 1111 in report 03d, now 1122 (+11, counted by Vitest: the new will-navigate, will-redirect and will-frame-navigate tests).

## Open questions

1. audit-02.md: please paste the text between AUDIT START and AUDIT END.
2. The optional `location.href` check above: will you run it, or is it enough for you to see it in the Task 4 manual steps?
3. The 03c-verdict.md note says "edited in 17ed99d", not "after 17ed99d"; tell me if your sentence meant something else.

## Next

The verifier is called for 03e. After that I stop. No Task 4 until you write exactly "main merged".
