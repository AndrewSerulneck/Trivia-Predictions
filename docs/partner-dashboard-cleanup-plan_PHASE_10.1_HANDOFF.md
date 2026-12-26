# Partner Dashboard cleanup, Phase 10.1 handoff (alert fixes, 2026-12-25)

## For Andrew

Three of the six bugs from the code review are fixed:

1. If a Squares score is corrected, one win no longer shows as two alerts.
2. If a Squares winner deletes their account, the runner-up is no longer shown as the winner.
3. "Your access ends" is no longer emailed twice, or with the wrong day.

**Nothing is live yet.** No database change was needed.

**Needs you:**
- Your OK for the last two fixes: a paid invoice that could show as failed (10.2), and email buttons plus March Madness names
  (10.3). I recommend both before shipping.
- Sign in to Stripe so an agent can check whether it already emails partners when a card fails.

## For the next agent: Phase 10.2, a paid invoice stays paid (Opus 5.6 / high), once Andrew says yes

**Goal and scope:** plan §"Phase 10.2" (F6): `recordInvoice` in `app/api/webhooks/stripe/route.ts`, "failed" only. Then §10.3
(Sonnet 5.6 / medium); the two don't depend on each other. Out of scope: shipping (Phase 11).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from `origin/main`
`a8989756`. Local commits for Phases 1, 3–10 and 10.1 (the newest); nothing pushed, no upstream. `node_modules` is a symlink to
the main folder's. No migration, data, env, Stripe or production change in 10.1. The Phase 7 and 9 migrations were already in
production; their handoffs have the undo.

**Decisions:** Andrew asked for 10.1 only, so 10.2 and 10.3 still wait for his OK. A real re-grade after a Squares winner deleted
their account is not followed; the plan accepts that.

**Changed:**
- `lib/partnerAlerts/contestSweep.ts`: an existing Squares alert now waits for pending prizes like a new one, and `correct()`
  takes the game's `prizeWinners`. It deletes the alert when nobody won or the winner has the prize alert, and leaves it alone
  when the stored `winner_ids` contain `null`. Added beyond the plan: the prize check also runs when the winner is unchanged, so
  a prize that lands after the one-hour wait still leaves one alert.
- `lib/partnerAlerts/paymentAlerts.ts`: `recordEndingAccess` keys on `access_ending:<bill id>:<ISO instant>`; the venue's day is
  only in `details.ends_on`. Private `readTimezones` is one read that throws; it is skipped when no bill is ending.
- `lib/timezone.ts`: `DEFAULT_VENUE_TIMEZONE` is exported. `getVenueTimezone` is unchanged and still the only exported reader.
- `tests/lib.partner-alerts-contests.test.ts`, `tests/lib.partner-alerts-payments.test.ts`.

**Facts and traps:**
- If the timezone read fails, the billing cron logs `[PartnerAlerts] access-ending-threw`, that day's alerts are skipped, and the
  next day's run writes them.
- An admin void clears `squares_events.completed_at`; settling sets it again. So the one-hour wait restarts after a re-grade.
- The in-memory database in `tests/lib.partner-alerts-payments.test.ts` has no `update`: 10.2 needs it. The one in the contests
  test ignores filters.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. The full test run is slow: split it with
`npx vitest run --shard=1/3` (2/3, 3/3) at the same time.

**Verified:** the new and updated tests failed before the fixes (7 failures) and pass after; full tests, lint and typecheck green.
`recordEndingAccess({ dryRun: true })` also ran read-only against production with the clock at 2027-01-20: one bill ending (the
check partner), timezone read fine, nothing written.
**Untried:** a real Squares correction, a real ending bill, a real alert email.

**Cost:** one read a day for all ending bills' timezones, instead of one per bill. No other change.

**Open questions for Andrew:** OK for 10.2 and 10.3; the Stripe check (Settings, then Billing, then Subscriptions and emails,
"Send emails when card payments fail": look only, the choice is his).

**First steps:** read plan §"Phase 10.2", add `update` to that test database, write the failing test, then fix.
