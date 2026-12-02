# Baseline of the third merge: ed8415d (main tip 25a61b7)

Recorded 2026-12-01 by the builder after the user's third merge. Merge commit **ed8415d**, main's tip before it **25a61b7**
(feat(ui): Removed note and focus after Remove (D-35)). The merge brings D-29 to D-35 (edit by name, Saved/Added/Removed notes,
Wardrobe in column 3 without the Demo card) and the Prism and Xmas sound files (no pack.json yet, so not loaded by the app).

Root package.json, package-lock.json and vercel.json are identical in f7223bb and 25a61b7 (`git diff --stat f7223bb 25a61b7 -- package.json package-lock.json vercel.json` printed nothing).
`npm ci` exit 0 on ed8415d.

## npm run verify on ed8415d (VERIFY_EXIT=0; colour codes removed; the progress-dots line is collapsed, as marked)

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

(progress dots line omitted)

 Test Files  87 passed (87)
      Tests  1297 passed (1297)
   Start at  17:44:46
   Duration  34.21s (tests 80%, transform 10%, import 9%, worker 1%)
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
ed8415d merge main into electron (D-29 to D-35)
25a61b7 feat(ui): Removed note and focus after Remove (D-35)
aa9b346 docs(handoff): D27, Task 5 steps E and F passed
197a2ec docs: draft pack lines for prism, xmas and welcome messages
4c84580 docs: update future work and kiro log
```

Test count: **1297 tests in 87 files** (1260 before the merge; the merge added 37).

## npm run build:web on ed8415d (WEB_EXIT=0)

```

> game-custom-companion@0.0.0 build:web
> tsc -b && vite build --mode web

vite v8.3.6 building client environment for web...
transforming...
✓ 181 modules transformed.
rendering chunks...
computing gzip size...
dist/index.web.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/tier1-Czy9piEz.mp3       24.63 kB
dist/assets/tier1-7jme583t.mp3       35.59 kB
dist/assets/accessory-DzW8Wsni.svg   36.92 kB │ gzip:  16.51 kB
dist/assets/tier2-CPcwRXXW.mp3       40.94 kB
dist/assets/tier1-CyW9OoBe.mp3       53.66 kB
dist/assets/tier2-C6Sn8BjA.mp3       61.89 kB
dist/assets/tier2-BhYRRNpK.mp3       67.83 kB
dist/assets/accessory-DNPPuFeq.svg   78.31 kB │ gzip:  34.09 kB
dist/assets/web-BfHwFwAQ.css         11.29 kB │ gzip:   2.94 kB
dist/assets/web-9J93fQKu.js         488.61 kB │ gzip: 169.80 kB

✓ built in 168ms
```

## Web dist against a real build of 25a61b7

`git archive 25a61b7` into /projects/sandbox/.baseline-25a61b7 (outside the repo), node_modules linked, `npm run build:web` there (exit 0):

```
diff -r /projects/sandbox/.baseline-25a61b7/dist dist  -> DIST_IDENTICAL (exit 0)
cmp on every file: no output
assets: accessory-DNPPuFeq.svg, accessory-DzW8Wsni.svg, tier1-7jme583t.mp3, tier1-CyW9OoBe.mp3, tier1-Czy9piEz.mp3,
        tier2-BhYRRNpK.mp3, tier2-C6Sn8BjA.mp3, tier2-CPcwRXXW.mp3, web-9J93fQKu.js, web-BfHwFwAQ.css
```

`git diff --stat 25a61b7 HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0.

## Desktop page on ed8415d

`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` and `npm run build:page` in desktop/ exit 0 (desktop-BDLPxK6n.js, desktop-BfHwFwAQ.css). The html has only `./favicon.svg`,
`./assets/desktop-BDLPxK6n.js` and `./assets/desktop-BfHwFwAQ.css`; the grep for absolute or remote src and href prints nothing (exit 1).
The new Prism and Xmas mp3 files are bundled into both pages (the glob in collectPacks takes every sound under src/packs), but no pack.json refers to them yet.
