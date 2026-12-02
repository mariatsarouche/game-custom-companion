- Task 14.2 found a bug that 680 tests missed: fast-forward closed the open session.
  Cause: demo clock = real time + offset, so real drift pushed the first step over the
  120 s suspend limit. The tests froze real time. Fix: hold real time during an advance.

- Three verifier audits ran git checkout or stash despite a written
  rule not to. I added a tool limit. A rule in a doc was not enough.
- The spec 3 review found 3 errors and 11 gaps before any code existed.
- Mutation runs contradicted several plan predictions: a window change
  from 4 to 5 was invisible to the test the plan named.
- The builder missed a late change once. The audit caught it.
- Decision recorded: modifier dir is exactly modifier/<id>, character
  dir may be deeper. The spec was silent.
- A hook runs the src/core tests on every save.
- Another plan prediction a mutation run contradicted: in a batch the older
  sound never plays, so the stop logic is only reachable from the 7c test.

## UI polish defects (13g)
- D-6 (layout). Expected: column 1 holds Room and Companion; column 2 holds Library, Goals
  and the costume card; column 3 holds Notifications and Demo controls; below 900 px the
  order is Room, Companion, Library, Goals, costume card, Notifications, Demo. Actual: the
  costume card sat in column 1 under Companion. Requirement: R1.3, R1.4.
- D-7 (long lists). Expected: the demo event log and the game list scroll inside their own
  boxes (heights from tokens), the log shows the newest event first with tight lines, and
  both boxes are keyboard reachable. Actual: both grew the card without limit, oldest event
  first, with a full gap between events. Requirement: R7.1, R11.1.
- D-8 (costume heading). Expected: the card is titled "Wardrobe". Actual: "Coven · Intense".
  Requirement: R8.1.
- D-9 (library row text). Expected: the row shows the game name and minutes only. Actual:
  "name (executable): N min today". Requirement: R7.1.
- D-10 (library layout). Expected: one line per game, name and minutes left, buttons right,
  no wrapping at 340 px; the add form is an aligned label and field grid with "Add game" on
  the right. Actual: rows and the form wrapped into several lines. Requirement: R7.1, R7.2.
- D-10b (row buttons). Expected: a row shows Start when the game is not running, Stop when it
  is, and Remove always. Actual: Start and Stop both showed. Requirement: R7.1.
- D-11 (goals summary). Expected: no "Current goals: ..." line; the fields show the values.
  Actual: the line repeated them. Requirement: R9.1.
- D-12 (goals form). Expected: labels and fields in the same grid, "Save goals" on the right.
  Actual: fields wrapped in a row. Requirement: R9.1.
- D-13 (notifications text). Expected: switches "Enabled" and "Mute sound", no help lines.
  Actual: "Notifications enabled" and "Muted" with two help lines. Requirement: R9.2.
- D-15 (wardrobe layout). Expected: the packs are a vertical list on the left and the
  Mild/Intense control sits top right, or below the list right-aligned when the card is
  narrow. Actual: packs in a grid of 120 px cells with the control under them. Requirement: R8.2.
- D-10c (focus). Expected: Start and Stop are one button element, so keyboard focus stays on
  it after a press; a cut game name shows in full in its title. Requirement: R7.1.
- D-14 (control look). Expected: buttons, fields, switches and the Mild/Intense segments have
  a dark translucent fill, a thin light rim and a pill radius, with no white default field and
  no backdrop-filter. Actual: translucent white buttons with a card-sized radius, and
  browser-default fields and checkboxes. Requirement: R2.5.
- Glass finish (pack-worlds R1). The contrast budget was tighter than expected: at tier 2 glow
  (0.60) over the purple accent, --text-dim on the card fill was 4.68 to 1 with a 0.06 fill,
  so any visible sheen failed 4.5. First fix: --card-fill 0.06 to 0.03 (min 4.52 to 1). Then
  option B: --text-dim #cdd0e0 to #dce0ec (#d8dbe8 measured 4.77, just under) and --card-fill back to
  0.05, sheen and specular 0.02 each, worst case at least 4.8 to 1. The tier 2 glow is the limit, not the sheen.
