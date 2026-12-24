# Expenses, Phases A1 and A2: handoff (2026-12-24)

## Summary for Andrew

The Expenses page has a **Download 2026** button that makes a spreadsheet for your accountant. It is built and tested but
**not live yet**: the database needs three new fields first. Your 2026 receipts are in a private folder on your Mac.

## For the next agent

### Next phase: A3, release the download (Opus 5.6 / medium)

Out of scope: Google's hold (Phase 5) and the December check (Phase 6). In this order:

1. From the worktree: `supabase migration list --remote=pkmxupsayzshvpirkaav`, then `supabase db push --dry-run` with the
   same option. Only `20261224213000_expenses_accountant.sql` may be listed. Then `supabase db push`.
2. Run `accountant-details.cjs` from the private folder (command below): `preview`, read it, then `apply`. It fills "What
   it's for", marks estimates and corrects two CapCut rows. It saves the state before and won't run twice.
3. Push the branch, open one PR, wait for CI once, merge.
4. On the live page: open Expenses, check the total for a month is unchanged except the one corrected price, download 2026
   and compare it with the preview. Update this note, the plan's status and the phase table.

### Starting state

- Branch `feat/expenses-download`, worktree `.claude/worktrees/expenses`. Not pushed, no PR. It also carries four earlier
  docs commits from `feat/expenses` that were never pushed.
- The migration is **not applied**. It only adds columns with defaults, so it is safe with the code that is live now. The
  reverse is not: this code fails without it.
- Undo: `alter table public.expense_fixed_costs drop column purpose, drop column is_estimate;`
  `alter table public.expense_sources drop column purpose;` (put the old code back first).

### Decisions

- CSV, no new dependency; it opens in Excel, Numbers and Google Sheets.
- Yearly costs appear once, in full, in the month paid (plan D18). The page still spreads them (D6), so a month's total
  can differ between the two.
- Unknown is "Unavailable" and the row and totals say "Incomplete", never 0 (D9).
- Andrew said two costs that had looked unpaid were handled separately: they stay in the totals; don't ask again.

### Files

- `lib/expenses/yearExport.ts`: `yearCsv(data, year, now)`. Rows are joined by `series_id`. Cells that could run as a
  formula are made safe.
- `app/api/admin/expenses/export/route.ts`: `GET ?year=YYYY`, admin only, 400 for a bad or future year.
- `lib/expenses/{types,store,summary,fixedCostInput}.ts`: `purpose`, `is_estimate`, `loadYear`.
- `components/admin/expenses/FixedCostForm.tsx`, `components/admin/sections/ExpensesSection.tsx`: the fields and the link.
- Tests: `tests/lib.expenses-year-export.test.ts`, `tests/api.admin.expenses.test.ts`, `tests/lib.expenses-*.test.ts`,
  `scripts/test-expenses-sql.cjs`.
- Private, never in the repo (`~/Library/Application Support/Hightop Challenge/expenses/`): `accountant-details.cjs`, and
  the receipts' location and gaps in `backfill-findings.md`.

### Traps

- The worktree isn't linked for the Supabase CLI; use `--remote=pkmxupsayzshvpirkaav`, not `--linked`.
- `accountant-details.cjs` runs from the main checkout but needs this branch's code. From the main checkout, with
  `W` = the worktree's full path:
  `TSX_TSCONFIG_PATH="$W/tsconfig.json" node --env-file=<env file> --conditions react-server --import tsx "<private folder>/accountant-details.cjs" preview <out.csv> "$W"`
- Google shows Unavailable for November and December until its hold is lifted, so the 2026 file says Incomplete until then.
- A payments list won't equal the spreadsheet: bills often arrive the month after use.

### Checked

- Type check, lint, the 130 expenses tests and `npm run test:expenses-sql` pass. The full suite passed before the last
  edits, which touched tests only.
- The page and form were looked at at 1200 and 350 px with made-up data, from a copy with no secrets.
- The spreadsheet was made from the live figures, read only, and looks right.
- Not checked: the download on the live site.

### Waiting on Andrew

Nothing for A3. A few receipts could not be collected (list beside the receipts).
