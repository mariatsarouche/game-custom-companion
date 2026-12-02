VERDICT: PASS

Reviewed commit 5be4595 (branch pack-worlds). `SPEC=pack-worlds npm run verify`: typecheck exit=0, lint exit=0, tests exit=0 (72 files, 1053 tests passed).

- tokens.css:35-37 and tierContrast.test.ts:174-176: --rim-mix 33%, --rim-mix-top 68%, --rim-mix-bottom 12%. Control and field rim mixes unchanged. Rim 3:1 tests pass. The only CSS file touched is tokens.css (token values only).
- Width deviation is correct: glass.css:10 `.glass-card` has `border-width: 2px`; glass.css:538 and :556 `.toast` use `border: 2px solid var(--toast-accent)`, so the toast border is not affected by --rim-mix. Leaving 2px and reporting it is reasonable (1.5px would be thinner than the real 2px).
- staleToasts.ts:15-23 toastIdsToClear: null previous id is a first render (tier rule only); a changed id clears all; same id uses staleToastIds. App.tsx:61-66: ref is updated after the dismiss loop in the same effect, so ordering is right. StrictMode double effect (main.web.tsx:47): second run sees previous === current, so it only re-applies the tier rule and is idempotent. Deps [theme.tier, characterId, toasts] are complete. UI only: toasts.dismiss, no dispatch (also pinned by a source test).
- Minor, not a defect: if the character goes to null and later returns, the null-to-id step is treated like a first render and does not clear. resolveActive appears to always yield a character in practice, and null-to-X toasts would already have been cleared on the way to null.
- Specs: requirements.md:94-106 R17/R18 and ghost-ui-and-glass/tasks.md:271 note replaced; consistent with the code.
- Nothing changed in desktop/, extension/, RoomCard.tsx, CompanionCard.tsx, companionView.ts. No scroll-bar/.list-box/.log-box/.glass-card rule edits.
- Note: at the start of review the changes were uncommitted in the working tree; they were committed as 5be4595 during the review.
