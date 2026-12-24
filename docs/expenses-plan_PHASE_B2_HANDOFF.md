# Expenses, Phase B2 handoff (2026-12-24)

## For Andrew

Your costs from September 2025 to October 2026 are now in the database, and the page can go back that far. Every month's
total matches the figures collected from your bills. One price that was slightly wrong is corrected.

The page is still not live. That is the next phase.

**Needs you:**
- About five minutes for the three keys in Phase 5.
- The questions from the last phase, in the private findings file. They don't stop the release. Until you say when the
  second business's server started, every month from September 2025 to October 2026 says "Incomplete".

## For the next agent

### 1. Goal and scope
Do **Phase 5** in `docs/expenses-plan.md`: Andrew's three keys, the release, and the check against live billing pages.
First finish **Phase 2 step 0** (Google's export table). Don't release before it matches: November's Google figure closes
on its first read. Out of scope: Phase 6, and moving any `tracked_from` back (D16, D17).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed. Parent
  of this commit: `4b35609b`.
- **Live database, changed in this phase:** 34 rows added to `expense_fixed_costs` (now 50), 168 to `expense_actuals` (was
  empty), and one price corrected. 3 groups and 4 sources, unchanged. No migration or env var.
- `expense_actuals` has nothing from November 2026 on: no service has been read automatically yet.
- **Undo:** the state before is in `live-before-backfill-2026-12-24.json` in the private folder
  (`~/Library/Application Support/Hightop Challenge/expenses/`). Delete the `expense_fixed_costs` ids listed in
  `backfill.json`, delete `expense_actuals` rows with a month before 2026-11-01, and put back the one price.

### 3. Decisions
- The live price that may not be being paid was left alone. It changes only on Andrew's answer.
- Unknown prices were loaded as null, as B1 decided.
- The script refuses a month that the live database reads automatically, even if the file says otherwise.

### 4. Files
- `scripts/expenses-seed.cjs`: optional `actuals` list (`checkActuals`, `refuseTracked`, `keyOf`); sets `fetched_at`. Without
  `--update` it now inserts and skips rows that exist, so a row added meanwhile can't be overwritten.
- `lib/expenses/store.ts`: `loadMonth` also returns `firstActualMonth` (one more one-row query).
- `lib/expenses/summary.ts`: `earliestMonth(sources, firstActualMonth, now)`. `app/api/admin/expenses/route.ts` passes it.
- Tests: `scripts.expenses-seed`, `lib.expenses-summary`, `lib.expenses-refresh`, `api.admin.expenses`.

### 5. Facts and traps
- **Google's export table arrived on 2026-12-24 but is only part-filled.** At 12:40 New York time it held usage up to
  November 2. Google says past data can take up to 5 days. Releasing before November is complete would save a figure that is
  far too low and close the month. The table's name is the expected one, and it is partitioned by day.
- Some of Google's tax rows do name a project; the reader groups those with that project.
- To fill a price Andrew gives: once the page is live, open that month, tap the line and enter it. It fills the row and
  doesn't split it. Before then, change the live row by its id. The script never changes a fixed cost or a saved figure,
  so editing `backfill.json` alone does nothing now. Keep the file in step anyway, or its dry run shows a difference.
- The server's history row covers all 14 months. If it started later, change that row's Starts; if there was none, there is
  no delete on the page, so remove the row by its id.
- Never `--reread` a service for months before November 2026.
- Run the script from the worktree with `node --env-file=../../../.env.local`; never read that file.
- The repo is public: no prices, account ids or Business B's name, also not in the PR text.
- The main checkout has an older, untracked `docs/expenses-plan.md`. The worktree's copy is the current one.

### 6. Verified and not verified
- The 16 new tests failed before the change and pass now. `npm run test` (10,662 passed), `npm run test:expenses-sql`,
  `npm run lint` and `npx tsc --noEmit` pass.
- Read back from the live database with the app's own `summarizeMonth`: all 14 months match `backfill-findings.md`, per group
  and in total. November and December fixed totals moved only by the corrected price.
- The page's own `loadMonth` on live data gives September 2025 as the first month, in about 0.3 seconds from this Mac.
- Not verified: the page in a browser with the live history. Its arrows use `earliestMonth`, and Phase 5 step 5 checks it.

### 7. Waiting on Andrew
- The three keys (Phase 5 step 1), and the questions in `backfill-findings.md`.
- Nothing for Google: its table is filling by itself.

### 8. First steps, model and effort
**Opus 5.6 / medium.** Query the table for the newest `usage_end_time`, and for `invoice.month` `202611` with the query in
`lib/expenses/providers/google.ts`. When usage runs past November 30, compare the total with the private file (invoice and
AI Studio parts). If it hasn't filled by 2026-12-30, look at Google Cloud, Billing, Billing export; if November never
completes, see the end of step 1 in section 8 of `docs/expenses-plan_PHASE_2_HANDOFF.md`. The keys (Phase 5 step 1) don't
have to wait for this; the release does.
