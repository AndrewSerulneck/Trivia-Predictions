# Expenses, Phase B1 handoff (2026-12-24)

## For Andrew

Your costs from September 2025 to October 2026 are collected, from your bills, accounts and email receipts. Vercel,
Google, GitHub and OpenAI are complete. Five fixed prices have months I couldn't find.

Nothing is on the page yet; the next phase loads it. Nothing was paid, cancelled or changed.

**Needs you:** the questions in the chat message that came with this phase. They are also in the private findings file.
None of them stops the next phase: a missing price shows "Unavailable".

## For the next agent

### 1. Goal and scope
Do **Phase B2** in `docs/expenses-plan.md`: let the page show older months, then load `backfill.json` into the live
database. Out of scope: keys, pushing, releasing (Phase 5). B3 was dropped (D17).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed. Parent
  of this commit: `8f71dbfe`.
- Docs only in this phase. No code, migration, database write, env var or account change.
- Private folder `~/Library/Application Support/Hightop Challenge/expenses/`, files readable only by Andrew's user:
  - `backfill.json`: `groups` and `sources` copied from `seed.json`, 34 `fixed_costs`, 168 `actuals` (4 services, 14
    months, 3 groups).
  - `backfill-findings.md`: every figure by month, its source, what wasn't found, and the questions.
  - `raw/vercel-month-*.json`: Vercel's replies for February to October 2026.
- Live database: 16 fixed costs, 4 sources, 3 groups, equal to `seed.json` in Phase 4.3's dry run; not rechecked.

### 3. Decisions
- A fixed price counts in the month it was charged, as in the seed. Two services bill afterwards; theirs is the month used.
- Months with a cost but no figure are null, even where the likely price is obvious. The likely price is in the findings.
- History rows reuse the live row's `series_id` and end by 2026-10-31. A cost with no live row uses its own id.
- B3 was dropped (D17). That is a plan default, not Andrew's decision.
- One-off costs are monthly rows that start and end in the same month.

### 4. Files
- New: this file. Changed: `docs/expenses-plan.md` (status, phase table, D17, B1 result, B2 steps, B3 dropped, Phase 5
  step 5).

### 5. Facts and traps
- `sourceLine` in `lib/expenses/summary.ts` shows Unavailable for any group with no row that the service can charge. So
  zeros are loaded for all three groups.
- `expense_actuals.fetched_at` is `not null` and isn't in the file: the script must set it.
- `checkSeed` and `planTable` in `scripts/expenses-seed.cjs` use one key column; `actuals` needs three together. The
  `fakeDb` in `tests/scripts.expenses-seed.test.ts` has the same limit.
- The script never changes a fixed cost that exists. That protects prices edited on the page, but it means the live price
  in B2 step 5 has to be corrected separately.
- GitHub's usage page shows $0 for older months that receipts prove were paid. Never `--reread github` before November 2026.
- One cost has a null row for all 14 months because its start month is unknown. Until Andrew answers, every history month
  says Incomplete.
- A yearly renewal was paid early, so its spread is out by a small amount each month. Left as it is; see the findings.
- Run the script from the worktree with `node --env-file=../../../.env.local`; never read that file.
- The repo is public: no prices, account ids or Business B's name.

### 6. Verified and not verified
- Vercel: seat, tax and usage equal the invoices within 1 cent, April to October 2026. Google: within 2 cents of each card
  payment. GitHub: its complete list of payments. AI Studio: prepaid balances match to the cent.
- `backfill.json`: no two rows of a cost share a month, counting the live rows; nothing on or after 2026-11. The app's
  `summarizeMonth` gives the findings' total for all 14 months, and November and December fixed totals don't move.
- Not verified: loading it (B2). Some grouping is judgment; the findings say where.
- No tests, lint or typecheck were run: no code changed.

### 7. Waiting on Andrew
Answers to the questions in `backfill-findings.md`. When one arrives, fix `backfill.json` before loading it, or the live row
after.

### 8. First steps, model and effort
**Opus 5.6 / high.** Read `backfill-findings.md`, write the failing test for `earliestMonth`, then add `actuals` to the seed
script with tests. Load only after a dry run shows 34 fixed costs and 168 actuals to add and nothing else changed.
