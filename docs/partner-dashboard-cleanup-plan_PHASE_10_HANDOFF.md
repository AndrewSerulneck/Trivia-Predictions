# Partner Dashboard cleanup, Phase 10 handoff (code review, 2026-12-25)

## For Andrew

I reviewed everything built in Phases 3–9 and found six bugs. **None is an emergency:** no security hole, no leaked data, no
wrong points. Nothing has been fixed yet, and nothing is live.

1. If a Squares score is corrected, one win could show as two alerts.
2. If a Squares winner deletes their account within six hours, the runner-up would be shown as the winner.
3. Tapping a button in an alert email while signed out lands on the dashboard, not the page the button promised.
4. "Your access ends" could, rarely, be emailed twice or with the wrong day.
5. All March Madness brackets are just called "March Madness", so you can't tell them apart.
6. An older bug on the live site: a paid invoice could show as failed. It hasn't happened: all 13 invoices say "paid".

**Needs you:**
- Your OK to fix these (Phases 10.1–10.3). I recommend all three before shipping.
- Sign in to Stripe so an agent can check whether it already emails partners when a card fails. It was still signed out.

## For the next agent: Phase 10.1, alert fixes (Opus 5.6 / high), once Andrew says yes

**Goal and scope:** plan §"Phase 10.1" (F1, F2, F4), then §10.2 (Opus 5.6 / high) and §10.3 (Sonnet 5.6 / medium). The three don't
depend on each other. Out of scope: anything else, and shipping (Phase 11).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from `origin/main`
`a8989756`. Local commits for Phases 1 and 3–9 (last code commit `1502f806`) plus this review's docs; nothing pushed, no upstream.
Phase 10 changed documents only: no code, data, env, Stripe or production change. `node_modules` is a symlink to the main folder's.

**Production, read only, 2026-12-25:** `billing_invoices` has 13 rows, all "paid"; `partner_alerts` has 0 rows. Both alert
migrations are applied (Phase 7 and 9 handoffs have the undo).

**Decisions:** fixes wait for Andrew's OK, as `CLAUDE.md` says. F6 stays in this plan (no active plan owns invoice recording).
F5 is an exception to Phase 6's "show the competition's label", for March Madness only.

**What was checked and found sound:** both migrations (grants, RLS, triggers that catch their own errors, no player id returned),
the email claim (never twice), HTML escaping in the alert email, the results paging, the `/owner/display` redirect, the billing
card's states, and owner scoping on the new routes.

**Facts and traps:**
- `getVenueTimezone` never throws: a failed read silently answers New York. Don't build a unique key or an emailed date on it.
- `squares_results.user_id` is `on delete cascade`: a deleted player's results vanish, they aren't blanked.
- The throwaway tests that reproduced F1, F2, F4 and F6 were deleted; the plan describes each one so it can be written again.
- The in-memory databases in the two alert test files ignore or lack some filters (`neq` and `update` in particular).

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree.

**Verified in this phase:** F1, F2, F4 and F6 reproduced by failing tests; F3 and F5 by reading. The full suite was not run again:
no code changed since Phase 9's green run. **Still untried:** a real failed payment, a real alert email, a real phone or account.

**Open questions for Andrew:** OK for 10.1–10.3; the Stripe check. Settings, then Billing, then Subscriptions and emails, "Send
emails when card payments fail": look only, and let him choose which email to keep. Changing the setting is his call.

**First steps:** read plan §"Phase 10" to §"Phase 10.3", write the failing tests, then fix.
