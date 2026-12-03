# Requirements Document

## Introduction
Costume Companion's interface. This spec turns the plain working page from spec
platform-and-web-shell into one polished page: glass cards over a dark room, a ghost that
wears the pack's costume, and a clear climb from spooky to nightmare that reads even with
sound off and motion reduced. It uses what the theme-engine spec resolves (tier look,
accessory, room, pattern, line text) and adds no engine behaviour.

All requirements use the pattern: WHEN <event> THE SYSTEM SHALL <behavior>.
Each requirement ends with a Check line: auto (a Vitest test of a pure function, or a grep
listed in a task) or manual (a step on the running page, listed as a task).

## Glossary
- **Presentation tier**: the engine tier lowered by the modifier's ceiling (effectiveTier).
  The page, the toast and the room use it. The Demo controls also show the engine's tier.
- **GlassCard**: the one shared card component. It blurs what is behind it.
- **Atmosphere**: the tier-driven part of the page lighting: the glow strength and the ghost
  scale. The palette, vignette, pattern and scrim are fixed.
- **Tier 2 moment**: the one-shot ghost shake when the presentation tier rises to 2.
- **Accessory**: the pack's costume SVG (a hat) drawn over the ghost.
- **Room**: the pack's picture of the ghost's room, shown in the Companion card (the card that holds the ghost).

## Ownership
| Area | Owned by |
|---|---|
| Engine, shell, ports, dev panel logic, deploy | specs core-engine, platform-and-web-shell |
| Pack format, loader, effective tier, line picker, sound player | spec theme-engine |
| Tokens, GlassCard, page layout, ghost, room, toast style, picker, Run demo, README | this spec |
| Desktop build | not planned |

---

## Requirements

### R1: Page shell and name
**User story:** As a judge, I want one clear page, so that I understand it in five seconds.

1. THE SYSTEM SHALL show one page at / and /index.web.html, with no router and no extra URLs.
2. THE SYSTEM SHALL call the product "Costume Companion" in the page heading, the tab title
   of index.web.html and index.desktop.html, and the README title.
3. THE SYSTEM SHALL lay out the cards, from 900 px, in three fixed columns of equal width
   (flex, in a container at most 1480 px wide). The Wardrobe's place depends on the Demo card.
   Web (Demo card shown): column 1 Companion, Playtime; column 2 Library, Goals, Wardrobe; column 3
   Notifications, Scare level, Demo controls. Desktop (no Demo card): column 1 Companion, Playtime;
   column 2 Library, Goals; column 3 Notifications, Wardrobe, Scare level. A collapsed card is
   only as tall as its summary.
4. WHEN the viewport is narrower than 900 px THE SYSTEM SHALL stack the cards in one column,
   in the same order as the columns read: Companion, Playtime, Library, Goals, Wardrobe,
   Notifications, Scare level, Demo controls on the web; Companion, Playtime, Library, Goals,
   Notifications, Wardrobe, Scare level on the desktop; and
   SHALL NOT scroll sideways at 360 px or 1366 px wide.
5. THE SYSTEM SHALL use a small version of the ghost as the favicon.
6. WHEN platform.capabilities.demoControls is true (the web demo only; not the desktop app or
   any later target) THE SYSTEM SHALL show a plain footer at the end of the page: one
   centred line in --text-dim, "Made with Kiro for Kiroween 2026 · Source on GitHub · MIT
   licence", where "Source on GitHub" links to
   https://github.com/mariatsarouche/game-custom-companion. The footer is not fixed and not a
   glass card, is at least --footer-gap (3 x --gap) below the cards, sits at the bottom of the window when the page is
   short, is centred on the full page width (the cards and the toast column together, from 1100 px), in text no smaller than the body text (1rem), uses the normal focus ring, and --text-dim on the page background (the base
   colour, and the accent blob at each glow) is at least 4.5 to 1.

**Check:** auto (grep in Task 1d); manual (screenshots at 1366x768, 390 px and 360 px).

### R2: Tokens and GlassCard
**User story:** As the author, I want one place for the look, so that I can tune it fast.

