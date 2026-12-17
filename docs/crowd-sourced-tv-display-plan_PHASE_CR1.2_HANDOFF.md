# Crowd Sourced TV display — CR1.2 handoff ("Game sounds" only where it does something, done 2026-12-14)

**For Andrew:** partners now see the "Game sounds" switch on Venue Display only once Crowd Sourced is switched on, since
nothing else on the TV makes a sound. The switch's save now has real tests. Not live (local commit only); no database,
deploy or cost change; nothing needed from you.

**Changed:** `app/owner/display/page.tsx` (card wrapped in `isCrowdSourcedEnabled()`, build-time: turning the flag on
needs a redeploy); new `tests/app.owner-display-sound.test.ts` (flag off / on) and `tests/api.owner.venues-sound.test.ts`
(401, 400, 403, 500, 200 scoped to the venue; the route itself is unchanged); plan status.

**Verified:** the flag-off test failed before the fix. `npm run test` 710 files passed, 1 skipped (9,995 tests);
`npm run lint` and `npx tsc --noEmit` clean. Browser (mocked `/api/**`, no `.env.local`): no switch with the flag off,
one with it on.

**State:** worktree `.claude/worktrees/cs-tv-display`, branch `feat/crowd-sourced-tv-display`, one local commit on top of
CR1.1 (`a3ad0973`). Nothing pushed; no PR.

**Next: Ship** (Sonnet 5.5 / low), per the plan's phase table: one PR for Phases 0–7 and CR1.1–CR1.2, CI once, merge. No
migration left to apply. First step: merge current `main` into the branch (it has had TV remote control, PR #95, since),
then run the tests and push. The main checkout holds an untracked, stale copy of the plan: use the worktree's.

**For Phase 8 (rehearsal):** the public flag is off then, so the card won't show. Turn sound on with one update of the
hidden venue's `venues.screen_sound_enabled` to `true`, and record it and its undo (`false`) in Phase 8's handoff.
