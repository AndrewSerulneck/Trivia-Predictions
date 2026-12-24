# Expenses, Phase 4 handoff (2026-12-24)

## For Andrew

The review is done. The page is still not live, so none of this affected anything. It found eight problems. The ones that
matter: some edits could count a cost twice or erase it from past months, and a wrong past month couldn't be corrected.
The fixes are Phases 4.1 to 4.3.

Your history can go back to September 2025, and the plan now has three phases for it (B1 to B3). Some of it can be read
automatically; the rest comes from your bills and email receipts.

**Needs you:** your OK for Phases 4.1 to 4.3. During B1, you may need to sign in to a few billing sites.

## For the next agent

### 1. Goal and scope
Do **Phase 4.1** in `docs/expenses-plan.md` once Andrew has said yes: a migration that stops two prices for one cost from
overlapping. **Phase B1** (collect the history) needs no code and can go first. Out of scope: Phases 4.2 and 4.3 unless
he approves them together, keys, pushing, releasing (Phase 5).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed. It is
  based on `e07c3258`, which was also the tip of `origin/main` on 2026-12-24.
- This phase changed docs only. No code, database, Google Cloud or Vercel change.
- Database: as in the Phase 2 and 3 handoffs. `expense_actuals` was empty then; nothing since should have filled it.
- Google's export table had still not arrived on 2026-12-24 at 11:00 New York time.

### 3. Decisions
- D15: history starts September 2025. D16: months before a service's `tracked_from` are entered by hand and never read
  automatically. That is why no "entered by hand" column is needed.
- History is loaded as **new** fixed-cost rows. The existing rows, which start 2026-11-01, are not edited, so undo is a
  delete by id.
- F1 is settled as: a later start splits the row, an earlier start with a new price is refused.

### 4. Files
- `docs/expenses-plan.md`: findings table under Phase 4, then Phases 4.1 to 4.3 and B1 to B3.
- The code to change is named in each finding.

### 5. Facts and traps
- **Compare the branch with `origin/main`, not the local `main`.** The local one is old and adds hundreds of files.
- Vercel's billing data has gaps: charges from 2025-11-22 to 2025-12-21, then none until 2026-02-23. The reader treats an
  empty month as a failed read, so those months must be entered by hand (B2).
- Google's export starts at the month before it was turned on: 2026-11-01. Older months exist only in its reports.
- OpenAI's `project_id` is empty unless the request has `group_by=project_id`, and it is an id, not a name.
- `list_billing_charges` (Vercel connector) saves long replies to a file; read it with `jq`.
- The repo is public: no prices, ids or Business B's name.

### 6. Verified and not verified
- F1, F2, F4, F5, F6, F7 and F8 were reproduced with a throwaway test, since deleted. F3 was confirmed in OpenAI's docs.
- The overlap constraint for 4.1 was tried on PGlite: it allows a price split and an earlier history row, and refuses both
  double-count cases.
- Extra checks, all passed: no key, price, account id or Business B name in the diff or commit messages; no logging;
  errors carry only our own wording; the readers can't be bundled for the browser (`server-only`); all three route
  handlers need an admin.
- Google access: the service account can run queries and read `billing_export` only, has no keys, and only this Vercel
  project's Production can use it.
- The seven related test files (217 tests) and `npx tsc --noEmit` pass. The full suite and lint were not rerun, because no
  code changed.
- Not verified: whether Google loads rows more than 5 days late (F7); any reader against its live service (Phase 5).

### 7. Waiting on Andrew
His OK for Phases 4.1 to 4.3.

### 8. First steps
**Phase 4.1, model / effort:** Opus 5.6 / high. Write the two failing tests, then the migration, and try it on PGlite
before the live database. **Phase B1, model / effort:** Opus 5.6 / high. Start with the private findings file, then Gmail.
Commands: `npm run test`, `npm run lint`, `npx tsc --noEmit`.
