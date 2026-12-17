# TV remote control: Phase 13 handoff (remove the old phone connect path)

## For Andrew

The old "connect from a signed-in phone" route is deleted. Nothing called it: Vercel's logs (24 hours is the most this
plan keeps) show no requests, and the new Connect page replaced it three days ago. Not pushed yet; it ships with the next
website batch.

## For the next agent

- Branch `feat/tv-remove-old-connect` (cut from `feat/tv-remote-control`; carries the unpushed Phase 11 docs commit). Not pushed.
- Deleted: `app/api/owner/tv-app/connect/route.ts`, `claimTvPairing` (`lib/tvConnect.ts`), `tvConnectOwner` rate limit
  (`lib/rateLimit.ts`), `TvConnectResult` (`lib/tvConnectShared.ts`), and their tests (`tests/api.tv-app.test.ts`,
  `tests/lib.tvConnect.test.ts` claim cases replaced by a status test).
- Kept on purpose: `tv_device_pairings.venue_id` / `claimed_at` columns, the status route's "connected" branch, and the
  cleanup's claimed-row grace. No migration.
- Verified: `npm run test` (707 files pass, 10,062 tests), `npm run lint`, `npx tsc --noEmit` (after `npx next typegen`).
- Unverified: log history before the last 24 hours (Pro retention).
- Next: Phase 12, cost compare (Haiku 5.5 / low), due 2026-12-21 against the Phase 4 baseline. Ship this branch with the next website batch.
