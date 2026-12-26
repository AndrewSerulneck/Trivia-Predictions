# Partner Dashboard cleanup, Phase 11 handoff (ship, 2026-12-25)

## For Andrew

The new Partner Dashboard and the Alerts bell go live when this pull request merges. Stripe's own failed-payment emails
are off, so partners get only ours. **Needs you:** try it on your phone (Phase 12): section O of
`docs/partner-dashboard-app-redesign-device-checklist.md`.

## For the next agent: Phase 13, cost compare (Haiku 5.5 / low), on or after 2027-01-01

**Scope:** plan §"Cost estimate" against real usage: Resend emails sent, rows in `partner_alerts`, Vercel function
counters for the 5-minute cron. Read only. Phase 12 is Andrew's phone check; a problem found there becomes its own fix.

**State:** branch `feat/partner-dashboard-cleanup` (worktree `.claude/worktrees/partner-cleanup`), shipped as one pull
request into `main`; `main` was still at `a8989756` when pushed. The database changes (`20261226030418`,
`20261226033500`) were already in production; `supabase migration list` matched on 2026-12-25. No env var, cron,
app store or TV app change.

**Done in this phase:** updated `SYSTEM_CONTEXT.md`, `CLAUDE.md`'s feature table, the device checklist and the plan.
The Results standing rules already had P9 and P10. Before the push: 11,046 tests passed (13 skipped), lint and
typecheck clean.

**Live check (after merge, writes nothing):** `/owner/display` redirects to Account Settings,
`/owner/display/connect` loads signed out, a signed-out alerts request is refused. The bell for a signed-in partner is
Phase 12. The result is in the pull request and the session, not in a follow-up commit.

**Facts:** Supabase commands in the worktree need `--remote=pkmxupsayzshvpirkaav`. The untracked plan copy in the main
folder is stale.
