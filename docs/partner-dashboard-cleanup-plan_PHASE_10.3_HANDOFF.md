# Partner Dashboard cleanup, Phase 10.3 handoff (email links and bracket names, 2026-12-25)

## For Andrew

Both fixes are done. A signed-out partner who taps a button in an alert email now signs in and lands on the page the button
named. Each March Madness bracket now has its own name ("Men's bracket 2027") in Game Results and Alerts. All six review
findings are fixed. **Not live yet**; next is shipping.

**Needs you:** sign in to Stripe so an agent can check, before release, whether Stripe already emails partners when a card fails.

## For the next agent: Phase 11, ship (Sonnet 5.6 / medium)

**Goal and scope:** plan §"Phase 11": the docs it lists, push, one PR, CI, merge, then a live check that writes nothing. No app
store release. Out of scope: new fixes.

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup`, local commits for
Phases 1 and 3–10.3, nothing pushed, no upstream. Branched from `origin/main` `a8989756`; fetch and check what `main` has gained.
The Phase 7 and 9 migrations are already in production (their handoffs have the undo). 10.3 made no migration, data, env or
production change. `node_modules` is a symlink to the main folder's. The untracked plan copy in the main folder is stale.

**Decisions:** Andrew asked for 10.3 on 2026-12-25.

**Changed:**
- `lib/ownerAuthCodes.ts`: `ownerSignInPath(code, returnPath)` and `ownerSignInPathFromHere(code)`; only `no_session` keeps the
  return path. Used by the dashboard's first load, both Billing reads, both `AlertsSheet` reads, and Account's `?open=` case.
- `lib/results/competitions.ts`: `usesGameTitle` (true for `bracket`); `ResultsGameCard` shows `game.title` for those.
- `bracketGameTitle` (exported from the bracket adapter) → `contestSources.ts` `gameTitle` → `details.game_title` in
  `contestSweep.ts` → preferred by `lib/partnerAlerts/read.ts`.

**Verified:** the new tests failed first. Typecheck and lint pass. Full run in two capped halves
(`npx vitest run --shard=1/2 --maxWorkers=4`, then `2/2`): all passed except two tests that compare a whole registry entry,
updated and rerun. In a browser with every API mocked: `/owner/dashboard?sheet=alerts` and `/owner/billing`, signed out, went to
sign-in and back, with Alerts open. **Untried:** a real account, phone or email.

**Trap:** `next dev` in a worktree needs `--webpack` (Turbopack refuses the symlinked `node_modules`).

**Cost:** none (two more columns in a read that only runs when a bracket finishes).

**Open questions for Andrew:** the Stripe check (Settings, Billing, Subscriptions and emails, "Send emails when card payments
fail"): look only, the choice is his.

**First steps:** read plan §"Phase 11", ask about the Stripe check, then the docs, then push.
