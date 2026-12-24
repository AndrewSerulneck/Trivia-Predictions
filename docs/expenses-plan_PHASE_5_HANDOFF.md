# Expenses, Phase 5 handoff: part-way (2026-12-24)

## For Andrew

The Expenses page is live in the admin. Google is on hold: its billing data so far only reaches November 3, so November
and December show Google as "Unavailable" and their totals as "Incomplete". Left: checking the live figures against your
bills, which needs you signed in to the admin, and turning Google on about December 29.

## For the next agent

### 1. Goal and scope
Finish **Phase 5** in `docs/expenses-plan.md`. Steps 1 and 2 (keys, release) are done. Left: steps 3 to 6 (live check),
then Phase 2 step 0 and lifting the Google hold. Out of scope: Phase 6, and moving any `tracked_from` back (D16, D17).

### 2. Starting state
- PR #120 merged 2026-12-24 as `fdde0760`; the production deploy succeeded. Later docs commits are on `feat/expenses`
  (worktree `.claude/worktrees/expenses`), local only: they go in the next PR that touches the plan.
- **Live data change:** `expense_sources.last_attempt_at` for `google` was null and is now `2099-01-01T00:00:00Z`. The
  app reads a service only when its last attempt is over 15 minutes old, so Google is never read. Undo: set it to null.
- The other three services had not been read yet, and no figures were saved for November 2026 on, when this was written.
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
- **Not verified: that any key works, or any live figure.** The first read happens when a signed-in admin opens the page.
- Not measured: requests and page time.

### 7. Waiting on
- Andrew: sign in at `play.hightopchallenge.com/admin` in Chrome, for the live check.
- Google, to finish filling the table. Past data can take up to 5 days, so by about 2026-12-29.
- Andrew: the questions in the private `backfill-findings.md`. They block nothing.

### 8. First steps, model and effort
**Opus 5.6 / medium.**

1. Live check: plan Phase 5, steps 3 to 6. The expected figures are in the private `findings-2026-12-24.md`. Confirm that
   GitHub's figure includes Copilot AI credits.
2. Google: `bq` on this Mac is signed in. The table's name is in the private findings file:

```
bq --project_id=hightop-challenge query --use_legacy_sql=false --maximum_bytes_billed=1000000000 \
  "SELECT invoice.month, MAX(usage_end_time), MAX(export_time) FROM \`<table>\` WHERE _PARTITIONTIME >= '2026-10-25' GROUP BY 1"
```

3. When usage runs past November 30, run the query in `lib/expenses/providers/google.ts` for `202611` and compare it with
   the private file. If it matches, close the Expenses page, set Google's `last_attempt_at` to null, then open the page
   and check the line. No deploy is needed.
4. If the table hasn't filled by 2026-12-30, look at Google Cloud, Billing, Billing export, and the end of step 1 in
   section 8 of `docs/expenses-plan_PHASE_2_HANDOFF.md`.
