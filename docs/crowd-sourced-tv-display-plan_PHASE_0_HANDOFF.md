# Crowd Sourced TV display — Phase 0 handoff (land Phase 15)

## For Andrew

The first version of the Crowd Sourced TV board (built 2026-12-05, never merged) now sits on top of today's `main`, with
Snatchphrase and Category Blitz, which went on TVs after it was built, in their right places. Order on a bar's TV is now:
Live Trivia > its last 15 minutes of pre-game > **Crowd Sourced** > Category Blitz > Snatchphrase > the pre-game's earlier
45 minutes > idle. Nothing is live: it is committed on a local branch, not pushed (it ships with the rest of this plan in
one PR). No database change: the TV board's database piece was already on production. Nothing needs you.

One thing I fixed along the way: the TV board's decisions were numbered D89–D94 in the game's plan, but `main` had since
used those numbers for survey decisions. The TV ones are now **D119–D124**.

## For the next agent

### 1. Next phase
Phase 2 (guess log and MVP in `tvView`, `lib/crowdSourced/view.ts`) needs only this phase; Phase 7 (join path, idle slide)
too. Phase 1 (mockups) is running in a separate session at the same time; Phases 4–5 wait for its approval. Out of scope
here: anything new on the TV; this phase only merged and re-placed what Phase 15 built.

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`** (from `feat/crowd-sourced-tv`
  `8c6d2dd1`). Commits, all local, **not pushed**: the plan (`a381f7d2`), then one merge commit of `main` (`6f38c102`)
  with the conflict resolution, the D-renumbering, the extended test and this handoff.
- `node_modules` in the worktree is a **symlink** to the main checkout's (same `package-lock.json` as `main`). Next's
  Turbopack refuses it: use `next dev --webpack`.
- `supabase/.temp` was copied from the main checkout (gitignored) so `supabase migration list` works here.
- The plan file also exists, untracked, in the main checkout (`docs/crowd-sourced-tv-display-plan.md`, on branch
  `feat/tv-remote-control`). **The Phase 1 session may be writing D13+ into that copy.** Before committing more plan edits,
  bring its D13+ rows and status into this branch's copy (this branch changed: the status line, the D119–D124 row, and §3's
  "file exists only on that branch" line). Then delete the untracked copy only if that session is done with it.
- Data: none changed. `supabase migration list` (2026-12-13): every local migration matches production, including
  `20261205130000_crowd_sourced_tv.sql`; nothing pending from this branch.

### 3. Decisions made here
- Precedence per the plan's Phase 0 step 2, in `selectVenueScreenState` (`lib/venueScreen.ts`). Snatchphrase kept after
  Category Blitz (snatchphrase D17).
- Crowd Sourced's read now uses the same gate as Snatchphrase (`snatchphraseCouldShow`: not during a live game or the
  pre-game's last 15 min) and runs in parallel with the other reads (was a sequential await after them). Same cost,
  lower latency. The function keeps its name (it is exported and tested by Snatchphrase); its comment now names both games.
- `wouldBeIdle` also excludes a Crowd Sourced game, so Squares/Bracket/carousel aren't read under one (as Phase 15 had).
- **Decision renumbering:** Phase 15's D89–D94 → D119–D124 in the parent plan (only its TV rows; `main`'s survey D89–D94
  are untouched), in the code comments, tests, fire-tv plan D21a, the Phase 15 handoff and this plan. The applied
  migration's comments still say D89–D94 (file kept byte for byte). The parent plan's status says so.
- No go-live takeover for Crowd Sourced (`isGoLiveTransition` unchanged, D123), as Phase 15 decided.

### 4. Files
- Conflicts resolved: `lib/venueScreen.ts` (input type, precedence comment and order, parallel read, `wouldBeIdle`),
  `lib/venueScreenBrand.ts` (mode union, themes), `lib/venueScreenTiming.ts` (debug modes, poll: Crowd Sourced keeps
  `tvPollMs`, launch-content comment), `lib/venueScreenDebug.ts` (both fixture sets), `components/venue-screen/VenueScreenClient.tsx`
  (imports, mode label, transition key, both screens), `app/api/crowd-sourced/games/[id]/action/route.ts` (main's
  `clientId` plus Phase 15's `showOnTv`), `tests/venue-screen-reliability.test.ts`, `docs/crowd-sourced-plan.md`,
  `docs/live-trivia-pregame-and-display-cleanup-plan.md` (§7 precedence line).
- Also edited: `docs/fire-tv-app-plan.md` (screen-state modes and precedence), `tests/lib.venueScreen-crowd-sourced.test.ts`
  (Snatchphrase and Category Blitz order; source-order check of all nine branches; Category Blitz peek mocked because it
  is on since D44).

### 5. Traps
- `getCategoryBlitzInput` runs on every display read now (D44), so any test calling `getVenueScreenState` must mock
  `peekCategoryBlitz` / `driveVenueCategoryBlitz` to resolve (a bare `vi.fn()` returns undefined and `.catch` throws).
- The fixture page needs a fallback venue id with no database: `/venue/venue-uptown/screen?mode=crowd-sourced&intro=0`
  (`venue-1` 404s).
- Dev-only hydration warning on `?mode=category-blitz` (TimerRing float rounding): from `main`, not this merge.
- zsh doesn't word-split `$files`; use arrays.

### 6. Verified
- `npx tsc --noEmit` clean (after `npx next typegen`); `npm run lint` clean; `npm run test`: 702 files, all pass after
  the test update (it was 3 failures before, all in the crowd-sourced precedence test); `npm run test:crowd-sourced-sql` passes.
- Screenshots at 1920×1080 from `next dev --webpack -p 3117` here (no `.env.local`):
  `/private/tmp/claude-501/s/228927884309/scratchpad/crowd-sourced.png`, `crowd-sourced-night.png`, `snatchphrase.png`,
  `category-blitz.png` (scratchpad, may be cleared). Both Crowd Sourced fixtures render as Phase 15 built them; no
  page errors. Script: `/private/tmp/claude-501/s/228927884309/scratchpad/shot.mjs`.
- Not verified: a real TV; a real game on production.

### 7. Open questions
None new. The plan's §8 questions stand.

### 8. First steps for Phase 2 (Opus 5.5 / high)
Merge the plan copy from the main checkout (above), read the parent plan's Standing rules and `lib/crowdSourced/view.ts`,
then write the Phase 2 tests first as the plan says.
