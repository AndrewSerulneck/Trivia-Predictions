# Expenses, Phase 1 handoff (2026-12-24)

## For Andrew

The sums work. For Vercel, Google, GitHub and OpenAI, the rule we'll use comes within 2 cents of your real bills.
Nothing is live yet. Google's daily billing data was only turned on today and hasn't arrived, so one check carries over
to Phase 2.

Also done: one CapCut plan cancelled, the Hetzner server deleted, and the Google Workspace price found.

**Needs you:** nothing for Phase 2.

## For the next agent

### 1. Goal and scope
Do **Phase 2** in `docs/expenses-plan.md`: four tables, the seed script, keyless Google access, and the readers and
calculation code. Out of scope: the page (Phase 3), the three keys (Phase 5), pushing or opening a PR.

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed.
- No app code, migration, database or Vercel change so far. This phase added docs and four test samples.
- Google Cloud: dataset `billing_export` exists (US). It was empty at the last check, less than an hour after the export
  was turned on. To undo the export: Google Cloud, Billing, Billing export, Disable.

### 3. Decisions
D1 to D14 are in the plan. New from Phase 1:
- `expense_sources` has a `taxed_services` column, because Vercel taxes its seat and not its usage.
- Business B is in heavy use. Never suggest cancelling its services.
- GitHub's extra login permission (`gh auth refresh -s user`) was not requested. It is only a one-off check, and Phase 5
  makes it with the real key.

### 4. Files
- `docs/expenses-plan.md`: "Rules proved in Phase 1" is the specification for the calculation code.
- `tests/fixtures/expenses/`: made-up samples for November 2030. Expected totals before tax:

| File | Expected |
|---|---|
| `vercel-charges.jsonl` | alpha 2.25, beta 1.1000004, unknown-project 0.30, no project (seat, taxed) 1.00. The first row is October in Los Angeles time and must be left out. The clocks change on November 3, so that day is 25 hours |
| `github-usage.json` | 4.50: example/alpha 3.00, no repository 1.50. The fully discounted row adds 0 |
| `openai-costs-pages.json` | 2.00 over two pages. One value is text, one is a number; one day is empty |
| `google-rows.json` | beta-app 53.004211, alpha-ai 20.00, no project 1.595789 (tax plus rounding). This is the query's output, not the raw table |

- Private, on Andrew's Mac: `~/Library/Application Support/Hightop Challenge/expenses/findings-2026-12-24.md`. Its
  **"Phase 1 results"** section overrides everything above it: read that for the seed. `raw/` has Vercel summaries.

### 5. Facts and traps
- **The repo is public.** No prices, tax rate, ids or Business B's name in any file or commit message.
- Vercel: `vercel api` (CLI 59.11.7) crashes on this reply because it is JSON lines. The Vercel connector's
  `list_billing_charges` works, but fails over 4 MB; split the range. Both only matter for checking by hand.
- Vercel: some projects belong to neither business and cost pennies. They go to `default_group`.
- OpenAI's costs endpoint and GitHub's endpoint have **not** been called. The samples follow their published formats.
- Google query, not yet run:

```sql
SELECT invoice.month AS invoice_month, project.id AS project_id, cost_type,
  CAST(SUM(CAST(cost AS NUMERIC))
     + SUM(IFNULL((SELECT SUM(CAST(c.amount AS NUMERIC)) FROM UNNEST(credits) c), 0)) AS STRING) AS net
FROM `<project>.billing_export.gcp_billing_export_v1_*`
WHERE invoice.month = @month                       -- 'YYYYMM'
  AND _PARTITIONTIME >= @month_start               -- a few days before the month
  AND _PARTITIONTIME < @month_end_plus_15_days
GROUP BY 1, 2, 3
```

  Check two things when it runs: that `_PARTITIONTIME` works with the wildcard table name (if not, use the full name),
  and that prepaid AI Studio use and its tax appear.

### 6. Verified and not verified
- Verified: Vercel for two billing cycles; Google's November invoice and AI Studio statement; GitHub's November payment;
  OpenAI's use against its credit page, and its credit purchases against the card charges.
- Not verified: Google through BigQuery (Phase 2 step 0); GitHub and OpenAI through their APIs (Phase 5).
- No app code changed, so tests, lint and typecheck were not run. The JSON samples parse.
- Commands: `npm run test`, `npm run lint`, `npx tsc --noEmit`.

### 7. Waiting on Andrew
Only Q1 in the plan (Business B's domain). It blocks nothing.

### 8. First steps
**Model / effort:** Opus 5.6 / high.
1. Read the plan, this note and the private file's "Phase 1 results".
2. Check for the Google table (step 0).
3. Write the calculation tests from the samples, then the code, then the migration.
