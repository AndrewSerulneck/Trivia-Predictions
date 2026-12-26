# Partner Dashboard cleanup, Phase 10.2 handoff (a paid invoice stays paid, 2026-12-25)

## For Andrew

A payment that went through can no longer turn into "failed" in a partner's payment history. Stripe sometimes sends its messages
out of order, and a late "failed" used to overwrite "paid". No partner was affected: when checked during the review, all 13
invoices said "paid".

**Not live yet.** No database change was needed.

**Needs you:**
- Your OK for the last fix, 10.3: email buttons that lose their page when signed out, and March Madness names. I recommend it
  before shipping.
- Sign in to Stripe so an agent can check whether it already emails partners when a card fails.

## For the next agent: Phase 10.3, email links and bracket names (Sonnet 5.6 / medium), once Andrew says yes

**Goal and scope:** plan §"Phase 10.3" (F3, F5), which names the files and the tests that must fail first. Out of scope: shipping
(Phase 11) and anything in the Stripe webhook.

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from `origin/main`
`a8989756`. Local commits for Phases 1, 3–10, 10.1 and 10.2 (the newest); nothing pushed, no upstream. `node_modules` is a symlink
to the main folder's. 10.2 made no migration, data, env, Stripe or production change. The Phase 7 and 9 migrations were already in
production; their handoffs have the undo. The untracked copy of the plan in the main folder is stale: edit the worktree's.

**Decisions:** Andrew asked for 10.2 on 2026-12-25; 10.3 still waits for his OK.

**Changed:**
- `app/api/webhooks/stripe/route.ts`, `recordInvoice`: "failed" inserts only if the invoice is new (`ignoreDuplicates`), then
  updates it `where status <> 'paid'`. "paid" is the same single upsert as before. Both writes throw, so Stripe gets a 500 and
  retries. The status is checked inside the update, not read first, so a "paid" landing at the same moment wins. It still returns
  the anchor venue, so `followInvoice` runs as before.
- `tests/lib.partner-alerts-payments.test.ts`: new §"payment history" (5 cases). Its in-memory database now has `update`, and
  `db.broken` also accepts one operation, for example `billing_invoices.update`.

**Facts and traps:**
- `billing_invoices.status` is `NOT NULL` and only `paid`, `failed` or `pending`, so `neq` can't miss a null. No refund status.
- A "failed" event still returns 200 and still asks Stripe whether the invoice is owed before alerting (`stillOwed`).
- **Don't run three uncapped test shards at once here**, as the 10.1 handoff advised: each starts a worker per core (12), and 25
  files failed with timeouts. Cap the workers as below.

**How to test:** `npx tsc --noEmit`, `npm run lint`, and the full tests as two capped halves at the same time:
`npx vitest run --shard=1/2 --maxWorkers=4` and `npx vitest run --shard=2/2 --maxWorkers=4`. If files fail with "timed out" or
`expected 'board_intro' to be 'tip_off'`, check `uptime`, then rerun just those files before suspecting the code.

**Verified:** two of the new cases failed before the fix and pass after. Lint and typecheck pass. The full run had 25 files fail
under load; all 25 passed when rerun with capped workers (579 tests), so every test file has passed with this change.
The real webhook, with signed events and the real Supabase client, also ran against a throwaway local Postgres: paid then failed,
failed then paid, failed twice, and paid, failed, paid all end right, each answered 200.
**Untried:** real Stripe events out of order, on production.

**Cost:** one extra small database write per failed payment. Nothing else.

**Open questions for Andrew:** OK for 10.3; the Stripe check (Settings, then Billing, then Subscriptions and emails, "Send emails
when card payments fail": look only, the choice is his).

**First steps:** read plan §"Phase 10.3", write the failing tests it lists, then fix F3 and F5.
