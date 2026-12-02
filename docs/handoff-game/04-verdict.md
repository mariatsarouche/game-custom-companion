VERDICT: PASS

# Task 4 verdict: overlay controller, keys and focus

Verifier: independent, read-only apart from this file. Temporary mutations of `src/ui/game/overlayController.ts` were all restored; `cmp` against `/projects/sandbox/.tools/v4.orig` printed "identical" after the last run.

## 1. Repo state and verify (raw)

Before:
```
?? src/ui/game/overlayController.test.ts
?? src/ui/game/overlayController.ts
```
`git diff --stat`: empty (no tracked file changed).

`SPEC=stretch-game npm run verify`:
```
== typecheck ==
exit=0
== lint ==
exit=0
== tests ==
 Test Files  77 passed (77)
      Tests  1086 passed (1086)
exit=0
```
Matches the builder's 77 / 1086 (baseline 76 / 1067, +1 file, +19 tests). Only the two expected new files exist. Tasks are all still unticked.

## 2. Criteria table

Test names are from `src/ui/game/overlayController.test.ts` (line numbers as seen this turn).

| Requirement | Covering test (line) | Result |
|---|---|---|
| T4: `open` focuses panel once, subscribes | "open focuses the panel once and subscribes once" (90): log is one `focus:panel`, 1 listener after two `open()` | covered |
| T4: `close` unsubscribes, focuses returnTo, onClose once, direct route | "close focuses the play button, calls onClose once and unsubscribes" (99), also calls close twice | covered |
| T4: Escape route | "Escape closes: focus returns..." (109), two Escapes | covered |
| T4: Escape while closed does nothing | "Escape while closed does nothing, and Escape plus close calls onClose once" (118): log `[]` before open | covered, but see mutation (e) (the test passes because no listener exists, not because of the guard) |
| T4: second Escape after close does nothing | 109 (second `press('Escape')`, log exact) | covered |
| T4: returnTo null does not throw | "close with no play button..." (128) | covered |
| T4: nextFocusIndex counts 0,1,2,5 both directions, every index | 46 (1,2,5, all indices), 61 (0 and 1) | covered |
| T4: from none focused, wrap both ends | 55 (-1 forward and back, out-of-range 9), 46, 145 (wrap first to last), 135 (last to first) | covered |
| T4: keyAction Space/ArrowUp non-button, button, Enter/Tab/letters none | 69, 76, 81 | covered |
| T4: preventDefault for jump and for Tab that moves focus; not for others, not for no-op Escape | 169 (jump prevented), 135 (Tab prevented), 177 (button Space not prevented), 185 (Enter, a, ArrowDown not prevented). No test asserts Escape's `prevented` | partly: Escape's preventDefault is not asserted either way (the controller never calls it for Escape, so no gap in behaviour) |
| G2.3 focus into panel on open | 90 | covered |
| G2.4 focus back on every close route | Escape (109), direct close (99). The "unmount" route is the same `close()` call, so it is the direct route | covered |
| G2.5 Escape closes while open, nothing while closed | 109, 118 | covered |
| G2.6 Tab/Shift+Tab stay in panel, wrap both ways | 135, 145, 155, 162, plus pure tests | covered |
| G2.8 (keys: Space/ArrowUp jump, button Space activates, page does not scroll) | 69, 76, 169, 177 | covered |

## 3. Grep

`grep -nE 'window|document|Date|any|HTMLElement' src/ui/game/overlayController.ts` printed nothing (exit 1). The file has no DOM, clock or `any`.

## 4. Mutation table

Each run: `npx vitest run src/ui/game/overlayController.test.ts` only, file restored and `cmp` confirmed after each. The vitest summaries printed no "skipped" field, so 0 skipped in every run. Total tests per run: 19.

| | Mutation | Failed | Skipped | Failing tests | Outcome |
|---|---|---|---|---|---|
| a | `(current + 1) % count` -> `current + 1` | 3 | 0 | wraps forward/backward; one control; Tab moves focus | killed |
| b | `(current - 1 + count) % count` -> `(current - 1) % count` | 3 | 0 | wraps; one control; Shift+Tab wraps | killed |
| c | swap shift ternary branches | 3 | 0 | wraps; Tab moves; Shift+Tab | killed |
| d | remove `options.returnTo()?.focus();` | 2 | 0 | close focuses play button; Escape closes | killed |
| e | remove `if (!opened) return;` in `onKey` | 0 | 0 | none (19 passed) | survives, equivalent under the contract (see below) |
| f | `'activate' : 'jump'` -> `'jump'` | 2 | 0 | keyAction on a button; Space on focused button | killed |
| g | remove `unsubscribe();` | 1 | 0 | close focuses play button... and unsubscribes (listener count 1) | killed |
| h | remove `if (!opened) return;` in `close` | 2 | 0 | close test (log has extra entries); Escape plus close (`closed` twice) | killed |
| i | remove `event.preventDefault();` before `onJump` | 1 | 0 | Space and ArrowUp jump and are prevented | killed |
| j | `focusPanel()` -> `void 0` | 1 | 0 | Tab with no controls keeps focus on the panel | killed |