1. THE SYSTEM SHALL keep every colour, blur, radius, shadow and gap, and the default
   values of the atmosphere, in src/ui/tokens.css, and the per-tier values (glow,
   ghostScale) in src/ui/theme/atmosphere.ts. No component CSS shall repeat a raw colour.
2. THE SYSTEM SHALL provide one GlassCard with a title, content, and an optional collapse
   state, built on details and summary so keyboard and screen readers work.
3. WHEN the page loads THE SYSTEM SHALL open Companion, Playtime, Costume, Scare level, Library, Goals,
   Notifications and, on the web, Demo controls (the desktop has no Demo card). The open state is not saved.
4. THE SYSTEM SHALL use at most eight blurred cards, one blur radius, and no animated blur.
5. THE SYSTEM SHALL give buttons, text fields, switches and the Mild/Intense segments a dark
   translucent fill (--control-fill), a thin light rim (--control-rim) and a pill radius
   (--radius-pill), with no backdrop-filter and no white browser-default field. Every one of
   these colours is a token. The focus ring rules do not change. Text fields read as inputs:
   a lighter fill (--field-fill) and a stronger rim (--field-rim-mix-*) than the buttons, with
   --text, --text-dim and the placeholder at least 4.5 to 1 on it.
6. THE SYSTEM SHALL give every card and control one glass finish: a translucent fill, a faint
   gloss (--sheen) over the top half, a soft highlight (--specular) near the top left, a 1px
   light line (--highlight) on the top inner edge, inset light (--inner-light) at the top and
   inset dark (--inner-dark) at the bottom, a soft outer shadow (--shadow on cards,
   --shadow-small on controls) and a rim mixed from --rim: 2px on cards, 1px on controls,
   lighter along the top and darker along the bottom (per-side border colours using
   --rim-mix-top, --rim-mix, --rim-mix-bottom and the --control-rim-mix-* equivalents, so a
   pack's --rim recolours it). The top inner line (--highlight) is slightly stronger. Cards keep backdrop-filter blur; controls have none.
   --rim has one neutral cool-white default (#cfd8ee); each pack sets its own in a later spec.
   Every value is a token.
**Check:** auto (a scan of every .css file except tokens.css: no hex colour of 3, 4, 6 or 8
digits, no rgb(), rgba() or hsl(); named colours, .tsx inline styles and id selectors such
as #add are not scanned or are accepted false positives); manual (looks the same in all cards).

### R3: Readability
**User story:** As a player, I want to read every card at every tier.

1. THE SYSTEM SHALL put a dark scrim between the background layers and the text.
2. THE SYSTEM SHALL provide contrastRatio(foreground, background), and two tests SHALL check
   contrast.
   - Page: for every loaded pack's tier-0 accent, and for the fallback accent #8a63d2 (no
     pack), at each of the three glow values (0.25, 0.40 and 0.60), --text and --text-dim
     on the card fill are each at least 4.5 to 1. The background is the accent blob (the
     accent at the glow opacity) composited over --bg-base, and the card fill is
     composited over that.
   - Glass: the same check with the sheen and the specular highlight added to the card at
     their maximum alpha (stacked over the fill): --text and --text-dim are at least 4.8 to 1.
     Text on --control-fill over that card is at least 4.5 to 1, and the checked switch dot (the accent) is at least 3 to 1 against
     --control-fill over --bg-base (the dot is ringed by an inset --bg-base border). The 1px
     top line and the inner light are edge effects and are not counted, because the card
     padding keeps text away from them.
   - Toast (the toast fill is --card-fill-solid): --text against --card-fill-solid is at
     least 4.5 to 1, and each loaded pack's accent, at every tier, against --card-fill-solid
     is at least 3 to 1 (the border).
3. THE SYSTEM SHALL show the tier with its name and badge text and the ghost's eye state,
   so that it reads with sound muted and motion reduced.

**Check:** auto (contrast test over the token colours); manual (squint test at thumbnail size).

### R4: The ghost and its costume
**User story:** As a player, I want a ghost that changes with the tier and wears a costume.

1. THE SYSTEM SHALL draw the shared ghost SVG inline, with the ids eye-left, eye-right and
   ghost-body, and use the same ghost for every pack.
2. THE SYSTEM SHALL set the eyes by presentation tier with a pure map: tier 0 relaxed,
   tier 1 narrowed, tier 2 wide. At tier 2 the ghost is 12 percent larger (ghostScale 1.12).
3. WHEN the active pack has an accessory THE SYSTEM SHALL draw it inline over the ghost in
   the same viewBox. WHEN it has none THE SYSTEM SHALL show the plain ghost.
4. (Removed: the accessory is a hat only, with no flame groups.)
5. THE SYSTEM SHALL draw the ghost about 160 px wide below 700 px, 180 px from 700 px and 240 px
   from 1100 px, centred in the Companion card. The toast avatar and the head crop are unchanged. The Companion card is at least 400 px tall.

**Check:** auto (the eye map); manual (the three tiers side by side).

### R5: Room and atmosphere
**User story:** As a player, I want the room to show how worked up the ghost is.

1. THE SYSTEM SHALL show the Companion card (the ghost card, RoomCard in code) as a transparent glass card with the ghost standing
   on it, with no gradient and no per-pack room picture. The page backdrop and the rim are
   outside this spec.
2. THE SYSTEM SHALL light the page from a dark base with blurred blobs in the pack's page
   accent (its tier-0 accent, or #8a63d2 when no pack is loaded), at glow opacity 0.25, 0.40
   and 0.60 for tiers 0, 1 and 2. The palette is static per pack. The vignette (0.55), the
   pattern opacity (0.05) and the scrim (0.40) are fixed tokens and do not change with the tier.
3. WHEN the pack has a pattern THE SYSTEM SHALL overlay it at the fixed opacity of 5 percent
   at every tier.
4. WHEN the presentation tier rises to 2 while the page is open (the previous tier is known
   and lower) THE SYSTEM SHALL shake the ghost once, inside the no-preference motion block,
   with no page effect. It does not shake on load or reload. This is the tier 2 moment.
   The shake applies to an outer wrapper around the ghost. The scale stays on the inner
   element, so the two transforms do not clash.
5. WHEN the tier changes THE SYSTEM SHALL ease the glow and the ghost scale over 400 ms, as a
   transition on opacity (the blob layer) and on transform (the ghost), inside the
   no-preference motion block, and change them instantly otherwise. The custom properties
   --glow and --ghost-scale are not animated and are not registered with @property.

The optional per-tier "background" of a pack is not used in this spec.

**Check:** auto (a pure tierAtmosphere(tier) table test); manual (the tier 2 moment on video).

### R6: Playtime card
**User story:** As a player, I want today's play at a glance.

1. THE SYSTEM SHALL show today's minutes as the largest number, then the week, the
   continuous minutes and the line "Mood: <tier name>", with the tier name in a pill
   (.tier-badge) and no "Tier N" text, all minutes through floorMinutes.
2. WHEN no game is running THE SYSTEM SHALL show "idle" in place of the continuous minutes.
3. THE SYSTEM SHALL show the presentation tier here and the engine tier in Demo controls.

**Check:** auto (a pure idle and tier label helper); manual.

### R7: Library card
**User story:** As a player, I want to add games and start or stop them.

1. THE SYSTEM SHALL list active games only, one line per game: the game name and its
   minutes today on the left (no executable), and on the right Start when the game is not
   running or Stop when it is (one button whose label and action change, so keyboard focus
   stays on it), then Remove. The line does not wrap at a 340 px card, and a name that is
   cut shows in full in its title attribute.
   Removed games shall not appear in any readout. The list scrolls inside the card after
   about five rows (max height from the --list-max-height token, keyboard reachable).
2. THE SYSTEM SHALL label the second field "Process name". The labels (never wrapping) and
   the full-width fields sit in an aligned grid, with "Add game" on the right. The fields
   have the placeholders "Game name" and "game.exe", in --placeholder (at least 4.5 to 1 on
   the field fill); the labels stay.
3. WHEN adding a game succeeds THE SYSTEM SHALL clear the fields and any earlier errors.
4. WHEN adding fails THE SYSTEM SHALL show the errors under the form and add nothing.
5. THE SYSTEM SHALL let the user edit a game by pressing its name: the name in each row is a
   button (it looks like the name, underlines on hover and focus, has the accessible name
   "Edit <name>" and the full name as its title); the row's other buttons are Start or Stop
   (demo only) and Remove. WHEN the user presses a game name THE SYSTEM SHALL fill the form
   with the game's name and process name, show a heading "Edit game" in the form, replace "Add game" with "Cancel" and "Save"
   (Cancel to the left of Save), and move focus to the Name field. Cancel clears the form and
   leaves edit mode. Save validates like Add (errors are shown the same way), dispatches
   GameUpdated, clears the form and leaves edit mode. After Save or Cancel focus returns to the
   game's name button. Pressing another game's name while editing switches the edit to that
   game (the form is refilled and any errors are cleared). The game keeps its id, sessions
   and totals. A game removed during the edit ends the edit. After GameUpdated the process watcher is told again when the process
   name changed (a rename alone does not need it).
**Check:** auto (the form helpers, existing); manual (add, error, add again, remove).

### R8: Costume card
**User story:** As a player, I want to change the costume and see it change.

1. THE SYSTEM SHALL title the card "Wardrobe".
2. WHEN the card is open THE SYSTEM SHALL show only the loaded characters, as a vertical
   list, one button per pack with its name and its accent as the border (no ghost preview).
6. THE SYSTEM SHALL show the two-segment Mild / Intense control for the loaded modifiers in
   its own small glass card titled "Scare level", in column 3 under Notifications (and after
   Notifications, before Demo controls, in the single column), ordered gentle to strong
   (lowest ceiling first: Mild, then Intense). A click applies at once through the same
   nextActiveIds path as a character change. The chosen segment has a filled accent tint
   (the accent at --chosen-mix over the control fill) as well as its ring, with --text on it
   at least 4.5 to 1. aria-pressed and the focus rules are the same as before.
3. WHEN the user picks a character or a modifier THE SYSTEM SHALL dispatch
   ActivePacksChanged with the pair [characterId, modifierId] with no duplicates, built by the
   existing nextActiveIds in src/ui/forms.ts. There is no Save button.
4. THE SYSTEM SHALL mark the chosen cards with an outline and aria-pressed.
5. THE SYSTEM SHALL replace the two selects of the dev panel.

**Check:** auto (the existing nextActiveIds tests); manual (pick each modifier, reload,
still chosen).

### R9: Goals and notifications
**User story:** As a player, I want to set my limits and silence the ghost.

1. THE SYSTEM SHALL show three goal fields, labelled "Daily limit (min)", "Max continuous
   (min)" and "Break length (min)", holding the current goals (no separate summary
   line), in the same aligned grid as the Library form with "Save goals" on the right,
   validated by the existing parser, and clear any errors when a submit succeeds.
2. THE SYSTEM SHALL show two independent switches labelled "Enabled" (off stops the toasts)
   and "Mute sound" (on stops the sound), with no help lines, stacked one below the other.
   Every checkbox in the app sits in a .switch-label with the same gap (--switch-gap, 0.5rem)
   between the box and its text, and rows are separated by the same gap.
3. THE SYSTEM SHALL NOT show a notification frequency setting (future scope).
4. WHEN a goals save succeeds, or a Library edit is saved, THE SYSTEM SHALL show a small
   "Saved ✓" status next to the Save button (role="status", in the card text colour, which is
   at least 4.5 to 1 on the card). It is visible for about 2 seconds, then fades out over
   300 ms (the text stays until the fade ends) and is cleared; under prefers-reduced-motion it
   appears and is cleared at once. A new save during the wait or the fade shows it again for a
   full 2 seconds. Nothing shows for a failed validation. WHEN a game is added successfully
   (validation passed, GameAdded dispatched) the same note shows "Added ✓" with the same timing,
   and the new row is scrolled into view inside the list (block "nearest", never a smooth
   scroll). A failed add shows its errors and no note. WHEN a game is removed (GameRemoved
   dispatched) the same note shows "Removed <name>" (no check mark) with the same timing, and
   focus moves to the name button of the next row, else the previous row, else (the list is
   empty) the Name input, so focus never stays on the body. If the removed game was being
   edited, the edit ends first. The timing uses the injected scheduler.
5. (Soft delete, core-engine R1.6 and R1.7.) The "Removed <name>" note has an Undo button, a
   normal button reachable by Tab, next to the note. The note and the button stay for about
   5 seconds (other notes keep 2 seconds), then the note fades as before and the button
   goes with it. Undo dispatches GameRestored for that game, shows "Restored <name>" (no
   check mark, 2 seconds) and moves focus to the restored game's name button once its row
   is in the list. Any other note (Added, Saved) takes the Undo away. WHEN Add is pressed
   and the engine answers MATCHES_REMOVED (the game matches a removed game by process name
   or Steam app id and no active game does) nothing is added, no note shows, the form keeps
   its values, and a small inline prompt appears in the form under the buttons: "You
   removed <name> before." with Restore and Cancel (<name> is the removed game's name). The
   prompt is a role="status" region that is always in the page and takes no space while
   empty. Restore dispatches GameRestored with the form's name as the only edit, so no
   duplicate game is created, clears the form, shows "Restored <name>" and focuses the
   restored game's name button. Cancel closes the prompt, keeps the typed values and focuses
   the Name input. Typing in either field, or pressing a game name to edit it, closes the
   prompt. A restore the engine refuses (for example the game is already active) shows the
   engine's message in the form errors, keeps the typed form, and uses up the Undo and the
   prompt. The new elements add no colour (colour, border colour, radius, gap and padding come from
   existing tokens; the font size is the same 0.875rem as the note) and have no animation or transition of
   their own; the note fade is the one that already exists and stays instant under
   prefers-reduced-motion.
**Check:** manual (bad goal, good goal, errors gone; each switch; Remove then Undo; Add a removed game's process name, then Restore and Cancel).

### R10: Toast
**User story:** As a player, I want the reminder to look like it comes from the ghost.

1. THE SYSTEM SHALL show each reminder in a solid toast card (opaque, rounded corners, border,
   shadow) with the pack's accent for that tier on its border, the ghost's head and hat for
   that tier as an avatar, the tier name, the badge, the pack's line when there is one,
   and the buttons "I'm taking a break" and Dismiss. The tier name, the badge text and the
   line use --text. The accent is only for the border, the glow and the badge outline.
   ToastHost sets --toast-accent on the toast element from the pack's accent for that tier.
   The CSS uses var(--toast-accent) for the border and the badge outline, and the glow is a
   soft box-shadow built with color-mix(in srgb, var(--toast-accent) 40%, transparent). No
   css file holds a raw colour for it. The toast shows the presentation tier (already
   capped by the modifier through effectiveTier).
   The toast is where the tiers look different; the page palette does not change.
2. THE SYSTEM SHALL stack several toasts in issue order, with role status and aria-live
   polite on the toast host. From 900 px the host is fixed at the top right, 340 px wide,
   with the newest toast on top (column-reverse); below 900 px it stays at the bottom right.
   From 1100 px, the width that reserves --toast-space (every target, the desktop app too), the toast column starts with a heading "Whispers"
   (same style as a card title, --text), fixed at --toast-top (the top of the first card row), outside the
   live region, with --toast-heading-height reserved for it; the toasts stack below it and never cover it (from 1100 px).
   Only while there are no toasts, an empty line under the heading reads "Your ghost will whisper here
   when it's time for a break." in --text-dim. Below 1100 px there is no heading and no empty line, and from 900 to 1099 px the toasts keep their old top (--gap).
   On every target, from 1100 px, whenever in-page toasts show, the page content leaves --toast-space (360 px) free on the
   right so the toasts do not cover the cards.
3. WHEN the presentation tier falls after a break THE SYSTEM SHALL remove the reminder toasts
   of a higher tier, chosen by a pure staleToastIds function.
4. THE SYSTEM SHALL NOT animate the toast under prefers-reduced-motion.

**Check:** auto (staleToastIds table test); manual (reach tier 2, take a break, toasts clear).

### R11: Demo controls and Run demo
**User story:** As a visitor, I want to see the whole escalation in one click.

1. THE SYSTEM SHALL open Demo controls by default, with the fast-forward buttons,
   Run demo, Reset demo, the log, the engine tier and ignored count, and the background-tab note.
   The Run demo row and the fast-forward and Reset row are a --gap apart, and the buttons in a
   row are --gap apart; the rows may wrap at narrow widths.
   The engine tier, the ignored count and the note are their own block under the log, with a
   gap above, in smaller --text-dim text (at least 4.5 to 1 on the card).
   The log is its own scroll box (max height from the --log-max-height token, keyboard
   reachable, labelled), with the newest event at the top and no gaps between lines.
2. WHEN the page loads with an empty library THE SYSTEM SHALL add one demo game once,
   named "Demo game" with the executable (process name) "demodemo". The toast lines then
   read "Demo game". Run demo finds the game by the name "Demo game".
3. WHEN the user presses Run demo THE SYSTEM SHALL run these steps: stop and start the demo
   game, advance 90 minutes, wait 3 seconds, advance 30 minutes, wait 4 seconds. It uses
   only shell.advance and demo.startGame / demo.stopGame, and changes nothing in the engine.
4. WHILE the demo runs THE SYSTEM SHALL show "Step n of 3", and pressing the button again
   SHALL cancel the remaining steps.

**Check:** auto (a sequencer test with a fake scheduler: order, waits, cancel); manual.

### R12: Motion and accessibility
**User story:** As a player, I want it usable with a keyboard and without motion.

1. THE SYSTEM SHALL use motion only outside prefers-reduced-motion: a slow float at tier 0
   and a short ghost shake of 4 px on entering tier 2. The only
   tier-driven transitions are 400 ms, on opacity (the blob layer) and on transform (the
   ghost), inside the no-preference block. The one other transition is the 300 ms opacity fade
   of the "Saved ✓" note, also inside that block. --glow and --ghost-scale are not animated and
   are not registered with @property.
2. WHEN prefers-reduced-motion is set THE SYSTEM SHALL use no animation or transition.
   Under prefers-reduced-motion the costume swaps with no animation.
3. THE SYSTEM SHALL make every control reachable by keyboard, with a visible focus ring:
   a 2 px outline in --text with an offset (not the accent).
4. THE SYSTEM SHALL never use colour as the only cue for the tier. The non-colour cue is the
   tier name and badge text plus the ghost's eye state.

**Check:** manual (OS reduced-motion on and off; tab through the page).

### R13: Presentation
**User story:** As a judge or a recruiter, I want to understand the project from the repo.

1. THE SYSTEM SHALL ship a README with the name, the tagline, the live URL, a screenshot of
   each tier, how to run it, how it was built with Kiro, the licence and the known limits.
2. THE SYSTEM SHALL record every asset in docs/asset-licenses.md.
3. THE SYSTEM SHALL keep the screenshots in docs/screenshots, each under 500 KB.

**Check:** manual (read the README from a clean clone).

### R14: Stretch (only after R1 to R13 are checked on the live URL)
1. WHEN the costume changes THE SYSTEM SHALL play a 600 ms swirl of particles around the
   ghost. Under prefers-reduced-motion the costume swaps with no animation.
2. WHEN a session starts THE SYSTEM SHALL show a short info toast with the pack's tier0
   line, or "Session started: <game>" when there is none. It has no break button, it closes
   itself after 4 seconds, and the enabled and muted switches apply.
3. WHEN the tier falls after a break THE SYSTEM SHALL show the pack's welcomeBack line the same way.

**Check:** manual.
