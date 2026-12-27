# Expenses, Phase 5 handoff: done (2026-12-24)

## Update, later on 2026-12-24: Google fills in by itself

**For Andrew:** nothing to do. Google shows "Unavailable" until all its November data has arrived, then fills in the next
time you open the page. December follows the same way.

**For the next agent** (Phase 6, about 2027-01-05, Sonnet 5.6 / medium; start with its step 0 in `docs/expenses-plan.md`):
- Branch `feat/expenses-google-auto`. Changed: `lib/expenses/providers/google.ts` (`days_in` in the query),
  `lib/expenses/months.ts` (`googleDaysNeeded`), `tests/lib.expenses-providers.test.ts`. No migration.
- A finished month needs all its days and the 5 after it; the current month, every day but the last 3. Otherwise the read
  fails with "Days missing", nothing is saved, and it is tried again when the page is opened (at most every 15 minutes).
- After the deploy, Google's `last_attempt_at` (2099, the old hold) is set back to null. The app then manages it.
- Verified: unit tests, and the real query with `bq`: November had 3 of 35 days, so it is refused. It scans under 1 MB
  now; an open month costs one free query per try.
- PR #122 merged and live 2026-12-24 (`0af4aa4e`); the hold was then removed. Verified live, signed in: the keyless sign-in
  works, Google was asked for both months, nothing was saved, and the line still says Unavailable.
- Not verified until its data arrives: that Google's November equals the bill. A figure that arrives whole is final at
  once, so Phase 6 step 0 compares it.
- Everything below is the state before this change. Where it says Google is on hold, or how to lift that, ignore it.

## For Andrew

The Expenses page is live in the admin. Google is on hold: its billing data so far only reaches November 3, so November
and December show Google as "Unavailable" and their totals as "Incomplete". All three keys work, and the Vercel, GitHub and
OpenAI figures match your bills. Left: turning Google on about December 29.

## For the next agent

### 1. Goal and scope
Finish **Phase 5** in `docs/expenses-plan.md`. Steps 1 to 6 are done for everything but Google. Left: Phase 2 step 0, then
lifting the Google hold and checking its line. Out of scope: Phase 6, and moving any `tracked_from` back (D16, D17).

### 2. Starting state
- PR #120 merged 2026-12-24 as `fdde0760`; the production deploy succeeded. Later docs commits are on `feat/expenses`
  (worktree `.claude/worktrees/expenses`), local only: they go in the next PR that touches the plan.
- **Live data change:** `expense_sources.last_attempt_at` for `google` was null and is now `2099-01-01T00:00:00Z`. The
  app reads a service only when its last attempt is over 15 minutes old, so Google is never read. Undo: set it to null.
- Vercel, GitHub and OpenAI were first read at 2026-12-24 19:11 UTC, with no errors. Their November figures are now final
  (`is_final`); December's update as the page is opened.
- Everything else in the database is as Phase B2 left it (`docs/expenses-plan_PHASE_B2_HANDOFF.md`, sections 2 and 5).
- Vercel Production env, added by Andrew on 2026-12-24, all type Secret: the three keys below. All eight names are there.

### 3. Decisions
- Andrew, 2026-12-24: put Google on hold and release today, rather than wait for its data.
- Google must not be read until its table has all of November and matches the bill: November closes on its first read (F7).
- Agents never handle key values (D4), and never enter the admin password.

### 4. Files
Only this note and the plan changed in Phase 5. No code.

### 5. Keys

| Name | Access | Expires |
|---|---|---|
| `VERCEL_BILLING_TOKEN` | His team, all projects | 2027-12-24 |
| `OPENAI_ADMIN_KEY` | Restricted: Usage API, read | Never |
| `GITHUB_BILLING_TOKEN` | Meant to be Plan: Read-only, no private repositories | About 2027-12-24; not seen by the agent, so confirm at github.com/settings/personal-access-tokens |

### 6. Verified and not verified
- Verified before merging: `npm run test`, `npm run test:expenses-sql`, `npm run lint`, `npx tsc --noEmit`, and CI on the PR.
- Verified live: the page opens at `play.hightopchallenge.com/admin/expenses` and refuses figures to a visitor who isn't
  signed in ("Unauthorized").
- Verified live, signed in: all three keys work. November: GitHub and OpenAI equal the reference bills to the cent, and
  Vercel is within $0.05. December so far: GitHub and OpenAI equal the services' own totals plus tax; Vercel is in line
  with its usage page (it was read a day later than the reference).
- GitHub's figure **does** include Copilot AI credits: December's use was all Copilot. Don't add `/ai_credit/usage`.
- All 16 months, September 2025 to December 2026, load, and the back arrow stops at September 2025. Only
  November and December 2026 should still say Incomplete (Google hold).
- **Live data change, 2026-12-24:** the last missing prices (April to June 2026) are now estimates at the usual price, at
  Andrew's request. Undo: the private `backfill-findings.md`.
- **Live data change, 2026-12-24:** Andrew set the price and start month of Business B's server, which had made every month
  to October 2026 Incomplete. Details and undo: the private `backfill-findings.md`. Don't re-ask.
- Measured: a month loads in 0.17 to 0.40 s and is under 2 KB. Opening the page makes 3 requests. The first read of the
  three services, two months each, took 6.0 s; saved figures show meanwhile.
- **Not verified:** Google's keyless access from production, and its line. Not measured: the size of Vercel's reply.

### 7. Waiting on
- Google, to finish filling the table. Past data can take up to 5 days, so by about 2026-12-29.
- Andrew: the questions in the private `backfill-findings.md`. They block nothing.

### 8. First steps, model and effort
**Opus 5.6 / medium.**

1. `bq` on this Mac is signed in. The table's name is in the private findings file:

```
bq --project_id=hightop-challenge query --use_legacy_sql=false --maximum_bytes_billed=1000000000 \
  "SELECT invoice.month, MAX(usage_end_time), MAX(export_time) FROM \`<table>\` WHERE _PARTITIONTIME >= '2026-10-25' GROUP BY 1"
```

2. When usage runs past November 30, run the query in `lib/expenses/providers/google.ts` for `202611` and compare it with
   the private file. If it matches, close the Expenses page, set Google's `last_attempt_at` to null, then open the page
   and check the line. No deploy is needed. It needs Andrew signed in to the admin in Chrome.
3. If the table hasn't filled by 2026-12-30, look at Google Cloud, Billing, Billing export, and the end of step 1 in
   section 8 of `docs/expenses-plan_PHASE_2_HANDOFF.md`.
