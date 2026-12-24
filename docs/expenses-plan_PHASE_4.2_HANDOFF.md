# Expenses, Phase 4.2 handoff (2026-12-24)

## For Andrew

Adding and editing costs is now safe:
- A new price with a later start month keeps the earlier months.
- An old, out-of-date form can't put old values back.
- A cost can't start in a future month, where you couldn't see it.
- Pressing Save again after a failure can't add a cost twice.

The page is still not live, and nothing in the database changed.

**Needs you:** your OK for Phase 4.3.

## For the next agent

### 1. Goal and scope
Do **Phase 4.3** in `docs/expenses-plan.md` once Andrew says yes (F3, F4, F7). Phase B1 needs no OK and no code. Out of
scope: keys, pushing, releasing (Phase 5).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed.
- No migration, data change or env var in this phase. Database state is as in the 4.1 handoff.
- The main checkout has an older, untracked copy of `docs/expenses-plan.md`. The worktree's copy is the current one.

### 3. Decisions
- Andrew approved 4.2 by asking for it on 2026-12-24. Not yet asked about 4.3.
- Beyond the plan: a POST whose id exists with *different* values answers 409 "Already added. Reload." (the plan only
  said never to overwrite; answering "Saved." would have dropped the change silently).
- Filling in an unknown price still edits the row in place, even with a later Starts.

### 4. Files
- `lib/expenses/summary.ts`: `newPriceMonth` (replaces `startsNewPrice`), `changesPriceAndStartsEarlier`,
  `planFixedCostEdit` (a cost that ended before the new price starts gets a new row only).
- `lib/expenses/fixedCostInput.ts`: `isSameCost`; `readFixedCostInput` now takes the current month.
- `app/api/admin/expenses/route.ts`: PATCH takes `loaded` (was `loadedEndsMonth`); POST takes the form's `id`.
- `lib/expenses/store.ts`: `addFixedCost` (insert, ignore an existing id).
- `components/admin/expenses/FixedCostForm.tsx`: makes the id once, limits Starts, "Applies from" shows the real month.
- Tests: `tests/api.admin.expenses.test.ts`, `scripts/test-expenses-sql.cjs` (retried insert).

### 5. Facts and traps
- To run the app from a scratch copy, exclude `/native` and `/native-tv` **with the leading slash**; without it
  `components/native` is dropped. Use `next dev --webpack` with dummy `NEXT_PUBLIC_SUPABASE_URL` and `_ANON_KEY`.
- The 4.1 handoff's traps still apply (`migration new </dev/null`, `--remote=`, B2 rows reuse the row's `series_id`).
- The repo is public: no prices, account ids or Business B's name.

### 6. Verified and not verified
- The new tests failed before the fixes and pass now. See the commit for the full run: `npm run test`,
  `npm run test:expenses-sql`, `npm run lint`, `npx tsc --noEmit`.
- In a browser, with every API call faked: Starts stops at the current month, a retried Add sends the same id,
  "Applies from" follows the Starts month, and an edit sends back the loaded row.
- Not verified: `addFixedCost` against the live database (that would need a write). The SQL it relies on was run on PGlite.

### 7. Waiting on Andrew
His OK for Phase 4.3.

### 8. First steps
**Phase 4.3, model / effort:** Opus 5.6 / medium. Start with the failing tests for F4 and F7.