- A full-suite run failed once (not captured); five more runs of npx vitest run all passed.
- D-16 (rim bevel). Expected: a 2px card rim, lighter along the top and darker along the
  bottom, built from --rim; controls keep 1px with the same idea; a slightly stronger top
  inner highlight. Actual: a uniform 1px rim. Built with per-side border colours, not the
  padding-box/border-box gradient trick, because the card interior is translucent: a gradient
  layer under it would tint the interior and break the 4.8:1 text contrast. Cost: the sides
  are one colour, so the bevel is stepped top / sides / bottom, with the corners blending.
  Requirement: R2.6.
- D-17 (switches). Expected: Enabled and Mute sound stacked, 0.5rem between box and text and
  between rows, the same for every checkbox. Actual: both on one line with a text space.
  Requirement: R9.2.
- D-18 (segment order). Expected: Mild, then Intense (gentle to strong). Actual: the packs
  loaded alphabetically, so Intense came first. costumeView now sorts by ceiling (stable).
  Requirement: R8.2.
- D-19 (label wrapping). Expected: no label wraps at 1366 px. Actual: "Executable or process
  name" and "Max continuous (minutes)" wrapped, because the label column was capped at 40 %
  of the card and the web demo leaves 360 px free for toasts, so the columns are about 300 px.
  Labels are now "Process name" and "(min)", and the label column is max-content, so a label
  can never wrap. The "Add game" and goals forms keep full-width fields. Requirement: R7.2, R9.1.
- D-20 (Scare level card). Expected: the Mild/Intense control is its own small glass card
  "Scare level" in column 3 under Notifications (single column: after Notifications, before
  Demo controls); the Wardrobe keeps only the character packs. Actual: the control sat inside
  the Wardrobe and moved below the pack list when the card was narrow. Cards that blur: 7 to 8
  (R2.4). The card is exported from CostumeCard.tsx (no new file) so both cards share one
  applyChange. Requirement: R8.2, R8.6, R2.4.
- D-21 (footer). Expected: the web demo ends with one plain centred line, "Made with Kiro for
  Kiroween 2026 · Source on GitHub · MIT licence", linking to the repository; no footer on the
  desktop app. Actual: the page ended after the last card. Gated on
  platform.capabilities.demoControls, like the other web-only features. Requirement: R1.6.
- D-22 (room ghost size). Expected: about 240 px wide from 1100 px, 180 px from 700 to 1099 px,
  160 px below; HEAD_BOX and the toast avatar unchanged. Actual: 180 px at every width from
  700 px. Requirement: R4.5.
- D-23 (demo status). Expected: Engine tier, Ignored reminders and the background-tab note in
  their own block with a gap above, in smaller --text-dim text. Actual: full-size lines mixed
  around the log. The block now sits under the log, so the three lines are together.
  Requirement: R11.1.
- D-24 (fields). Expected: inputs read as inputs; placeholders "Game name" and "game.exe",
  at least 4.5:1. Actual: fields looked like the dark buttons and had no placeholders. Fix:
  a lighter fill (black 0.20, not 0.35) and a stronger rim (70/50/25 %), tokens only; the
  placeholder is #c4c8da (5.3:1 on the field over the worst card). Requirement: R2.5, R7.2.
- D-25 (demo game name). Expected: the seeded game is named "Demo game", process name
  demodemo, so toasts read "Demo game". Actual: "demodemo" everywhere. Run demo still finds
  the game by exact name, now "Demo game". A browser that saved the old "demodemo" game keeps
  it, and Run demo is then disabled until the visitor adds "Demo game" or presses Reset demo
  (which wipes the saved data, reloads and seeds "Demo game" again). Requirement: R11.2.
- D-26 (footer size). Expected: footer text not smaller than the body text. Actual: it
  inherited the default size, so the same as body by the CSS; it now sets 1rem explicitly and
  a test pins that nothing shrinks it. Requirement: R1.6.
- D-27 (chosen scare level). Expected: the chosen segment has a filled accent tint as well as
  its ring. Actual: ring only. Tint is the accent at --chosen-mix (35 %) over the control fill;
  text on it is 6.5:1. Requirement: R8.6.
- D-28 (toast space on every target). Expected: the page leaves the toast column free from
  1100 px on every target, because every target shows in-page toasts. Actual: App passed
  inpageToasts only when demoControls was true, so the desktop build let toasts cover the
  right column. The footer keeps its demoControls guard. Requirement: R10.2.
