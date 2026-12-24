# Expenses, Phases A1 to A3: handoff (2026-12-24)

## Summary for Andrew

The Expenses page has a **Download 2026** button that makes a spreadsheet for your accountant. It goes
live with the pull request that carries this note. Your 2026 receipts are in a private folder on your Mac.

## For the next agent

### Next phase: finish Phase 5 (Opus 5.6 / medium)

Lift Google's hold about 2026-12-29: `docs/expenses-plan_PHASE_5_HANDOFF.md`, section 8. Then Phase 6 (about 2027-01-05).
The accountant's 2026 file is complete only after both; have Andrew download it again then.

### State

- Branch `feat/expenses-download`, worktree `.claude/worktrees/expenses`, released in one PR with four earlier docs commits
  from `feat/expenses`.
- Migration `20261224213000_expenses_accountant.sql` was applied to production on 2026-12-24, before the code.
- `accountant-details.cjs apply` was run once on 2026-12-24: 50 rows and 4 services got "What it's for", estimates were
  marked, one price was corrected and one row was split into two. **Don't run it again.** The state before is in
  `live-before-accountant-details.json` beside it.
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
- Google shows Unavailable for November and December until its hold is lifted, so the 2026 file says Incomplete until then.
- A payments list won't equal the spreadsheet: bills often arrive the month after use.

### Checked

- Type check, lint, the 130 expenses tests and `npm run test:expenses-sql` pass. The full suite also passed
  (three unrelated files timed out when two runs shared the machine, and passed alone).
- The page and form were looked at at 1200 and 350 px with made-up data, from a copy with no secrets.
- The spreadsheet was made from the live figures, read only, and looks right.
- After the merge, check the live download: signed in as an admin, compare it with a month on the page.

### Waiting on Andrew

Nothing. A few receipts could not be collected (list beside the receipts).
