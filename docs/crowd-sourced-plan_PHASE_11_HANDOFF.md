# Crowd Sourced: Phase 11 handoff (wiring; done 2026-11-30)

## For Andrew

Crowd Sourced is now connected to the rest of the site, all behind its switch, which is off. When it's turned on: a button
on Venue Home (right after Category Blitz), play counts in analytics, an admin panel, and short entries on the home page's
game list, FAQs, Official Rules, Support, Privacy and Delete Your Account.

- **Live?** One small database change is live: play counts accept one more game name. Nothing existing changed. The code
  isn't pushed, so nobody sees anything.
- **Admin panel** (`/admin/crowd-sourced`): whether the game is on, today's AI spend, and what the AI judge decided. If it
  got one wrong, pick the right answer; it's judged that way from then on.
- **Checked:** with the switch off, Venue Home loads exactly what it would without the game, in Chrome's and Safari's engines.
- **Worth knowing:** what players type is erased a day or more after a game, but only when someone next starts a game at
  that bar. The privacy text says so. If a bar stops playing, that text stays; a fix would be a small scheduled cleanup.
- **Cost:** about 6 MB of data a month at 100 games a day; no extra requests on Venue Home.
- **Needs you:** nothing for the next step. Still open from before: survey answers, and one new player learning from the cards.

## For the next agent

### 1. Next: CR1, code review of Phases 2–11 (Opus 5.5 / high). Needs nothing
Plan §11 CR1 says where to look hardest. Follow CLAUDE.md's review rule: findings table and `CR1.1…` phases in the plan.
Out of scope: fixing anything before Andrew's OK, prizes and game nights (13, 14), questions and scoring (D26, D27), TV (15).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`: one commit for Phase 11 on top of `47895d4b`. Not
  pushed; no PR (Batch A pushes once, after CR1 and its fixes). The `-points`, `-screens` and `-judge` worktrees are spare.
- `origin/main` has PR #72 (basketball labels), which this branch lacks. `CLAUDE.md` has an uncommitted edit by Andrew in
  the main checkout ("End every task by naming the next phase"); this branch changes other lines of it.
- **Applied to production 2026-11-30** (dry run listed only it): `20261130233000_game_sessions_crowd_sourced.sql`. Checked by
  reading the constraint back: the ten old names plus `crowd-sourced`, validated. Undo: a new migration with the list of
  `20261019045030` (only if no row has the new name).
- No data, env var, flag, deploy or paid call.

### 3. Decisions
Plan §2, D63–D67. None needed Andrew.

### 4. Files
- Venue Home: `lib/venueGameCards.ts` (list, path), `VenueHubClient.tsx` (order), `lib/seasonalGames.ts`
  (`venueHomeCardState` hides it while the flag is off).
- Analytics: `lib/analytics.ts` (type, `gameTypeForPath`, flag-gated), `GameLandingExperience.tsx` (`analyticsGameType`).
- Admin: `lib/crowdSourced/admin.ts` (types), `lib/crowdSourced/server/admin.ts` (`getCrowdSourcedOverview`,
  `parseCorrection`, `correctVerdict`), `app/api/admin/crowd-sourced/route.ts`,
  `components/admin/sections/CrowdSourcedSection.tsx`, and the three admin registries.
- Public text: `app/{info,faqs,rules,support,privacy,delete-account}/page.tsx`; picture `public/info/crowd-sourced.png`.
- `app/crowd-sourced/page.tsx`: the title only when someone can play (the "not found" page used to name the game).
- Tests: `tests/crowd-sourced-wiring-contract.test.ts`, `tests/api.admin.crowd-sourced.test.ts` (real SQL in PGlite), and
  additions to the SQL script and the tutorial, seasonal, server and originality contracts.
- Docs: plan "Standing rules", CLAUDE.md feature row, `SYSTEM_CONTEXT.md` §4.

### 5. Facts and traps
- **A switched-off page answers 200** with "This page could not be found" and `noindex`, like `/squares`: `app/loading.tsx`
  starts the stream first. The APIs are true 404s. `/admin/crowd-sourced` works with the flag off, on purpose.
- **Rehearsal shows no button and no public text.** Testers open `/crowd-sourced` (signed in) or scan a lobby's QR. In
  rehearsal `gameTypeForPath` is null, so a play session is recorded only by `GameLandingExperience` and may end early.
- A correction changes the stored verdict (`model` becomes `admin`). Only answers the AI judged are stored; a wrong
  exact-word or typo match needs a change to the board or `judge.ts`. Changing a board or the prompt version starts its
  verdicts again, corrections included.
- The game's name stays in some JavaScript files with the flag off (as for Squares); nothing renders it.
- The text erasure is in `crowd_sourced_create` (`20261130132017`, line ~406), per bar, only when someone starts a lobby.
- `LEGAL_LAST_UPDATED` is bumped when the flag goes on (plan Phase 12 step 3), not here.
- Left out on purpose: partner manual and partner emails (they list games). Decide at launch; no partner can turn this off.
- The old `/admin/[section]` console is dark: a section needs its own white panel or its headings vanish.
- WebKit hides `sendBeacon` bodies from Playwright (`postData()` is null).
- The shell jumps back to the main checkout. Start commands with `cd <worktree> &&`.

### 6. Verified / not verified
- 2026-11-30: `npm run test && npm run lint && npx tsc --noEmit`, `npm run test:crowd-sourced-sql`: 640 files, 8,685
  passed, 13 skipped; everything passes, with `npm run test:account-deletion-sql`.
- Two production builds from a scratch copy with no env file (flag off, flag on), with mocked APIs, Chromium and WebKit:
  Venue Home at 289, 350 and 390 px (same requests off and on; seven buttons off, eight on; no page errors; nothing under
  12 px on the button); button → cards → game → Back → button again, cards not repeated; analytics sent
  `game_start` / `game_end` with the new name on, none off; `/info` at 289, 390 and 1280; FAQ; legal pages don't scroll
  sideways; admin panel loads, saves a correction, and puts the old value back on a refusal.
- Broken on purpose 41 ways: all caught, after adding tests for two.
- **Not verified:** a play session written to production (the game is off), the admin panel against production data,
  real phones, the native app, a screen reader.

### 7. Open questions
For Andrew, not blocking: whether to add a scheduled cleanup for typed text at bars that stop playing (a cron, so a small
recurring cost).

### 8. First steps
`cd .claude/worktrees/crowd-sourced`, run the commands in §6, read the plan's §11 CR1, §4, §7 and "Standing rules", then review
`git diff origin/main...feat/crowd-sourced`.
