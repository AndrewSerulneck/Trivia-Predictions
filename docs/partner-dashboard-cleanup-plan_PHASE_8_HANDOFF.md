# Partner Dashboard cleanup, Phase 8 handoff (the bell, 2026-12-25)

## For Andrew

"Shop" is gone from the top right of the dashboard. An **Alerts bell** is there instead, with a number for new alerts.
Tapping it lists contest wins, prize wins and redeemed prizes across all your venues. The store is still in the menu as
Order Join Merch. **Not live yet** (ships in Phase 11, or sooner if you ask). Payment alerts and emails come next.
Nothing needs you.

## For the next agent: Phase 9, payment alerts and emails (Opus 5.6 / high)

**Goal and scope:** plan §"Phase 9": write `payment_failed` and `access_ending` alerts, email them and prize wins, add the
"Alert emails" switch to Account Settings. Out of scope: the code review (Phase 10) and shipping (Phase 11).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`. Local commits for Phases 1 and 3–8; nothing pushed, no upstream. `node_modules` is a symlink to
the main folder's. Phase 7's migration is in production; Phase 8 changed no data, env, database, Stripe or API.

**Phase 8 files:**
- `components/owner/OwnerAppBar.tsx`: `AlertsBell` replaces `HeaderStoreButton` (44 px, badge to "9+").
- `components/owner/OwnerShell.tsx`: `unreadAlerts` prop, passed to the bar.
- `components/owner/alerts/AlertsSheet.tsx`: the sheet (`?sheet=alerts`): one read per open, then `POST /seen` if
  something was new; "Show more"; payment rows close the sheet, then open `/owner/billing`.
- `lib/partnerAlerts/display.ts`: each row's sentence and time.
- `app/owner/dashboard/page.tsx`: holds the count from the first load; `AlertsSheetHost`.
- `lib/ownerSheetParams.ts`: sheet id `alerts`.
- Tests: `components.owner-alerts` (new), `components.owner-app-bar`, `owner-menu-contract`.

**For Phase 9:**
- `access_ending` rows read "Your access is ending soon." The plan wants "Your access ends Jan 25." (card) or
  "Payment due Jan 25" (check). The API sends no date: add one to `PartnerAlert` (`lib/partnerAlerts/types.ts`,
  `read.ts`) and use it in `alertSentence`. Keep the date from shifting by time zone.
- Payment rows already show a red card icon and open Billing.

**Decisions made here:** ties read "a & b" without "(tie)", as in the approved mockup. A failed "seen" write keeps the
badge. The list is re-read on each open; the badge only comes from the dashboard's first load (P17).

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. Browser check as in the Phase 4
handoff (scratchpad copy, no `.env.local`, port 3311, mocked `**/api/**`).

**Verified:** full suite 763 files / 10,986 tests passed (1 file, 13 tests skipped), lint and typecheck clean; after a
size-only class change to the bell, the owner tests were run again. Playwright Chromium at 390 and 320px with mocked
APIs: badge, list, empty state, seen call, Close clears the badge, payment row opens Billing and Back returns to the
dashboard, no sideways overflow, no text under 12px. **Not tried** on a real phone, a real account or real alerts.

**Cost:** as planned. Nothing while closed; one page read per open and at most one small write.

**Open questions:** Phases 3–8 can ship before Phase 9; Andrew hasn't chosen.