Raw failure lines (e.g. a): `AssertionError: count 1 forward from 0: expected 1 to be +0`; (g): `AssertionError: expected 1 to be +0`; (h): `expected [ 'closed', 'closed' ] to have a length of 1 but got 2`.

Mutation (e) analysis: confirmed equivalent against the stated contract. After `close()` the guard in `close` stops any second `onClose`/focus, and the listener is removed, so `onKey` with `opened === false` can only run if the key source keeps delivering after unsubscribe. In that case Escape reaches `close()` (guarded, no-op), but Tab and Space would still `preventDefault`/`onJump` on a closed overlay. So it is equivalent only when the key source honours unsubscribe, which `document.removeEventListener` does. It is defence in depth that no test covers. The task's mutation "Escape handled while closed" therefore does not strictly fail any test; this is the builder's reported equivalent mutant, and I agree with that classification. A cheap extra test with a key source whose unsubscribe is a no-op would kill it (see weaknesses).

## 5. Test quality and weaknesses

No tautologies found. The loop test (lines 49 and 50) restates the implementation formula, but the mutations a, b and c show it detects errors, and there are literal-value tests elsewhere (56-65, 142, 152).

Gaps (none blocks the spec's listed behaviour):
1. Mutation (e) survives: no test uses a key source that keeps delivering after unsubscribe, so the `onKey` guard is untested.
2. `focusedIndex` out of range and a shrinking `focusables()` list are tested only for the pure function (line 58). Through the controller, if `targets[index]` is undefined the code calls `preventDefault` and then `?.focus()` does nothing, so Tab is swallowed with no focus move. Not tested.
3. Modifier keys are not tested and the controller ignores them: Ctrl+Tab, Alt+Tab-like combinations and Ctrl+Space are treated as plain Tab and Space (`KeyLike` has no ctrl/alt/meta). Escape with a modifier also closes. Probably acceptable, but unspecified.
4. Key repeat: holding Space or ArrowUp calls `onJump` on every repeat event. `KeyLike` has no `repeat` field. The component or the pure game rules must tolerate this.
5. Tab through the controller is tested with 0 and 3 controls only. Count 1 and 5 are covered only by `nextFocusIndex`. The "Tab from the panel itself" case with Shift is also pure-only.
6. Escape never asserts `prevented`. The bullet "not for Escape handling that is a no-op" is true by construction but not asserted.
7. "Enter on a button is left to the browser" is covered (Enter not prevented, line 185) only with `targetKind: 'other'`.

Things a React component can still get wrong, expected by the spec and not testable in this unit:
- The `keys` adapter must set `targetKind` correctly (button vs other, including the Close button and `Play again`) and map `shiftKey`. A wrong mapping makes Space on Close jump instead of activate.
- `focusedIndex()` and `focusables()` must reflect the real DOM order and exclude toast buttons (G2.6); the controller trusts them.
- `returnTo` must read a live ref to the "Play a game" button (null after unmount is handled).
- Unmount must route through `close()` once; `onClose` then must not set state after unmount.
- Focus on game over (`Play again`) and refocusing the panel container on a new round are component logic, not in the controller.
- The document listener must be on `document` and keydown (not keyup), and the panel needs `tabIndex={-1}` for `focusPanel()`.
- `open()` while `isOpen()` is a no-op, so the component must close before reopening if it needs a fresh focus call.

## 6. Final state (raw)

```
?? src/ui/game/overlayController.test.ts
?? src/ui/game/overlayController.ts
```
`git diff --stat`: empty. `cmp` of the restored file: identical.

`npx vitest run src/ui/game`:
```
 Test Files  6 passed (6)
      Tests  76 passed (76)
```
No failures, no skipped tests, no mutation left in place.

## REDO list

None. Optional follow-ups for the builder (not required to pass): add a test with a no-op `unsubscribe` key source to kill mutation (e); add a controller-level test for a shrunken `focusables()` list.