- D-29 step 1 (edit a game, core). Expected: a GameUpdated action that renames a game and
  changes its executable with the same validation as GameAdded, keeping id, sessions and
  totals. Actual: only a pure editGame existed; the engine had no event for it. The request
  said "executable not used by another active game" and "trailing .exe ignored", but the core
  neither rejects a shared executable (R1.5: it warns EXECUTABLE_CONFLICT) nor strips .exe; we
  kept the core's behaviour (decision: defaults). No schema bump: the saved shape is the same.
  Mutation findings, reported and not fixed: removing updateGame's own "removed" check, and
  its own "executable non-empty" check, both pass the suite, because editGame and the manual
  game normalizer reject the same cases. The second one matters only for a steam game (its
  executable is optional when added); there is no test that a steam game cannot be updated to
  a blank executable. The warning message text is not pinned (only its code).
- D-29 step 2 (edit a game, UI). Expected: an Edit button per row, an edit mode in the form
  (heading "Edit game", Cancel then Save, focus to Name and back to the row's Edit button),
  and the process watcher told about a new executable. Actual: no edit at all. A latent bug
  would have hidden the last point: shell.syncGames compared only game ids, so an executable
  change (same id) never reached processWatcher.setGames. It now compares id and executable;
  a rename alone is not sent. Layout risk: three buttons per row leave little room for the
  name at the demo's narrower columns (about 300 px at 1366 px); the row buttons are compact
  and the full name is in the title, but check it by eye. Requirement: R7.5.
- D-29 step 2b (the game name is the edit button). Expected: no separate Edit button; the game
  name itself opens the edit; row buttons are Start/Stop (demo) and Remove. Actual: step 2 added
  a third button per row, which squeezed the name at the demo's narrow columns. The name is now a
  borderless button with the ellipsis on the button, so the focus ring is not clipped by the row:
  .game-info lost overflow:hidden and .list-box got 0.25rem padding (the ring is 4 px wide).
  The compact padding on .game-actions .glass-button stays, because Start/Stop and Remove still
  use it. Requirement: R7.5.
- D-32 (Wardrobe to column 3). Expected: column 3 reads Notifications, Wardrobe, Scare level,
  Demo controls; columns 1 and 2 are Room, Companion and Library, Goals; below 900 px one column
  in the same order. Actual: the Wardrobe sat under Goals in column 2. Requirement: R1.3, R1.4.
- D-32b (Wardrobe place follows the Demo card). Expected: with the Demo card (web) the Wardrobe
  is in column 2 after Goals and column 3 is Notifications, Scare level, Demo controls; without
  it (desktop) the Wardrobe sits in column 3 between Notifications and Scare level, so the
  columns stay balanced. Actual: D-32 put it in column 3 on both targets. Done in App.tsx from
  the existing demo prop, with one wardrobe element rendered in one of two places. Requirement:
  R1.3, R1.4.
- D-29 step 3 ("Saved ✓" feedback). Expected: a small role="status" note next to Save goals and
  next to the Library form after an edit Save; visible about 2 s, then a 300 ms fade-out
  (instant with reduced motion); a new save during the fade shows it again. Actual: no feedback.
  Timing is a pure helper (createSavedFlag) over the injected scheduler, so it is tested with a
  fake one; the CSS fade is the 300 ms opacity transition inside the no-preference block, and
  SAVED_FADE_MS is the time the text is kept, pinned equal to the CSS value. The first attempt
  put a hook in GlassCard.tsx and lint (react-refresh) refused: the component now owns the state.
  Mutation findings: all 12 deliberate failures are caught (wait 2000 to 3000, no cancel on
  re-save, dispose a no-op, the hide never fires, a transition outside the block, visible by
  default, accent colour, no role="status", a Goals save counted before the validation return,
  Add game flashing, text cleared at once, clear not cancelled by a new save). The Goals one first
  passed: the source test only looked for a setSaves after the GoalsChanged dispatch. It was
  tightened (no setSaves in the failed-validation branch, exactly one in submitGoals, after the
  dispatch) and is now caught by "Goals and Library show the note next to Save and flash it only
  after a successful save". Requirement: R9.4, R12.1.
