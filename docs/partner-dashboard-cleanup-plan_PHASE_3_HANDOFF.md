# Partner Dashboard cleanup, Phase 3 handoff (Billing, 2026-12-25)

## For Andrew

The top of the Billing page is now "Monthly Subscription", the status, the price per month and one date (or "Update your
card below." when a payment is due). "Payment method" and everything under it is unchanged. "Venues on this bill" is
hidden when there is only one venue. **Not live yet:** it ships with the rest in Phase 11 (or sooner, after Phase 6, if
you want). Nothing needs you.

Stripe's own product name is **"Monthly Subscription"**, so Stripe's pages and receipts read the same. The "graduated
monthly" wording is only an internal price nickname there.

## For the next agent: Phase 4, Account Settings (Sonnet 5.6 / high)

**Goal and scope:** plan §"Phase 4". Out of scope: the menu and Venue Display page (Phase 5), the "Alert emails" switch
(Phase 9), any API route change.

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`. Two local commits (Phase 1, Phase 3), nothing pushed, no upstream. No data, env, database or
Stripe change. The main folder holds an older untracked copy of the plan; the branch's copy is current.

**Decisions:** all four mockup choices are A (plan P18–P21). For Phase 4 that means the TVs row has the "Get the Fire TV
app" link.

**Phase 3 files:**
- `app/owner/billing/page.tsx`: new subscription card; `planType` gone from the page's type and markup; page subtitle
  removed; `cardActionClass` for Resume / Resubscribe.
- `lib/billAccountView.ts`: `showBillVenues(account)` (rule P16).
- `tests/app.owner-billing-card.test.ts` (new): renders the page with a mocked fetch. The "lower half unchanged" cases
  passed against the old page before it was edited.
- `tests/lib.bill-account-view.test.ts`: cases for `showBillVenues`.

**Facts and traps:**
- `app/globals.css` styles every bare `<button>` (border, radius, weight 600) over Tailwind utilities; use `!border-0`,
  `!font-black` or `BARE_BUTTON_CLASS` (`components/owner/results/resultsUi.tsx`). Phase 4's expanding rows need this.
- The API still returns `planType`; the page ignores it. Admin still shows it, on purpose.
- The worktree has no `node_modules`; `node_modules` is now a symlink to the main folder's (lockfiles matched). Turbopack
  was not run against the symlink.
- The Bash tool's directory can drop back to the main folder, which is on another branch. Use absolute paths.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. Browser check: copy the worktree's
tracked files (no `.env.local`) to the scratchpad, `cp -cR` the `node_modules`, run `next dev -p 3311` with
`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:1 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy`, and mock `**/api/**` in Playwright.

**Verified:** 759 test files / 10,909 tests passed (1 file, 13 tests skipped), lint and typecheck clean. Screens at 390 px
and 350 px (normal, payment due, cancelling, check, discounted, three venues): no sideways overflow. **Not tried** on a
real phone or a real account.

**Open questions:** none.
