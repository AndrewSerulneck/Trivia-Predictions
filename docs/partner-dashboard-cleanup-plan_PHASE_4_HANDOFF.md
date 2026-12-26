# Partner Dashboard cleanup, Phase 4 handoff (Account Settings, 2026-12-25)

## For Andrew

Account Settings is now a short list: Email, Password, Venue Location and TVs. A row opens only when tapped. TVs holds the
4-character code, the short web address with Copy, Game sounds and "Get the Fire TV app". Venue Location's Back now
returns to Account Settings. I also fixed an old bug: a **wrong current password sent the partner to the sign-in page**;
it now says "Current password is incorrect." **Not live yet** (ships in Phase 11, or sooner after Phase 6). That bug is
on the live site until then. Nothing needs you.

## For the next agent: Phase 5, menu and Venue Display (Sonnet 5.6 / medium)

**Goal and scope:** plan §"Phase 5". Out of scope: Game Results (Phase 6), the bell, alert emails.

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`. Local commits for Phases 1, 3 and 4; nothing pushed, no upstream. No data, env, database,
Stripe or API route change. The main folder holds an older untracked copy of the plan; the branch's copy is current.

**Phase 4 files:**
- `app/owner/account/page.tsx`: loads the account, holds which row is open, reads `?open=email|password|tvs`.
- `components/owner/account/`: `AccountRow.tsx` (row and link row), `EmailForm.tsx`, `PasswordForm.tsx`, `TvsPanel.tsx`
  (loads `GET /api/owner/venues?with=displayCode` only when mounted), `FeedbackNote.tsx`, `accountUi.ts` (classes and
  `readReply`). A closed row is unmounted, which clears typed passwords and messages.
- `app/owner/venue-location/page.tsx`: Back goes to `/owner/account`.
- `tests/app.owner-account.test.ts` (new, 21 cases, including the TVs and Game sounds rules).

**Decisions made here:** success reads "Saved."; the new-email field starts empty (it used to hold the current address);
the Amazon Fire Stick how-to, the screen-mirroring steps and the preview stay only on the old Display page and go with it
(P6).

**Facts and traps:**
- The account email and password routes answer a **wrong password with 401** and no `code`. Only a 401 with a `code`
  (`lib/ownerAuthCodes.ts`) means signed out: use `readReply`. Don't test the status alone.
- On screens 380px and narrower, `app/globals.css` forces side padding onto every button. Only
  `[&:not(:disabled)]:!px-…` beats it (`!px-…` alone does not). It also sets the root font to 13px, so rows measure 46px.
- **For Phase 5's redirect:** a signed-out partner opening `/owner/account?open=tvs` is sent to plain `/owner/login` and
  lands on the dashboard, not TVs (the Display page behaves the same today). If the old emailed link should reach TVs
  after sign-in, use `ownerLoginWithReturn` on the account page's `no_session` answer.
- **For Phase 5's cleanup:** `tests/app.owner-display-sound.test.ts` is now covered by `tests/app.owner-account.test.ts`;
  `display-code-contract` still pins the Display page's address lines (move them to `TvsPanel.tsx`). Comments in
  `lib/ownerVenueList.ts` and `app/api/owner/venues/route.ts` still name the Display page as the `displayCode` reader.
  `owner-loader-contract` lists `app/owner/display/page.tsx`.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. Browser check: copy the worktree's
files (no `.env.local`) to the scratchpad, `cp -cR` the main folder's `node_modules`, run `next dev -p 3311` with
`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:1 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy`, and mock `**/api/**` in Playwright.

**Verified:** 760 test files / 10,930 tests passed (1 file, 13 tests skipped), lint and typecheck clean. Playwright
Chromium at 390, 350 and 320px with mocked APIs, every row closed and open: no sideways overflow, no text under 12px.
**Not tried** on a real phone or a real account.

**Open questions:** none.
