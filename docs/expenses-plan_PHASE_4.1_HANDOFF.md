# Expenses, Phase 4.1 handoff (2026-12-24)

## For Andrew

After a price change, one cost could be counted at both its old and new price. That is now refused, with the message
"Overlaps another price." The live database refuses it too. No price changed, and the page is still not live.

**Needs you:** your OK for Phases 4.2 and 4.3.

## For the next agent

### 1. Goal and scope
Do **Phase 4.2** in `docs/expenses-plan.md` once Andrew says yes: safe adding and editing (F1, F5, F6, F8). Out of scope: 4.3 unless he approves it too, keys, pushing, releasing (Phase 5).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`, level with `origin/main` on 2026-12-24. Local commits
  only; nothing pushed or deployed.
- Migration `20261224163215_expenses_price_series.sql` was applied to production on 2026-12-24.
- The private `seed.json` now has `series_id`. The copy from before is `seed-before-series-id.json`, same folder.
- Live data, read after applying: 16 fixed costs, all equal to `seed.json`; `expense_actuals` empty.
- Undo: `alter table public.expense_fixed_costs drop column series_id;` It also drops the constraint.

### 3. Decisions
- Andrew approved 4.1 by asking for it on 2026-12-24. He hasn't been asked again about 4.2 or 4.3.
- One change from the plan. It said to give every existing row its own `series_id`. One service already has two rows
  (`6af1c89a…` for November, `780fe97f…` for December), so the migration joins rows with the same name and group.

### 4. Files
- `supabase/migrations/20261224163215_expenses_price_series.sql`: `btree_gist` in `extensions`, `series_id`, and the
  constraint `expense_fixed_costs_no_overlap` (deferrable, initially immediate).
- `lib/expenses/summary.ts`: `overlapsAnotherPrice(planned, saved)`; `planFixedCostEdit` keeps the row's `series_id`.
- `app/api/admin/expenses/route.ts`: PATCH answers 400 on an overlap; POST gives a new cost its own id as `series_id`.
- `lib/expenses/types.ts`, `lib/expenses/store.ts`, `scripts/expenses-seed.cjs`: the new column.
- Tests: `tests/api.admin.expenses.test.ts` ("after a price change"), and `scripts/test-expenses-sql.cjs`
  (`npm run test:expenses-sql`), which runs both real migrations on PGlite.

### 5. Facts and traps
- `supabase migration new` waits for keyboard input when run by an agent, and hangs. Add `</dev/null`.
- The CLI targets a local database by default. Use `--remote=pkmxupsayzshvpirkaav`. `migration list` prints JSON.
- The constraint error is `23P01`. The route checks first, so it should only appear if two tabs save at once; the page
  then says "Couldn't save."
- 4.2's F8 has the form choose the id. Set `series_id` to that same id on the server; never take it from the request.
- B2 history rows must use the existing row's `series_id`, not their own id.
- The repo is public: no prices, ids of accounts, or Business B's name.

### 6. Verified and not verified
- The two double-count tests failed before the fix and pass now. Full suite 10,630 passed, 13 skipped; lint and
  `npx tsc --noEmit` clean; `npm run test:expenses-sql` passes.
- The SQL test covers joining existing rows, a price change in either row order, earlier history, and four refused
  overlaps, saving as `service_role`.
- On production, by reading only: every fixed cost has a `series_id`, the two-row service shares one, and a seed run with
  `--apply` found nothing to add or change.
- Not verified: a refused overlap on the live database (that would need a write). The page was not opened in a browser; only one error message is new, and
  the form already shows the server's wording.

### 7. Waiting on Andrew
His OK for Phases 4.2 and 4.3.

### 8. First steps
**Phase 4.2, model / effort:** Sonnet 5.6 / medium. Start with the failing test for F1. **Phase B1** (collect the history,
Opus 5.6 / high) needs no code and no OK, and can go first.
Commands: `npm run test`, `npm run test:expenses-sql`, `npm run lint`, `npx tsc --noEmit`.
