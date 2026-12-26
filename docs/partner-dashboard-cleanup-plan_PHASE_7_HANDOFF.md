# Partner Dashboard cleanup, Phase 7 handoff (Alerts engine, 2026-12-25)

## For Andrew

The part of Alerts you can't see is built: the site can now record who won a game, who won a prize and which prizes were
redeemed, and hand that list to the bell. **Nothing on screen has changed, and nothing is live on the website yet.**

The database change is in production, so prize wins and redemptions at your partners' venues are being recorded from now on.
"Won Live Trivia" alerts start once this ships. When the bell appears it may already hold a few prize alerts.

**Good to know:** if a partner deletes a prize, "kate99 won Free Appetizer" disappears from their alerts. "Redeemed" alerts
stay. Nothing needs you.

## For the next agent: Phase 8, the bell (Sonnet 5.6 / medium)

**Goal and scope:** plan §"Phase 8": the bell replaces `HeaderStoreButton`, plus the Alerts sheet. Out of scope: payment
alerts, emails and the off switch (Phase 9).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`. Local commits for Phases 1 and 3–7; nothing pushed, no upstream. `node_modules` in the worktree is
a symlink to the main folder's. No env or Stripe change.

**Production database:** `supabase/migrations/20261226030418_partner_alerts.sql` was applied 2026-12-26 03:16 UTC.
Checked read-only through the site's API: the page, unread and sweep reads work, the anon key is denied all three, 0 alerts.
(For a few seconds after a push the API answers "not in the schema cache"; wait and retry.)
Undo (nothing else uses these): drop triggers `partner_alert_prize_won` (`challenge_cycle_winners`),
`partner_alert_prize_redeemed` (`challenge_campaign_redemptions`) and `partner_alert_forget_player` (`users`); functions
`partner_alert_on_prize_won`, `partner_alert_on_prize_redeemed`, `partner_alert_on_player_deleted`, `partner_alerts_page`,
`partner_alerts_unread`, `partner_alerts_mark_seen`; table `partner_alerts`; columns `venue_owners.alerts_seen_at` and
`alert_emails_enabled`.

**What the bell uses** (types in `lib/partnerAlerts/types.ts`, client-safe):
- `GET /api/owner/dashboard` → `unreadAlerts`, 0–100, across all the partner's venues. 0 if the count fails; absent when the
  partner has no venue.
- `GET /api/owner/alerts?before=` → `{ ok, alerts: PartnerAlert[], nextBefore }`, newest 50 first. Reading marks nothing seen.
- `POST /api/owner/alerts/seen { seenAt }` → send the newest alert's `createdAt` **unchanged**. Through a JS `Date` it loses
  its microseconds and that alert stays new. Skip the call when the list is empty.
- `winners` is a list: a tie names everyone; a game night has team names; a deleted player is already "Deleted player".
  `winnersLabel` in `lib/ownerHistoryDisplay.ts` joins names. `prize` is what was won ("Free Appetizer",
  "$20.00 gift card"), `game` is "Live Trivia". `venueName` is null when the partner has one venue.
- `kind` can also be `payment_failed` or `access_ending`. Nothing writes them until Phase 9; `winners` is empty for them and
  the API doesn't send an amount or date yet.

**Phase 7 files:**
- `lib/partnerAlerts/`: `read.ts` (list, count, seen), `contestSweep.ts` (which games get an alert), `contestSources.ts` (one
  source per competition), `cleanup.ts` (one year, from the daily `billing` cron), `types.ts`.
- `app/api/owner/alerts/route.ts`, `app/api/owner/alerts/seen/route.ts`, `app/api/owner/dashboard/route.ts`.
- `app/api/cron/resolve-live-trivia-winners/route.ts`: the sweep runs last; its answer gains `contestAlerts`.
- `lib/crowdSourced/server/nightResults.ts`: `listNightsEndedSince`.
- Tests: `partner-alerts-sql` (real PostgreSQL through PGlite, on the real award and redeem migrations),
  `lib.partner-alerts-contests`, `api.owner.alerts`; two cases each added to the cron and dashboard tests.

**Changes from the plan, and why:**
- **Squares, March Madness and game nights use the sweep**, not a call where each is settled. A call there runs once, so a
  failure would lose the alert; the sweep retries for 6 hours and adds nothing to the code that pays points. It reads those
  tables only while the game is switched on (and, for the seasonal two, near its season).
- **P14** means: the game's own prize went to a winner of that game. A halftime Squares prize won by someone else, or a
  weekly prize, leaves the game its own alert. If prizes failed in a run, the game waits up to an hour.
- **A corrected Squares score** changes the alert's winner.
- **Venues with no partner get no alerts.**
- **Prize text comes from the coupon.** A prize's own name is usually generic: production's are "Live Trivia Challenge".
- **Account deletion** blanks the winner's id in a contest alert, with a trigger on `users`.

**Facts and traps:**
- The worktree isn't linked to Supabase. Use `supabase … --remote=pkmxupsayzshvpirkaav`; a plain command targets a local
  database that doesn't exist.
- `tests/crowd-sourced-server-contract.test.ts` lets only `lib/crowdSourced/server/` name `crowd_sourced_*` tables, and
  `tests/prizes-wording-contract.test.ts` rejects "reward" inside a string, even a query alias.
- Deleting a prize deletes its winner rows, so its "won" alerts go too (as the plan's cascade says).
- If a partner changes a game's schedule within about 5 minutes of it ending, before the sweep runs, that game can miss its
  alert. Its prize is still paid.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree (the suite takes about 2 minutes and
already uses every core). Browser check: Phase 4 handoff.

**Verified:** `npm run test` 762 files / 10,976 tests passed (1 file, 13 tests skipped); lint and typecheck clean. Removing the error handling from the triggers makes the "never blocks a prize" tests fail.
**Not tried:** a real prize win, redemption or finished game reaching an alert in production.

**Cost:** as the plan estimated. The 5-minute job gains one read of the schedules a run (288 a day, 21 rows), and one more
each for game nights and a seasonal game while they're on. After a game, about two small reads a run for 6 hours, and
one totals call. The dashboard gains one count.

**First steps for Phase 8:** read plan §"Phase 8" and frames 1–2 of the Phase 1 mockups, then
`components/owner/OwnerAppBar.tsx` and `lib/ownerSheetParams.ts`.

**Open questions:** Phases 3–7 can still ship before the bell (Phase 6 handoff); Andrew hasn't chosen.
