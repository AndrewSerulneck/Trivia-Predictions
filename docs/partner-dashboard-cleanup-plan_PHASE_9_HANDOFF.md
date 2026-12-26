# Partner Dashboard cleanup, Phase 9 handoff (payment alerts and emails, 2026-12-25)

## For Andrew

Partners will now be told when a payment fails, and a week before their access ends or their next check is due. These, and
prize wins, are also emailed. New alerts within five minutes of each other arrive as one email. Account Settings has an
**Alert emails** switch, on by default. **None of this is on the website yet**, and no email has been sent.

The database part is in production. It does nothing until the site ships.

**One thing for you, before it ships:** see if Stripe already emails partners when a card fails, or they will get two. In
the Stripe Dashboard: Settings, then Billing, then Subscriptions and emails, "Send emails when card payments fail". I couldn't
look: Stripe was signed out. If it is on, choose which one to keep.

**Good to know:** your check-paying partner is paid through Jan 25, so they get "Payment due Jan 25." around Jan 19, if this
has shipped by then.

## For the next agent: Phase 10, code review (Opus 5.6 / high)

**Goal and scope:** plan table row 10: `/code-review high` on Phases 3–9 as one batch
(`git diff a8989756...HEAD`). Each verified finding becomes a remedial phase 10.x in the plan, as `CLAUDE.md` §"Code review
findings" says; doing them waits for Andrew's OK, except a security hole, data leak, wrong points or lost picks. Out of
scope: shipping (Phase 11).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from `origin/main`
`a8989756`. Local commits for Phases 1 and 3–9; nothing pushed, no upstream. `node_modules` is a symlink to the main folder's.
No env var or Stripe setting changed.

**Production database:** `supabase/migrations/20261226033500_partner_alert_emails.sql` applied 2026-12-26 UTC: function
`partner_alert_emails_claim()` and index `partner_alerts_to_email_idx`. Checked: the anon key is refused; the server's call
answers with no rows. `partner_alerts` had 0 rows. Undo: drop the function and the index.

**How it works:**
- `lib/partnerAlerts/paymentAlerts.ts`
  - `followInvoice`: called last in the Stripe webhook's invoice branch, only when `recordInvoice` recorded something (it now
    returns the bill's anchor venue, or null). Failed: one alert per invoice id. Paid: that alert is deleted. Never throws.
  - `recordEndingAccess`: in the daily `billing` cron, before the alert cleanup.
- `lib/partnerAlerts/alertEmails.ts` `sendPartnerAlertEmails`: last step of the 5-minute `resolve-live-trivia-winners` cron.
  It claims, reads each partner's alerts through `listPartnerAlerts` (so the email says exactly what the bell says), sends.
  The cron's answer gains `alertEmails: { partners, sent, failed }`; the billing cron's gains `accessEnding`.
- `lib/email/sendPartnerAlertEmail.ts`, `partnerAlertEmail.ts`; words in `PARTNER_ALERT_EMAIL` (`partnerEmailCopy.ts`).
  `npm run email:preview` writes `alert-prizes` and `alert-payment`.
- `PATCH /api/owner/account/alerts { on }`; `GET /api/owner/account` gains `alertEmails`.
- `components/owner/account/AccountSwitch.tsx`: the switch, now also used for Game sounds in `TvsPanel.tsx`.
- `PartnerAlert` gains `endsOn` and `byCheck`.
- Tests: `lib.partner-alerts-payments` (through the real webhook), `lib.partner-alert-emails`; cases added to
  `partner-alerts-sql`, `api.cron.resolve-live-trivia-winners`, `api.owner.account`, `app.owner-account`,
  `api.owner.alerts`, `components.owner-alerts`.

**Decisions made here, and why:**
- **No alert for invoices Stripe labels `subscription_create` or `subscription_update`.** The partner sees those fail on
  screen, and a declined "Add a venue" is voided, never paid, so its alert would stay for good.
- **A "failed" event asks Stripe what the invoice is now** (one read, only on failures), because Stripe can deliver it after
  the "paid". If Stripe can't answer, the alert is written.
- **An ending alert is taken back** at the next daily run if the partner resumed or the check came. So it can be wrong in the
  bell for up to a day.
- **No "Payment due" for a check bill of $0.**
- **Payment alerts sit on the bill's anchor venue**, so a partner with several venues sees that venue's name on them.
- **No amount is stored** in a payment alert (the plan mentioned one): nothing shows it, and `billing_invoices` has it.
- **A failed email is not retried.** "Never twice" won; the alert is still in the bell. Alerts over an hour old are never
  emailed, so shipping sends nothing about old wins.

**Facts and traps:**
- **Older bug, for Phase 10 to weigh:** the same late "failed" event makes `recordInvoice` overwrite a *paid* invoice as
  failed in `billing_invoices`, so Payment history could show it wrongly. From reading the code; not seen in production
  (all 12 of the newest invoices are "paid"). Left alone here.
- The daily billing cron runs at 09:00 UTC, so an "ending" email arrives around 4 or 5 AM Eastern.
- The email's "Turn off" link is `/owner/account?open=alerts`. `alerts` opens no row; having `open` is what brings a
  signed-out partner back to that page.
- Supabase commands in the worktree need `--remote=pkmxupsayzshvpirkaav`.
- For a scratchpad copy, anchor rsync's excludes (`/native`, not `native`), or `components/native` goes missing too.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. Browser check: Phase 4 handoff.

**Verified:** full suite 765 files / 11,027 tests passed (1 file, 13 tests skipped); lint and typecheck clean. Playwright Chromium at 390 and 320px with mocked APIs: the switch saves,
and goes back with a message when saving fails; no sideways overflow, no text under 12px. The Alerts sheet shows "Jan 25" with
the browser set to Honolulu time. Both emails looked at in a browser at 390px.
`recordEndingAccess` run against production as a dry run (reads only): nothing ending on Dec 26 or Jan 18, one on Jan 19.
**Not tried:** a real failed payment, a real email in a real inbox, a real phone or account.

**Cost:** the 5-minute cron gains one indexed update a run (288 a day) that normally matches nothing. After a win: one or two
reads and one email per partner. The daily cron gains two small reads. A paid invoice adds one delete.

**Open questions for Andrew:** the Stripe email setting above, and which Resend plan the account is on (the free one allows
3,000 emails a month; about 1 a month is expected today).

**First steps for Phase 10:** read the plan's Decisions table and this note, then run the review, looking hardest at
`app/api/webhooks/stripe/route.ts`, the two migrations and `lib/partnerAlerts/`.
