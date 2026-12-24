# Expenses page: what the business costs each month (plan)

**Status (2026-12-24):** Phases 0 to 2 done. The tables are live and filled; the page isn't built yet. One check still
waits on Google's export table (Phase 2, step 0). Next: Phase 3. Handoff: `docs/expenses-plan_PHASE_2_HANDOFF.md`.
Branch `feat/expenses` (worktree `.claude/worktrees/expenses`), not pushed.

## Summary for Andrew

A new admin page, **Expenses**. It shows one total for the month, then what makes it up in three groups: Hightop
Challenge, your second business, and Shared.

- **Read automatically:** Vercel, Google, GitHub and OpenAI. Their charges change every month.
- **Fixed prices:** everything else. Entered once; you change one only when a price changes.
- **Never guesses:** if a service can't be read, its line says "Unavailable" and the total says "Incomplete".

**Already done:** Google now saves your billing data daily, and that history should include November.

**Needs you, once:** about five minutes in Phase 5, creating three keys and pasting them into Vercel. An agent opens
each page and tells you what to click. Google needs no key.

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
| 3 | The Expenses page and price editing | Sonnet 5.6 | medium | Well-specified screen on finished code |
| 4 | Code review | Opus 5.6 | high | Money and secrets; findings become remedial phases |
| 5 | Keys, release, check live totals | Opus 5.6 | medium | Production secrets, but few steps |
| 6 | After month end: compare December with the real bills, close | Sonnet 5.6 | medium | A checklist comparison; no design work |

Phases 1 to 5 are one batch: commit locally per phase, then one push, PR, CI run and merge in Phase 5. Phase 6 waits
until about 2027-01-05, when December's bills are final.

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
| `expense_fixed_costs` | `id`, `name`, `group_id`, `amount_cents` (null = not known), `cycle` (`monthly`, `yearly`), `starts_on` (always a 1st), `ends_on` (always a month's last day). A price change ends one row and starts another, so past months stay right |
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
ends. If the page isn't opened for a while, the next visit fills the gap. After any try, a service isn't asked again for
15 minutes.

| Service | Read from | Access | Traps |
|---|---|---|---|
| Vercel | `GET https://api.vercel.com/v1/billing/charges?teamId&from&to` (JSON lines, one per charge per day) | `VERCEL_BILLING_TOKEN` | Days start at midnight Los Angeles time. Use `BilledCost` (after credits). The seat has no project: Shared. It is also listed for days still to come, so skip any charge that starts after now. **A month is over 4 MB: read it line by line, never `JSON.parse` the whole reply.** A 503 has `Retry-After` |
| Google | BigQuery, dataset `billing_export` in the Hightop Google project, table `gcp_billing_export_v1_*` (exact name in `GCP_BILLING_TABLE`) | Vercel OIDC, no key | Net = `cost` + `credits`. Filter by `invoice.month`. Always limit by `_PARTITIONTIME`, from below only: rows can be loaded late. Tax comes as its own rows with no project |
| GitHub | `GET /users/{user}/settings/billing/usage?year&month` | `GITHUB_BILLING_TOKEN` | Use `netAmount`. The billing page counts Copilot AI credits as metered usage; confirm this endpoint does too in Phase 5. If not, add `/ai_credit/usage`, never both |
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

### Phase 5: keys, release, live check

1. **Andrew creates and pastes three keys.** The agent opens each page and never sees a value. All go in the Hightop
   Vercel project: Settings, Environment Variables, Production only, Sensitive.

| Name | Where | Choose |
|---|---|---|
| `VERCEL_BILLING_TOKEN` | https://vercel.com/account/tokens | His team, All Projects, 1 year |
| `OPENAI_ADMIN_KEY` | https://platform.openai.com/settings/organization/admin-keys | Read-only for usage, if offered |
| `GITHUB_BILLING_TOKEN` | https://github.com/settings/personal-access-tokens | Account permission **Plan: Read-only**, no repositories, 1 year |

2. Confirm the names with `vercel env ls production`. The five settings that aren't secret are already there (Phase 2
   handoff). Push, open one PR, wait for CI once, merge.
3. Open the page on production. Compare each line with that service's own billing page, same limits as Phase 1.
4. If a key is refused, that line shows Unavailable and the rest still work. Fix the key, not the check.
5. Record the key expiry dates in the handoff. Measure requests and page time.

### Phase 6: month-end check (about 2027-01-05)

1. Compare December with the real bills. Correct tax or grouping if a line is out by more than 1% or $0.50.
2. Confirm December becomes final and January starts.
3. Ask Andrew if anything on his card is missing from the page. Add it. Close the plan.

## Open questions for Andrew

None blocks Phases 1 to 4. A cost with no answer is seeded with no price and shows Unavailable.

| # | Question |
|---|---|
| Q1 | Business B: the domain price Andrew gave (private file) is high for a domain. Is it monthly or yearly, and is it really a server? He checks the registrar's account. |

Answered 2026-12-24: one CapCut plan cancelled, one kept; the Hetzner server deleted; the Google Workspace price found;
Business B is in heavy use, so keep all its services. Prices and end dates are in the private file.

## Standing rules

- A new automatic service = one reader in `lib/expenses/providers/` plus one `expense_sources` row.
- Missing data is unknown, never zero.
- No private names, ids or amounts in this repo.
- Providers are read only by the server, only through `refresh.ts`, never on a timer or a poll.
