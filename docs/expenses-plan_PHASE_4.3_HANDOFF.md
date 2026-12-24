# Expenses, Phase 4.3 handoff (2026-12-24)

## For Andrew

A closed month can now be corrected: if a tax rate or grouping was wrong, that service's months are read again. Google's
months stay open 15 days instead of 5, so late charges are counted. All eight review findings are now fixed.

The page is still not live, and nothing in the database changed.

**Needs you:** nothing now. Phase 5 needs about five minutes for the three keys.

## For the next agent

### 1. Goal and scope
Do **Phase B1** in `docs/expenses-plan.md`: collect what each service cost from September 2025 to October 2026. No code,
no database. Out of scope: loading it (B2), keys, pushing, releasing (Phase 5).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed. Level
  with `origin/main` on 2026-12-24.
- No migration, data change or env var in this phase. `expense_actuals` had no closed Google or OpenAI months in the dry
  run; 16 fixed costs, 4 sources and 3 groups still equal `seed.json`.
- **B1 is already started.** `backfill-findings.md` in the private folder
  (`~/Library/Application Support/Hightop Challenge/expenses/`) was last written at 12:00 on 2026-12-24, by another
  session. It may still be running: check before you write there. `backfill.json` doesn't exist yet.
- The main checkout has an older, untracked copy of `docs/expenses-plan.md`. The worktree's copy is the current one.

### 3. Decisions
- Andrew approved 4.3 by asking for it on 2026-12-24.
- Beyond the plan: an empty `last_attempt_at` makes every open month due at once. Without it, a month read in the last 12
  hours was skipped after being reopened, which is just what Phase 5 would have hit.
- `--reread` uses the live `tracked_from`, unless `--update` is also given; then the file's.

### 4. Files
- `scripts/expenses-seed.cjs`: `--reread <provider>` (can be repeated), `RULE_COLUMNS`, `reopenMonths`.
- `lib/expenses/months.ts`: `isMonthFinal(month, provider, now)`; Google 15 days, others 5.
- `lib/expenses/summary.ts`: `monthsToRead` reads `last_attempt_at`; `buildActuals` passes the provider.
- `lib/expenses/providers/openai.ts`: `group_by=project_id`. `lib/expenses/types.ts`: comments.
- Tests: `scripts.expenses-seed`, `lib.expenses-summary`, `lib.expenses-refresh`, `lib.expenses-providers`.

### 5. Facts and traps
- Reopening keeps the old figure until the next good read. The read happens when the page is next opened.
- Close the page before reopening. A read already under way uses the old rules and could close a month again.
- If the script stops after saving the source, running it again sees no difference. Use `--reread`; the error says so.
- Before `--reread github` or `openai` on old months, check the service still has them: an empty GitHub reply is saved as
  $0. Don't move `tracked_from` back over months entered by hand, or a re-read will replace them.
- An OpenAI `group_map` must use project ids, not names.
- Run the script from the worktree with `node --env-file=../../../.env.local`; never read that file.
- The repo is public: no prices, account ids or Business B's name.

### 6. Verified and not verified
- The new tests failed before the change and pass now. `npm run test` (10,647 passed), `npm run test:expenses-sql`,
  `npm run lint` and `npx tsc --noEmit` pass.
- A dry run with `--update --reread google --reread openai` read the live tables and saved nothing.
- `--apply` with a rule change and with `--reread`, through the real Supabase client against a local stand-in: it changes
  only that service's months from `tracked_from` on.
- Not verified: `--reread ... --apply` on the live database, and OpenAI's real reply with `group_by` (needs the Phase 5
  key). Whether Google really loads rows after 5 days is unknown; 15 is a safe margin.

### 7. Waiting on Andrew
Nothing for B1, unless a site is signed out. Phase 2 step 0 (Google's export table) must match before Phase 5 releases.

### 8. First steps
**Phase B1, model / effort:** Opus 5.6 / high. Find out whether the other session is still collecting, then continue from
`backfill-findings.md`.
