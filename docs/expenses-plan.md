# Expenses page: what the business costs each month (plan)

**Status (2026-12-24):** Phases 0 to 5, B1 and B2 done; the page is **live** (PR #120). Google fills in by itself: the
page refuses its figure until every day is in (Google's table reached only November 3 on 2026-12-24). Left: Phase 6, about
2027-01-05, which also checks Google's November. Handoff: `docs/expenses-plan_PHASE_5_HANDOFF.md`.
**For the accountant:** A1 (Download button), A2 (receipts folder) and A3 (release) are done.
Handoff: `docs/expenses-plan_PHASE_A1_HANDOFF.md`. Worktree `.claude/worktrees/expenses`.

## Summary for Andrew

A new admin page, **Expenses**. It shows one total for the month, then what makes it up in three groups: Hightop
Challenge, your second business, and Shared.

- **Read automatically:** Vercel, Google, GitHub and OpenAI. Their charges change every month.
- **Fixed prices:** everything else. Entered once; you change one only when a price changes.
- **Never guesses:** if a service can't be read, its line says "Unavailable" and the total says "Incomplete".

**History:** the page will go back to September 2025, filled in from your bills, accounts and email receipts. A cost with
no record shows "Unavailable", never a guess.

**Already done:** Google now saves your billing data daily, and that history should include November.

**Your part is done:** the three keys were saved in Vercel on 2026-12-24. Google needs no key.

**Running cost:** a few cents a month at most.

## Private information: read first

**This repo is public.** Never put these in code, tests, docs, commits or PR text: prices, invoice amounts, account or
team ids, receipts, or the second business's name, domain, project or repo names. This plan calls it **Business B**.

- The real names, ids, prices and reference invoices are in
  `~/Library/Application Support/Hightop Challenge/expenses/findings-2026-12-24.md` (on Andrew's Mac only).
- At runtime they come from the database and Vercel env vars. Tests use made-up names and numbers.

## Phases

| Phase | What it does | Model | Effort | Why |
|---|---|---|---|---|
| 0 | Find what is paid for; turn on Google billing export | Opus 5.6 | high | **Done 2026-12-24** |
| 1 | Prove the numbers: read each service, match real invoices | Opus 5.6 | high | **Done 2026-12-24** |
| 2 | Database, keyless Google access, the calculation code | Opus 5.6 | high | **Done 2026-12-24**, except step 0 |
| 3 | The Expenses page and price editing | Sonnet 5.6 | medium | **Done 2026-12-24** |
| 4 | Code review | Opus 5.6 | high | **Done 2026-12-24**: eight findings |
| 4.1 | One cost can't be counted twice (F2) | Opus 5.6 | high | A migration on the live database. **Done 2026-12-24**, applied to production |
| 4.2 | Safe adding and editing (F1, F5, F6, F8) | Sonnet 5.6 | medium | Exact fixes and tests are given. **Done 2026-12-24** |
| 4.3 | Figures can be corrected after a month closes (F3, F4, F7) | Opus 5.6 | medium | Decides which money figures are kept for good, but small. **Done 2026-12-24** |
| B1 | Collect the history, September 2025 to October 2026 | Opus 5.6 | high | Money figures from many accounts; gaps need judgment. **Done 2026-12-24** |
| B2 | Let the page show older months; load the collected history | Opus 5.6 | high | Writes money data to the live database. **Done 2026-12-24** |
| 5 | Keys, release, check live totals | Opus 5.6 | medium | Production secrets, but few steps. **Done 2026-12-24**: Google fills in by itself once its data is whole; the rest checked live |
| B3 | Read the older months from the services | - | - | **Dropped 2026-12-24**: B1 found every one of these figures |
| A1 | Download a year as a spreadsheet for the accountant | Opus 5.6 | high | A migration, and money figures leaving the page. **Done 2026-12-24** |
| A2 | Put the year's receipts in a private folder on Andrew's Mac | Opus 5.6 | medium | Many accounts; each amount is matched to its bill. **Done 2026-12-24** |
| A3 | Release A1: migration, details, PR, live check | Opus 5.6 | medium | Writes to the live database; the order matters. **Done 2026-12-24** |
| 6 | After month end: compare December with the real bills, close | Sonnet 5.6 | medium | A checklist comparison; no design work |

Do them in the order listed. Phases 1 to 5, with B1 and B2, are one batch: commit locally per phase, then one push, PR,
CI run and merge in Phase 5. Phase 6 waits until about 2027-01-05, when December's bills are final.

## Decisions (do not re-ask)

| # | Decision | Source |
|---|---|---|
| D1 | Both businesses are tracked. Three groups with subtotals and one grand total: Hightop Challenge, Business B, Shared. Shared costs are never split. | Andrew, 2026-12-24 |
| D2 | GitHub is read automatically, because it changes. | Andrew, 2026-12-24 |
| D3 | Supabase is a fixed price. | Andrew, 2026-12-24 |
| D4 | Agents do everything they can. Andrew only creates and pastes the keys; agents never handle key values. | Andrew, 2026-12-24 + safety rules |
| D5 | The month is the calendar month: what that month cost, not what the card was charged in it. Vercel bills from the 23rd, so its invoice and the page can differ. | Plan default |
| D6 | Yearly costs are spread evenly over 12 months. | Plan default |
| D7 | Totals include sales tax. Which services need it added: "Rules proved in Phase 1". | Plan default |
| D8 | No scheduled job. Opening the page refreshes figures older than 12 hours. `vercel.json` is not touched. | Cost rule |
| D9 | Missing is unknown, never $0. A failed read keeps the last good figure and shows its date. | Plan default |
| D10 | LLM Cost stays as it is. It is our own estimate; the Expenses page uses OpenAI's real charge. | Plan default |
| D11 | Stripe fees are left out: they come out of partner payments. | Plan default |
| D12 | Desktop admin only; not added to the mobile menu. | Plan default |
| D13 | Copilot's automatic code review is off (GitHub, Settings, Copilot, Code review; turned off 2026-12-24). GitHub is still read automatically; expect it near $0 from January. | Andrew, 2026-12-24 |
| D14 | A fixed cost priced in another currency is stored in US dollars, as charged to the card. | Plan default |
| D15 | History goes back to September 2025, from Andrew's accounts and emails. | Andrew, 2026-12-24 (he said "September/October 2025"; the earlier one is the plan default) |
| D16 | Each service has one first automatic month (`tracked_from`). Months before it are entered by hand from bills and never read automatically. | Plan default |
| D17 | All history to October 2026 is loaded from `backfill.json`. `tracked_from` stays at 2026-11-01 for every service. | Plan default, from B1 |
| D18 | The accountant's spreadsheet is a CSV made from the Expenses data, one calendar year at a time. Yearly costs are shown once, in full, in the month paid (the page itself keeps D6). Estimates are marked. | Andrew, 2026-12-24 (asked for the export); format is the plan default |
| D19 | Receipts are kept on Andrew's Mac, never in this repo or the database. | Andrew, 2026-12-24 |

## The page

Admin menu: Operations, after LLM Cost. Label **Expenses**, id and slug `expenses`.

```
<  December 2026  >

$000.00                 so far

Hightop Challenge       $00.00
  Service               $00.00
  Service               Unavailable
[Business B]            $00.00
  Service               $00.00
Shared                  $00.00
  Service               $00.00

+ Add
```

- "So far" shows only for the current month. Fixed prices count in full from the 1st; the rest is use to date.
- Tapping a fixed line opens a small form: Name, Group, Price, Monthly or Yearly, Starts, Ends. Success: "Saved."
- If a figure is more than 48 hours old, its line shows the date it was read. No other notes, badges or charts.

## How it works

**Tables** (server only: RLS on, `service_role` grant in the same migration, nothing for `anon` or `authenticated`).
Amounts are whole cents.

| Table | Holds |
|---|---|
| `expense_groups` | `id` (`hightop`, `b`, `shared`), `label`, `sort`. Labels live here because the repo is public |
| `expense_fixed_costs` | `id`, `series_id` (shared by every row of one cost; two of them can't cover the same month), `name`, `group_id`, `amount_cents` (null = not known), `cycle` (`monthly`, `yearly`), `starts_on` (always a 1st), `ends_on` (always a month's last day). A price change ends one row and starts another, so past months stay right |
| `expense_sources` | One row per service read automatically: `provider`, `label`, `group_map` (jsonb: project or repo name to group), `default_group`, `tax_bps`, `taxed_services` (text[]; null = tax everything), `tracked_from` (first month to read), `last_attempt_at`, `last_ok_at`, `last_error` |
| `expense_actuals` | `provider`, `month`, `group_id`, `amount_cents`, `is_final`, `fetched_at`. Unique on provider, month, group |

**Code**
- `lib/expenses/providers/{vercel,google,github,openai}.ts`: each returns net cost per project or repo for one month.
- `lib/expenses/summary.ts`: pure functions for fixed costs, yearly spread, tax, grouping and rounding.
- `lib/expenses/refresh.ts`: refreshes stale figures. Each service runs separately, so one failure can't blank another.
- `lib/expenses/store.ts`: every database read and write. `months.ts`: month edges. `http.ts`: requests and safe errors.
- `app/api/admin/expenses/route.ts`: `requireAdminAuth`, as in `app/api/admin/llm-cost/route.ts`. GET returns a month;
  POST and PATCH save fixed costs.
- `components/admin/sections/ExpensesSection.tsx`.

**Refresh rule:** read every month that isn't final. A month becomes final on a good read at least 5 days after it
ends (Google: 15, as its rows can load late). An empty `last_attempt_at` means every open month is due at once. If the
page isn't opened for a while, the next visit fills the gap. After any try, a service isn't asked again for 15 minutes.

| Service | Read from | Access | Traps |
|---|---|---|---|
| Vercel | `GET https://api.vercel.com/v1/billing/charges?teamId&from&to` (JSON lines, one per charge per day) | `VERCEL_BILLING_TOKEN` | Days start at midnight Los Angeles time. Use `BilledCost` (after credits). The seat has no project: Shared. It is also listed for days still to come, so skip any charge that starts after now. **A month is over 4 MB: read it line by line, never `JSON.parse` the whole reply.** A 503 has `Retry-After` |
| Google | BigQuery, dataset `billing_export` in the Hightop Google project, table `gcp_billing_export_v1_*` (exact name in `GCP_BILLING_TABLE`) | Vercel OIDC, no key | Net = `cost` + `credits`. Filter by `invoice.month`. Always limit by `_PARTITIONTIME`, from below only: rows can be loaded late. Tax comes as its own rows with no project, just after the month ends. **A part-filled month looks like a cheap one**, so the reader counts the days with any use (`googleDaysNeeded` in `months.ts`): a finished month needs all its days and the 5 after it, the current month every day but the last 3. If not, the read fails with "Days missing". If every Google project ever goes quiet for a day, that day never counts and the line stays Unavailable: relax the rule then |
| GitHub | `GET /users/{user}/settings/billing/usage?year&month` | `GITHUB_BILLING_TOKEN` | Use `netAmount`. The billing page counts Copilot AI credits as metered usage; this endpoint does too (confirmed live 2026-12-24), so never add `/ai_credit/usage` |
| OpenAI | `GET https://api.openai.com/v1/organization/costs` (`bucket_width=1d`, `limit=31`) | `OPENAI_ADMIN_KEY` | UTC days. Follow `next_page`. `amount.value` may be text or a number. This is use, not card top-ups |

### Rules proved in Phase 1

Each was within 2 cents of the real bill. Rates and figures are in the private file.

| Service | Month's cost | Tax |
|---|---|---|
| Vercel | Sum `BilledCost` where `ChargePeriodStart` is in the Los Angeles month | Add it to the seat only: `taxed_services = {Pro}` (matched on `ServiceName`). Usage isn't taxed |
| Google | Sum net cost by `project.id`; rows with no project go to `default_group` | Add none (`tax_bps` 0). Any tax is already in the data as its own rows |
| GitHub | Sum `netAmount` | Add it to everything |
| OpenAI | Sum `amount.value` | Add it to everything. It is charged when credit is bought, so adding it to use matches over time |

- Add the parts at full precision and round once, per group.
- Vercel's included credit is used up first in each billing cycle, so usage reads $0 for some days after the 23rd. That
  is right, not missing data.
- Google bills two ways on one account: a monthly invoice, and prepaid AI Studio credit (Gemini, no longer used). The
  export should hold both. Matching only the invoice will look wrong in months that used Gemini.

**Cost estimate.** Each refresh is about 4 to 8 requests and a few database rows, at most twice a day. That is
under 500 requests a month, and doesn't grow with players. Vercel's reply is the only big one: about 4 to 5 MB for a
full month, so at most about 300 MB a month coming in. Each Google query scans about 10 MB, inside the free
monthly allowance. Measure in Phase 5.

## Phase details

### Phase 0: discovery (done 2026-12-24)

- Read the billing pages for GitHub, Supabase, Vercel, Google and ChatGPT, and receipts in Andrew's Gmail (his OK).
- Created BigQuery dataset `billing_export` (US, no expiry) and turned on **Standard usage cost** export. The console
  shows Enabled. The table can take hours to appear; past data up to 5 days.
- Nothing in the app, its database or Vercel changed. To undo: Google Cloud, Billing, Billing export, Disable.

### Phase 1: prove the numbers (done 2026-12-24, except Google's table)

Goal: a written rule per service that reproduces a real invoice. No app code, no production change.

1. Read the private findings file. Check the export table exists: `bq ls --project_id=<project> billing_export`.
2. Pull real data with this Mac's logins:
   - Vercel: the CLI or MCP. Google: `bq`.
   - GitHub: `gh` needs the `user` scope. Andrew approves `gh auth refresh -h github.com -s user` in the browser; skip it
     if he says no, and check GitHub in Phase 5 instead.
   - OpenAI: no key yet. Use figures from its dashboard.
3. Match: sum Vercel from Nov 23 to Dec 22 and compare with the Dec 23 invoice; Google's November total with its
   billing report; GitHub's November total with the Dec 13 payment. Aim for within 1% or $0.50. Explain any gap.
4. From the gaps, set each service's `tax_bps`. GitHub and OpenAI appear to report before tax.
5. Save raw samples in the private folder. Write made-up fixtures of the same shape for `tests/fixtures/expenses/`.

Done when: each rule is in the handoff with no private figures, and results are in the private folder.

Result: see "Rules proved in Phase 1". GitHub, OpenAI and Google were matched from their own billing pages, not their
APIs. Google's is Phase 2 step 0; the other two need the Phase 5 keys.

### Phase 2: database, Google access, calculation code (done 2026-12-24, except step 0)

0. Finish Phase 1's Google check: `bq ls --project_id=<project> billing_export`. When the table is there, run the query
   in the handoff for November and compare with the private file (invoice and AI Studio parts). If it is still missing a
   day after 2026-12-24, look at Google Cloud, Billing, Billing export. The other steps don't wait for this.
1. Migration from `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`: four tables, no names or prices in the SQL.
   `supabase migration list` and `supabase db push --dry-run` must show only this migration. Then apply it.
2. Seed from a private JSON file with `scripts/expenses-seed.cjs <path>` (the script is public, the file is not).
   Running it twice must change nothing.
3. Google access: a workload identity pool that trusts only this Vercel team, project and Production; a service account
   with BigQuery Job User on the project and Data Viewer on `billing_export` only. No key file. Put the non-secret
   settings in Vercel env. Guide: https://vercel.com/docs/oidc/gcp
4. Write the four readers, `summary.ts` and `refresh.ts`. Never log a key or a raw response.
5. Tests first: yearly spread adds up over 12 months; a price change mid-year; Los Angeles and UTC month edges;
   credits; tax; missing is not zero; one failure leaves the others; a final month isn't read again; an unknown project
   goes to `default_group`.

Done when: tests, lint and typecheck pass, and the migration and seed are checked on production by reading.

### Phase 3: the page

1. Add `expenses` to `components/admin/adminSectionMeta.ts` and `adminSectionComponents.tsx` (dynamic import). Update
   `tests/admin-nav-contract.test.ts`; Andrew asked for this page.
2. Build the route and section as drawn above. Show saved figures at once, refresh behind them, and ignore stale
   replies (the bug in `docs/admin-simplification-plan.md` F1).
3. Tests: 401 without admin sign-in; Unavailable makes the total Incomplete; editing a price leaves past months alone.
4. Check at desktop width with mocked data, from a scratch copy with no `.env.local`.

### Phase 4: code review

`/code-review high` over the batch. Also check: no key or private name in the diff, logs, errors or browser code; the
browser never calls a provider; every route needs an admin; Google access can read only the export. Findings become
phases 4.1 onward here.

**Done 2026-12-24.** The extra checks all passed. Eight findings, all introduced on this branch, none live. "Reproduced"
means a throwaway test showed the wrong result.

| # | Finding | Where | Severity | What goes wrong | Phase |
|---|---|---|---|---|---|
| F1 | A new price saved with a later Starts month rewrites the only row | `lib/expenses/summary.ts:73` | Important, reproduced | Every earlier month loses the cost, with no warning | 4.2 |
| F2 | Nothing stops the old and new rows of one cost from overlapping | `app/api/admin/expenses/route.ts:93` | Important, reproduced | After a price change, setting the old row's Ends to Never counts both prices | 4.1 |
| F3 | The OpenAI request isn't grouped by project | `lib/expenses/providers/openai.ts:23` | Minor, confirmed in OpenAI's docs | No effect today, because all OpenAI goes to one group. A project mapping would be ignored | 4.3 |
| F4 | A closed month never picks up a corrected tax rate or grouping | `lib/expenses/summary.ts:247` | Important, reproduced | November closes on its first read, before Phase 5 compares it with the bill | 4.3 |
| F5 | The out-of-date form check looks only at the end month | `app/api/admin/expenses/route.ts:85` | Important, reproduced | A rename from an old tab puts the old price back | 4.2 |
| F6 | Starts can be a future month | `components/admin/expenses/FixedCostForm.tsx:113` | Important, reproduced | It says "Saved." but the line can't be seen or edited until then, so it gets added twice | 4.2 |
| F7 | A Google month closes 5 days after it ends, even if only part of it has loaded | `lib/expenses/months.ts:6` | Important. Logic reproduced; whether Google loads that late is unverified | The missing part is never counted and nothing says Incomplete | 4.3 |
| F8 | Retrying Add after a lost reply adds the cost again | `app/api/admin/expenses/route.ts:62` | Important, reproduced | The cost counts twice, and there is no delete | 4.2 |

### Phase 4.1: one cost can't be counted twice (F2)

1. New migration, from `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`:
   - `expense_fixed_costs.series_id uuid`, `not null`. All rows of one cost share it. Existing rows with the same name in
     the same group are joined; every other row gets its own `id`. (Changed while building: one service already had two
     rows, and giving each its own `id` would have left that pair unprotected.)
   - An exclusion constraint: rows with the same `series_id` can't have overlapping
     `daterange(starts_on, ends_on, '[]')`. Make it `deferrable initially immediate`, so one upsert of two rows is checked
     at its end. It needs the `btree_gist` extension; no migration here uses it yet, so create it in the `extensions`
     schema if it is missing.
2. Add `series_id` to `ExpenseFixedCost`, `store.ts` and `scripts/expenses-seed.cjs`. A new cost uses its own id; a split
   in `planFixedCostChange` keeps the old row's. Add it to the private `seed.json`, by the same rule.
3. In PATCH, check the planned rows against the other rows in the series and answer 400 "Overlaps another price." The
   constraint is the backstop.
4. Tests that must fail first: change a price from December, then set the old row's Ends to Never while viewing November;
   it must be refused and December must keep only the new price. The same for moving the new row's Starts earlier.
5. Test the SQL locally with PGlite, as `scripts/test-*-sql.cjs` do. The constraint was tried there on 2026-12-24 and works
   (load `@electric-sql/pglite/dist/contrib/btree_gist.cjs`). Then follow "Database changes" in `CLAUDE.md`:
   nothing live uses these tables yet. A second seed run must change nothing.

### Phase 4.2: safe adding and editing (F1, F5, F6, F8)

1. **F1**, in `startsNewPrice` and `planFixedCostEdit`. When the price, cycle or group changed as well as Starts: a later
   Starts splits the row at that month, and an earlier one is refused with "Change the price or the start, not both." The
   form's "Applies from" line shows the month really used. Test: a cost running since January, given a new price and
   Starts December, must leave November unchanged.
2. **F5:** the form sends back every value it loaded, and PATCH answers 409 if any differs from the saved row. It
   replaces `loadedEndsMonth`. Test: change a price in the row's first month, then rename from the old form; expect 409
   and the new price kept.
3. **F6:** Starts can't be after the current month, in the form's list and in the route. Ends still can. Test: POST and
   PATCH with a future start answer 400.
4. **F8:** the form makes the id once, when it opens, and POST sends it. The route checks it is a uuid and inserts it,
   ignoring one that already exists; it must never overwrite a row. Test: the same POST twice leaves one row, and a POST
   with an existing cost's id changes nothing.

**Done 2026-12-24.** Two additions: a retried Add whose values were changed in between answers 409 "Already added.
Reload." instead of "Saved."; and a lost reply now shows "Couldn't save.", not the browser's own error. A new price with
Starts after the cost had already ended adds a row and leaves the gap empty.

### Phase 4.3: figures can be corrected after a month closes (F3, F4, F7)

1. **F4:** when `scripts/expenses-seed.cjs --apply --update` changes a source's `group_map`, `default_group`, `tax_bps` or
   `taxed_services`, it also sets `is_final` to false on that service's months from `tracked_from` on, and clears
   `last_attempt_at`. Add `--reread <provider>` to do the same without a rule change. Months before `tracked_from` are
   entered by hand: never touch them (D16). Test both sides.
2. **F7:** a Google month closes 15 days after it ends; the others stay at 5. Pass the provider to `isMonthFinal`. Test
   both. November is already past 15 days, so Google was put on hold until the missing-days check replaced the hold (2026-12-24).
3. **F3:** add `group_by=project_id` to the OpenAI request; assert it in the reader test. OpenAI returns project ids, not
   names, so a `group_map` entry for it must use ids. Say so in `types.ts`.

**Done 2026-12-24.** One addition: a month read in the last 12 hours was still skipped after being reopened, so an empty
`last_attempt_at` now makes every open month due at once. Usage: `scripts/expenses-seed.cjs <path> --reread <provider>
--apply`, with the Expenses page closed; then open the page.

### Phase B1: collect the history

Goal: what each service cost in each month from September 2025 to October 2026, with evidence. No code, no database.

What each source holds (checked 2026-12-24 unless noted):

| Service | How far back | How to get the rest |
|---|---|---|
| Vercel | The billing data has charges from 2025-11-22 to 2025-12-21 and from 2026-02-23. None for September, October or January. March to October 2026 not checked | Invoices, to confirm the empty months were really free |
| Google | The export starts at 2026-11-01 and will never go further back | Google Cloud, Billing, Reports, by project and month, plus the AI Studio statements |
| GitHub | Not stated for our endpoint; GitHub's similar ones say 24 months | Its receipts. Its usage page shows $0 for older months that were paid |
| OpenAI | No limit stated; not tested | Its credit history: nothing before November 2026 |
| Fixed prices | Receipts in Gmail and each service's own invoice page | Ask Andrew only about what is left |

1. Read the private findings file and `seed.json`.
2. Search Andrew's Gmail (he has OK'd it) for receipts, invoices, renewals, refunds and failed payments. Then open the
   billing pages above. **Look only:** never pay, cancel, change a plan or enter a password. If a site is signed out, ask
   Andrew to sign in.
3. Look for services that have since been cancelled. They won't be in `seed.json`.
4. Record each price with its first and last month. For a one-off purchase, both are the same month. For a yearly cost,
   use the renewal month, and include the one before September 2025 if it was still running.
5. Follow D5, D6, D7 and D14: the month a cost belongs to, not the day the card was charged; tax included; US dollars.
   Subtract refunds. A failed payment isn't a cost.
6. Save to the private folder, never the repo: `backfill-findings.md` (every figure and where it came from) and
   `backfill.json`, in the seed file's shape plus an `actuals` list. A fixed cost whose price can't be found gets a null
   price; an automatic service gets no row for that month. Zero needs evidence.
7. Check that current prices are really being paid. The private file notes a failed payment on a large one with no later
   receipt.

Done when: every service has a figure, a proven zero or "not found" for all 14 months, and Andrew has the short list of
what wasn't found.

**Done 2026-12-24.** Vercel, Google, GitHub and OpenAI have a figure or a proven zero for all 14 months. Five fixed costs
have months with no price found; they are null in `backfill.json`. The app's own `summarizeMonth` gives the same totals as
`backfill-findings.md`. Two live prices need attention: B2 step 5.

### Phase B2: show and load the history

1. `earliestMonth` uses only `tracked_from`. Make it the earlier of that and the first month in `expense_actuals` (one
   small query in `loadMonth`). Test first.
2. `scripts/expenses-seed.cjs`: accept an optional `actuals` list. Add missing rows only, always final, and refuse any
   month on or after that service's `tracked_from`, which would be overwritten.
3. **Fixed costs: add rows, don't change the ones already there.** Each history row ends by 2026-10-31, or at the month
   before the existing row starts, and shares that row's `series_id` (Phase 4.1). Undo is then to delete the ids in
   `backfill.json`.
   A null price whose answer has arrived since B1 is filled in `backfill.json` first.
4. `actuals` rows have `provider`, `month`, `group_id`, `amount_cents` and `is_final`; the script adds `fetched_at`. The key
   is provider, month and group together. Every month has a row for all three groups, zeros included: without one the
   page shows Unavailable. Refuse a file that leaves one out.
5. Two live prices, both in the private findings under "TELL ANDREW". One is slightly wrong: correct its row and
   `seed.json`, since the seed script never changes a fixed cost. The other may not be being paid: change it only on
   Andrew's answer.
6. Dry run, apply, run again: the second run must change nothing. Check on the live database, by reading, that each
   month's total matches `backfill-findings.md` and that November and December fixed totals moved only by step 5.

**Done 2026-12-24.** 34 fixed rows and 168 figures loaded; a second run changed nothing. All 14 months match the findings, by
group and in total. The slightly wrong live price is corrected, in the database and in `seed.json`; the unpaid one is
unchanged and waits on Andrew. The script checks each month against the live `tracked_from` as well as the file's.

### Phase B3: dropped (2026-12-24)

It would have read older months with Phase 5's keys. B1 found them all, and the services would do worse: GitHub now
reports $0 for older months that were paid, and one Vercel invoice charged no tax on the seat. Don't move `tracked_from`
back: a re-read would replace the figures loaded by hand.

### Phase 5: keys, release, live check

1. **Andrew creates and pastes three keys.** The agent opens each page and never sees a value. All go in the Hightop
   Vercel project: Settings, Environment Variables, Production only, Sensitive.

| Name | Where | Choose |
|---|---|---|
| `VERCEL_BILLING_TOKEN` | https://vercel.com/account/tokens | His team, All Projects, 1 year |
| `OPENAI_ADMIN_KEY` | https://platform.openai.com/settings/organization/admin-keys | Read-only for usage, if offered |
| `GITHUB_BILLING_TOKEN` | https://github.com/settings/personal-access-tokens | Account permission **Plan: Read-only**, no repositories, 1 year |

   Google was released on hold. Later on 2026-12-24 Andrew asked for it to fill in by itself: the reader now refuses a
   month with days missing, so there is no hold to lift.
2. Confirm the names with `vercel env ls production`. The five settings that aren't secret are already there (Phase 2
   handoff). Push, open one PR, wait for CI once, merge.
3. Open the page on production. Compare each line with that service's own billing page, same limits as Phase 1. If a rule
   was wrong, fix it and re-read closed months with `--reread` (Phase 4.3).
4. If a key is refused, that line shows Unavailable and the rest still work. Fix the key, not the check.
5. Page back to September 2025. Tell Andrew which months still say Incomplete, and why.
6. Record the key expiry dates in the handoff. Measure requests and page time.

### Phase A1: download a year (done 2026-12-24)

"Download 2026" on the Expenses page (the year follows the month on screen) saves `expenses-2026.csv`: a row per cost with
its business, what it's for, each month, the total and notes. Code: `lib/expenses/yearExport.ts`,
`app/api/admin/expenses/export/route.ts`. New fields: "What it's for" and "Estimate". It reads the database only, so it
costs nothing per use.

### Phase A2: receipts folder (done 2026-12-24)

Receipts for 2026 are on Andrew's Mac, by service, with a list of payments and a list of what's missing. The location and
gaps are in the private `backfill-findings.md`. Next year: repeat with that year's bills.

### Phase A3: release the download (done 2026-12-24)

The migration went first, because the new code reads the new columns; then the details, then the code.

### Phase 6: month-end check (about 2027-01-05)

0. Google's November: compare it with the reference in the private findings file (main account plus AI Studio). If it is
   out by more than $0.50, fix the rule and re-read with `--reread`. If it is still Unavailable, read `last_error` for
   `google` in `expense_sources`: "Days missing" means Google is still filling its table (look at Google Cloud, Billing,
   Billing export); anything else is a fault to fix.
1. Compare December with the real bills. Correct tax or grouping if a line is out by more than 1% or $0.50.
2. Confirm December becomes final and January starts.
3. Ask Andrew if anything on his card is missing from the page. Add it. Close the plan.

## Open questions for Andrew

None open.

Q1 (Business B's high domain price), answered 2026-12-24: the amount is right, it is monthly, and it pays for a server.
It is entered. The private file has the figure and the exchange rate used.

Answered 2026-12-24: one CapCut plan cancelled, one kept; the Hetzner server deleted; the Google Workspace price found;
Business B is in heavy use, so keep all its services. Prices and end dates are in the private file.

## Standing rules

- A new automatic service = one reader in `lib/expenses/providers/` plus one `expense_sources` row.
- Missing data is unknown, never zero.
- No private names, ids or amounts in this repo.
- Providers are read only by the server, only through `refresh.ts`, never on a timer or a poll.
