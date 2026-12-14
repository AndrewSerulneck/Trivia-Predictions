# TV remote control: Phase 10 handoff (ship the website side)

## For Andrew

The website side of the TV remote control is shipping: the screen menu, Live Trivia reminders, Change venue, and the
nearby-venue list when a phone scans a TV's QR. The menu shows only on TVs running app 1.1.0 or newer. A TV nobody
touches behaves as before. The new Connect page (no sign-in) replaces the old one for everyone.

Left: try it on a real TV (Phase 11). Fire OS 1.1.1 still waits on Amazon approving 1.1.0.

## For the next agent

### 1. Next phase: 11, real-TV check (Andrew + Sonnet 5.5 / medium)

The checklist is in `docs/tv-remote-control-plan.md`, "Phase 11"; add it to
`docs/tv-display-physical-device-checklist.md` as a new section. Vega 1.1.0 is live; Fire OS 1.1.0 (vc5) was still "In
Review" on 2026-12-14. Out of scope: Phase 13's removals, new features.

### 2. State

- Branch `feat/tv-remote-control`, shipped by one PR into `main` (`gh pr list --state merged --limit 5`).
- No new migration at ship. `20261214133740_tv_pairing_nearby` was already applied; its three columns were read back
  from production on 2026-12-14 (`supabase migration list` timed out that day). No env var, cron or data change.
- `docs/crowd-sourced-tv-display-plan.md` is untracked in the main checkout and belongs to another plan: leave it.

### 3. Decisions

D1–D25 in the plan. No new ones.

### 4. Files

See the handoffs for Phases 3–9.4; this phase changed only this note and the plan.

### 5. Traps

- Branch `feat/crowd-sourced-tv-display` (worktree `.claude/worktrees/cs-tv-display`) is another plan's unshipped TV
  display work. It will have to merge `main` and may conflict in the venue-screen engine and client.
- Fire OS 1.1.1: see `docs/tv-remote-control-plan_PHASE_9.5_HANDOFF.md`.

### 6. Verified

Before the push: `npm run test` (707 files / 10,074 tests pass, 1 file / 13 tests skipped), `npm run lint`,
`npx tsc --noEmit`. Not verified: anything on a real TV stick.

### 7. Waiting on Andrew

The real-TV check; tell an agent when Fire OS 1.1.0 is approved.

### 8. First steps

Check the store status of Fire OS 1.1.0, then walk the Phase 11 checklist with Andrew. Phase 12 (cost compare, Haiku
5.5 / low) is due 2026-12-21 against the baseline in the Phase 4 handoff. Phase 13 (Sonnet 5.5 / medium) can start
2026-12-15.
