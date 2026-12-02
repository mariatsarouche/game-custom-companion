# Baseline of the second merge: fa261fd (main tip f7223bb)

Recorded 2026-11-30 by the builder after the user's second "main merged". Merge commit **fa261fd**, main's tip before it **f7223bb**
(fix(ui): bigger ghost, clearer fields and toggle, Demo game, toast space everywhere (D-22 to D-28)). The user's own check on fa261fd: 1225 tests, all exit=0.

Root package.json, package-lock.json and vercel.json are identical in 99d538c and fa261fd (`git diff --stat 99d538c fa261fd -- package.json package-lock.json vercel.json | wc -l` printed 0).
`npm ci` exit 0 on fa261fd.

## npm run verify on fa261fd (VERIFY_EXIT=0; colour codes removed; the progress-dots line is collapsed, as marked)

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

 Test Files  83 passed (83)
      Tests  1225 passed (1225)
   Start at  13:53:17
   Duration  31.85s (tests 81%, import 9%, transform 9%, worker 1%)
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
d80132c docs(handoff): mutation scripts, correct the signal and interruption wording (option B)
fa261fd Merge branch 'main' into electron
6cea429 verdict 04y
e3250f0 docs(handoff): report 04y
e97ece9 feat(desktop): task 4y mutation guard needs the copy marker, README corrected
```

Test count: **1225 tests in 83 files** (1218 before the merge; the merge added 7).

## npm run build:web on fa261fd (WEB_EXIT=0)

```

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

✓ built in 139ms
```

## Web dist against a real build of f7223bb

`git archive f7223bb` into /projects/sandbox/.baseline-f7223bb (outside the repo), node_modules linked, `npm run build:web` there (exit 0):

```
diff -r /projects/sandbox/.baseline-f7223bb/dist dist  -> DIST_IDENTICAL (exit 0)
cmp on every file: no output
files: index.web.html, favicon.svg, icons.svg, assets/tier1-Czy9piEz.mp3, assets/tier2-CPcwRXXW.mp3, assets/accessory-DzW8Wsni.svg,
       assets/web-B_NBT_ux.css, assets/web-NCNKVmGp.js
```

`git diff --stat f7223bb HEAD -- package.json package-lock.json vercel.json src/core src/ports src/ui src/packs src/app/buildWebApp.ts src/app/main.web.tsx src/adapters/web | wc -l` printed 0.

## Desktop page on fa261fd

The desktop page build (`build:page` in desktop/) exits 0 (desktop-D2K79uSp.js, desktop-B_NBT_ux.css). The html has only `./favicon.svg`, `./assets/desktop-D2K79uSp.js`
and `./assets/desktop-B_NBT_ux.css`; the grep for absolute or remote src and href prints nothing (exit 1). The built CSS contains the `data-inpage-toasts` rule
and App.tsx now sets `inpageToasts` for every target, so the desktop page leaves room for the toasts (this replaces the caveat in report 04, section 3).

## What the merge changed that touches this branch

`git diff 99d538c f7223bb`: 16 files, src/ui (App.tsx, Stage.tsx, DemoCard.tsx, LibraryCard.tsx, glass.css, tokens.css, runDemo.ts), buildWebApp.ts (the seeded demo game is now called
"Demo game" with the process name demodemo), tests, docs. buildDesktopApp.ts has no demo game, so it needs no change; the 1225 tests include the desktop tests
(the mutation run was not repeated for this baseline).
