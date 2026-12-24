# Expenses, Phase 2 handoff (2026-12-24)

## For Andrew

The groundwork is in place. Your fixed prices are saved in the live database, the code that adds everything up is written
and tested, and Google will let the Hightop site read your billing data without a key. There is no page to open yet; that
is Phase 3. Players and partners see no change.

Google's daily billing data still hadn't arrived this morning. That is normal on the first day, and it will be checked
again.

**Needs you:** nothing for Phase 3.

## For the next agent

### 1. Goal and scope
Do **Phase 3** in `docs/expenses-plan.md`: the admin menu entry, `app/api/admin/expenses/route.ts` and
`components/admin/sections/ExpensesSection.tsx`, with price editing. Out of scope: new calculation rules, keys (Phase 5),
pushing or opening a PR.

Also do **Phase 2 step 0** if the table has arrived (section 8). It needs no code unless it finds a problem.

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed. The
  worktree has its own `node_modules`.
- **Database (production):** migration `20261224152634_expenses.sql` applied. Seeded: 3 groups, 4 sources, 16 fixed costs.
  `expense_actuals` is empty: nothing has been read yet. Undo: the drop line at the top of the migration.
- **Google Cloud** (project `hightop-challenge`): workload identity pool and provider, both named `vercel`; service account
  `expenses-reader`; APIs `iam`, `iamcredentials` and `sts` turned on. No key exists. Undo: delete the service account and
  the pool.
- **Vercel Production env, added:** `GCP_BILLING_TABLE`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_BILLING_SERVICE_ACCOUNT`,
  `VERCEL_BILLING_TEAM_ID`, `GITHUB_BILLING_USER`. None is secret. They take effect at the next deploy.

### 3. Decisions
D1 to D14 are in the plan. New here:
- **Fixed costs run in whole months.** The database refuses a `starts_on` that isn't a 1st or an `ends_on` that isn't a
  month's last day, so a price change can't count a month twice. The form should offer months, not days.
- **`tracked_from`** (2026-11-01 for all four) is the first month read. The page shouldn't go back past `earliestMonth()`.
- **`last_attempt_at`** lets one refresh at a time read a service, and spaces tries 15 minutes apart.
- **A missing key writes nothing.** Andrew's dev server uses the live database, so without the keys it must not record
  errors there.
- **Empty replies:** GitHub's empty list means $0. From the other three, an empty reply is a failed read.
- Google's old Gemini project is grouped under Hightop. Its tax rows carry no project, so they land in Shared.

### 4. Files

| File | What it has |
|---|---|
| `lib/expenses/types.ts` | Row types, `ExpenseReader` |
| `lib/expenses/months.ts` | `currentExpenseMonth`, `addMonths`, `firstDay`, `lastDay`, `isMonthFinal`. Months are `"YYYY-MM"` |
| `lib/expenses/summary.ts` | Pure. `summarizeMonth` (all the page shows), `planFixedCostChange`, `earliestMonth` |
| `lib/expenses/store.ts` | `expenseStore.loadMonth(month)` and the refresh's reads and writes |
| `lib/expenses/refresh.ts` | `refreshExpenses({ readers })`, `createReaders(oidcToken)` |
| `lib/expenses/http.ts` | Requests, one retry, `ExpenseReadError` (safe wording only) |
| `lib/expenses/providers/*.ts` | The four readers |
| `scripts/expenses-seed.cjs` | Seeds from the private file. Dry run unless `--apply`; `--update` also changes groups and sources |
| `tests/lib.expenses-*.test.ts`, `tests/scripts.expenses-seed.test.ts` | 67 tests |

How Phase 3 uses them:
- **Show:** `summarizeMonth(await expenseStore.loadMonth(month), month, new Date())`. In a line, `amountCents` null means
  "Unavailable", `readAt` is set only when the date should show, and `fixed` is the row to edit (null for automatic ones).
  `incomplete` on the month means the total says "Incomplete".
- **Refresh:** a second request, after the saved figures are on screen:
  `refreshExpenses({ readers: createReaders(request.headers.get("x-vercel-oidc-token")) })`, then load the month again. It
  can take over a minute the first time; the project's limit is 300 seconds.
- **Change a price:** `planFixedCostChange(row, change, fromMonth, crypto.randomUUID())` returns one or two rows. Save
  them in **one** `upsert`; two writes could count a cost twice. `store.ts` has no write for fixed costs yet: add it.
- Check `isExpenseMonth(month)` before using a month from the URL, and refuse a future one.

### 5. Facts and traps
- **The repo is public.** No prices, tax rate, ids or Business B's name in files or commit messages. The seed file is
  `~/Library/Application Support/Hightop Challenge/expenses/seed.json`.
- Vercel lists the seat for days still to come. The reader skips them, or the current month reads too high.
- Projects are matched by **name**. A renamed or new project falls into Shared until its source row is updated.
- One seeded cost has no price (Q1), so every month says Incomplete until Andrew answers.
- The Supabase CLI now targets a local database by default. Use `--remote=pkmxupsayzshvpirkaav`. This worktree isn't linked.
- After a migration, the database API can take about 15 seconds to see new tables.
- Agents can't read `.env.local`. Scripts run here with `node --env-file=../../../.env.local <script>`.
- Running the whole test suite in parallel with lint and typecheck overloads this Mac and makes slow tests time out.

### 6. Verified and not verified
- **Tests:** typecheck and lint pass. The full suite ran in three parts at once with lint and typecheck; 8 unrelated files
  hit time limits, and all 8 passed when rerun alone.
- **Database, on production:** a second seed run changed nothing; the browser key is refused on all four tables; the claim,
  save and load code worked, and its test row was removed.
- **Google:** the query gave the right sums on made-up rows. Google refused a forged token and a wrong issuer. The service
  account's only grants are running queries in the project and reading `billing_export`.
- **Not verified:** the real sign-in from Vercel (only a production deploy can do it: Phase 5); the query on the real table,
  including its `_PARTITIONTIME` limit; any reader against its live service (keys come in Phase 5).
- **Cost:** no scheduled job. At most 4 to 8 requests per refresh, twice a day.

### 7. Waiting on Andrew
Only Q1 in the plan. It blocks nothing.

### 8. First steps
**Model / effort:** Sonnet 5.6 / medium.
1. Look for the table: `bq ls --project_id=hightop-challenge billing_export`. It was empty on 2026-12-24 at about 10:30 New
   York time. When it is there, check that its name matches `GCP_BILLING_TABLE` (in the private file) and that it is
   partitioned by load day (`bq show`). Then run the query in `lib/expenses/providers/google.ts` for `202611` and compare
   with the private file, both the invoice and the AI Studio part. If it is still missing on 2026-12-26, look at Google
   Cloud, Billing, Billing export. If November never arrives, set Google's `tracked_from` to 2026-12-01.
2. Read `app/api/admin/llm-cost/route.ts`, its section component, and F1 in `docs/admin-simplification-plan.md`.
3. Build the route with its tests, then the page.
