# Partner Dashboard cleanup, Phase 14 handoff (phone check fixes, 2026-12-26)

**For Andrew:** your three fixes from the phone check. Email and Password now show a "Change" button first; the Fire TV
app link is gone from TVs; the store has an "Amazon Fire TV Stick" card that opens Amazon's Fire TV page. They go live when
this pull request merges. Nothing needs you.

**For the next agent:**

- **Changed:** `components/owner/account/{EmailForm,PasswordForm,TvsPanel}.tsx`, `accountUi.ts` (`openFormClass`),
  `app/owner/account/page.tsx`, new `components/owner/store/FireTvStickLink.tsx`, `MerchStoreSheet.tsx`, `lib/tvApp.ts`
  (`FIRE_TV_STICK_SHOP_URL`), two test files and the docs. No database, env var, cron or app release.
- **Checked:** full tests, lint and typecheck; screenshots at 390 and 320 px with mocked data, no sideways scroll.
  `amazon.com/firetv` opened on 2026-12-26. Not checked on a real phone.
- **Model:** done by Opus 5.6 instead of the planned Sonnet 5.6 (Andrew's session setting).
- **State:** branch `feat/partner-account-tweaks` from `main` `79ababb1`, worktree `.claude/worktrees/partner-cleanup`,
  one pull request.
- **Next: Phase 13**, cost compare (Haiku 5.5 / low), on or after 2027-01-01. Read only: Resend emails sent, rows in
  `partner_alerts`, and the 5-minute cron's run counts, against the plan's "Cost estimate". First step: read
  `docs/partner-dashboard-cleanup-plan_PHASE_11_HANDOFF.md` for the baseline and the Supabase `--remote` note.
