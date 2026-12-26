# Partner Dashboard cleanup, Phase 5 handoff (menu and Venue Display, 2026-12-25)

## For Andrew

The menu is shorter: Game Results, Order Join Merch, Billing, Game Settings and Account Settings (plus Message Your
Players and Point of Sale when they're on), one line each. Partner Manual is a small link at the bottom. The Venue
Display page is gone; its old address now opens Account Settings at TVs, including after signing in. The welcome email,
venue-added email and Partner Manual now tell partners to use the Fire TV app and find their TV code in Account
Settings. **Not live yet** (ships in Phase 11, or sooner after Phase 6). Nothing needs you.

## For the next agent: Phase 6, Game Results (Sonnet 5.6 / high)

**Goal and scope:** plan §"Phase 6". Out of scope: the Alerts engine and bell (Phases 7–8), "Shop" in the top bar (Phase 8).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`. Local commits for Phases 1, 3, 4 and 5; nothing pushed, no upstream. No data, env, database,
Stripe or API behaviour change. `node_modules` in the worktree is a symlink to the main folder's.

**Phase 5 changes:**
- `components/owner/menu/ownerMenuItems.ts`: `display`, `venue-location`, `manual` and every `hint` removed; `history` is
  "Game Results", first. `components/owner/OwnerAppBar.tsx`: one-line rows, Partner Manual footer link.
- `app/owner/display/page.tsx` deleted. `next.config.ts` permanently redirects `/owner/display` (exact) to
  `/owner/account?open=tvs`. `/owner/display/connect` is untouched.
- `app/owner/account/page.tsx`: a signed-out arrival with `?open=` goes to `/owner/login?next=…` so it returns to the row.
- Copy: `lib/partnerManual.ts` (section "Your TVs"), `lib/email/partnerEmailCopy.ts`, `lib/email/sendVenueAddedEmail.ts`
  (button now opens the TVs row). `PARTNER_MESSAGE_COPY.menuHint` removed.
- Tests: `owner-menu-contract` (new order, manual link, redirect), `app.owner-account` (signed-out return),
  `display-code-contract` (now reads `TvsPanel.tsx`), `venue-screen-intro-stinger-contract` and `owner-loader-contract`
  (owner-page cases dropped; the TV screen's rules stay), email tests, `snatchphrase-name-contract` (no longer assumes
  one redirect). `app.owner-display-sound` deleted: `app.owner-account` covers Game sounds.

**Facts and traps:**
- The sheet itself is still titled "Results" until Phase 6 renames it; the menu already says "Game Results".
- The old page's Expand (full screen in the partner's browser), preview and screen-mirroring steps went with it (P6).
- `withIntroDisabled` (`components/venue-screen/stingerTimeline.ts`) no longer has a caller in the app; left in place.
- Phase 11 docs: `docs/live-trivia-pregame-and-display-cleanup-plan.md` and `docs/fire-tv-app-plan.md` may still
  describe the Display page.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. Browser check as in the Phase 4
handoff (scratchpad copy, no `.env.local`, port 3311, mocked `**/api/**`).

**Verified:** full suite 758 files passed, 1 skipped, with one failure (the `snatchphrase-name-contract` assertion
above); that file passes after the fix (5/5). Lint and typecheck clean. Playwright Chromium at 390 and 320px with mocked
APIs: menu rows, the manual link opens the manual, `/owner/display` lands on TVs with the code showing, and
`/owner/display/connect` loads. **Not tried** on a real phone, a real account or a real email.

**Open questions:** none.
