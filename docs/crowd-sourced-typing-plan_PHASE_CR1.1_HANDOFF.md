# Crowd Sourced typing, CR1.1 handoff (2026-12-28)

**For Andrew:** leaving Crowd Sourced shrinks the game into its card again. It goes live with this merge; nothing needs you for it.

**For the next agent:** branch `fix/crowd-sourced-exit` from `origin/main` `f4a82efd` (PR #137), worktree `.claude/worktrees/cs-typing`. No database, env var or native change.
`runVenueGameReturnTransition` (`lib/venueGameTransition.ts`) now animates `[data-crowd-sourced-layer]` when there is one, and hides the empty wrapper
until it's done. While the layer is `inert` (the "away from the bar" cover is up) the wrapper is animated as before. Test:
`tests/lib.venue-game-return-transition.test.ts` (the first case failed before the fix).
Verified: in Chromium at 390 px, stepped to 0/150/300/500 ms, Crowd Sourced's first screen shrinks into the card position with nothing behind it, and Bingo's Back
is unchanged (the card position was made up; not tapped from a real Venue Home). `npm run crowd-sourced:iphone` 13 of 13; `npm run test` 11,846 passed, 13 skipped;
lint and typecheck clean. `crowd-sourced:screens` not rerun: no screen changed. Not checked: a real phone.
**Next:** Phase 4, Andrew's own game on his iPhone. No agent work is left in this plan.
